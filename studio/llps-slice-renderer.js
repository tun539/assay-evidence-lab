'use strict';

/**
 * LlpsSliceRenderer: Frontier-Grade 512px Bicubic PDE + Shaded Molecular Hydration + Ultrastructural Proteostasis Cross-Section Engine
 * Reproduces at publication sharpness:
 *   1. Confocal Cahn-Hilliard spinodal/coalescing condensate slices + 1D Reaction-Diffusion FRAP Kymograph (512x512 bicubic)
 *   2. Ribeiro et al. (2019) Fig 5a/b & Fig 6 shaded macromolecular crowders, helical/IDR conformation switching, tetrahedral hydration H2O release & RNA double-helices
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

    if (!_offCanvas) _offCanvas = document.createElement('canvas');
    if (_offCanvas.width !== fw || _offCanvas.height !== fh) {
      _offCanvas.width = fw; _offCanvas.height = fh;
    }
    const octx = _offCanvas.getContext('2d');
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
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(0, yPx);
    ctx.lineTo(W, yPx);
    ctx.stroke();
    ctx.setLineDash([]);

    const label = labelText || `2.0 μm · FOV ${fovUm}×${fovUm} μm`;
    ctx.font = '700 12px monospace';
    const textW = ctx.measureText(label).width;
    const barPx = Math.round((2.0 / Math.max(2, fovUm || 8)) * W);
    const pillW = Math.min(W - 20, Math.max(barPx + 22, textW + 24));
    ctx.fillStyle = 'rgba(5, 16, 21, 0.84)';
    ctx.fillRect(10, H - 40, pillW, 28);
    ctx.fillStyle = '#f1f8f5';
    ctx.fillRect(18, H - 18, Math.min(barPx, pillW - 16), 3);
    ctx.fillText(label, 18, H - 24, pillW - 14);
    ctx.restore();
  }

  function drawIsoContours(ctx, W, H, field, N, threshold, color, lineWidth) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth || 1.6;
    const sx = W / N, sy = H / N;
    ctx.beginPath();
    for (let r = 0; r < N - 1; r++) {
      for (let c = 0; c < N - 1; c++) {
        const v0 = field[r * N + c], vr = field[r * N + c + 1], vd = field[(r + 1) * N + c];
        if ((v0 < threshold) !== (vr < threshold)) {
          const t = (threshold - v0) / (vr - v0 || 1e-9);
          ctx.moveTo((c + t) * sx, (r + 0.5) * sy - 1.5);
          ctx.lineTo((c + t) * sx, (r + 0.5) * sy + 1.5);
        }
        if ((v0 < threshold) !== (vd < threshold)) {
          const t = (threshold - v0) / (vd - v0 || 1e-9);
          ctx.moveTo((c + 0.5) * sx - 1.5, (r + t) * sy);
          ctx.lineTo((c + 0.5) * sx + 1.5, (r + t) * sy);
        }
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  function renderCrispKymograph(sim, panes, ui) {
    const N = sim.cfg.gridSize || 64;
    const cb = document.body.classList.contains('cb-mode');
    const baseMap = cb && ui.cmap === 'viridis' ? 'okabe' : ui.cmap;
    renderFieldHiRes(panes.kymo, sim.kymo, N, sim.kymoCols, baseMap, false);
    const kCtx = panes.kymo.getContext('2d');
    const KW = panes.kymo.width, KH = panes.kymo.height;
    kCtx.save();
    // Optical laser bleach zone boundaries & time markers
    kCtx.strokeStyle = 'rgba(245, 196, 81, 0.55)';
    kCtx.lineWidth = 1.4;
    kCtx.setLineDash([5, 4]);
    [0.14, 0.86].forEach(r => {
      kCtx.beginPath(); kCtx.moveTo(0, r * KH); kCtx.lineTo(KW, r * KH); kCtx.stroke();
    });
    kCtx.strokeStyle = 'rgba(255,255,255,0.22)';
    kCtx.lineWidth = 1;
    [0.25, 0.5, 0.75].forEach(tx => {
      kCtx.beginPath(); kCtx.moveTo(tx * KW, 0); kCtx.lineTo(tx * KW, KH - 36); kCtx.stroke();
    });
    kCtx.setLineDash([]);
    kCtx.fillStyle = 'rgba(5, 16, 21, 0.84)';
    kCtx.fillRect(10, KH - 34, 248, 24);
    kCtx.fillStyle = '#e7f5f2';
    kCtx.font = '700 11.5px monospace';
    kCtx.fillText(`PDE FRAP τ½=${sim.thermo.tHalfS.toFixed(1)}s · Imm=${(sim.thermo.fracImmobile * 100).toFixed(1)}% · 0→320s`, 16, KH - 18, 236);
    kCtx.restore();
  }

  function drawConfocalMode(sim, panes, ui) {
    const N = sim.cfg.gridSize || 64;
    const cb = document.body.classList.contains('cb-mode');
    const baseMap = cb && ui.cmap === 'viridis' ? 'okabe' : ui.cmap;
    const zVal = sim.cfg.z !== undefined ? sim.cfg.z : (sim.cfg.zSlice || 0);

    // Pane 2: Fresh Cahn-Hilliard cross section + capillary neck contours + FRAP laser spot
    renderFieldHiRes(panes.fresh, sim.sliceFresh, N, N, baseMap, false);
    const fCtx = panes.fresh.getContext('2d');
    const FW = panes.fresh.width, FH = panes.fresh.height;
    if (sim.thermo.phaseSeparated) {
      drawIsoContours(fCtx, FW, FH, sim.sliceFresh, N, 0.50, 'rgba(245, 196, 81, 0.88)', 1.8);
      const y0Px = ui.scanRatio * FH;
      fCtx.save();
      fCtx.strokeStyle = 'rgba(92, 225, 230, 0.82)';
      fCtx.lineWidth = 1.8;
      fCtx.setLineDash([4, 4]);
      fCtx.beginPath(); fCtx.arc(FW * 0.5, y0Px, FW * 0.14, 0, Math.PI * 2); fCtx.stroke();
      fCtx.restore();
    }
    drawScanlineAndScale(fCtx, FW, FH, ui.scanRatio, sim.physWidthUm, `2.0 μm · [Cdense]=${Math.round(sim.thermo.cdenseUM)} μM`);

    // Pane 3: Crisp 1D Reaction-Diffusion FRAP Kymograph
    renderCrispKymograph(sim, panes, ui);

    // Pane 4: Aged / Diff / N&B Boundary Variance + Cross-beta starburst needles
    const isDiff = ui.pane4Mode === 'diff';
    const isBound = ui.pane4Mode === 'boundary';
    const arr4 = isDiff ? sim.sliceDelta : (isBound ? sim.sliceBoundaryVar : sim.sliceAged);
    const map4 = isDiff ? 'diff' : (isBound ? 'magma' : baseMap);
    renderFieldHiRes(panes.aged, arr4, N, N, map4, isDiff);
    const aCtx = panes.aged.getContext('2d');
    const AW = panes.aged.width, AH = panes.aged.height;
    if (isBound && sim.thermo.phaseSeparated) {
      drawIsoContours(aCtx, AW, AH, sim.sliceBoundaryVar, N, 0.44, '#fde68a', 2.0);
    } else if (!isDiff && sim.thermo.phaseSeparated) {
      // Render sharp fibril needles when aged + cross-beta high OR Hsp70 rings when rescuing
      if (sim.thermo.thsSignal > 0.25 && sim.cfg.ageH >= 2.5 && sim.thermo.pullingForcePN < 10) {
        aCtx.save();
        aCtx.strokeStyle = 'rgba(251, 113, 133, 0.78)';
        aCtx.lineWidth = 1.6;
        sim.droplets.slice(0, 5).forEach(d => {
          const dz = zVal - d.z;
          if (Math.abs(dz) >= d.r) return;
          const rPx = Math.sqrt(d.r * d.r - dz * dz) * AW * 0.5;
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
        aCtx.lineWidth = 2.2;
        sim.droplets.slice(0, 5).forEach(d => {
          const dz = zVal - d.z;
          if (Math.abs(dz) >= d.r) return;
          const rPx = Math.sqrt(d.r * d.r - dz * dz) * AW * 0.5;
          const cx = (d.x + 1) * 0.5 * AW, cy = (1 - d.y) * 0.5 * AH;
          aCtx.beginPath(); aCtx.arc(cx, cy, rPx + 7, 0, Math.PI * 1.45); aCtx.stroke();
        });
        aCtx.restore();
      }
    }
    const p4Tag = isDiff ? 'Signed Δ (Aged − Fresh)' : (isBound ? `N&B=${sim.thermo.nbBorder.toFixed(2)} · D=${sim.thermo.ricsBorder.toFixed(2)}` : `Age ${sim.cfg.ageH.toFixed(1)} h · ThS ${(sim.thermo.thsSignal * 100).toFixed(0)}%`);
    drawScanlineAndScale(aCtx, AW, AH, ui.scanRatio, sim.physWidthUm, p4Tag, '#5ce1e6');
  }

  // Shaded 3D Cylinder / Alpha-Helix Segment (Publication Molecular Sprite)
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
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.lineWidth = 1;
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

    // Flexible disordered loop tails
    ctx.strokeStyle = unfolded ? '#b91c1c' : '#581c87';
    ctx.lineWidth = 2.0;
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

    // Paired 3D shaded alpha-helical folded subdomains (Ribeiro Fig 5 / Fig 6 Pab1 architecture)
    drawShadedHelix(ctx, -scale * 0.25, -scale * 0.15, scale * 0.72, scale * 0.34, 0.35, unfolded ? '#d97706' : '#6d28d9', unfolded ? '#fde68a' : '#ddd6fe', unfolded ? '#92400e' : '#3b0764');
    drawShadedHelix(ctx, scale * 0.22, scale * 0.18, scale * 0.68, scale * 0.32, -0.45, unfolded ? '#b91c1c' : '#4338ca', unfolded ? '#fecaca' : '#c7d2fe', unfolded ? '#7f1d1d' : '#1e1b4b');

    if (withWaterShell) {
      // Ordered tetrahedral surface hydration ring (ΔS < 0 shell)
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.38)';
      ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.ellipse(0, 0, scale * 1.48, scale * 1.05, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      const nW = unfolded ? 13 : 9;
      for (let i = 0; i < nW; i++) {
        const a = (i / nW) * Math.PI * 2;
        drawWaterCluster(ctx, Math.cos(a) * scale * 1.48, Math.sin(a) * scale * 1.05, 2.8, 0.94, true);
      }
    }
    ctx.restore();
  }

  function drawRnaHelix(ctx, cx, cy, len, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    // Base-pair rungs
    ctx.strokeStyle = 'rgba(22, 163, 74, 0.55)';
    ctx.lineWidth = 1.4;
    for (let i = 1; i < 12; i++) {
      const x = -len * 0.5 + (i / 12) * len;
      const y = Math.sin((i / 12) * Math.PI * 3) * 8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, -y); ctx.stroke();
    }
    // Dual phosphate backbones
    ['#15803d', '#4ade80'].forEach((col, s) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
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

  function drawHydrationMolecularMode(sim, panes, ui) {
    const rng = seededRng((sim.cfg.seed || 42) + Math.round((sim.cfg.ageH || 1) * 10));
    const isHeatUnfold = (sim.cfg.tempC || 22) >= 35 || sim.spec.id === 'DDX4_NTERM';
    const hasRna = sim.spec.id !== 'TAU_MTBR' && (sim.spec.id.includes('FUS') || sim.spec.id.includes('TDP') || sim.spec.id.includes('HNRNP') || sim.spec.id.includes('MED1') || sim.spec.id.includes('DDX4') || sim.reichmannState.sgPct > 20);
    const zVal = sim.cfg.z !== undefined ? sim.cfg.z : (sim.cfg.zSlice || 0);

    // Pane 2: Crowded Dilute Solute Bath (Ribeiro Fig 5a/b Left & Fig 6 Thermal Partial Unfolding)
    const fCtx = panes.fresh.getContext('2d');
    const FW = panes.fresh.width, FH = panes.fresh.height;
    fCtx.clearRect(0, 0, FW, FH);
    const bgGrad = fCtx.createRadialGradient(FW * 0.5, FH * 0.5, 25, FW * 0.5, FH * 0.5, FW * 0.72);
    bgGrad.addColorStop(0, '#f8fbfd');
    bgGrad.addColorStop(1, '#dce6ef');
    fCtx.fillStyle = bgGrad;
    fCtx.fillRect(0, 0, FW, FH);

    // Translucent soft-lit macromolecular crowders
    const crowderCount = Math.round(22 + (sim.cfg.pegPct || 10) * 3.5);
    for (let i = 0; i < crowderCount; i++) {
      const cx = 24 + rng() * (FW - 48), cy = 28 + rng() * (FH - 74), rad = 14 + rng() * 20;
      const cg = fCtx.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, 2, cx, cy, rad);
      cg.addColorStop(0, 'rgba(203, 213, 225, 0.65)');
      cg.addColorStop(1, 'rgba(100, 116, 139, 0.30)');
      fCtx.fillStyle = cg;
      fCtx.beginPath(); fCtx.arc(cx, cy, rad, 0, Math.PI * 2); fCtx.fill();
    }
    for (let i = 0; i < 10; i++) {
      drawGlobularAndIdpComplex(fCtx, 66 + rng() * (FW - 132), 66 + rng() * (FH - 134), 19 + rng() * 5, rng() * Math.PI * 2, isHeatUnfold, true);
    }
    if (hasRna) {
      drawRnaHelix(fCtx, FW * 0.28, FH * 0.52, 72, -0.4);
      drawRnaHelix(fCtx, FW * 0.74, FH * 0.44, 68, 0.65);
    }
    const waterVolPct = Number(sim.thermo.waterVolPct ?? sim.thermo.hydration?.water_vol_pct ?? sim.spec?.water_vol_pct ?? 70).toFixed(0);
    drawScanlineAndScale(fCtx, FW, FH, ui.scanRatio, sim.physWidthUm, `Dilute Solute · Bound Hydration Shells (${waterVolPct}% cell H₂O)`, '#0284c7');

    // Pane 3: Crisp 1D Reaction-Diffusion FRAP Kymograph
    renderCrispKymograph(sim, panes, ui);

    // Pane 4: LLPS Condensed Coacervates + Liberated Bulk H2O + RNA Scaffolds
    const aCtx = panes.aged.getContext('2d');
    const AW = panes.aged.width, AH = panes.aged.height;
    aCtx.clearRect(0, 0, AW, AH);
    aCtx.fillStyle = '#eff7fb';
    aCtx.fillRect(0, 0, AW, AH);

    for (let i = 0; i < Math.round(crowderCount * 0.75); i++) {
      const cx = 24 + rng() * (AW - 48), cy = 28 + rng() * (AH - 72), rad = 12 + rng() * 17;
      const cg = aCtx.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, 2, cx, cy, rad);
      cg.addColorStop(0, 'rgba(203, 213, 225, 0.55)');
      cg.addColorStop(1, 'rgba(100, 116, 139, 0.24)');
      aCtx.fillStyle = cg;
      aCtx.beginPath(); aCtx.arc(cx, cy, rad, 0, Math.PI * 2); aCtx.fill();
    }

    const sliceDrops = sim.droplets.filter(d => Math.abs(zVal - d.z) < d.r).slice(0, 6);
    if (sim.thermo.phaseSeparated && sliceDrops.length > 0) {
      sliceDrops.forEach((d, idx) => {
        const dz = zVal - d.z;
        const rPx = Math.max(40, Math.sqrt(d.r * d.r - dz * dz) * AW * 0.45);
        const cx = (d.x + 1) * 0.5 * AW, cy = (1 - d.y) * 0.5 * AH;
        const dg = aCtx.createRadialGradient(cx, cy, rPx * 0.12, cx, cy, rPx);
        dg.addColorStop(0, 'rgba(109, 40, 217, 0.28)');
        dg.addColorStop(0.84, 'rgba(88, 28, 135, 0.16)');
        dg.addColorStop(1, 'rgba(217, 119, 6, 0.42)');
        aCtx.fillStyle = dg;
        aCtx.beginPath(); aCtx.arc(cx, cy, rPx, 0, Math.PI * 2); aCtx.fill();
        aCtx.strokeStyle = 'rgba(180, 83, 9, 0.75)'; aCtx.lineWidth = 2; aCtx.stroke();

        const innerCount = Math.min(7, Math.max(3, Math.round(rPx / 14)));
        for (let m = 0; m < innerCount; m++) {
          const ang = (m / innerCount) * Math.PI * 2 + idx;
          const dist = rPx * 0.40 * rng();
          drawGlobularAndIdpComplex(aCtx, cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, 14, ang, isHeatUnfold, false);
        }
        if (hasRna) drawRnaHelix(aCtx, cx, cy, rPx * 1.15, idx * 0.85);
      });
    } else {
      aCtx.fillStyle = '#0f172a'; aCtx.font = '700 13px sans-serif';
      aCtx.fillText('Sub-critical homogeneous phase (ΔG_demix > 0)', 62, AH * 0.48);
    }

    const freeWaterCount = sim.thermo.phaseSeparated ? 76 : 18;
    for (let w = 0; w < freeWaterCount; w++) {
      drawWaterCluster(aCtx, 20 + rng() * (AW - 40), 22 + rng() * (AH - 68), 3.1, 0.90, false);
    }
    const tdsVal = Number(sim.thermo.minusTdSH2OKj ?? sim.thermo.hydration?.minus_TdS_kJ ?? -2.21).toFixed(2);
    drawScanlineAndScale(aCtx, AW, AH, ui.scanRatio, sim.physWidthUm, `LLPS Released Bulk H₂O (-TΔS=${tdsVal} kJ/mol)`, '#15803d');
  }

  function drawProteasome26S(ctx, x, y, rosActive, label) {
    ctx.save();
    ctx.translate(x, y);
    // 7-ring cylindrical 20S core barrel (alpha7 - beta7 - beta7 - alpha7) with 3D metallic sheen
    const specs = rosActive
      ? [['#ea580c', '#fed7aa'], ['#c2410c', '#fdba74'], ['#c2410c', '#fdba74'], ['#ea580c', '#fed7aa']]
      : [['#be185d', '#fbcfe8'], ['#0f766e', '#99f6e4'], ['#0f766e', '#99f6e4'], ['#be185d', '#fbcfe8']];
    [-16, -5, 6, 17].forEach((dy, i) => {
      const g = ctx.createLinearGradient(-16, dy, 16, dy);
      g.addColorStop(0, specs[i][0]); g.addColorStop(0.42, specs[i][1]); g.addColorStop(1, specs[i][0]);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, dy, 16, 5.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 0.9; ctx.stroke();
    });
    if (!rosActive) {
      // 19S ATPase lid & base regulatory particle capping 20S during Normoxia
      const lg = ctx.createLinearGradient(-17, -28, 17, -28);
      lg.addColorStop(0, '#0369a1'); lg.addColorStop(0.5, '#7dd3fc'); lg.addColorStop(1, '#0369a1');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.roundRect(-16, -34, 32, 13, 6); ctx.fill();
    } else {
      // Cleaved peptide fragments exiting opened alpha-ring gate
      ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 1.6;
      [[-8, 30], [0, 34], [9, 29]].forEach(([px, py]) => {
        ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 4, py + 6, px - 2, py + 11); ctx.stroke();
      });
    }
    ctx.fillStyle = '#f8fafc'; ctx.font = '700 10.5px monospace'; ctx.textAlign = 'center';
    ctx.fillText(label, 0, 48);
    ctx.restore();
  }

  function drawHsp70Clamp5Nro(ctx, x, y, forcePN) {
    ctx.save();
    ctx.translate(x, y);
    // NBD bilobe (teal, PDB 5NRO) + SBDbeta + HPD J-domain cap (gold) + Entropic pulling vector
    drawShadedHelix(ctx, -10, -4, 18, 14, 0.1, '#0f766e', '#5eead4', '#134e4a');
    drawShadedHelix(ctx, 10, -2, 16, 12, -0.2, '#0284c7', '#7dd3fc', '#0c4a6e');
    drawShadedHelix(ctx, 0, 9, 14, 9, 0, '#d97706', '#fde68a', '#92400e');
    ctx.fillStyle = '#7dd3fc'; ctx.font = '700 10.5px monospace'; ctx.textAlign = 'center';
    ctx.fillText(`5NRO Hsp70+JD · ${forcePN} pN`, 0, 29);
    ctx.restore();
  }

  function drawProteostasisMode(sim, panes, ui) {
    const rng = seededRng((sim.cfg.seed || 42) + 99);
    const redoxVal = document.getElementById('redox-state')?.value || 'normoxia';
    const ox = redoxVal === 'severe_ros'
      ? { regime: 'Severe HOCl Oxidative Stress', atpPct: 50, polypPct: 40, p26sPct: 18, p20sPct: 82, holdasePct: 92, sgPct: 76 }
      : (redoxVal === 'mild_ros'
        ? { regime: 'Mild H2O2 Stress', atpPct: 74, polypPct: 18, p26sPct: 46, p20sPct: 54, holdasePct: 58, sgPct: 38 }
        : (sim.reichmannState || { regime: 'Physiological Normoxia', atpPct: 100, polypPct: 2, p26sPct: 78, p20sPct: 22, holdasePct: 8, sgPct: 4 }));
    const isRos = ox.polypPct >= 18;

    // Pane 2: Mogk (2018) Fig 1 Stage 1-2 Ultrastructural Cross-Section (Synthesis -> Intermediates -> 20-200 nm Aggregates)
    const fCtx = panes.fresh.getContext('2d');
    const FW = panes.fresh.width, FH = panes.fresh.height;
    fCtx.clearRect(0, 0, FW, FH);

    const colW = FW / 3;
    const colsMeta = [
      { top: '#dbe9e0', bot: '#c3dbc9', title: '1 · Ribosome / Fold', sub: '1–10 nm scale' },
      { top: '#eef2f6', bot: '#cbd5e1', title: '2 · Intermediates', sub: 'nm Cleaved/Misfold' },
      { top: '#e2e8f0', bot: '#94a3b8', title: '3 · Aggregates', sub: '20–200 nm Fibers' },
    ];
    colsMeta.forEach((cm, i) => {
      const cg = fCtx.createLinearGradient(0, 8, 0, FH - 48);
      cg.addColorStop(0, cm.top); cg.addColorStop(1, cm.bot);
      fCtx.fillStyle = cg;
      fCtx.beginPath(); fCtx.roundRect(i * colW + 4, 8, colW - 8, FH - 56, 8); fCtx.fill();
      fCtx.fillStyle = '#0f2922'; fCtx.font = '700 11.5px sans-serif'; fCtx.fillText(cm.title, i * colW + 12, 26);
      fCtx.font = '600 10px monospace'; fCtx.fillStyle = '#475569'; fCtx.fillText(cm.sub, i * colW + 12, 40);
    });

    // Col 1: Bilobed shaded 80S/70S ribosome + nascent loop + native ternary fold
    const rGrad = fCtx.createRadialGradient(48, 86, 3, 52, 92, 28);
    rGrad.addColorStop(0, '#fcd34d'); rGrad.addColorStop(1, '#92400e');
    fCtx.fillStyle = rGrad;
    fCtx.beginPath(); fCtx.ellipse(52, 86, 20, 12, 0, 0, Math.PI * 2); fCtx.fill();
    fCtx.beginPath(); fCtx.ellipse(52, 102, 25, 14, 0, 0, Math.PI * 2); fCtx.fill();
    drawGlobularAndIdpComplex(fCtx, 88, 224, 18, 0.3, false, false);
    drawShadedHelix(fCtx, 74, 345, 42, 16, 0.4, '#475569', '#cbd5e1', '#1e293b');
    drawShadedHelix(fCtx, 92, 355, 38, 16, -0.5, '#64748b', '#e2e8f0', '#334155');
    fCtx.fillStyle = '#0f172a'; fCtx.font = '700 10.5px sans-serif';
    fCtx.fillText('80S Ribosome', 18, 130); fCtx.fillText('Folding Interm.', 24, 260); fCtx.fillText('Native State', 46, 392);

    // Col 2: Cleaved helical fragments, misfolded oligomer & disordered unfolded polymer
    drawShadedHelix(fCtx, colW + 52, 86, 12, 36, 0.1, '#1d4ed8', '#93c5fd', '#1e3a8a');
    drawShadedHelix(fCtx, colW + 72, 90, 12, 36, -0.1, '#1d4ed8', '#93c5fd', '#1e3a8a');
    drawGlobularAndIdpComplex(fCtx, colW + 82, 212, 20, 0.25, true, false);
    drawGlobularAndIdpComplex(fCtx, colW + 80, 336, 19, -0.45, true, false);

    // Col 3: 20-200 nm Parallel cross-beta amyloid stacks & disordered clusters
    for (let k = 0; k < 5; k++) {
      drawShadedHelix(fCtx, colW * 2 + 26 + k * 21, 96, 15, 48, 0.04, '#1e40af', '#60a5fa', '#172554');
    }
    for (let k = 0; k < 5; k++) {
      drawShadedHelix(fCtx, colW * 2 + 26 + k * 21, 204, 14, 44, -0.05, '#0369a1', '#7dd3fc', '#0c4a6e');
    }
    for (let k = 0; k < 14; k++) {
      drawShadedHelix(fCtx, colW * 2 + 32 + rng() * 94, 294 + rng() * 82, 16, 10, rng() * Math.PI, '#c2410c', '#fdba74', '#7c2d12');
    }

    if (isRos) {
      // Reichmann polyP polymeric chain + Hsp33 holdase shielding intermediates
      fCtx.strokeStyle = '#7c3aed'; fCtx.lineWidth = 3.2;
      fCtx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const px = colW + 14 + i * 24, py = 148 + (i % 2 ? 7 : -7);
        if (i === 0) fCtx.moveTo(px, py); else fCtx.lineTo(px, py);
      }
      fCtx.stroke();
      fCtx.fillStyle = '#4c1d95'; fCtx.font = '700 10.5px monospace';
      fCtx.fillText(`ROS polyP ${ox.polypPct}% · Hsp33/Get3 ${ox.holdasePct}%`, colW + 12, 138);
    }
    drawScanlineAndScale(fCtx, FW, FH, ui.scanRatio, sim.physWidthUm, `Mogk Stage 1-3 · ATP=${ox.atpPct}% · SG=${ox.sgPct}%`, '#16a34a');

    // Pane 3: Crisp 1D Reaction-Diffusion FRAP Kymograph
    renderCrispKymograph(sim, panes, ui);

    // Pane 4: Mogk Fig 1 Right -> Inclusions (>= 2 um), Hsp70(5NRO), 26S/20S Proteasome, Autophagy (0.5-1 um) & Exophers (>= 4 um)
    const aCtx = panes.aged.getContext('2d');
    const AW = panes.aged.width, AH = panes.aged.height;
    aCtx.clearRect(0, 0, AW, AH);
    const darkCell = aCtx.createLinearGradient(0, 0, AW, AH);
    darkCell.addColorStop(0, '#071b22'); darkCell.addColorStop(1, '#0e2c36');
    aCtx.fillStyle = darkCell; aCtx.fillRect(0, 0, AW, AH);

    // Inclusion >= 2 um (shaded starburst beta-sheets)
    for (let s = 0; s < 12; s++) {
      const ang = (s / 12) * Math.PI * 2;
      drawShadedHelix(aCtx, 128 + Math.cos(ang) * 32, 126 + Math.sin(ang) * 32, 34, 12, ang, '#1d4ed8', '#93c5fd', '#1e3a8a');
    }
    aCtx.fillStyle = '#e0f2fe'; aCtx.font = '700 11px sans-serif';
    aCtx.fillText('Inclusion (≥ 2 μm · Cross-β)', 54, 60);

    // Hsp70 (PDB 5NRO) + DNAJB1 disaggregation motor
    const pullForce = sim.thermo.pullingForcePN || 15;
    drawHsp70Clamp5Nro(aCtx, 128, 206, pullForce);

    // Exopher membrane vesicle (>= 4 um) pinching off top right
    const exGrad = aCtx.createRadialGradient(384, 122, 10, 384, 122, 72);
    exGrad.addColorStop(0, 'rgba(34, 197, 94, 0.25)'); exGrad.addColorStop(1, 'rgba(22, 163, 74, 0.08)');
    aCtx.fillStyle = exGrad; aCtx.strokeStyle = '#4ade80'; aCtx.lineWidth = 8;
    aCtx.beginPath(); aCtx.arc(384, 122, 66, -Math.PI * 0.72, Math.PI * 0.76); aCtx.stroke(); aCtx.fill();
    for (let k = 0; k < 6; k++) {
      drawShadedHelix(aCtx, 360 + (k % 3) * 20, 102 + Math.floor(k / 3) * 28, 12, 22, k * 0.5, k % 2 ? '#1d4ed8' : '#d97706', '#f8fafc', '#0f172a');
    }
    aCtx.fillStyle = '#bbf7d0'; aCtx.fillText('Exopher Budding (≥ 4 μm)', 316, 208);

    // Double-Membrane Autophagosome (0.5-1 um) + Acidic V-ATPase Lysosome fusion bottom-right
    aCtx.strokeStyle = '#15803d'; aCtx.lineWidth = 4;
    aCtx.fillStyle = 'rgba(22, 163, 74, 0.22)';
    aCtx.beginPath(); aCtx.arc(328, 342, 54, 0, Math.PI * 2); aCtx.fill(); aCtx.stroke();
    aCtx.strokeStyle = '#86efac'; aCtx.lineWidth = 1.6;
    aCtx.beginPath(); aCtx.arc(328, 342, 47, 0, Math.PI * 2); aCtx.stroke();

    aCtx.fillStyle = 'rgba(225, 29, 72, 0.26)'; aCtx.strokeStyle = '#fb7185'; aCtx.lineWidth = 3;
    aCtx.beginPath(); aCtx.arc(410, 342, 38, 0, Math.PI * 2); aCtx.fill(); aCtx.stroke();
    aCtx.fillStyle = '#fda4af';
    for (let p = 0; p < 5; p++) {
      aCtx.beginPath(); aCtx.arc(394 + (p % 2) * 24, 326 + Math.floor(p / 2) * 16, 6.5, 0.35, Math.PI * 1.82); aCtx.fill();
    }
    aCtx.fillStyle = '#dcfce7'; aCtx.fillText('Autophagy (0.5–1 μm) + V-ATPase', 268, 418);

    // Bottom Left: 26S vs ROS-shifted 20S/i20S Proteasome Barrel
    drawProteasome26S(aCtx, 128, 342, isRos, isRos ? '20S / i20S (ROS Open)' : '26S Proteasome');
    aCtx.strokeStyle = '#64748b'; aCtx.lineWidth = 1.6;
    aCtx.beginPath(); aCtx.moveTo(128, 240); aCtx.lineTo(128, 300); aCtx.stroke();
    drawScanlineAndScale(aCtx, AW, AH, ui.scanRatio, sim.physWidthUm, `Clearance · 20S=${ox.p20sPct}% · 26S=${ox.p26sPct}%`, '#4ade80');
  }

  // Upgrade Pane 1 (#volume 520px) with 3D fibrillar internal inclusions & active mode badge
  function enhance3DVolume(sim, panes) {
    const vol = panes.vol;
    if (!vol || !sim.thermo.phaseSeparated) return;
    const ctx = vol.getContext('2d');
    const W = vol.width, H = vol.height;
    ctx.save();
    ctx.fillStyle = 'rgba(5, 16, 21, 0.78)';
    ctx.fillRect(W - 186, 12, 174, 24);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '700 10.5px monospace';
    const ox = sim.reichmannState;
    ctx.fillText(`ATP ${ox ? ox.atpPct : 100}% · ThS ${(sim.thermo.thsSignal * 100).toFixed(0)}% · z=${(sim.cfg.z || 0).toFixed(2)}`, W - 180, 28, 162);
    ctx.restore();
  }

  function renderAll(explicitSim) {
    const sim = explicitSim || (typeof LlpsEngine !== 'undefined' ? LlpsEngine._lastSim : null);
    if (!sim || typeof document === 'undefined') return;
    const panes = {
      vol: document.getElementById('volume'),
      fresh: document.getElementById('fresh-slice'),
      kymo: document.getElementById('kymograph'),
      aged: document.getElementById('aged-slice'),
    };
    if (!panes.fresh || !panes.kymo || !panes.aged) return;

    const cmap = document.getElementById('colormap')?.value || 'viridis';
    const mode = document.getElementById('slice-visual-mode')?.value || 'confocal';
    const activeP4 = document.querySelector('[data-pane4-mode][aria-pressed="true"]');
    const pane4Mode = activeP4 ? activeP4.dataset.pane4Mode : 'aged';
    const scanEl = document.getElementById('scanline');
    const N = sim.cfg.gridSize || 64;
    const scanRatio = scanEl ? (Number(scanEl.value) + 0.5) / N : 0.5;
    const ui = { cmap, mode, pane4Mode, scanRatio };

    const fTag = document.getElementById('fresh-tag');
    if (fTag) fTag.textContent = mode === 'hydration' ? '512 px · Hydr.' : (mode === 'proteostasis' ? '512 px · Mogk' : '512 px · PDE');
    if (mode === 'hydration') {
      drawHydrationMolecularMode(sim, panes, ui);
    } else if (mode === 'proteostasis') {
      drawProteostasisMode(sim, panes, ui);
    } else {
      drawConfocalMode(sim, panes, ui);
    }
    enhance3DVolume(sim, panes);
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
  return { renderAll, bindUi, renderFieldHiRes };
})();

if (typeof globalThis !== 'undefined') globalThis.LlpsSliceRenderer = LlpsSliceRenderer;
if (typeof module !== 'undefined' && module.exports) module.exports = LlpsSliceRenderer;
