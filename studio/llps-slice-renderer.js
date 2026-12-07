'use strict';

/**
 * LlpsSliceRenderer: Frontier-Grade 512px Synchronized 3D + Bicubic PDE + Molecular Hydration + Ultrastructural Proteostasis Engine
 * Guarantees strict 1:1 coordinate, slab-z, scanline-y0, colormap, and N&B/Signed-Delta fidelity across all 4 panes:
 *   1. Confocal Cahn-Hilliard spinodal/coalescing condensate slices + 1D Reaction-Diffusion FRAP Kymograph (512x512 bicubic)
 *   2. Ribeiro et al. (2019) Fig 5a/b & Fig 6 slab-z-locked droplets, excluded-volume crowders, hydration H2O release & RNA double-helices
 *   3. Mogk et al. (2018) Fig 1 + Reichmann (2018) Fig 1-3 + Kityk (2018, PDB 5NRO) Hsp70+JD + Shemesh (2018) V-ATPase Autophagy & Exophers
 */
const LlpsSliceRenderer = (() => {
  const CMAPS = {
    viridis: [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]],
    cryo: [[6, 20, 28], [13, 66, 92], [29, 146, 179], [108, 224, 232], [240, 253, 255]],
    magma: [[10, 6, 28], [89, 22, 110], [187, 55, 84], [249, 142, 9], [252, 253, 191]],
    gray: [[10, 14, 18], [64, 72, 80], [134, 142, 150], [202, 210, 218], [248, 250, 252]],
    diff: [[33, 102, 172], [103, 169, 207], [18, 28, 36], [239, 138, 98], [214, 47, 39]],
    okabe: [[7, 25, 36], [0, 114, 178], [86, 180, 233], [240, 228, 66], [230, 159, 0]],
  };

  let _offCanvas = null;

  function resolveCmap(uiCmap) {
    const cb = typeof document !== 'undefined' && document.body && document.body.classList.contains('cb-mode');
    return cb && (!uiCmap || uiCmap === 'viridis') ? 'okabe' : (uiCmap || 'viridis');
  }

  function lutColor(stops, t) {
    const x = Math.max(0, Math.min(1, t)) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(x));
    const f = x - i;
    const a = stops[i], b = stops[i + 1];
    return [
      Math.round(a[0] + (b[0] - a[0]) * f),
      Math.round(a[1] + (b[1] - a[1]) * f),
      Math.round(a[2] + (b[2] - a[2]) * f),
    ];
  }

  function rgbCss(rgb, alpha) {
    return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha === undefined ? 1 : alpha})`;
  }

  function cubicWeight(x) {
    const ax = Math.abs(x);
    if (ax <= 1) return 1.5 * ax * ax * ax - 2.5 * ax * ax + 1.0;
    if (ax < 2) return -0.5 * ax * ax * ax + 2.5 * ax * ax - 4.0 * ax + 2.0;
    return 0.0;
  }

  function sampleBicubic(field, rows, cols, fy, fx) {
    const ix = Math.floor(fx), iy = Math.floor(fy);
    const dx = fx - ix, dy = fy - iy;
    let sum = 0.0, wSum = 0.0;
    for (let m = -1; m <= 2; m++) {
      const yy = Math.max(0, Math.min(rows - 1, iy + m));
      const wy = cubicWeight(m - dy);
      for (let n = -1; n <= 2; n++) {
        const xx = Math.max(0, Math.min(cols - 1, ix + n));
        const w = wy * cubicWeight(n - dx);
        sum += field[yy * cols + xx] * w;
        wSum += w;
      }
    }
    return wSum > 0 ? sum / wSum : field[Math.max(0, Math.min(rows - 1, iy)) * cols + Math.max(0, Math.min(cols - 1, ix))];
  }

  function seededRng(seed) {
    let s = (seed >>> 0) || 42;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getIntersectedSlices(sim) {
    const zVal = sim.cfg.z !== undefined ? sim.cfg.z : (sim.cfg.zSlice || 0);
    if (!sim.thermo || !sim.thermo.phaseSeparated || !Array.isArray(sim.droplets)) return [];
    const out = [];
    for (let i = 0; i < sim.droplets.length; i++) {
      const d = sim.droplets[i];
      const dz = zVal - d.z;
      if (Math.abs(dz) < d.r) {
        out.push({ d, dz, rSlice: Math.sqrt(d.r * d.r - dz * dz) });
      }
    }
    return out;
  }

  function isOutsideSlices(uNorm, vNorm, slices, margin) {
    for (let i = 0; i < slices.length; i++) {
      const s = slices[i];
      if (Math.hypot(uNorm - s.d.x, vNorm - s.d.y) < s.rSlice + margin) return false;
    }
    return true;
  }

  function getRedoxState(sim) {
    const redoxVal = (typeof document !== 'undefined' && document.getElementById('redox-state')?.value) || sim.cfg?.redoxState || 'normoxia';
    if (redoxVal === 'severe_ros') {
      return { id: 'severe_ros', regime: 'Severe HOCl Stress', atpPct: 50, polypPct: 40, p26sPct: 18, p20sPct: 82, holdasePct: 92, sgPct: 76 };
    }
    if (redoxVal === 'mild_ros') {
      return { id: 'mild_ros', regime: 'Mild H2O2 Stress', atpPct: 74, polypPct: 18, p26sPct: 46, p20sPct: 54, holdasePct: 58, sgPct: 38 };
    }
    return sim.reichmannState || { id: 'normoxia', regime: 'Normoxia', atpPct: 100, polypPct: 2, p26sPct: 78, p20sPct: 22, holdasePct: 8, sgPct: 4 };
  }

  function drawPillBadge(ctx, text, x, y, opts) {
    const o = opts || {};
    ctx.save();
    ctx.font = o.font || '700 17px monospace';
    const align = o.align || 'left';
    const padX = 11, boxH = o.height || 30;
    const textW = ctx.measureText(text).width;
    const maxW = o.maxW || 490;
    const boxW = Math.min(maxW, textW + padX * 2);
    const bx = align === 'right' ? x - boxW : (align === 'center' ? x - boxW * 0.5 : x);
    ctx.fillStyle = o.bg || 'rgba(5, 16, 21, 0.86)';
    ctx.beginPath();
    ctx.roundRect(bx, y, boxW, boxH, 7);
    ctx.fill();
    if (o.border) {
      ctx.strokeStyle = o.border;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.fillStyle = o.fg || '#f1f8f5';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(text, bx + padX, y + boxH * 0.52, boxW - padX * 2);
    ctx.restore();
  }

  function renderFieldHiRes(canvas, field, rows, cols, cmapName, symmetric) {
    if (!canvas || !field || !field.length) return;
    const W = canvas.width || 512, H = canvas.height || 512;
    const ctx = canvas.getContext('2d');
    const stops = CMAPS[cmapName] || CMAPS.viridis;

    const lut = new Uint8ClampedArray(256 * 3);
    for (let k = 0; k < 256; k++) {
      const [r, g, b] = lutColor(stops, k / 255);
      lut[k * 3] = r; lut[k * 3 + 1] = g; lut[k * 3 + 2] = b;
    }

    const step = W >= 512 ? 2 : 1;
    const fw = Math.ceil(W / step), fh = Math.ceil(H / step);
    const sub = new Uint8ClampedArray(fw * fh * 3);
    for (let y = 0; y < fh; y++) {
      const fy = ((y + 0.5) / fh) * rows - 0.5;
      for (let x = 0; x < fw; x++) {
        const fx = ((x + 0.5) / fw) * cols - 0.5;
        const v = sampleBicubic(field, rows, cols, fy, fx);
        const norm = symmetric ? Math.max(0, Math.min(1, 0.5 + v * 1.45)) : Math.max(0, Math.min(1, v));
        const li = Math.round(norm * 255) * 3;
        const si = (y * fw + x) * 3;
        sub[si] = lut[li]; sub[si + 1] = lut[li + 1]; sub[si + 2] = lut[li + 2];
      }
    }

    if (!_offCanvas && typeof document !== 'undefined') _offCanvas = document.createElement('canvas');
    const targetCvs = _offCanvas || canvas;
    if (_offCanvas && (_offCanvas.width !== fw || _offCanvas.height !== fh)) {
      _offCanvas.width = fw; _offCanvas.height = fh;
    }
    const octx = targetCvs.getContext('2d');
    const oimg = octx.createImageData(fw, fh);
    for (let i = 0, j = 0; i < fw * fh; i++, j += 3) {
      const p = i * 4;
      oimg.data[p] = sub[j]; oimg.data[p + 1] = sub[j + 1]; oimg.data[p + 2] = sub[j + 2]; oimg.data[p + 3] = 255;
    }
    octx.putImageData(oimg, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(_offCanvas, 0, 0, W, H);
  }

  function drawScanlineAndScale(ctx, W, H, scanRatio, fovUm, labelText, accent) {
    const yPx = Math.round(scanRatio * H);
    ctx.save();
    ctx.strokeStyle = accent || '#f5c451';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([10, 7]);
    if (typeof scanRatio === 'number' && scanRatio >= 0) {
      ctx.beginPath();
      ctx.moveTo(0, yPx);
      ctx.lineTo(W, yPx);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const label = labelText || `2.0 μm · FOV ${fovUm}×${fovUm} μm`;
    ctx.font = '700 17px monospace';
    const textW = ctx.measureText(label).width;
    const barPx = Math.round((2.0 / Math.max(2, fovUm || 8)) * W);
    const pillW = Math.min(W - 20, Math.max(barPx + 26, textW + 26));
    ctx.fillStyle = 'rgba(5, 16, 21, 0.88)';
    ctx.beginPath();
    ctx.roundRect(10, H - 52, pillW, 42, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = accent || '#f5c451';
    ctx.fillRect(20, H - 20, Math.min(barPx, pillW - 22), 4);
    ctx.fillStyle = '#f8fafc';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 20, H - 35, pillW - 22);
    ctx.restore();
  }

  function drawIsoContours(ctx, W, H, field, N, threshold, color, lineWidth) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth || 2.1;
    const sx = W / N, sy = H / N;
    ctx.beginPath();
    for (let r = 0; r < N - 1; r++) {
      for (let c = 0; c < N - 1; c++) {
        const v0 = field[r * N + c], vr = field[r * N + c + 1], vd = field[(r + 1) * N + c];
        if ((v0 < threshold) !== (vr < threshold)) {
          const t = (threshold - v0) / (vr - v0 || 1e-9);
          ctx.moveTo((c + t) * sx, (r + 0.5) * sy - 2.0);
          ctx.lineTo((c + t) * sx, (r + 0.5) * sy + 2.0);
        }
        if ((v0 < threshold) !== (vd < threshold)) {
          const t = (threshold - v0) / (vd - v0 || 1e-9);
          ctx.moveTo((c + 0.5) * sx - 2.0, (r + t) * sy);
          ctx.lineTo((c + 0.5) * sx + 2.0, (r + t) * sy);
        }
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  // Pane 1: Synchronized 3D Condensate Stage (respects Colormap, Cross-Section Layer, Slab z, Scanline y0, and N&B Mode)
  function render3DStage(cvs, sim, opts) {
    if (!cvs || !sim) return;
    const o = opts || {};
    const ctx = cvs.getContext('2d');
    const W = cvs.width || 520, H = cvs.height || 520;
    const cx = W * 0.5, cy = H * 0.51;
    const scale = W * 0.36;
    const zPlane = sim.cfg.z !== undefined ? sim.cfg.z : (sim.cfg.zSlice || 0);
    const t = sim.thermo;
    const baseMap = resolveCmap(o.cmap);
    const stops = CMAPS[baseMap] || CMAPS.viridis;
    const layerMode = o.layerMode || 'confocal';
    const pane4Mode = o.pane4Mode || 'aged';
    const scanRatio = o.scanRatio !== undefined ? o.scanRatio : 0.5;
    const yaw = o.yaw !== undefined ? o.yaw : Number(cvs.dataset.yaw || -0.48);
    const pitch = o.pitch !== undefined ? o.pitch : Number(cvs.dataset.pitch || 0.38);
    const showHighlight = o.showHighlight !== undefined ? o.showHighlight : (cvs.dataset.showHighlight !== '0');
    const ox = getRedoxState(sim);
    const isRos = ox.polypPct >= 18;

    const hiRgb = lutColor(stops, 0.94);
    const midRgb = lutColor(stops, 0.62);
    const loRgb = lutColor(stops, 0.18);

    const bgGrad = ctx.createRadialGradient(cx, cy * 0.9, 24, cx, cy, W * 0.72);
    bgGrad.addColorStop(0, '#0a2028');
    bgGrad.addColorStop(1, '#040e12');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const cyw = Math.cos(yaw), syw = Math.sin(yaw);
    const cpt = Math.cos(pitch), spt = Math.sin(pitch);
    const project = (x, y, z) => {
      const x1 = x * cyw - z * syw;
      const z1 = x * syw + z * cyw;
      const y2 = y * cpt - z1 * spt;
      const z2 = y * spt + z1 * cpt;
      const persp = 3.2 / (3.2 - z2 * 0.65);
      return { x: cx + x1 * scale * persp, y: cy - y2 * scale * persp, z: z2, persp };
    };

    const c = 0.92;
    const corners = [[-c,-c,-c],[c,-c,-c],[c,c,-c],[-c,c,-c],[-c,-c,c],[c,-c,c],[c,c,c],[-c,c,c]];
    const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
    const pCorners = corners.map(([x, y, z]) => project(x, y, z));

    ctx.strokeStyle = 'rgba(130, 178, 174, 0.28)';
    ctx.lineWidth = 1.4;
    edges.forEach(([a, b]) => {
      ctx.beginPath(); ctx.moveTo(pCorners[a].x, pCorners[a].y); ctx.lineTo(pCorners[b].x, pCorners[b].y); ctx.stroke();
    });

    const dropsSorted = t.phaseSeparated
      ? (sim.droplets || []).map((d, idx) => ({ d, idx, p: project(d.x, d.y, d.z) })).sort((a, b) => a.p.z - b.p.z)
      : [];

    const drawDroplet3D = ({ d, idx, p }) => {
      const rPx = Math.max(5, d.r * scale * p.persp);
      const immEff = Math.min(1.0, d.coreImm * (t.pullingForcePN > 10 ? 0.28 : 1.0));
      const g = ctx.createRadialGradient(p.x - rPx * 0.34, p.y - rPx * 0.34, rPx * 0.08, p.x, p.y, rPx);
      if (immEff > 0.34) {
        g.addColorStop(0, '#ffe4e6');
        g.addColorStop(0.55, '#fb7185');
        g.addColorStop(1, '#881337');
      } else {
        g.addColorStop(0, rgbCss(hiRgb, 0.96));
        g.addColorStop(0.60, rgbCss(midRgb, 0.88));
        g.addColorStop(1, rgbCss(loRgb, 0.78));
      }
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, rPx, 0, Math.PI * 2); ctx.fill();

      // Age / ThS starburst filaments or Hsp70 / RNA 3D structural overlays inside condensed drops
      if (t.thsSignal > 0.25 && sim.cfg.ageH >= 2.5 && t.pullingForcePN < 10 && idx < 7) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 228, 230, 0.72)';
        ctx.lineWidth = 1.5;
        for (let ray = 0; ray < 6; ray++) {
          const ang = (ray / 6) * Math.PI * 2 + (d.fiberAngle || 0);
          ctx.beginPath();
          ctx.moveTo(p.x + Math.cos(ang) * rPx * 0.2, p.y + Math.sin(ang) * rPx * 0.2);
          ctx.lineTo(p.x + Math.cos(ang) * rPx * 1.12, p.y + Math.sin(ang) * rPx * 1.12);
          ctx.stroke();
        }
        ctx.restore();
      } else if (layerMode === 'proteostasis' && t.pullingForcePN > 0 && idx < 6) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(p.x, p.y, rPx + 4, 0, Math.PI * 1.45); ctx.stroke();
        ctx.restore();
      } else if (layerMode === 'hydration' && idx < 5) {
        drawRnaHelix(ctx, p.x, p.y, rPx * 1.15, (d.fiberAngle || 0) + yaw * 0.5);
      } else if (layerMode === 'sequence' && idx < 7) {
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
        ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.arc(p.x, p.y, rPx * 0.55, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(p.x, p.y, rPx * 0.88, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      const dz = zPlane - d.z;
      if (showHighlight && Math.abs(dz) < d.r) {
        const rCut = Math.sqrt(d.r * d.r - dz * dz) * scale * p.persp;
        const pEq = project(d.x, d.y, zPlane);
        if (pane4Mode === 'boundary') {
          ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
          ctx.lineWidth = 7;
          ctx.beginPath(); ctx.arc(pEq.x, pEq.y, rCut, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(pEq.x, pEq.y, rCut, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.strokeStyle = o.cbMode ? '#f59e0b' : '#facc15';
          ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.arc(pEq.x, pEq.y, rCut, 0, Math.PI * 2); ctx.stroke();
        }
      }
    };

    dropsSorted.filter(s => s.d.z < zPlane).forEach(drawDroplet3D);

    // Translucent cutting slab at zPlane + 3D projection of scanline y0 laser chord
    const slabPts = [[-c,-c,zPlane],[c,-c,zPlane],[c,c,zPlane],[-c,c,zPlane]].map(([x, y, z]) => project(x, y, z));
    ctx.fillStyle = o.cbMode ? 'rgba(230, 159, 0, 0.16)' : 'rgba(250, 204, 21, 0.15)';
    ctx.beginPath();
    slabPts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = o.cbMode ? 'rgba(230, 159, 0, 0.85)' : 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    const vScan = 1.0 - 2.0 * scanRatio;
    const pScanL = project(-c, vScan, zPlane);
    const pScanR = project(c, vScan, zPlane);
    ctx.save();
    ctx.strokeStyle = '#5ce1e6';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.moveTo(pScanL.x, pScanL.y); ctx.lineTo(pScanR.x, pScanR.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    dropsSorted.filter(s => s.d.z >= zPlane).forEach(drawDroplet3D);

    // Layer-specific 3D contextual markers (Released H2O in Hydration mode; Exopher vesicle in Proteostasis mode)
    const rng3d = seededRng((sim.cfg.seed || 42) + Math.round(zPlane * 100));
    if (layerMode === 'hydration' && t.phaseSeparated) {
      for (let w = 0; w < 14; w++) {
        const pt = project((rng3d() - 0.5) * 1.65, (rng3d() - 0.5) * 1.55, zPlane + (rng3d() - 0.5) * 0.45);
        drawWaterCluster(ctx, pt.x, pt.y, 4.2, 0.88, false);
      }
    } else if (layerMode === 'proteostasis' && (isRos || sim.cfg.ageH >= 3.0)) {
      const exPt = project(0.62, 0.56, zPlane);
      ctx.save();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 3.2;
      ctx.fillStyle = 'rgba(34, 197, 94, 0.16)';
      ctx.beginPath(); ctx.arc(exPt.x, exPt.y, 24, 0, Math.PI * 1.72); ctx.stroke(); ctx.fill();
      ctx.restore();
    }

    const slices = getIntersectedSlices(sim);
    const zUm = (zPlane * 4.0 >= 0 ? '+' : '') + (zPlane * 4.0).toFixed(2);
    const modeLabel = layerMode === 'hydration' ? 'Hydr.+RNA' : (layerMode === 'proteostasis' ? `ATP ${ox.atpPct}%` : (layerMode === 'sequence' ? 'Core-Shell S<0' : baseMap.toUpperCase()));
    drawPillBadge(ctx, `z = ${zUm} μm · ${slices.length}/${dropsSorted.length} cut`, 10, 10, { font: '700 17px monospace', fg: '#facc15', height: 32 });
    drawPillBadge(ctx, `${modeLabel} · ThS ${(t.thsSignal * 100).toFixed(0)}%`, W - 10, 10, { font: '700 16px monospace', align: 'right', fg: '#7dd3fc', height: 32 });
    drawPillBadge(ctx, `[C0] ${sim.cfg.c0UM.toFixed(1)} μM · ${pane4Mode === 'boundary' ? 'N&B Ring' : `y₀=${Math.round(scanRatio * (sim.cfg.gridSize || 64))}`}`, 10, H - 42, { font: '700 17px monospace', fg: '#e2f8f5', height: 32 });
  }

  function renderCrispKymograph(sim, panes, ui) {
    const N = sim.cfg.gridSize || 64;
    const o = ui || {};
    const baseMap = resolveCmap(o.cmap);
    renderFieldHiRes(panes.kymo, sim.kymo, N, sim.kymoCols, baseMap, false);
    const kCtx = panes.kymo.getContext('2d');
    const KW = panes.kymo.width, KH = panes.kymo.height;
    const hoverTimeSec = o.hoverTimeSec !== undefined
      ? o.hoverTimeSec
      : (panes.kymo.dataset?.hoverTimeSec !== undefined ? Number(panes.kymo.dataset.hoverTimeSec) : -1);
    kCtx.save();
    kCtx.strokeStyle = 'rgba(245, 196, 81, 0.65)';
    kCtx.lineWidth = 2.0;
    kCtx.setLineDash([7, 5]);
    [0.14, 0.86].forEach(r => {
      kCtx.beginPath(); kCtx.moveTo(0, r * KH); kCtx.lineTo(KW, r * KH); kCtx.stroke();
    });
    kCtx.strokeStyle = 'rgba(255,255,255,0.28)';
    kCtx.lineWidth = 1.4;
    [0.25, 0.5, 0.75].forEach(tx => {
      kCtx.beginPath(); kCtx.moveTo(tx * KW, 0); kCtx.lineTo(tx * KW, KH - 48); kCtx.stroke();
    });
    kCtx.setLineDash([]);
    if (Number.isFinite(hoverTimeSec) && hoverTimeSec >= 0) {
      const xHover = Math.max(2, Math.min(KW - 2, (hoverTimeSec / 320.0) * KW));
      kCtx.strokeStyle = '#5ce1e6';
      kCtx.lineWidth = 2.4;
      kCtx.beginPath(); kCtx.moveTo(xHover, 0); kCtx.lineTo(xHover, KH - 48); kCtx.stroke();
      const txAlign = xHover > KW * 0.74 ? 'right' : 'left';
      const bx = txAlign === 'right' ? xHover - 6 : xHover + 6;
      drawPillBadge(kCtx, `t=${hoverTimeSec.toFixed(1)}s`, bx, 10, { align: txAlign, font: '700 15px monospace', fg: '#7dd3fc', height: 26 });
    }
    kCtx.restore();
    drawPillBadge(kCtx, `FRAP τ½=${sim.thermo.tHalfS.toFixed(1)}s · Imm=${(sim.thermo.fracImmobile * 100).toFixed(1)}% · 0→320s`, 10, KH - 48, { font: '700 16.5px monospace', fg: '#f8fafc', maxW: KW - 20, height: 38 });
  }

  function renderPane4FieldOverlay(aCtx, AW, AH, sim, slices, baseMap, ui, badgeText) {
    const N = sim.cfg.gridSize || 64;
    const isDiff = ui.pane4Mode === 'diff';
    const isBound = ui.pane4Mode === 'boundary';
    if (!isDiff && !isBound) return false;

    const arr = isDiff ? sim.sliceDelta : sim.sliceBoundaryVar;
    const useMap = isDiff ? 'diff' : (baseMap === 'cryo' || baseMap === 'gray' || baseMap === 'okabe' ? baseMap : 'magma');
    renderFieldHiRes(aCtx.canvas, arr, N, N, useMap, isDiff);

    if (sim.thermo.phaseSeparated && slices.length > 0) {
      if (isBound) {
        drawIsoContours(aCtx, AW, AH, sim.sliceBoundaryVar, N, 0.44, '#fde047', 2.4);
        aCtx.save();
        slices.forEach(({ d, rSlice }) => {
          const cx = (d.x + 1) * 0.5 * AW, cy = (1 - d.y) * 0.5 * AH;
          const rPx = rSlice * 0.5 * AW;
          aCtx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
          aCtx.lineWidth = 2.6;
          aCtx.beginPath(); aCtx.arc(cx, cy, rPx, 0, Math.PI * 2); aCtx.stroke();
        });
        aCtx.restore();
      } else if (isDiff) {
        drawIsoContours(aCtx, AW, AH, sim.sliceFresh, N, 0.50, 'rgba(248, 250, 252, 0.72)', 1.8);
      }
    }
    const label = isDiff
      ? (badgeText ? `Signed Δ (Aged − Fresh) · ${badgeText}` : 'Signed Δ (Aged − Fresh)')
      : `N&B=${sim.thermo.nbBorder.toFixed(2)} · D=${sim.thermo.ricsBorder.toFixed(2)} μm²/s`;
    drawScanlineAndScale(aCtx, AW, AH, ui.scanRatio, sim.physWidthUm, label, '#5ce1e6');
    return true;
  }

  function drawConfocalMode(sim, panes, ui, slices) {
    const N = sim.cfg.gridSize || 64;
    const baseMap = resolveCmap(ui.cmap);

    // Pane 2: Fresh Cahn-Hilliard cross section + capillary neck contours + FRAP laser spot
    renderFieldHiRes(panes.fresh, sim.sliceFresh, N, N, baseMap, false);
    const fCtx = panes.fresh.getContext('2d');
    const FW = panes.fresh.width, FH = panes.fresh.height;
    if (sim.thermo.phaseSeparated) {
      drawIsoContours(fCtx, FW, FH, sim.sliceFresh, N, 0.50, 'rgba(245, 196, 81, 0.9)', 2.2);
      const y0Px = ui.scanRatio * FH;
      fCtx.save();
      fCtx.strokeStyle = 'rgba(92, 225, 230, 0.9)';
      fCtx.lineWidth = 2.4;
      fCtx.setLineDash([6, 5]);
      fCtx.beginPath(); fCtx.arc(FW * 0.5, y0Px, FW * 0.14, 0, Math.PI * 2); fCtx.stroke();
      fCtx.restore();
    }
    drawScanlineAndScale(fCtx, FW, FH, ui.scanRatio, sim.physWidthUm, `2.0 μm · [Cdense]=${Math.round(sim.thermo.cdenseUM)} μM`);

    // Pane 3: Crisp 1D Reaction-Diffusion FRAP Kymograph
    renderCrispKymograph(sim, panes, ui);

    // Pane 4: Aged / Signed Delta / N&B Border Variance + Cross-beta starbursts
    const aCtx = panes.aged.getContext('2d');
    const AW = panes.aged.width, AH = panes.aged.height;
    if (renderPane4FieldOverlay(aCtx, AW, AH, sim, slices, baseMap, ui)) return;

    renderFieldHiRes(panes.aged, sim.sliceAged, N, N, baseMap, false);
    if (sim.thermo.phaseSeparated) {
      if (sim.thermo.thsSignal > 0.25 && sim.cfg.ageH >= 2.5 && sim.thermo.pullingForcePN < 10) {
        aCtx.save();
        aCtx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
        aCtx.lineWidth = 2.0;
        slices.slice(0, 6).forEach(({ d, rSlice }) => {
          const rPx = rSlice * AW * 0.5;
          const cx = (d.x + 1) * 0.5 * AW, cy = (1 - d.y) * 0.5 * AH;
          for (let ray = 0; ray < 8; ray++) {
            const ang = (ray / 8) * Math.PI * 2 + (d.fiberAngle || 0);
            aCtx.beginPath();
            aCtx.moveTo(cx + Math.cos(ang) * rPx * 0.35, cy + Math.sin(ang) * rPx * 0.35);
            aCtx.lineTo(cx + Math.cos(ang) * rPx * 1.42, cy + Math.sin(ang) * rPx * 1.42);
            aCtx.stroke();
          }
        });
        aCtx.restore();
      } else if (sim.thermo.pullingForcePN > 0) {
        aCtx.save();
        aCtx.strokeStyle = '#38bdf8';
        aCtx.lineWidth = 2.6;
        slices.slice(0, 6).forEach(({ d, rSlice }) => {
          const rPx = rSlice * AW * 0.5;
          const cx = (d.x + 1) * 0.5 * AW, cy = (1 - d.y) * 0.5 * AH;
          aCtx.beginPath(); aCtx.arc(cx, cy, rPx + 8, 0, Math.PI * 1.45); aCtx.stroke();
        });
        aCtx.restore();
      }
    }
    drawScanlineAndScale(aCtx, AW, AH, ui.scanRatio, sim.physWidthUm, `Age ${sim.cfg.ageH.toFixed(1)} h · ThS ${(sim.thermo.thsSignal * 100).toFixed(0)}%`, '#5ce1e6');
  }

  function drawShadedHelix(ctx, x, y, w, h, angle, baseCol, hiCol, edgeCol) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
    g.addColorStop(0, edgeCol);
    g.addColorStop(0.32, hiCol);
    g.addColorStop(0.75, baseCol);
    g.addColorStop(1, edgeCol);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, Math.min(w, h) * 0.4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  function drawWaterCluster(ctx, x, y, r, alpha, bound) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const og = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    og.addColorStop(0, bound ? '#fca5a5' : '#bae6fd');
    og.addColorStop(1, bound ? '#b91c1c' : '#0284c7');
    ctx.fillStyle = og;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(x - r * 0.72, y - r * 0.56, r * 0.48, 0, Math.PI * 2);
    ctx.arc(x + r * 0.72, y - r * 0.56, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGlobularAndIdpComplex(ctx, cx, cy, scale, angle, unfolded, withWaterShell) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    ctx.strokeStyle = unfolded ? '#b91c1c' : '#6d28d9';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const span = scale * (unfolded ? 1.55 : 0.95);
    for (let i = 0; i <= 18; i++) {
      const t = (i / 18) * Math.PI * 3.5;
      const px = -span + (i / 18) * span * 2.0;
      const py = Math.sin(t) * scale * (unfolded ? 0.52 : 0.30);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();

    drawShadedHelix(ctx, -scale * 0.25, -scale * 0.15, scale * 0.72, scale * 0.34, 0.35, unfolded ? '#d97706' : '#7c3aed', unfolded ? '#fde68a' : '#ddd6fe', unfolded ? '#92400e' : '#3b0764');
    drawShadedHelix(ctx, scale * 0.22, scale * 0.18, scale * 0.68, scale * 0.32, -0.45, unfolded ? '#b91c1c' : '#4338ca', unfolded ? '#fecaca' : '#c7d2fe', unfolded ? '#7f1d1d' : '#1e1b4b');

    if (withWaterShell) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.62)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.ellipse(0, 0, scale * 1.48, scale * 1.05, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      const nW = unfolded ? 12 : 8;
      for (let i = 0; i < nW; i++) {
        const a = (i / nW) * Math.PI * 2;
        drawWaterCluster(ctx, Math.cos(a) * scale * 1.48, Math.sin(a) * scale * 1.05, 3.0, 0.94, true);
      }
    }
    ctx.restore();
  }

  function drawRnaHelix(ctx, cx, cy, len, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.68)';
    ctx.lineWidth = 1.6;
    for (let i = 1; i < 12; i++) {
      const x = -len * 0.5 + (i / 12) * len;
      const y = Math.sin((i / 12) * Math.PI * 3) * 8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, -y); ctx.stroke();
    }
    ['#16a34a', '#4ade80'].forEach((col, s) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const x = -len * 0.5 + (i / 24) * len;
        const y = (s === 0 ? 1 : -1) * Math.sin((i / 24) * Math.PI * 3) * 8.5;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
    ctx.restore();
  }

  // Layer 2: Ribeiro (2019) Hydration & RNA Slice (100% locked to slab z, Cahn-Hilliard field, colormap & pane4Mode)
  function drawHydrationMolecularMode(sim, panes, ui, slices) {
    const N = sim.cfg.gridSize || 64;
    const baseMap = resolveCmap(ui.cmap);
    const zVal = sim.cfg.z !== undefined ? sim.cfg.z : (sim.cfg.zSlice || 0);
    const rng = seededRng((sim.cfg.seed || 42) + Math.round((sim.cfg.ageH || 1) * 10) + Math.round((zVal + 2) * 100));
    const isHeatUnfold = (sim.cfg.tempC || 22) >= 35 || sim.spec.id === 'DDX4_NTERM';
    const hasRna = sim.spec.id !== 'TAU_MTBR' && (sim.spec.id.includes('FUS') || sim.spec.id.includes('TDP') || sim.spec.id.includes('HNRNP') || sim.spec.id.includes('MED1') || sim.spec.id.includes('DDX4') || sim.reichmannState.sgPct > 20);

    // Pane 2: Real Fresh PDE Field (baseMap) + Dilute Bath Hydrated Monomers OUTSIDE slab-z droplets & Condensed IDPs INSIDE
    renderFieldHiRes(panes.fresh, sim.sliceFresh, N, N, baseMap, false);
    const fCtx = panes.fresh.getContext('2d');
    const FW = panes.fresh.width, FH = panes.fresh.height;
    fCtx.fillStyle = 'rgba(241, 247, 252, 0.54)';
    fCtx.fillRect(0, 0, FW, FH);

    if (sim.thermo.phaseSeparated) {
      drawIsoContours(fCtx, FW, FH, sim.sliceFresh, N, 0.50, 'rgba(217, 119, 6, 0.85)', 2.1);
    }

    // Excluded-volume crowders in dilute bath outside condensed drops
    const crowderCount = Math.round(18 + (sim.cfg.pegPct || 10) * 2.5);
    for (let i = 0; i < crowderCount; i++) {
      let cx = 0, cy = 0, ok = false;
      for (let t = 0; t < 8; t++) {
        const u = -0.9 + rng() * 1.8, v = -0.82 + rng() * 1.72;
        if (isOutsideSlices(u, v, slices, 0.04)) {
          cx = (u + 1) * 0.5 * FW; cy = (1 - v) * 0.5 * FH; ok = true; break;
        }
      }
      if (!ok) continue;
      const rad = 11 + rng() * 15;
      const cg = fCtx.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, 2, cx, cy, rad);
      cg.addColorStop(0, 'rgba(203, 213, 225, 0.65)');
      cg.addColorStop(1, 'rgba(100, 116, 139, 0.28)');
      fCtx.fillStyle = cg;
      fCtx.beginPath(); fCtx.arc(cx, cy, rad, 0, Math.PI * 2); fCtx.fill();
    }

    // Surface-hydrated dilute monomers ONLY outside droplet interiors (bound tetrahedral H2O shell, ΔS < 0)
    const diluteMonomers = sim.thermo.phaseSeparated ? 7 : 12;
    for (let i = 0; i < diluteMonomers; i++) {
      for (let t = 0; t < 12; t++) {
        const u = -0.84 + rng() * 1.68, v = -0.74 + rng() * 1.56;
        if (isOutsideSlices(u, v, slices, 0.09)) {
          drawGlobularAndIdpComplex(fCtx, (u + 1) * 0.5 * FW, (1 - v) * 0.5 * FH, 15 + rng() * 4, rng() * Math.PI * 2, isHeatUnfold, true);
          break;
        }
      }
    }

    // Condensed demixed IDPs + intercalated RNA strictly INSIDE each exact slab-z intersected droplet
    slices.forEach(({ d, rSlice }, idx) => {
      const rPx = rSlice * 0.5 * FW;
      const cx = (d.x + 1) * 0.5 * FW, cy = (1 - d.y) * 0.5 * FH;
      fCtx.save();
      fCtx.strokeStyle = '#b45309'; fCtx.lineWidth = 2.2;
      fCtx.beginPath(); fCtx.arc(cx, cy, rPx, 0, Math.PI * 2); fCtx.stroke();
      fCtx.restore();
      const nInner = Math.min(6, Math.max(2, Math.round(rPx / 18)));
      for (let m = 0; m < nInner; m++) {
        const ang = (m / nInner) * Math.PI * 2 + idx;
        const radM = rPx * 0.42 * (0.25 + 0.7 * rng());
        drawGlobularAndIdpComplex(fCtx, cx + Math.cos(ang) * radM, cy + Math.sin(ang) * radM, 13, ang, isHeatUnfold, false);
      }
      if (hasRna && rPx >= 24) drawRnaHelix(fCtx, cx, cy, Math.min(rPx * 1.4, 88), idx * 0.8 + (d.fiberAngle || 0));
    });

    const waterVolPct = Number(sim.thermo.waterVolPct ?? sim.thermo.hydration?.water_vol_pct ?? sim.spec?.water_vol_pct ?? 70).toFixed(0);
    drawScanlineAndScale(fCtx, FW, FH, ui.scanRatio, sim.physWidthUm, `z-Cut (${slices.length} drops) · ${waterVolPct}% H₂O Shell`, '#0284c7');

    // Pane 3: Crisp FRAP Kymograph
    renderCrispKymograph(sim, panes, ui);

    // Pane 4: Honors Signed Delta / N&B Border & Contour OR shows Released Bulk H2O Coacervates!
    const aCtx = panes.aged.getContext('2d');
    const AW = panes.aged.width, AH = panes.aged.height;
    const handledSpecial = renderPane4FieldOverlay(aCtx, AW, AH, sim, slices, baseMap, ui, 'Hydr. Δ');
    if (handledSpecial) {
      // Overlay molecular RNA/bulk-water cues lightly onto N&B/Delta map so Pane 4 stays cohesive with Ribeiro layer
      const freeW = sim.thermo.phaseSeparated ? 42 : 12;
      for (let w = 0; w < freeW; w++) {
        const u = -0.88 + rng() * 1.76, v = -0.78 + rng() * 1.62;
        if (isOutsideSlices(u, v, slices, 0.03)) {
          drawWaterCluster(aCtx, (u + 1) * 0.5 * AW, (1 - v) * 0.5 * AH, 3.3, 0.85, false);
        }
      }
      slices.slice(0, 6).forEach(({ d, rSlice }, idx) => {
        if (hasRna && rSlice * 0.5 * AW >= 24) {
          drawRnaHelix(aCtx, (d.x + 1) * 0.5 * AW, (1 - d.y) * 0.5 * AH, Math.min(rSlice * 0.65 * AW, 76), idx * 0.9);
        }
      });
      drawScanlineAndScale(aCtx, AW, AH, ui.scanRatio, sim.physWidthUm, ui.pane4Mode === 'diff' ? 'Signed Δ (Aged − Fresh)' : `N&B=${sim.thermo.nbBorder.toFixed(2)} · Released Bulk H₂O`, '#facc15');
      return;
    }

    renderFieldHiRes(panes.aged, sim.sliceAged, N, N, baseMap, false);
    aCtx.fillStyle = 'rgba(239, 247, 251, 0.58)';
    aCtx.fillRect(0, 0, AW, AH);
    if (sim.thermo.phaseSeparated && slices.length > 0) {
      slices.forEach(({ d, rSlice }, idx) => {
        const rPx = rSlice * 0.5 * AW;
        const cx = (d.x + 1) * 0.5 * AW, cy = (1 - d.y) * 0.5 * AH;
        aCtx.strokeStyle = 'rgba(180, 83, 9, 0.85)'; aCtx.lineWidth = 2.4;
        aCtx.beginPath(); aCtx.arc(cx, cy, rPx, 0, Math.PI * 2); aCtx.stroke();
        const innerCount = Math.min(6, Math.max(2, Math.round(rPx / 16)));
        for (let m = 0; m < innerCount; m++) {
          const ang = (m / innerCount) * Math.PI * 2 + idx;
          const dist = rPx * 0.4 * rng();
          drawGlobularAndIdpComplex(aCtx, cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, 13, ang, isHeatUnfold, false);
        }
        if (hasRna) drawRnaHelix(aCtx, cx, cy, Math.min(rPx * 1.25, 86), idx * 0.85);
      });
    } else {
      drawPillBadge(aCtx, 'Sub-critical homogeneous phase (ΔG_demix > 0)', AW * 0.5, AH * 0.45, { align: 'center', font: '700 16px sans-serif', fg: '#f8fafc' });
    }
    const freeWaterCount = sim.thermo.phaseSeparated ? 68 : 16;
    for (let w = 0; w < freeWaterCount; w++) {
      const u = -0.9 + rng() * 1.8, v = -0.8 + rng() * 1.65;
      if (isOutsideSlices(u, v, slices, 0.02)) {
        drawWaterCluster(aCtx, (u + 1) * 0.5 * AW, (1 - v) * 0.5 * AH, 3.4, 0.92, false);
      }
    }
    const tdsVal = Number(sim.thermo.minusTdSH2OKj ?? sim.thermo.hydration?.minus_TdS_kJ ?? -2.21).toFixed(2);
    drawScanlineAndScale(aCtx, AW, AH, ui.scanRatio, sim.physWidthUm, `Released H₂O (-TΔS=${tdsVal} kJ/mol)`, '#15803d');
  }

  function drawProteasome26S(ctx, x, y, rosActive, label) {
    ctx.save();
    ctx.translate(x, y);
    const specs = rosActive
      ? [['#ea580c', '#fed7aa'], ['#c2410c', '#fdba74'], ['#c2410c', '#fdba74'], ['#ea580c', '#fed7aa']]
      : [['#be185d', '#fbcfe8'], ['#0f766e', '#99f6e4'], ['#0f766e', '#99f6e4'], ['#be185d', '#fbcfe8']];
    [-18, -6, 6, 18].forEach((dy, i) => {
      const g = ctx.createLinearGradient(-18, dy, 18, dy);
      g.addColorStop(0, specs[i][0]); g.addColorStop(0.42, specs[i][1]); g.addColorStop(1, specs[i][0]);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, dy, 18, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.72)'; ctx.lineWidth = 1.1; ctx.stroke();
    });
    if (!rosActive) {
      const lg = ctx.createLinearGradient(-19, -30, 19, -30);
      lg.addColorStop(0, '#0369a1'); lg.addColorStop(0.5, '#7dd3fc'); lg.addColorStop(1, '#0369a1');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.roundRect(-18, -36, 36, 13, 6); ctx.fill();
    } else {
      ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2.1;
      [[-9, 28], [0, 31], [10, 28]].forEach(([px, py]) => {
        ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 5, py + 6, px - 2, py + 12); ctx.stroke();
      });
    }
    ctx.restore();
    drawPillBadge(ctx, label, x, y + 54, { align: 'center', font: '700 14.5px monospace', fg: '#f8fafc', height: 24 });
  }

  function drawHsp70Clamp5Nro(ctx, x, y, forcePN) {
    ctx.save();
    ctx.translate(x, y);
    drawShadedHelix(ctx, -12, -4, 21, 14, 0.1, '#0f766e', '#5eead4', '#134e4a');
    drawShadedHelix(ctx, 12, -2, 19, 13, -0.2, '#0284c7', '#7dd3fc', '#0c4a6e');
    drawShadedHelix(ctx, 0, 9, 16, 10, 0, '#d97706', '#fde68a', '#92400e');
    ctx.restore();
    drawPillBadge(ctx, `5NRO Hsp70 · ${forcePN} pN`, x, y + 18, { align: 'center', font: '700 14.5px monospace', fg: '#7dd3fc', height: 24 });
  }

  // Layer 3: Mogk (2018) + Reichmann (2018) + Kityk 5NRO + Shemesh Autophagy/Exophers (locked to slab z & pane4Mode)
  function drawProteostasisMode(sim, panes, ui, slices) {
    const N = sim.cfg.gridSize || 64;
    const baseMap = resolveCmap(ui.cmap);
    const zVal = sim.cfg.z !== undefined ? sim.cfg.z : (sim.cfg.zSlice || 0);
    const rng = seededRng((sim.cfg.seed || 42) + 99 + Math.round((zVal + 2) * 50));
    const ox = getRedoxState(sim);
    const isRos = ox.polypPct >= 18;

    // Pane 2: Fresh/Dilute PDE Field + Ribosome/Intermediates OUTSIDE slices + 20-200 nm Fibers/Aggregates INSIDE slices
    renderFieldHiRes(panes.fresh, sim.sliceFresh, N, N, baseMap, false);
    const fCtx = panes.fresh.getContext('2d');
    const FW = panes.fresh.width, FH = panes.fresh.height;
    fCtx.fillStyle = 'rgba(226, 236, 233, 0.56)';
    fCtx.fillRect(0, 0, FW, FH);

    if (sim.thermo.phaseSeparated) {
      drawIsoContours(fCtx, FW, FH, sim.sliceFresh, N, 0.50, 'rgba(15, 118, 110, 0.85)', 2.1);
    }

    const scanYPx = Math.round(ui.scanRatio * FH);
    fCtx.save();
    fCtx.strokeStyle = '#16a34a'; fCtx.lineWidth = 2.6; fCtx.setLineDash([10, 7]);
    fCtx.beginPath(); fCtx.moveTo(0, scanYPx); fCtx.lineTo(FW, scanYPx); fCtx.stroke();
    fCtx.setLineDash([]);
    fCtx.restore();

    // Outside slices: 80S Ribosomes + nascent folding intermediates + polyP/Hsp33 holdase under ROS
    let riboPlaced = false;
    for (let i = 0; i < 6; i++) {
      for (let t = 0; t < 16; t++) {
        const u = -0.76 + rng() * 1.52, v = -0.46 + rng() * 0.92;
        if (isOutsideSlices(u, v, slices, 0.11)) {
          const px = (u + 1) * 0.5 * FW, py = (1 - v) * 0.5 * FH;
          const clearsScan = (py + 52 < scanYPx - 10) || (py - 28 > scanYPx + 10);
          if (!riboPlaced && py >= 115 && py <= 390 && clearsScan) {
            riboPlaced = true;
            const rGrad = fCtx.createRadialGradient(px - 3, py - 4, 3, px, py, 24);
            rGrad.addColorStop(0, '#fcd34d'); rGrad.addColorStop(1, '#92400e');
            fCtx.fillStyle = rGrad;
            fCtx.beginPath(); fCtx.ellipse(px, py - 8, 19, 11, 0, 0, Math.PI * 2); fCtx.fill();
            fCtx.beginPath(); fCtx.ellipse(px, py + 7, 23, 13, 0, 0, Math.PI * 2); fCtx.fill();
            drawPillBadge(fCtx, '80S Ribo', px, py + 22, { align: 'center', font: '700 14.5px monospace', height: 24 });
          } else {
            drawGlobularAndIdpComplex(fCtx, px, py, 16, rng() * Math.PI, isRos || i % 2 === 1, false);
          }
          break;
        }
      }
    }

    // Inside exact z-intersected slices: cross-beta amyloid stacks & disordered oligomers scaled by Age + ThS
    const aggIntensity = Math.max(0.2, Math.min(1.0, (sim.cfg.ageH || 1) / 8.0 + sim.thermo.thsSignal * 0.5));
    slices.forEach(({ d, rSlice }, idx) => {
      const rPx = rSlice * 0.5 * FW;
      const cx = (d.x + 1) * 0.5 * FW, cy = (1 - d.y) * 0.5 * FH;
      fCtx.save();
      fCtx.strokeStyle = '#1e3a8a'; fCtx.lineWidth = 2.4;
      fCtx.beginPath(); fCtx.arc(cx, cy, rPx, 0, Math.PI * 2); fCtx.stroke();
      const nStacks = Math.min(6, Math.max(3, Math.round(rPx / 15 * aggIntensity)));
      for (let k = 0; k < nStacks; k++) {
        const ang = (k / nStacks) * Math.PI * 2 + (d.fiberAngle || 0);
        const rr = rPx * 0.45;
        drawShadedHelix(fCtx, cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, 22, 10, ang, isRos ? '#be123c' : '#1d4ed8', '#93c5fd', '#1e3a8a');
      }
      fCtx.restore();
    });

    if (isRos) {
      fCtx.save();
      fCtx.strokeStyle = '#7c3aed'; fCtx.lineWidth = 3.8;
      fCtx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const px = 28 + i * 32, py = 74 + (i % 2 ? 9 : -9);
        if (i === 0) fCtx.moveTo(px, py); else fCtx.lineTo(px, py);
      }
      fCtx.stroke();
      fCtx.restore();
      drawPillBadge(fCtx, `ROS polyP ${ox.polypPct}% · Hsp33 ${ox.holdasePct}%`, 10, 10, { font: '700 16px monospace', fg: '#e9d5ff', height: 30 });
    } else {
      drawPillBadge(fCtx, `Normoxia · 100% ATP · ${slices.length} z-drops`, 10, 10, { font: '700 16px monospace', fg: '#bbf7d0', height: 30 });
    }
    drawScanlineAndScale(fCtx, FW, FH, -1, sim.physWidthUm, `Mogk z-Cut · ATP=${ox.atpPct}% · SG=${ox.sgPct}%`, '#16a34a');

    // Pane 3: Crisp FRAP Kymograph
    renderCrispKymograph(sim, panes, ui);

    // Pane 4: Honors Signed Delta / N&B Border & Contour OR renders Mogk Right Proteostasis Organelles synced with slices
    const aCtx = panes.aged.getContext('2d');
    const AW = panes.aged.width, AH = panes.aged.height;
    const handledSpecial = renderPane4FieldOverlay(aCtx, AW, AH, sim, slices, baseMap, ui, 'Proteostasis Δ');
    if (handledSpecial) {
      const pullForce = sim.thermo.pullingForcePN || 15;
      if (slices[0]) {
        const cx = (slices[0].d.x + 1) * 0.5 * AW, cy = (1 - slices[0].d.y) * 0.5 * AH;
        drawHsp70Clamp5Nro(aCtx, Math.max(85, Math.min(AW - 85, cx)), Math.max(55, Math.min(AH - 85, cy)), pullForce);
      }
      return;
    }

    renderFieldHiRes(panes.aged, sim.sliceAged, N, N, baseMap, false);
    aCtx.fillStyle = 'rgba(7, 24, 30, 0.72)';
    aCtx.fillRect(0, 0, AW, AH);

    // Draw horizontal dashed scanline BEFORE quadrant badges so scanline never cuts across label typography
    const yScanPx = Math.round(ui.scanRatio * AH);
    aCtx.save();
    aCtx.strokeStyle = '#4ade80';
    aCtx.lineWidth = 2.4;
    aCtx.setLineDash([10, 7]);
    aCtx.beginPath(); aCtx.moveTo(0, yScanPx); aCtx.lineTo(AW, yScanPx); aCtx.stroke();
    aCtx.setLineDash([]);
    aCtx.restore();

    // Quadrant 1 (Top-Left): Primary Inclusion (>= 2 um) + 5NRO Hsp70 Disaggregase Clamp cleanly spaced above midline
    const hub = slices[0];
    const incX = hub ? Math.max(114, Math.min(202, (hub.d.x + 1) * 0.5 * AW)) : 128;
    const incY = hub ? Math.max(106, Math.min(124, (1 - hub.d.y) * 0.5 * AH)) : 114;
    aCtx.save();
    aCtx.strokeStyle = 'rgba(147, 197, 253, 0.45)';
    aCtx.lineWidth = 1.6;
    for (let rIdx = -1; rIdx <= 1; rIdx++) {
      aCtx.beginPath(); aCtx.moveTo(incX - 18, incY + rIdx * 7); aCtx.lineTo(incX + 18, incY + rIdx * 7); aCtx.stroke();
    }
    aCtx.restore();
    for (let s = 0; s < 12; s++) {
      const ang = (s / 12) * Math.PI * 2;
      drawShadedHelix(aCtx, incX + Math.cos(ang) * 24, incY + Math.sin(ang) * 24, 26, 9.5, ang, '#1d4ed8', '#93c5fd', '#1e3a8a');
    }
    drawPillBadge(aCtx, 'Inclusion ≥2 μm', incX, Math.max(8, incY - 70), { align: 'center', font: '700 14.5px monospace', fg: '#e0f2fe', height: 24 });
    drawHsp70Clamp5Nro(aCtx, incX, incY + 52, sim.thermo.pullingForcePN || 15);

    // Quadrant 2 (Top-Right): Exopher budding (>= 4 um) with dense engulfed inclusion fibers & mitochondria cargo
    const exGrad = aCtx.createRadialGradient(388, 108, 10, 388, 108, 62);
    exGrad.addColorStop(0, 'rgba(34, 197, 94, 0.28)'); exGrad.addColorStop(1, 'rgba(22, 163, 74, 0.08)');
    aCtx.fillStyle = exGrad; aCtx.strokeStyle = '#4ade80'; aCtx.lineWidth = 6;
    aCtx.beginPath(); aCtx.arc(388, 108, 52, -Math.PI * 0.72, Math.PI * 0.76); aCtx.stroke(); aCtx.fill();
    for (let k = 0; k < 6; k++) {
      drawShadedHelix(aCtx, 369 + (k % 3) * 18, 92 + Math.floor(k / 3) * 24, 11, 18, k * 0.5, k % 2 ? '#1d4ed8' : '#d97706', '#f8fafc', '#0f172a');
    }
    drawPillBadge(aCtx, 'Exopher ≥4 μm', 388, 178, { align: 'center', font: '700 14.5px monospace', fg: '#bbf7d0', height: 24 });

    // Quadrant 4 (Bottom-Right): Double-membrane Autophagosome (engulfed aggregate cargo) + V-ATPase Lysosome fusion
    aCtx.strokeStyle = '#22c55e'; aCtx.lineWidth = 3.6;
    aCtx.fillStyle = 'rgba(22, 163, 74, 0.24)';
    aCtx.beginPath(); aCtx.arc(324, 326, 44, 0, Math.PI * 2); aCtx.fill(); aCtx.stroke();
    aCtx.strokeStyle = '#86efac'; aCtx.lineWidth = 1.6;
    aCtx.beginPath(); aCtx.arc(324, 326, 36, 0, Math.PI * 2); aCtx.stroke();
    drawShadedHelix(aCtx, 314, 318, 18, 8, 0.4, '#1d4ed8', '#93c5fd', '#1e3a8a');
    drawShadedHelix(aCtx, 333, 333, 18, 8, -0.5, '#0369a1', '#bae6fd', '#0c4a6e');
    aCtx.fillStyle = '#fef08a';
    for (let lc = 0; lc < 6; lc++) {
      const a = (lc / 6) * Math.PI * 2;
      aCtx.beginPath(); aCtx.arc(324 + Math.cos(a) * 40, 326 + Math.sin(a) * 40, 3.0, 0, Math.PI * 2); aCtx.fill();
    }
    aCtx.strokeStyle = '#f8fafc'; aCtx.lineWidth = 2.0;
    aCtx.beginPath(); aCtx.moveTo(370, 326); aCtx.lineTo(383, 326); aCtx.stroke();
    aCtx.fillStyle = 'rgba(225, 29, 72, 0.28)'; aCtx.strokeStyle = '#fb7185'; aCtx.lineWidth = 3;
    aCtx.beginPath(); aCtx.arc(420, 326, 34, 0, Math.PI * 2); aCtx.fill(); aCtx.stroke();
    aCtx.fillStyle = '#fda4af';
    for (let p = 0; p < 5; p++) {
      aCtx.beginPath(); aCtx.arc(406 + (p % 2) * 21, 313 + Math.floor(p / 2) * 14, 6.0, 0.35, Math.PI * 1.82); aCtx.fill();
    }
    drawPillBadge(aCtx, 'Autophagy + V-ATPase', 372, 384, { align: 'center', font: '700 14.5px monospace', fg: '#dcfce7', height: 24 });

    // Quadrant 3 (Bottom-Left): 26S / 20S+i20S Proteasome
    drawProteasome26S(aCtx, 128, 330, isRos, isRos ? '20S/i20S (ROS)' : '26S Proteasome');
    drawScanlineAndScale(aCtx, AW, AH, -1, sim.physWidthUm, `20S=${ox.p20sPct}% · 26S=${ox.p26sPct}%`, '#4ade80');
  }

  // Layer 4: Sequence-Encoded AA Stickers (R-Y / F-Y / E-K) & Core-Shell Phase Layering (Feric / Pappu / Wang)
  function drawSequenceLayeringMode(sim, panes, ui, slices) {
    const N = sim.cfg.gridSize || 64;
    const baseMap = resolveCmap(ui.cmap);
    const zVal = sim.cfg.z !== undefined ? sim.cfg.z : (sim.cfg.zSlice || 0);
    const rng = seededRng((sim.cfg.seed || 42) + 313 + Math.round((zVal + 2) * 80));

    // Pane 2: Fresh Field + Amino-Acid Sticker-Spacer Polypeptide Networks & Cation-Pi Bridges
    renderFieldHiRes(panes.fresh, sim.sliceFresh, N, N, baseMap, false);
    const fCtx = panes.fresh.getContext('2d');
    const FW = panes.fresh.width, FH = panes.fresh.height;
    fCtx.fillStyle = 'rgba(7, 22, 28, 0.44)';
    fCtx.fillRect(0, 0, FW, FH);
    if (sim.thermo.phaseSeparated) {
      drawIsoContours(fCtx, FW, FH, sim.sliceFresh, N, 0.50, 'rgba(250, 204, 21, 0.88)', 2.0);
    }

    const drawStickerChain = (ctx, cx, cy, span, angle, condensed) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.strokeStyle = condensed ? 'rgba(203, 213, 225, 0.82)' : 'rgba(148, 163, 184, 0.65)';
      ctx.lineWidth = condensed ? 2.2 : 1.7;
      ctx.beginPath();
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const px = -span + (i / 10) * span * 2;
        const py = Math.sin(i * (condensed ? 1.55 : 0.85)) * span * (condensed ? 0.34 : 0.18);
        pts.push([px, py]);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      const resColors = ['#38bdf8', '#facc15', '#38bdf8', '#fb7185', '#facc15', '#34d399', '#facc15', '#fb7185', '#38bdf8', '#facc15', '#a78bfa'];
      pts.forEach(([px, py], idx) => {
        const isSticker = idx % 2 === 0;
        ctx.fillStyle = isSticker ? resColors[idx % resColors.length] : '#cbd5e1';
        ctx.beginPath();
        ctx.arc(px, py, isSticker ? 3.6 : 2.1, 0, Math.PI * 2);
        ctx.fill();
      });
      if (condensed) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[4][0], pts[4][1]);
        ctx.moveTo(pts[2][0], pts[2][1]); ctx.lineTo(pts[6][0], pts[6][1]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    };

    for (let i = 0; i < 6; i++) {
      for (let t = 0; t < 12; t++) {
        const u = -0.84 + rng() * 1.68, v = -0.74 + rng() * 1.50;
        if (isOutsideSlices(u, v, slices, 0.08)) {
          drawStickerChain(fCtx, (u + 1) * 0.5 * FW, (1 - v) * 0.5 * FH, 18, rng() * Math.PI, false);
          break;
        }
      }
    }
    slices.forEach(({ d, rSlice }, idx) => {
      const rPx = rSlice * 0.5 * FW;
      const cx = (d.x + 1) * 0.5 * FW, cy = (1 - d.y) * 0.5 * FH;
      fCtx.save();
      fCtx.strokeStyle = '#38bdf8'; fCtx.lineWidth = 2.0;
      fCtx.beginPath(); fCtx.arc(cx, cy, rPx, 0, Math.PI * 2); fCtx.stroke();
      fCtx.restore();
      const nCh = Math.min(6, Math.max(2, Math.round(rPx / 16)));
      for (let m = 0; m < nCh; m++) {
        const ang = (m / nCh) * Math.PI * 2 + idx * 0.6;
        const rr = rPx * 0.38 * (0.2 + 0.75 * rng());
        drawStickerChain(fCtx, cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, Math.min(18, rPx * 0.42), ang, true);
      }
    });
    drawPillBadge(fCtx, 'AA: Arg(+) · Tyr(π) · Asp(−) · Gly/Ser', 10, 10, { font: '700 15px monospace', fg: '#fde68a', height: 28 });
    drawScanlineAndScale(fCtx, FW, FH, ui.scanRatio, sim.physWidthUm, `Stickers z-Cut · ${slices.length} drops`, '#38bdf8');

    // Pane 3: Crisp FRAP Kymograph
    renderCrispKymograph(sim, panes, ui);

    // Pane 4: Honors Signed Delta / N&B Border OR draws Multiphase Core-Shell Phase Layering (Feric / Pappu)
    const aCtx = panes.aged.getContext('2d');
    const AW = panes.aged.width, AH = panes.aged.height;
    if (renderPane4FieldOverlay(aCtx, AW, AH, sim, slices, baseMap, ui, 'AA Layer Δ')) return;

    renderFieldHiRes(panes.aged, sim.sliceAged, N, N, baseMap, false);
    aCtx.fillStyle = 'rgba(7, 20, 26, 0.56)';
    aCtx.fillRect(0, 0, AW, AH);
    const yScanPx = Math.round(ui.scanRatio * AH);
    aCtx.save();
    aCtx.strokeStyle = '#f5c451'; aCtx.lineWidth = 2.2; aCtx.setLineDash([10, 7]);
    aCtx.beginPath(); aCtx.moveTo(0, yScanPx); aCtx.lineTo(AW, yScanPx); aCtx.stroke();
    aCtx.setLineDash([]);
    aCtx.restore();

    if (sim.thermo.phaseSeparated && slices.length > 0) {
      slices.forEach(({ d, rSlice }, idx) => {
        const rPx = rSlice * 0.5 * AW;
        const cx = (d.x + 1) * 0.5 * AW, cy = (1 - d.y) * 0.5 * AH;
        const shellGrad = aCtx.createRadialGradient(cx, cy, rPx * 0.45, cx, cy, rPx);
        shellGrad.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
        shellGrad.addColorStop(1, 'rgba(14, 116, 144, 0.16)');
        aCtx.fillStyle = shellGrad;
        aCtx.strokeStyle = '#38bdf8'; aCtx.lineWidth = 2.4;
        aCtx.beginPath(); aCtx.arc(cx, cy, rPx, 0, Math.PI * 2); aCtx.fill(); aCtx.stroke();

        const coreR = Math.max(6, rPx * 0.52);
        const coreGrad = aCtx.createRadialGradient(cx - coreR * 0.25, cy - coreR * 0.25, 2, cx, cy, coreR);
        coreGrad.addColorStop(0, sim.thermo.thsSignal > 0.25 ? '#fda4af' : '#fef08a');
        coreGrad.addColorStop(1, sim.thermo.thsSignal > 0.25 ? '#be123c' : '#d97706');
        aCtx.fillStyle = coreGrad;
        aCtx.strokeStyle = '#fde047'; aCtx.lineWidth = 2.0;
        aCtx.beginPath(); aCtx.arc(cx, cy, coreR, 0, Math.PI * 2); aCtx.fill(); aCtx.stroke();

        aCtx.fillStyle = '#34d399';
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2 + idx;
          aCtx.beginPath();
          aCtx.arc(cx + Math.cos(ang) * rPx * 0.76, cy + Math.sin(ang) * rPx * 0.76, 3.4, 0, Math.PI * 2);
          aCtx.fill();
        }
      });
    } else {
      drawPillBadge(aCtx, 'Sub-critical 1-Phase Bath (No Core–Shell)', AW * 0.5, AH * 0.34, { align: 'center', font: '700 15.5px sans-serif', fg: '#f8fafc' });
    }
    drawPillBadge(aCtx, 'Core (γ_core>γ_shell) · Shell (S_B>0) · Client Kₚ', 10, 10, { font: '700 14.5px monospace', fg: '#bae6fd', height: 28 });
    drawScanlineAndScale(aCtx, AW, AH, -1, sim.physWidthUm, `Core–Shell Wetting · Imm ${(sim.thermo.fracImmobile * 100).toFixed(0)}%`, '#f5c451');
  }

  function syncDomHeaders(mode, pane4Mode, sim) {
    if (typeof document === 'undefined') return;
    const fTag = document.getElementById('fresh-tag');
    if (fTag) {
      fTag.textContent = mode === 'hydration' ? '512 px · Hydr.'
        : (mode === 'proteostasis' ? '512 px · Mogk'
          : (mode === 'sequence' ? '512 px · Seq' : '512 px · PDE'));
    }
    const p4Title = document.getElementById('pane4-head-title');
    if (p4Title) {
      p4Title.textContent = pane4Mode === 'diff'
        ? '4 · Signed Δ (Aged − Fresh)'
        : (pane4Mode === 'boundary' ? '4 · N&B Border Ring'
          : (mode === 'hydration' ? '4 · Coacervates & Bulk H₂O'
            : (mode === 'proteostasis' ? '4 · Clearance Organelles'
              : (mode === 'sequence' ? '4 · Core–Shell Phase Layering' : '4 · Aged / Perturbed Slice'))));
    }
    const p4Tag = document.getElementById('pane4-tag');
    if (p4Tag && sim) {
      p4Tag.textContent = pane4Mode === 'boundary' ? `Peak ${sim.thermo.nbBorder.toFixed(2)}×` : (pane4Mode === 'diff' ? 'Signed Δ' : `t = ${sim.cfg.ageH.toFixed(1)} h`);
    }
  }

  function renderAll(explicitSim, explicitOpts) {
    const sim = explicitSim || (typeof LlpsEngine !== 'undefined' ? LlpsEngine._lastSim : null);
    if (!sim || typeof document === 'undefined') return;
    const o = explicitOpts || {};
    const panes = {
      vol: document.getElementById('volume'),
      fresh: document.getElementById('fresh-slice'),
      kymo: document.getElementById('kymograph'),
      aged: document.getElementById('aged-slice'),
    };
    if (!panes.fresh || !panes.kymo || !panes.aged) return;

    const cmap = o.cmap || document.getElementById('colormap')?.value || 'viridis';
    const mode = document.getElementById('slice-visual-mode')?.value || 'confocal';
    const activeP4 = document.querySelector('[data-pane4-mode][aria-pressed="true"]');
    const pane4Mode = o.pane4Mode || (activeP4 ? activeP4.dataset.pane4Mode : 'aged');
    const scanEl = document.getElementById('scanline');
    const N = sim.cfg.gridSize || 64;
    const scanRatio = scanEl ? (Number(scanEl.value) + 0.5) / N : 0.5;
    const hoverTimeSec = o.hoverTimeSec !== undefined
      ? o.hoverTimeSec
      : (panes.kymo.dataset?.hoverTimeSec !== undefined ? Number(panes.kymo.dataset.hoverTimeSec) : -1);
    const ui = { cmap, mode, pane4Mode, scanRatio, hoverTimeSec };
    const slices = getIntersectedSlices(sim);

    syncDomHeaders(mode, pane4Mode, sim);

    if (panes.vol) {
      render3DStage(panes.vol, sim, {
        yaw: o.yaw,
        pitch: o.pitch,
        cmap,
        layerMode: mode,
        pane4Mode,
        scanRatio,
        cbMode: o.cbMode !== undefined ? o.cbMode : panes.vol.dataset.cbMode === '1',
        showHighlight: o.showHighlight !== undefined ? o.showHighlight : panes.vol.dataset.showHighlight !== '0',
      });
    }

    if (mode === 'hydration') {
      drawHydrationMolecularMode(sim, panes, ui, slices);
    } else if (mode === 'proteostasis') {
      drawProteostasisMode(sim, panes, ui, slices);
    } else if (mode === 'sequence') {
      drawSequenceLayeringMode(sim, panes, ui, slices);
    } else {
      drawConfocalMode(sim, panes, ui, slices);
    }
  }

  function bindUi() {
    if (typeof document === 'undefined') return;
    ['slice-visual-mode', 'redox-state', 'colormap'].forEach(id => {
      const el = document.getElementById(id);
      if (el && !el.dataset.hiresBound) {
        el.dataset.hiresBound = '1';
        el.addEventListener('change', () => {
          if (id === 'redox-state') {
            document.getElementById('seed')?.dispatchEvent(new Event('input', { bubbles: true }));
          }
          renderAll();
        });
      }
    });
    document.querySelectorAll('[data-pane4-mode]').forEach(btn => {
      if (!btn.dataset.hiresBound) {
        btn.dataset.hiresBound = '1';
        btn.addEventListener('click', () => queueMicrotask(() => renderAll()));
      }
    });
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', () => { bindUi(); renderAll(); });
    bindUi();
  }
  return { renderAll, bindUi, renderFieldHiRes, render3DStage, renderCrispKymograph, getIntersectedSlices };
})();

if (typeof globalThis !== 'undefined') globalThis.LlpsSliceRenderer = LlpsSliceRenderer;
if (typeof module !== 'undefined' && module.exports) module.exports = LlpsSliceRenderer;
