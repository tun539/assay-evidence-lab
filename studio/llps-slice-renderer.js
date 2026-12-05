'use strict';

/**
 * LlpsSliceRenderer: HiDPI 512x512 Bicubic PDE + Molecular Hydration + Spatial Proteostasis Cross-Section Engine
 * Reproduces:
 *   1. Confocal Cahn-Hilliard spinodal/nucleation & RICS/N&B boundary fluorescence (512x512 bicubic upsampled)
 *   2. Ribeiro et al. (2019) Fig 5 & Fig 6 molecular hydration shell release, crowding bath & heterotypic RNA bridging
 *   3. Mogk, Bukau & Kampinga (2018) Fig 1 + Reichmann (2018) Fig 1-3 + Kityk (2018, 5NRO) spatial proteostasis cascade
 */
const LlpsSliceRenderer = (() => {
  const CMAPS = {
    viridis: [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]],
    cryo: [[6, 20, 28], [13, 66, 92], [29, 146, 179], [108, 224, 232], [240, 253, 255]],
    magma: [[10, 6, 28], [89, 22, 110], [187, 55, 84], [249, 142, 9], [252, 253, 191]],
    gray: [[10, 14, 18], [64, 72, 80], [134, 142, 150], [202, 210, 218], [248, 250, 252]],
    diff: [[33, 102, 172], [103, 169, 207], [22, 34, 42], [239, 138, 98], [214, 47, 39]],
    okabe: [[7, 25, 36], [0, 114, 178], [86, 180, 233], [240, 228, 66], [230, 159, 0]],
  };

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

  let _offCanvas = null;

  function renderFieldHiRes(canvas, field, rows, cols, cmapName, symmetric) {
    if (!canvas || !field || !field.length) return;
    const W = canvas.width || 512;
    const H = canvas.height || 512;
    const ctx = canvas.getContext('2d');
    const stops = CMAPS[cmapName] || CMAPS.viridis;

    // Build 256-entry RGB lookup table for sub-millisecond inner loop
    const lut = new Uint8ClampedArray(256 * 3);
    for (let k = 0; k < 256; k++) {
      const [r, g, b] = lutColor(stops, k / 255);
      lut[k * 3] = r; lut[k * 3 + 1] = g; lut[k * 3 + 2] = b;
    }

    // Fast 256x256 bicubic field eval scaled cleanly onto W x H for razor sharpness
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

    // Reuse offscreen canvas across slider/animation frames to avoid GC churn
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
    // Dashed FRAP scanline y0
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

    // Crisp auto-measured 2.0 um calibration badge (never clips text)
    const label = labelText || `2.0 μm · FOV ${fovUm}×${fovUm} μm`;
    ctx.font = '700 12px monospace';
    const textW = ctx.measureText(label).width;
    const barPx = Math.round((2.0 / Math.max(2, fovUm || 8)) * W);
    const pillW = Math.min(W - 20, Math.max(barPx + 20, textW + 24));
    ctx.fillStyle = 'rgba(5, 16, 21, 0.80)';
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
        const v0 = field[r * N + c];
        const vr = field[r * N + c + 1];
        const vd = field[(r + 1) * N + c];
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

  function drawConfocalMode(sim, panes, ui) {
    const N = sim.cfg.gridSize || 64;
    const cb = document.body.classList.contains('cb-mode');
    const baseMap = cb && ui.cmap === 'viridis' ? 'okabe' : ui.cmap;

    // Pane 2: Fresh Cahn-Hilliard cross section + capillary neck contours + FRAP laser spot
    renderFieldHiRes(panes.fresh, sim.sliceFresh, N, N, baseMap, false);
    const fCtx = panes.fresh.getContext('2d');
    const FW = panes.fresh.width, FH = panes.fresh.height;
    if (sim.thermo.phaseSeparated) {
      drawIsoContours(fCtx, FW, FH, sim.sliceFresh, N, 0.52, 'rgba(245, 196, 81, 0.85)', 1.7);
      // Draw optical FRAP bleach circle intersecting scanline y0
      const y0Px = ui.scanRatio * FH;
      fCtx.save();
      fCtx.strokeStyle = 'rgba(92, 225, 230, 0.72)';
      fCtx.lineWidth = 1.6;
      fCtx.setLineDash([4, 4]);
      fCtx.beginPath();
      fCtx.arc(FW * 0.5, y0Px, FW * 0.14, 0, Math.PI * 2);
      fCtx.stroke();
      fCtx.restore();
    }
    drawScanlineAndScale(fCtx, FW, FH, ui.scanRatio, sim.physWidthUm, `2.0 μm · [Cdense]=${Math.round(sim.thermo.cdenseUM)} μM`);

    // Pane 3: Crisp upsampled FRAP Kymograph + laser axis overlays
    renderFieldHiRes(panes.kymo, sim.kymo, N, sim.kymoCols, baseMap, false);
    const kCtx = panes.kymo.getContext('2d');
    const KW = panes.kymo.width, KH = panes.kymo.height;
    kCtx.save();
    kCtx.strokeStyle = 'rgba(255,255,255,0.28)';
    kCtx.lineWidth = 1;
    kCtx.setLineDash([4, 4]);
    [0.14, 0.86].forEach(r => {
      kCtx.beginPath(); kCtx.moveTo(0, r * KH); kCtx.lineTo(KW, r * KH); kCtx.stroke();
    });
    kCtx.setLineDash([]);
    kCtx.fillStyle = 'rgba(5, 16, 21, 0.72)';
    kCtx.fillRect(10, KH - 30, 175, 20);
    kCtx.fillStyle = '#e7f5f2';
    kCtx.font = '700 11.5px monospace';
    kCtx.fillText(`Bleach τ½=${sim.thermo.tHalfS.toFixed(1)}s · Imm=${(sim.thermo.fracImmobile * 100).toFixed(1)}%`, 16, KH - 16);
    kCtx.restore();

    // Pane 4: Aged / Diff / N&B Boundary Variance
    const isDiff = ui.pane4Mode === 'diff';
    const isBound = ui.pane4Mode === 'boundary';
    const arr4 = isDiff ? sim.sliceDelta : (isBound ? sim.sliceBoundaryVar : sim.sliceAged);
    const map4 = isDiff ? 'diff' : (isBound ? 'magma' : baseMap);
    renderFieldHiRes(panes.aged, arr4, N, N, map4, isDiff);
    const aCtx = panes.aged.getContext('2d');
    const AW = panes.aged.width, AH = panes.aged.height;
    if (isBound && sim.thermo.phaseSeparated) {
      drawIsoContours(aCtx, AW, AH, sim.sliceBoundaryVar, N, 0.45, '#fde68a', 2.0);
    } else if (!isDiff && sim.thermo.pullingForcePN > 0 && sim.thermo.phaseSeparated) {
      // Draw subtle Hsp70/chaperone entropic pulling glyphs around dense aged droplets
      aCtx.save();
      aCtx.strokeStyle = '#38bdf8';
      aCtx.lineWidth = 2;
      const zValC = sim.cfg.z !== undefined ? sim.cfg.z : (sim.cfg.zSlice || 0);
      sim.droplets.slice(0, 5).forEach(d => {
        const dz = zValC - d.z;
        if (Math.abs(dz) >= d.r) return;
        const rPx = Math.sqrt(d.r * d.r - dz * dz) * AW * 0.5;
        const cx = (d.x + 1) * 0.5 * AW, cy = (1 - d.y) * 0.5 * AH;
        aCtx.beginPath();
        aCtx.arc(cx, cy, rPx + 7, 0, Math.PI * 1.4);
        aCtx.stroke();
      });
      aCtx.restore();
    }
    const p4Tag = isDiff ? 'Signed Δ (Aged − Fresh)' : (isBound ? `N&B=${sim.thermo.nbBorder.toFixed(2)} · D=${sim.thermo.ricsBorder.toFixed(2)}` : `Age ${sim.cfg.ageH.toFixed(1)} h · ThS ${(sim.thermo.thsSignal * 100).toFixed(0)}%`);
    drawScanlineAndScale(aCtx, AW, AH, ui.scanRatio, sim.physWidthUm, p4Tag, '#5ce1e6');
  }

  function drawWaterCluster(ctx, x, y, r, alpha, bound) {
    ctx.save();
    ctx.globalAlpha = alpha;
    // Oxygen bead
    ctx.fillStyle = bound ? '#ef4444' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // Two hydrogens giving unmistakable molecular water look
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(x - r * 0.72, y - r * 0.55, r * 0.48, 0, Math.PI * 2);
    ctx.arc(x + r * 0.72, y - r * 0.55, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawIdpRibbon(ctx, cx, cy, scale, angle, unfolded, color, withWaterShell) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    // Compact folded/sticky core vs extended IDR ribbon
    ctx.strokeStyle = color || '#8b5e34';
    ctx.lineWidth = unfolded ? 2.8 : 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const loops = unfolded ? 7 : 4;
    for (let i = 0; i <= 24; i++) {
      const t = (i / 24) * Math.PI * loops;
      const rad = scale * (unfolded ? (0.45 + 0.55 * (i / 24)) : (0.52 + 0.24 * Math.sin(t * 2)));
      const px = Math.cos(t) * rad * (unfolded ? 1.35 : 0.85);
      const py = Math.sin(t * 0.85) * rad * 0.72;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Sticker aromatic core node
    ctx.fillStyle = unfolded ? '#f59e0b' : '#4c1d95';
    ctx.beginPath();
    ctx.arc(0, 0, scale * (unfolded ? 0.24 : 0.36), 0, Math.PI * 2);
    ctx.fill();

    // Ordered hydration ring around monomer (Ribeiro Fig 5a/b)
    if (withWaterShell) {
      const nW = unfolded ? 12 : 9;
      for (let i = 0; i < nW; i++) {
        const a = (i / nW) * Math.PI * 2;
        const rx = Math.cos(a) * scale * (unfolded ? 1.25 : 0.95);
        const ry = Math.sin(a) * scale * (unfolded ? 0.98 : 0.85);
        drawWaterCluster(ctx, rx, ry, 2.7, 0.92, true);
      }
    }
    ctx.restore();
  }

  function drawRnaHelix(ctx, cx, cy, len, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const x = -len * 0.5 + (i / 20) * len;
      const y = Math.sin((i / 20) * Math.PI * 3) * 8;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const x = -len * 0.5 + (i / 20) * len;
      const y = -Math.sin((i / 20) * Math.PI * 3) * 7;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawHydrationMolecularMode(sim, panes, ui) {
    const rng = seededRng((sim.cfg.seed || 42) + Math.round((sim.cfg.ageH || 1) * 10));
    const isHeatUnfold = (sim.cfg.tempC || 22) >= 35 || sim.spec.id === 'DDX4_NTERM';
    const hasRna = sim.spec.id !== 'TAU_MTBR' && (sim.spec.id.includes('FUS') || sim.spec.id.includes('TDP') || sim.spec.id.includes('HNRNP') || sim.spec.id.includes('MED1') || sim.spec.id.includes('DDX4') || sim.reichmannState.sgPct > 20);

    // Pane 2: Crowded Dilute Bath with Ordered Surface Hydration H2O (Ribeiro Fig 5a left / Fig 6 left)
    const fCtx = panes.fresh.getContext('2d');
    const FW = panes.fresh.width, FH = panes.fresh.height;
    fCtx.clearRect(0, 0, FW, FH);
    const bgGrad = fCtx.createRadialGradient(FW * 0.5, FH * 0.5, 20, FW * 0.5, FH * 0.5, FW * 0.72);
    bgGrad.addColorStop(0, '#f4f8fb');
    bgGrad.addColorStop(1, '#dce7ef');
    fCtx.fillStyle = bgGrad;
    fCtx.fillRect(0, 0, FW, FH);

    // Grey macromolecular crowders (Ribeiro Fig 5 background)
    const crowderCount = Math.round(18 + (sim.cfg.pegPct || 10) * 3.8);
    for (let i = 0; i < crowderCount; i++) {
      fCtx.fillStyle = i % 2 === 0 ? 'rgba(148, 163, 184, 0.36)' : 'rgba(100, 116, 139, 0.28)';
      fCtx.beginPath();
      fCtx.arc(28 + rng() * (FW - 56), 34 + rng() * (FH - 80), 12 + rng() * 18, 0, Math.PI * 2);
      fCtx.fill();
    }
    // Dispersed hydrated IDPs / partially unfolded monomers
    const nMon = 11;
    for (let i = 0; i < nMon; i++) {
      const mx = 62 + rng() * (FW - 124), my = 66 + rng() * (FH - 132);
      drawIdpRibbon(fCtx, mx, my, 21 + rng() * 6, rng() * Math.PI * 2, isHeatUnfold, isHeatUnfold ? '#b91c1c' : '#581c87', true);
    }
    if (hasRna) {
      drawRnaHelix(fCtx, FW * 0.28, FH * 0.52, 68, -0.4);
      drawRnaHelix(fCtx, FW * 0.74, FH * 0.44, 62, 0.65);
    }
    const waterVolPct = Number(sim.thermo.waterVolPct ?? sim.thermo.hydration?.water_vol_pct ?? sim.spec?.water_vol_pct ?? 70).toFixed(0);
    drawScanlineAndScale(fCtx, FW, FH, ui.scanRatio, sim.physWidthUm, `Dilute Solute · Bound Hydration Ring (${waterVolPct}% cell H₂O)`, '#0284c7');

    // Pane 3: Crisp FRAP recovery kymograph synced to physical trace
    renderFieldHiRes(panes.kymo, sim.kymo, sim.cfg.gridSize || 64, sim.kymoCols, ui.cmap, false);

    // Pane 4: LLPS Condensed Coacervate Droplets Liberating Bulk H2O + RNA Scaffolds (Ribeiro Fig 5a/b right)
    const aCtx = panes.aged.getContext('2d');
    const AW = panes.aged.width, AH = panes.aged.height;
    aCtx.clearRect(0, 0, AW, AH);
    aCtx.fillStyle = '#eef6f9';
    aCtx.fillRect(0, 0, AW, AH);

    for (let i = 0; i < Math.round(crowderCount * 0.8); i++) {
      aCtx.fillStyle = 'rgba(148, 163, 184, 0.30)';
      aCtx.beginPath();
      aCtx.arc(24 + rng() * (AW - 48), 28 + rng() * (AH - 72), 11 + rng() * 15, 0, Math.PI * 2);
      aCtx.fill();
    }

    const zVal = sim.cfg.z !== undefined ? sim.cfg.z : (sim.cfg.zSlice || 0);
    const sliceDrops = sim.droplets.filter(d => Math.abs(zVal - d.z) < d.r).slice(0, 6);
    if (sim.thermo.phaseSeparated && sliceDrops.length > 0) {
      sliceDrops.forEach((d, idx) => {
        const dz = zVal - d.z;
        const rPx = Math.max(38, Math.sqrt(d.r * d.r - dz * dz) * AW * 0.45);
        const cx = (d.x + 1) * 0.5 * AW, cy = (1 - d.y) * 0.5 * AH;
        const dg = aCtx.createRadialGradient(cx, cy, rPx * 0.1, cx, cy, rPx);
        dg.addColorStop(0, 'rgba(124, 58, 237, 0.25)');
        dg.addColorStop(0.82, 'rgba(88, 28, 135, 0.16)');
        dg.addColorStop(1, 'rgba(217, 119, 6, 0.36)');
        aCtx.fillStyle = dg;
        aCtx.beginPath(); aCtx.arc(cx, cy, rPx, 0, Math.PI * 2); aCtx.fill();
        aCtx.strokeStyle = 'rgba(180, 83, 9, 0.65)'; aCtx.lineWidth = 1.8; aCtx.stroke();

        const innerCount = Math.min(8, Math.max(3, Math.round(rPx / 12)));
        for (let m = 0; m < innerCount; m++) {
          const ang = (m / innerCount) * Math.PI * 2 + idx;
          const dist = rPx * 0.42 * rng();
          drawIdpRibbon(aCtx, cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, 15, ang, false, '#4c1d95', false);
        }
        if (hasRna) drawRnaHelix(aCtx, cx, cy, rPx * 1.1, idx * 0.9);
      });
    } else {
      aCtx.fillStyle = '#0f172a';
      aCtx.font = '700 13px sans-serif';
      aCtx.fillText('Sub-critical homogeneous phase (ΔG_demix > 0)', 62, AH * 0.48);
    }

    // Liberated bulk H2O molecules released into cytoplasm (Delta S_H2O > 0)
    const freeWaterCount = sim.thermo.phaseSeparated ? 64 : 18;
    for (let w = 0; w < freeWaterCount; w++) {
      drawWaterCluster(aCtx, 20 + rng() * (AW - 40), 22 + rng() * (AH - 68), 3.1, 0.88, false);
    }
    const tdsVal = Number(sim.thermo.minusTdSH2OKj ?? sim.thermo.hydration?.minus_TdS_kJ ?? -2.21).toFixed(2);
    drawScanlineAndScale(aCtx, AW, AH, ui.scanRatio, sim.physWidthUm, `LLPS Released Bulk H₂O (-TΔS=${tdsVal} kJ/mol)`, '#15803d');
  }

  function drawProteasomeBarrel(ctx, x, y, rosActive, label) {
    ctx.save();
    ctx.translate(x, y);
    // 20S catalytic core rings
    const colors = rosActive ? ['#ea580c', '#c2410c', '#c2410c', '#ea580c'] : ['#db2777', '#0d9488', '#0d9488', '#db2777'];
    [-12, -4, 4, 12].forEach((dy, i) => {
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.ellipse(0, dy, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.8; ctx.stroke();
    });
    if (!rosActive) {
      // 19S regulatory cap attached on 26S proteasome during Normoxia
      ctx.fillStyle = '#0284c7';
      ctx.beginPath(); ctx.ellipse(0, -21, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 10.5px monospace';
    ctx.fillText(label, -26, 29);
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

    // Pane 2: Mogk (2018) Fig 1 Left Zones -> Ribosome -> Intermediates (nm) -> Aggregates (20-200 nm)
    const fCtx = panes.fresh.getContext('2d');
    const FW = panes.fresh.width, FH = panes.fresh.height;
    fCtx.clearRect(0, 0, FW, FH);

    const colW = FW / 3;
    const colsMeta = [
      { bg: '#dce8df', title: 'Synthesis / Fold', sub: '1-10 nm' },
      { bg: '#e5e7eb', title: 'Un/Misfolded', sub: 'nm Interm.' },
      { bg: '#d1d5db', title: 'Aggregates', sub: '20-200 nm' },
    ];
    colsMeta.forEach((cm, i) => {
      fCtx.fillStyle = cm.bg;
      fCtx.fillRect(i * colW + 4, 8, colW - 8, FH - 54);
      fCtx.fillStyle = '#0f2922';
      fCtx.font = '700 11.5px sans-serif';
      fCtx.fillText(cm.title, i * colW + 12, 26);
      fCtx.font = '600 10px monospace';
      fCtx.fillStyle = '#475569';
      fCtx.fillText(cm.sub, i * colW + 12, 40);
    });

    // Ribosome + nascent -> folded
    fCtx.fillStyle = '#b45309';
    fCtx.beginPath(); fCtx.ellipse(46, 86, 18, 12, 0, 0, Math.PI * 2); fCtx.fill();
    fCtx.beginPath(); fCtx.ellipse(46, 101, 22, 13, 0, 0, Math.PI * 2); fCtx.fill();
    drawIdpRibbon(fCtx, 82, 108, 16, 0.3, true, '#334155', false);
    fCtx.fillStyle = '#1f2937'; fCtx.font = '700 10px sans-serif';
    fCtx.fillText('Ribosome', 22, 126);
    drawIdpRibbon(fCtx, 84, 340, 22, 0.8, false, '#475569', false);
    fCtx.fillText('Native fold', 56, 382);

    // Intermediates column: cleaved blue helices, misfolded, unfolded
    for (let r = 0; r < 3; r++) {
      fCtx.fillStyle = '#1e40af';
      fCtx.fillRect(colW + 28 + r * 14, 72 + r * 4, 9, 34);
    }
    drawIdpRibbon(fCtx, colW + 84, 210, 22, 0.2, true, '#c2410c', false);
    drawIdpRibbon(fCtx, colW + 82, 330, 20, -0.5, true, '#b45309', false);

    // Aggregates 20-200 nm column: Amyloids w/ vs w/o disordered surface + disordered + ROS polyP/Hsp33
    for (let k = 0; k < 5; k++) {
      fCtx.fillStyle = '#1d4ed8';
      fCtx.fillRect(colW * 2 + 24 + k * 21, 78, 15, 42);
    }
    for (let k = 0; k < 14; k++) {
      fCtx.fillStyle = k % 2 ? '#b45309' : '#334155';
      fCtx.beginPath();
      fCtx.arc(colW * 2 + 38 + rng() * 88, 290 + rng() * 76, 5 + rng() * 4, 0, Math.PI * 2);
      fCtx.fill();
    }
    if (isRos) {
      // Reichmann (2018) ROS response: Hsp33/Get3 + polyP chain shielding unfolding intermediates
      fCtx.strokeStyle = '#7c3aed';
      fCtx.lineWidth = 3;
      fCtx.beginPath();
      for (let i = 0; i < 8; i++) {
        const px = colW + 18 + i * 24, py = 152 + (i % 2 ? 8 : -8);
        if (i === 0) fCtx.moveTo(px, py); else fCtx.lineTo(px, py);
      }
      fCtx.stroke();
      fCtx.fillStyle = '#5b21b6'; fCtx.font = '700 10.5px monospace';
      fCtx.fillText(`ROS polyP ${ox.polypPct}% · Hsp33 ${ox.holdasePct}%`, colW + 14, 144);
    }
    drawScanlineAndScale(fCtx, FW, FH, ui.scanRatio, sim.physWidthUm, `Mogk Stage 1-2 · ATP=${ox.atpPct}% · SG=${ox.sgPct}%`, '#16a34a');

    // Pane 3: Crisp FRAP kymograph
    renderFieldHiRes(panes.kymo, sim.kymo, sim.cfg.gridSize || 64, sim.kymoCols, ui.cmap, false);

    // Pane 4: Mogk Fig 1 Right -> Inclusions (>= 2 um), Hsp70(5NRO)+DnaJ Disaggregation, Autophagy (0.5-1 um), Exophers (>= 4 um), 26S/20S
    const aCtx = panes.aged.getContext('2d');
    const AW = panes.aged.width, AH = panes.aged.height;
    aCtx.clearRect(0, 0, AW, AH);
    const darkCell = aCtx.createLinearGradient(0, 0, AW, AH);
    darkCell.addColorStop(0, '#0c232b');
    darkCell.addColorStop(1, '#102e35');
    aCtx.fillStyle = darkCell;
    aCtx.fillRect(0, 0, AW, AH);

    // Inclusion >= 2 um (Top Left) + Sequestrosome (Bottom Left)
    aCtx.save();
    for (let s = 0; s < 14; s++) {
      const ang = (s / 14) * Math.PI * 2;
      aCtx.save();
      aCtx.translate(125, 130);
      aCtx.rotate(ang);
      aCtx.fillStyle = s % 2 ? '#1e40af' : '#3b82f6';
      aCtx.fillRect(10, -6, 36, 12);
      aCtx.restore();
    }
    aCtx.fillStyle = '#e0f2fe'; aCtx.font = '700 11px sans-serif';
    aCtx.fillText('Inclusion (>= 2 um)', 72, 66);

    // Hsp70 (5NRO) + DNAJB1 + Hsp110 pulling arms when chaperone selected
    const pullForce = sim.thermo.pullingForcePN || 0;
    if (pullForce > 0) {
      aCtx.strokeStyle = '#38bdf8'; aCtx.lineWidth = 2.6;
      aCtx.beginPath(); aCtx.arc(125, 130, 56, 0.2, Math.PI * 1.5); aCtx.stroke();
      aCtx.fillStyle = '#7dd3fc'; aCtx.font = '700 11px monospace';
      aCtx.fillText(`5NRO Hsp70+JD ${pullForce} pN pull`, 58, 206);
    }

    // Exopher extrusion (>= 4 um) top-right
    aCtx.strokeStyle = '#4ade80'; aCtx.lineWidth = 10;
    aCtx.beginPath(); aCtx.arc(385, 118, 66, -Math.PI * 0.72, Math.PI * 0.75); aCtx.stroke();
    aCtx.fillStyle = 'rgba(74, 222, 128, 0.14)'; aCtx.fill();
    for (let k = 0; k < 6; k++) {
      aCtx.fillStyle = k % 2 ? '#1d4ed8' : '#d97706';
      aCtx.fillRect(354 + (k % 3) * 18, 92 + Math.floor(k / 3) * 26, 12, 22);
    }
    aCtx.fillStyle = '#bbf7d0'; aCtx.font = '700 11px sans-serif';
    aCtx.fillText('Exophers (>= 4 um)', 326, 208);

    // Autophagosome (0.5-1 um) + Acidic V-ATPase Lysosome fusion bottom-right (Shemesh + Mogk)
    aCtx.strokeStyle = '#166534'; aCtx.lineWidth = 4;
    aCtx.beginPath(); aCtx.arc(335, 345, 58, 0, Math.PI * 2); aCtx.stroke();
    aCtx.fillStyle = 'rgba(34, 197, 94, 0.18)'; aCtx.fill();
    aCtx.beginPath(); aCtx.arc(412, 345, 38, 0, Math.PI * 2); aCtx.stroke();
    aCtx.fillStyle = 'rgba(244, 63, 94, 0.22)'; aCtx.fill();
    // Protease pac-man icons inside acidic V-ATPase lysosome
    aCtx.fillStyle = '#fb7185';
    for (let p = 0; p < 5; p++) {
      aCtx.beginPath();
      aCtx.arc(398 + (p % 2) * 24, 326 + Math.floor(p / 2) * 18, 6, 0.4, Math.PI * 1.85);
      aCtx.fill();
    }
    aCtx.fillStyle = '#dcfce7'; aCtx.fillText('Autophagy (0.5-1 um)', 282, 422);

    // Bottom Strip: Disaggregation -> 26S / 20S / i20S proteasome degradation
    drawProteasomeBarrel(aCtx, 130, 355, isRos, isRos ? '20S / i20S ROS' : '26S Proteasome');
    aCtx.strokeStyle = '#94a3b8'; aCtx.lineWidth = 1.8;
    aCtx.beginPath(); aCtx.moveTo(125, 222); aCtx.lineTo(125, 310); aCtx.stroke();
    aCtx.fillStyle = '#e2e8f0'; aCtx.font = '700 10.5px sans-serif';
    aCtx.fillText('Disaggregation -> Clear', 44, 294);
    aCtx.restore();

    drawScanlineAndScale(aCtx, AW, AH, ui.scanRatio, sim.physWidthUm, `Clearance · 20S=${ox.p20sPct}% · 26S=${ox.p26sPct}%`, '#4ade80');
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
