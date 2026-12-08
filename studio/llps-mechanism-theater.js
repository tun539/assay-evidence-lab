/* Synchronized 4-pane dynamic Amino-Acid LLPS & Core-Shell Phase Layering Theater (matches llps.html visual depth). */
(function (root) {
  'use strict';

  var COLORMAPS = {
    viridis: {
      bg: '#081b22', panel: '#0b222b', border: 'rgba(130, 195, 200, 0.24)',
      aRgb: [56, 208, 174], bRgb: [251, 191, 36], fibRgb: [244, 63, 94], waterRgb: [96, 165, 250], text: '#e2f1f2'
    },
    magma: {
      bg: '#0f1019', panel: '#161724', border: 'rgba(244, 162, 97, 0.25)',
      aRgb: [249, 115, 22], bRgb: [236, 72, 153], fibRgb: [250, 204, 21], waterRgb: [56, 189, 248], text: '#f6ede8'
    },
    cryoice: {
      bg: '#071724', panel: '#0b1e2f', border: 'rgba(125, 211, 252, 0.24)',
      aRgb: [56, 189, 248], bRgb: [245, 158, 11], fibRgb: [248, 113, 113], waterRgb: [165, 243, 252], text: '#e8f5fb'
    },
    okabeito: {
      bg: '#0a191f', panel: '#0f242c', border: 'rgba(230, 159, 0, 0.30)',
      aRgb: [0, 158, 115], bRgb: [230, 159, 0], fibRgb: [213, 94, 0], waterRgb: [86, 180, 233], text: '#f2f7f8'
    }
  };

  function getPalette(mode, cbOn) {
    if (cbOn) return COLORMAPS.okabeito;
    return COLORMAPS[mode] || COLORMAPS.viridis;
  }

  function rgbaStr(rgb, a) {
    return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
  }

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function saveCtx(ctx) { if (ctx && typeof ctx.save === 'function') ctx.save(); }
  function restoreCtx(ctx) { if (ctx && typeof ctx.restore === 'function') ctx.restore(); }
  function setDash(ctx, arr) { if (ctx && typeof ctx.setLineDash === 'function') ctx.setLineDash(arr); }
  function strokeBox(ctx, x, y, w, h) {
    if (ctx && typeof ctx.strokeRect === 'function') {
      ctx.strokeRect(x, y, w, h);
    } else if (ctx && ctx.beginPath && ctx.moveTo && ctx.lineTo && ctx.stroke) {
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y);
      ctx.stroke();
    }
  }

  function fillPill(ctx, x, y, text, fg, bg) {
    saveCtx(ctx);
    ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    var tw = typeof ctx.measureText === 'function' ? ctx.measureText(text).width : text.length * 6.2;
    var pw = tw + 12;
    ctx.fillStyle = bg || 'rgba(4, 15, 20, 0.84)';
    ctx.fillRect(x, y, pw, 18);
    ctx.strokeStyle = 'rgba(148, 206, 210, 0.28)';
    ctx.lineWidth = 1;
    strokeBox(ctx, x + 0.5, y + 0.5, pw - 1, 17);
    ctx.fillStyle = fg || '#d7f3f0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 6, y + 9.5);
    restoreCtx(ctx);
  }

  function sampleBeads(seq, nBeads) {
    var s = seq || 'MASNDYTQGYGRK';
    var out = [];
    for (var i = 0; i < nBeads; i++) {
      var idx = Math.min(s.length - 1, Math.floor(i * s.length / nBeads));
      var aa = s[idx];
      var cls = 'spc';
      if ('YFW'.indexOf(aa) >= 0) cls = 'arom';
      else if ('RKH'.indexOf(aa) >= 0) cls = 'cat';
      else if ('DE'.indexOf(aa) >= 0) cls = 'ani';
      else if ('QNST'.indexOf(aa) >= 0) cls = 'pol';
      else if ('IVLMCA'.indexOf(aa) >= 0) cls = 'hyd';
      out.push({ aa: aa, idx1: idx + 1, cls: cls });
    }
    return out;
  }

  // Pane 1: Molecular Amino-Acid Chain Hydration, Sticker Percolation, Wetting & Extraction (#mechanism-canvas)
  var CONTACT_PAD = { l: 26, r: 10, t: 28, b: 22 };
  var _fieldBuf = null;

  function drawPane1Molecular(canvas, ctx, ens, st, animPhase, pal, opts) {
    var w = canvas.width || 680, h = canvas.height || 300;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle confocal background grid
    ctx.strokeStyle = 'rgba(120, 190, 195, 0.06)';
    ctx.lineWidth = 1;
    for (var gx = 32; gx < w; gx += 48) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
    for (var gy = 32; gy < h; gy += 48) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }

    var tau = st.tau;
    var stage = st.stage;
    var m1 = ens.models.stickers_spacers;
    var m4 = ens.models.ribeiro_hydration;
    var m5 = ens.models.feric_layering;
    var m6 = ens.models.proteostasis_aging;
    var mech = ens.chain_mechanics || {};
    var segs = Array.isArray(mech.segments) ? mech.segments : [];
    var isHet = Boolean(mech.is_heterotypic);

    // Right-side mesoscale Feric core-shell droplet evolution (cross-section)
    var dropX = w * 0.65, dropY = h * 0.53;
    var maxR = Math.min(w * 0.25, h * 0.37);
    var curR = maxR * clamp(0.28 + 0.72 * Math.pow(Math.max(0.05, tau), 0.45), 0.28, 1.0);
    var wetFactor = clamp((tau - 0.50) / 0.28, 0.0, 1.0);
    var ageFactor = clamp((tau - 0.76) / 0.24, 0.0, 1.0);
    var segCol = function (role, cls, fallback) {
      if (cls === 'aromatic') return '#fbbf24';
      if (cls === 'cationic') return '#22d3ee';
      if (cls === 'anionic') return '#fb7185';
      if (cls === 'polar') return '#c084fc';
      return role && role.indexOf('Core') >= 0 ? fallback : '#fde68a';
    };

    // Early nucleation clusters vs coalesced single core-shell
    if (tau < 0.46) {
      var nSeeds = 4;
      var pull = clamp((tau - 0.16) / 0.30, 0.0, 1.0);
      for (var si = 0; si < nSeeds; si++) {
        var angS = (si / nSeeds) * Math.PI * 2 + animPhase * 0.15;
        var radOrbit = (1.0 - pull) * maxR * 0.58;
        var sx = dropX + Math.cos(angS) * radOrbit + Math.sin(animPhase * 1.1 + si) * 3;
        var sy = dropY + Math.sin(angS) * radOrbit * 0.75 + Math.cos(animPhase * 0.9 + si) * 3;
        var sr = maxR * (0.14 + 0.22 * clamp(tau * 2.1, 0.1, 1.0));
        var gSeed = ctx.createRadialGradient(sx - sr * 0.25, sy - sr * 0.25, sr * 0.1, sx, sy, sr);
        gSeed.addColorStop(0, rgbaStr(pal.aRgb, 0.72));
        gSeed.addColorStop(1, rgbaStr(pal.aRgb, 0.08));
        ctx.fillStyle = gSeed;
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
        if (segs.length) {
          var sInf = segs[si % segs.length];
          ctx.fillStyle = segCol(sInf.role, sInf.dominantClass, '#5eead4');
          ctx.beginPath(); ctx.arc(sx, sy, 3.0, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else {
      var topo = m5.topology;
      var wobble = 1.0 + 0.02 * Math.sin(animPhase * 2.2);
      var rOuter = curR * wobble;
      var rInner = rOuter * 0.56;
      var isInv = topo.indexOf('Inverted') >= 0;
      var isJanus = topo.indexOf('Janus') >= 0;

      // Partner B Shell / Outer Halo
      if (topo.indexOf('Concentric') >= 0) {
        var gB = ctx.createRadialGradient(dropX, dropY, rInner * 0.85, dropX, dropY, rOuter);
        gB.addColorStop(0, rgbaStr(pal.bRgb, 0.22 * wetFactor));
        gB.addColorStop(0.65, rgbaStr(pal.bRgb, 0.45 * wetFactor + 0.16));
        gB.addColorStop(1, rgbaStr(pal.bRgb, 0.06));
        ctx.fillStyle = gB;
        ctx.beginPath(); ctx.arc(dropX, dropY, rOuter, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = rgbaStr(pal.bRgb, 0.75);
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Chain A Core inside B Shell
        var gA = ctx.createRadialGradient(dropX - rInner * 0.25, dropY - rInner * 0.25, 2, dropX, dropY, rInner * (1.0 - 0.12 * (1 - wetFactor)));
        gA.addColorStop(0, rgbaStr(pal.aRgb, 0.90));
        gA.addColorStop(1, rgbaStr(pal.aRgb, 0.28));
        ctx.fillStyle = gA;
        ctx.beginPath(); ctx.arc(dropX, dropY, rInner, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = rgbaStr(pal.aRgb, 0.90);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        fillPill(ctx, dropX - 30, dropY - 9, 'Core A', pal.text, 'rgba(6, 21, 26, 0.72)');
        if (wetFactor > 0.25) fillPill(ctx, dropX + rInner * 0.45, dropY - rOuter * 0.78, 'Shell B', '#fde68a', 'rgba(6, 21, 26, 0.72)');
      } else if (isInv) {
        var gAout = ctx.createRadialGradient(dropX, dropY, rInner * 0.85, dropX, dropY, rOuter);
        gAout.addColorStop(0, rgbaStr(pal.aRgb, 0.20));
        gAout.addColorStop(0.7, rgbaStr(pal.aRgb, 0.55));
        gAout.addColorStop(1, rgbaStr(pal.aRgb, 0.08));
        ctx.fillStyle = gAout;
        ctx.beginPath(); ctx.arc(dropX, dropY, rOuter, 0, Math.PI * 2); ctx.fill();

        var gBin = ctx.createRadialGradient(dropX, dropY, 2, dropX, dropY, rInner);
        gBin.addColorStop(0, rgbaStr(pal.bRgb, 0.90));
        gBin.addColorStop(1, rgbaStr(pal.bRgb, 0.30));
        ctx.fillStyle = gBin;
        ctx.beginPath(); ctx.arc(dropX, dropY, rInner, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = rgbaStr(pal.bRgb, 0.85); ctx.stroke();
      } else if (isJanus) {
        var sep = rOuter * 0.38 * wetFactor;
        var gJA = ctx.createRadialGradient(dropX - sep, dropY, 2, dropX - sep, dropY, rOuter * 0.72);
        gJA.addColorStop(0, rgbaStr(pal.aRgb, 0.85)); gJA.addColorStop(1, rgbaStr(pal.aRgb, 0.14));
        ctx.fillStyle = gJA; ctx.beginPath(); ctx.arc(dropX - sep, dropY, rOuter * 0.72, 0, Math.PI * 2); ctx.fill();
        var gJB = ctx.createRadialGradient(dropX + sep, dropY, 2, dropX + sep, dropY, rOuter * 0.72);
        gJB.addColorStop(0, rgbaStr(pal.bRgb, 0.85)); gJB.addColorStop(1, rgbaStr(pal.bRgb, 0.14));
        ctx.fillStyle = gJB; ctx.beginPath(); ctx.arc(dropX + sep, dropY, rOuter * 0.72, 0, Math.PI * 2); ctx.fill();
      } else {
        var gMix = ctx.createRadialGradient(dropX, dropY, 2, dropX, dropY, rOuter);
        gMix.addColorStop(0, rgbaStr(pal.aRgb, 0.75));
        gMix.addColorStop(0.55, rgbaStr(pal.bRgb, 0.45));
        gMix.addColorStop(1, rgbaStr(pal.aRgb, 0.08));
        ctx.fillStyle = gMix; ctx.beginPath(); ctx.arc(dropX, dropY, rOuter, 0, Math.PI * 2); ctx.fill();
      }

      // Segment-resolved intra-droplet polymer partitioning (Core vs Shell sticker blocks)
      var segPtsCore = [], segPtsShell = [];
      for (var sIdx = 0; sIdx < segs.length; sIdx++) {
        var sg = segs[sIdx];
        var sAng = (sIdx / Math.max(1, segs.length)) * Math.PI * 2 + animPhase * (sg.meanLayeringBias >= 0 ? 0.22 : -0.18);
        var inShellZone = isInv ? (sg.meanLayeringBias >= 0) : (sg.meanLayeringBias < -0.02);
        var sRad = isJanus
          ? (rOuter * 0.36)
          : (inShellZone ? (rInner + (rOuter - rInner) * 0.62) : (rInner * (0.42 + 0.32 * (sIdx % 2))));
        var cxHost = isJanus ? (dropX + (inShellZone ? rOuter * 0.34 : -rOuter * 0.34)) : dropX;
        var sxP = cxHost + Math.cos(sAng) * sRad;
        var syP = dropY + Math.sin(sAng) * sRad;
        if (inShellZone) segPtsShell.push([sxP, syP, sg]); else segPtsCore.push([sxP, syP, sg]);
        ctx.fillStyle = segCol(sg.role, sg.dominantClass, '#5eead4');
        ctx.beginPath(); ctx.arc(sxP, syP, 3.8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 0.9; ctx.stroke();
      }
      if (st.percolated && segPtsCore.length > 1) {
        ctx.strokeStyle = rgbaStr(pal.aRgb, 0.52);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (var kC = 0; kC < segPtsCore.length; kC++) {
          if (kC === 0) ctx.moveTo(segPtsCore[kC][0], segPtsCore[kC][1]);
          else ctx.lineTo(segPtsCore[kC][0], segPtsCore[kC][1]);
        }
        ctx.stroke();
      }
      if (wetFactor > 0.3 && segPtsShell.length > 1) {
        ctx.strokeStyle = rgbaStr(pal.bRgb, 0.50);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (var kS = 0; kS < segPtsShell.length; kS++) {
          if (kS === 0) ctx.moveTo(segPtsShell[kS][0], segPtsShell[kS][1]);
          else ctx.lineTo(segPtsShell[kS][0], segPtsShell[kS][1]);
        }
        ctx.stroke();
      }

      // Strom 2017 N&B oligomer border ring shimmer + oscillating boundary oligomers
      saveCtx(ctx);
      setDash(ctx, [4, 4]);
      ctx.strokeStyle = 'rgba(255, 240, 175, ' + (0.28 + 0.25 * Math.sin(animPhase * 2.8)).toFixed(2) + ')';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(dropX, dropY, rOuter * 1.03, 0, Math.PI * 2); ctx.stroke();
      restoreCtx(ctx);
      if (st.nb_ring_ratio > 1.04) {
        for (var nb = 0; nb < 4; nb++) {
          var nbAng = (nb / 4) * Math.PI * 2 + animPhase * 0.55;
          var nbx = dropX + Math.cos(nbAng) * (rOuter * 1.03);
          var nby = dropY + Math.sin(nbAng) * (rOuter * 1.03);
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(nbx, nby, 2.7, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(nbx + 4, nby - 2, 2.2, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Diffusing client molecules partitioning across Core A / Shell B boundary
      var kp = Number(ens.layering ? ens.layering.client_kp : 0.7);
      for (var ciClient = 0; ciClient < 10; ciClient++) {
        var cAngle = (ciClient / 10) * Math.PI * 2 + animPhase * 0.45;
        var inCore = ciClient < Math.round(10 * clamp(kp, 0.1, 0.9));
        var radC = inCore ? (rInner * (0.28 + 0.55 * (0.5 + 0.5 * Math.sin(animPhase + ciClient)))) : (rInner + (rOuter - rInner) * 0.52);
        var clX = dropX + Math.cos(cAngle) * radC;
        var clY = dropY + Math.sin(cAngle) * radC;
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath(); ctx.arc(clX, clY, 2.3, 0, Math.PI * 2); ctx.fill();
      }

      // Live FRAP 488 nm laser bleach ROI + exponential recovery halo when active
      var frap1 = opts && opts.frapInfo;
      if (frap1 && frap1.active) {
        var bleachR = rInner * 0.55;
        var darkAlpha = clamp(1.0 - frap1.recovery, 0.08, 0.88);
        ctx.fillStyle = 'rgba(2, 8, 12, ' + darkAlpha.toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(dropX, dropY, bleachR, 0, Math.PI * 2); ctx.fill();
        saveCtx(ctx);
        setDash(ctx, [4, 3]);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(dropX, dropY, bleachR + 2, 0, Math.PI * 2); ctx.stroke();
        restoreCtx(ctx);
        fillPill(ctx, dropX - 58, dropY - maxR - 22, 'FRAP I(t)=' + (frap1.recovery * 100).toFixed(0) + '% · t=' + frap1.elapsedS.toFixed(0) + 's', '#7dd3fc');
      }

      // Stage 5: LARKS/Steric Zipper Fibril Strands vs ATP Chaperone Extraction Clamps
      if (ageFactor > 0.05) {
        var nRays = Math.round(14 * clamp(st.F_tau + 0.12, 0.05, 1.0));
        ctx.strokeStyle = rgbaStr(pal.fibRgb, clamp(ageFactor * (st.F_tau * 0.95 + 0.15), 0.1, 0.95));
        ctx.lineWidth = 2.0;
        for (var ri = 0; ri < nRays; ri++) {
          var theta = (ri / Math.max(1, nRays)) * Math.PI * 2 + 0.18 * Math.sin(animPhase + ri);
          var r0 = rInner * 0.18;
          var r1 = rOuter * (0.55 + 0.50 * st.F_tau) * ageFactor;
          ctx.beginPath();
          ctx.moveTo(dropX + Math.cos(theta) * r0, dropY + Math.sin(theta) * r0);
          ctx.lineTo(dropX + Math.cos(theta) * r1, dropY + Math.sin(theta) * r1);
          ctx.stroke();
        }
        if (m6.force_pN > 0) {
          // Animated Hsp70 / Hsp104 / Kapbeta2 chaperone forceps reeling monomers off fibrils
          for (var ci = 0; ci < 3; ci++) {
            var cAng = -0.6 + ci * 1.2 + Math.sin(animPhase * 2.0 + ci) * 0.12;
            var pullDist = rOuter * (0.95 + 0.22 * (0.5 + 0.5 * Math.sin(animPhase * 3.1 + ci)));
            var cxP = dropX + Math.cos(cAng) * pullDist;
            var cyP = dropY + Math.sin(cAng) * pullDist;
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath(); ctx.arc(cxP, cyP, 5.5, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1.4; ctx.stroke();
            ctx.beginPath(); ctx.moveTo(cxP, cyP); ctx.lineTo(cxP + Math.cos(cAng) * 18, cyP + Math.sin(cAng) * 18); ctx.stroke();
            ctx.fillStyle = '#6ee7b7';
            ctx.beginPath(); ctx.arc(cxP + Math.cos(cAng) * 20, cyP + Math.sin(cAng) * 20, 2.8, 0, Math.PI * 2); ctx.fill();
          }
          fillPill(ctx, dropX - 42, dropY + maxR + 6, m6.force_pN.toFixed(0) + ' pN ATP Extract', '#7dd3fc');
        }
      }
    }

    // Left -> Capture Zone: Dual Colliding Polypeptide Chains (Chain A + Partner B/A2) + Cage Water Release
    var beads = sampleBeads(ens.metrics.sequence, 28);
    var beadsB = isHet && mech.seq_b ? sampleBeads(mech.seq_b, 20) : null;
    var chainCy = h * 0.42;
    var compaction = clamp(1.0 - 0.48 * clamp(tau * 1.3, 0, 1), 0.48, 1.0);
    var dockShift = clamp((tau - 0.12) * 0.22, 0, 0.12) * w;
    var coords = [];
    for (var bi = 0; bi < beads.length; bi++) {
      var u = bi / (beads.length - 1);
      var bx = w * 0.05 + dockShift + u * (w * 0.34 * compaction + w * 0.05) + Math.sin(animPhase * 1.9 + bi * 0.65) * (4.0 * (1.0 - 0.45 * tau));
      var by = chainCy + Math.sin(u * Math.PI * 3.0 + animPhase * 1.2) * (h * 0.16 * compaction) + Math.cos(u * 9 + animPhase) * 5;
      coords.push([bx, by]);
    }
    var coords2 = [];
    var bLen = beadsB ? beadsB.length : 16;
    for (var bi2 = 0; bi2 < bLen; bi2++) {
      var u2 = bi2 / Math.max(1, bLen - 1);
      var gapY = h * (0.28 - 0.16 * clamp(tau * 1.4, 0, 1));
      var bx2 = w * 0.08 + dockShift * 1.15 + u2 * (w * 0.28 * compaction + w * 0.04);
      var by2 = chainCy + gapY + Math.cos(u2 * Math.PI * 2.5 - animPhase * 1.1) * (h * 0.09 * compaction);
      coords2.push([bx2, by2]);
    }

    // Hydration Cage Waters (Stage 1: tightly bound around beads; Stage 2-3: burst outward into bulk solvent)
    var relFrac = clamp(st.water_released_frac, 0.05, 0.95);
    for (var wi = 0; wi < coords.length; wi += 2) {
      var bc = coords[wi];
      var expDist = 7 + 44 * relFrac * (0.6 + 0.4 * Math.sin(animPhase * 1.8 + wi));
      var wAng = wi * 1.7 + animPhase * 0.5;
      var wx = bc[0] + Math.cos(wAng) * expDist;
      var wy = bc[1] + Math.sin(wAng) * expDist;
      ctx.fillStyle = rgbaStr(pal.waterRgb, 0.85 - 0.45 * relFrac);
      ctx.beginPath(); ctx.arc(wx, wy, 2.3, 0, Math.PI * 2); ctx.fill();
      if (relFrac < 0.55) {
        ctx.strokeStyle = rgbaStr(pal.waterRgb, 0.25);
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(bc[0], bc[1]); ctx.lineTo(wx, wy); ctx.stroke();
      }
    }

    // Backbone polylines (Chain A + Approaching Chain B/A2)
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.62)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (var pIdx = 0; pIdx < coords.length; pIdx++) {
      if (pIdx === 0) ctx.moveTo(coords[pIdx][0], coords[pIdx][1]);
      else ctx.lineTo(coords[pIdx][0], coords[pIdx][1]);
    }
    ctx.stroke();

    ctx.strokeStyle = isHet ? rgbaStr(pal.bRgb, 0.65) : 'rgba(148, 163, 184, 0.50)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    for (var p2 = 0; p2 < coords2.length; p2++) {
      if (p2 === 0) ctx.moveTo(coords2[p2][0], coords2[p2][1]);
      else ctx.lineTo(coords2[p2][0], coords2[p2][1]);
    }
    ctx.stroke();

    // Inter-chain & intra-chain sticker crosslinks as p_bond rises
    var stickerIdxs = [];
    for (var si2 = 0; si2 < beads.length; si2++) {
      if (beads[si2].cls === 'arom' || beads[si2].cls === 'cat') stickerIdxs.push(si2);
    }
    var nActiveLinks = Math.round(stickerIdxs.length * clamp(st.p_bond_t / 0.85, 0.05, 1.0));
    saveCtx(ctx);
    for (var li = 0; li < Math.min(stickerIdxs.length - 1, nActiveLinks); li++) {
      var iA = stickerIdxs[li];
      var ptTgt = (li % 2 === 0 && coords2.length > 0)
        ? coords2[li % coords2.length]
        : coords[stickerIdxs[(li + 3) % stickerIdxs.length]];
      ctx.strokeStyle = beads[iA].cls === 'arom' ? rgbaStr(pal.bRgb, 0.78) : rgbaStr(pal.aRgb, 0.78);
      ctx.lineWidth = 1.4;
      setDash(ctx, [3, 3]);
      ctx.beginPath();
      ctx.moveTo(coords[iA][0], coords[iA][1]);
      ctx.lineTo(ptTgt[0], ptTgt[1]);
      ctx.stroke();
    }
    restoreCtx(ctx);

    // Amino-acid beads colored by physical sticker role (Chain A + Chain B/A2)
    for (var b2i = 0; b2i < coords2.length; b2i++) {
      var bb2 = beadsB ? beadsB[b2i] : beads[b2i % beads.length];
      ctx.fillStyle = bb2.cls === 'ani' ? '#fb7185' : (bb2.cls === 'arom' ? '#fbbf24' : '#cbd5e1');
      ctx.beginPath(); ctx.arc(coords2[b2i][0], coords2[b2i][1], 3.2, 0, Math.PI * 2); ctx.fill();
    }
    for (var bIdx = 0; bIdx < beads.length; bIdx++) {
      var b = beads[bIdx], pt = coords[bIdx];
      var col = '#94a3b8', radB = 3.5;
      if (b.cls === 'arom') { col = '#fbbf24'; radB = 5.4; }
      else if (b.cls === 'cat') { col = '#22d3ee'; radB = 5.0; }
      else if (b.cls === 'ani') { col = '#fb7185'; radB = 4.6; }
      else if (b.cls === 'pol') { col = '#c084fc'; radB = 3.9; }
      else if (b.cls === 'hyd') { col = '#34d399'; radB = 3.9; }
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(pt[0], pt[1], radB, 0, Math.PI * 2); ctx.fill();
    }

    // HUD pills & legend
    fillPill(ctx, 10, 10, 'Stage ' + stage + '/5 · tau=' + tau.toFixed(2) + ' · Rg=' + st.rg_nm.toFixed(2) + ' nm', pal.text);
    fillPill(ctx, 10, h - 26, 'Y/F/W=Gold  R/K=Cyan  D/E=Rose  Q/N/S=Violet  H2O_rel=' + Math.round(st.water_released_frac * 100) + '%', '#bae6fd');
    fillPill(ctx, w - 188, 10, 'p_bond=' + st.p_bond_t.toFixed(3) + ' (p_c=' + m1.p_c.toFixed(3) + ')', st.percolated ? '#6ee7b7' : '#fda4af');
    if (segs.length) {
      fillPill(ctx, 10, 32, segs.length + ' AA Blocks · ' + (isHet ? 'A+B Co-Phase' : 'Homotypic A'), '#99f6e4');
    }
  }

  function bilerpField(grid, fn, fx, fy) {
    var gx = fx * (fn - 1), gy = fy * (fn - 1);
    var x0 = clamp(Math.floor(gx), 0, fn - 1), x1 = clamp(x0 + 1, 0, fn - 1);
    var y0 = clamp(Math.floor(gy), 0, fn - 1), y1 = clamp(y0 + 1, 0, fn - 1);
    var tx = gx - x0, ty = gy - y0;
    var a = grid[y0][x0] * (1 - tx) + grid[y0][x1] * tx;
    var b = grid[y1][x0] * (1 - tx) + grid[y1][x1] * tx;
    return a * (1 - ty) + b * ty;
  }

  // Pane 2: Smooth Bilinear 2D Cahn-Hilliard & Feric Core-Shell Spatial Field (#mech-field-canvas)
  function drawPane2Field(canvas, ctx, ens, st, scanNormY, pal, opts) {
    var w = canvas.width || 480, h = canvas.height || 320;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    var fn = st.field_n || 28;
    var anim = (opts && opts.animPhase) || 0;
    var ripple = 0.014 * Math.sin(anim * 2.1);
    var frap = opts && opts.frapInfo;

    var canUseImageBuf = (typeof ctx.putImageData === 'function' && typeof ctx.drawImage === 'function' &&
      typeof document !== 'undefined' && typeof document.createElement === 'function');
    if (canUseImageBuf) {
      var bw = 96, bh = 64;
      if (!_fieldBuf) {
        _fieldBuf = document.createElement('canvas');
        _fieldBuf.width = bw;
        _fieldBuf.height = bh;
      }
      var bctx = _fieldBuf.getContext('2d');
      var img = bctx.createImageData(bw, bh);
      var data = img.data;
      for (var py = 0; py < bh; py++) {
        var fy = py / Math.max(1, bh - 1);
        for (var px = 0; px < bw; px++) {
          var fx = px / Math.max(1, bw - 1);
          var va = bilerpField(st.phiA_2d, fn, fx, fy);
          var vb = bilerpField(st.phiB_2d, fn, fx, fy);
          var vf = bilerpField(st.fibril_2d, fn, fx, fy);
          var bleachAtt = 1.0;
          if (frap && frap.active) {
            var dR = Math.hypot(fx - 0.5, fy - 0.5);
            if (dR < 0.14) bleachAtt = frap.recovery + (1.0 - frap.recovery) * (dR / 0.14);
          }
          var idx4 = (py * bw + px) * 4;
          data[idx4] = clamp(Math.round((pal.aRgb[0] * va * 2.3 + pal.bRgb[0] * vb * 2.2) * bleachAtt + pal.fibRgb[0] * vf * 2.0 + 7), 6, 255);
          data[idx4 + 1] = clamp(Math.round((pal.aRgb[1] * va * 2.3 + pal.bRgb[1] * vb * 2.2) * bleachAtt + pal.fibRgb[1] * vf * 0.55 + 21), 14, 255);
          data[idx4 + 2] = clamp(Math.round((pal.aRgb[2] * va * 2.3 + pal.bRgb[2] * vb * 1.7) * bleachAtt + pal.fibRgb[2] * vf * 0.75 + 29), 22, 255);
          data[idx4 + 3] = 255;
        }
      }
      bctx.putImageData(img, 0, 0);
      if ('imageSmoothingEnabled' in ctx) ctx.imageSmoothingEnabled = true;
      ctx.drawImage(_fieldBuf, 0, 0, w, h);
    } else {
      var cw = w / fn, ch = h / fn;
      for (var iy = 0; iy < fn; iy++) {
        for (var ix = 0; ix < fn; ix++) {
          var va0 = st.phiA_2d[iy][ix], vb0 = st.phiB_2d[iy][ix], vf0 = st.fibril_2d[iy][ix];
          var r0 = clamp(Math.round(pal.aRgb[0] * va0 * 2.2 + pal.bRgb[0] * vb0 * 2.1 + pal.fibRgb[0] * vf0 * 1.9 + 8), 6, 255);
          var g0 = clamp(Math.round(pal.aRgb[1] * va0 * 2.2 + pal.bRgb[1] * vb0 * 2.1 + pal.fibRgb[1] * vf0 * 0.5 + 22), 14, 255);
          var b0 = clamp(Math.round(pal.aRgb[2] * va0 * 2.2 + pal.bRgb[2] * vb0 * 1.6 + pal.fibRgb[2] * vf0 * 0.7 + 30), 22, 255);
          ctx.fillStyle = 'rgb(' + r0 + ',' + g0 + ',' + b0 + ')';
          ctx.fillRect(ix * cw, iy * ch, cw + 0.8, ch + 0.8);
        }
      }
    }

    if (st.tau >= 0.35) {
      var rOuterPx = Math.min(w, h) * (0.29 + ripple);
      var rCorePx = rOuterPx * 0.58;
      saveCtx(ctx);
      setDash(ctx, [5, 4]);
      ctx.strokeStyle = 'rgba(255, 244, 180, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, rOuterPx, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(94, 234, 212, 0.78)';
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, rCorePx, 0, Math.PI * 2); ctx.stroke();
      restoreCtx(ctx);
    }

    if (frap && frap.active) {
      saveCtx(ctx);
      setDash(ctx, [3, 3]);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.14, 0, Math.PI * 2); ctx.stroke();
      restoreCtx(ctx);
    }

    var yNorm = clamp(scanNormY == null ? 0.5 : scanNormY, 0.05, 0.95);
    var yLine = yNorm * h;
    saveCtx(ctx);
    setDash(ctx, [5, 4]);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, yLine); ctx.lineTo(w, yLine); ctx.stroke();
    restoreCtx(ctx);

    // Live 1D Scanline y0 Density Waveform Inset (top-right, non-overlapping)
    var swX = Math.max(170, w - 166), swY = 8, swW = 158, swH = 44;
    ctx.fillStyle = 'rgba(4, 15, 20, 0.84)';
    ctx.fillRect(swX, swY, swW, swH);
    ctx.strokeStyle = 'rgba(148, 206, 210, 0.30)';
    ctx.lineWidth = 1;
    strokeBox(ctx, swX + 0.5, swY + 0.5, swW - 1, swH - 1);
    var drawScanCurve = function (grid, rgbArr, fillAlpha) {
      var nSamples = 26;
      ctx.strokeStyle = rgbaStr(rgbArr, 0.95);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (var si = 0; si <= nSamples; si++) {
        var fxS = si / nSamples;
        var valS = clamp(bilerpField(grid, fn, fxS, yNorm), 0, 1);
        var pxS = swX + 4 + fxS * (swW - 8);
        var pyS = swY + swH - 5 - valS * (swH - 17);
        if (si === 0) ctx.moveTo(pxS, pyS); else ctx.lineTo(pxS, pyS);
      }
      ctx.stroke();
      if (fillAlpha > 0) {
        ctx.fillStyle = rgbaStr(rgbArr, fillAlpha);
        ctx.fillRect(swX + 4, swY + swH - 5, swW - 8, 1);
      }
    };
    if (st.phiA_2d && st.phiA_2d.length) drawScanCurve(st.phiA_2d, pal.aRgb, 0.15);
    if (st.phiB_2d && st.phiB_2d.length) drawScanCurve(st.phiB_2d, pal.bRgb, 0.0);
    if (st.tau > 0.72 && st.fibril_2d && st.fibril_2d.length) drawScanCurve(st.fibril_2d, pal.fibRgb, 0.0);
    ctx.fillStyle = '#fde047';
    ctx.font = '600 9px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('1D y0=' + yNorm.toFixed(2) + ' phiA/phiB', swX + 5, swY + 10);

    var barPx = Math.round(w * 0.16);
    ctx.fillStyle = '#e2f1f2';
    ctx.fillRect(w - barPx - 14, h - 18, barPx, 2.5);
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText('1.0 um FOV', w - 14, h - 24);

    fillPill(ctx, 8, 8, ens.models.feric_layering.topology.split('(')[0].trim(), pal.text);
    fillPill(ctx, 8, h - 24, 'R_drop=' + st.droplet_radius_um.toFixed(2) + ' um · S_B=' + ens.models.feric_layering.S_B.toFixed(2), '#fde68a');
  }

  // Pane 3: 32x32 AA-AA Contact & Layering Segregation Energy Map (#mech-contact-canvas)
  function drawPane3Contacts(canvas, ctx, ens, st, hoverCell, pal) {
    var w = canvas.width || 480, h = canvas.height || 320;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    var cmap = ens.contact_map;
    var gn = cmap.grid_n;
    var mat = cmap.matrix;
    var isHet = Boolean(ens.chain_mechanics && ens.chain_mechanics.is_heterotypic);
    var lenA = cmap.len_a || 'L';
    var lenB = cmap.len_b || cmap.len_a || 'L';
    var pw = Math.max(40, w - CONTACT_PAD.l - CONTACT_PAD.r);
    var ph = Math.max(40, h - CONTACT_PAD.t - CONTACT_PAD.b);
    var cw = pw / gn, ch = ph / gn;
    var scale = Math.max(0.25, Math.max(Math.abs(cmap.min_energy_kBT), Math.abs(cmap.max_energy_kBT)));

    for (var i = 0; i < gn; i++) {
      for (var j = 0; j < gn; j++) {
        var e = mat[i][j];
        var norm = clamp(e / scale, -1.0, 1.0);
        var r, g, b;
        if (norm < 0) {
          var tA = Math.abs(norm);
          r = Math.round(10 + pal.aRgb[0] * tA * 0.95);
          g = Math.round(28 + pal.aRgb[1] * tA * 0.95);
          b = Math.round(38 + pal.aRgb[2] * tA * 0.95);
        } else {
          r = Math.round(16 + pal.fibRgb[0] * norm * 0.9);
          g = Math.round(24 + pal.fibRgb[1] * norm * 0.5);
          b = Math.round(34 + pal.fibRgb[2] * norm * 0.6);
        }
        ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
        ctx.fillRect(CONTACT_PAD.l + j * cw, CONTACT_PAD.t + i * ch, cw + 0.7, ch + 0.7);
      }
    }

    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1;
    strokeBox(ctx, CONTACT_PAD.l, CONTACT_PAD.t, pw, ph);

    ctx.fillStyle = '#9ec5bf';
    ctx.font = '600 9.5px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('1', CONTACT_PAD.l + 4, h - 7);
    ctx.fillText(isHet ? ('Partner B (' + lenB + ' aa)') : ('Chain A (' + lenA + ' aa)'), CONTACT_PAD.l + pw * 0.5, h - 7);
    ctx.textAlign = 'right';
    ctx.fillText(String(lenB), CONTACT_PAD.l + pw, h - 7);
    ctx.fillText('1', CONTACT_PAD.l - 4, CONTACT_PAD.t + 8);
    ctx.fillText(String(lenA), CONTACT_PAD.l - 4, CONTACT_PAD.t + ph);

    var hot = cmap.top_attractive_contacts || [];
    var pulseAlpha = clamp(st.p_bond_t / 0.7, 0.2, 1.0);
    ctx.strokeStyle = 'rgba(253, 224, 71, ' + pulseAlpha.toFixed(2) + ')';
    ctx.lineWidth = 1.4;
    for (var hi = 0; hi < hot.length; hi++) {
      var hCell = hot[hi];
      strokeBox(ctx, CONTACT_PAD.l + hCell.bj * cw, CONTACT_PAD.t + hCell.bi * ch, cw, ch);
    }

    if (hoverCell) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      strokeBox(ctx, CONTACT_PAD.l + hoverCell.bj * cw, CONTACT_PAD.t + hoverCell.bi * ch, cw, ch);
    }

    fillPill(ctx, 8, 5, 'E_ij [' + cmap.min_energy_kBT.toFixed(2) + '..+' + cmap.max_energy_kBT.toFixed(2) + ' kBT]', pal.text);
    fillPill(ctx, w - 134, 5, '-E Attr | +E Rep', '#99f6e4');
  }

  // Pane 4: Synchronized Radial Core-Shell Profile phi(r) + N&B + 6-Model / Fate Telemetry (#mech-profile-canvas)
  function drawPane4Profiles(canvas, ctx, ens, st, pal, opts) {
    var w = canvas.width || 520, h = canvas.height || 320;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    var rp = ens.radial_profiles;
    var pts = rp.r_norm.length;
    var padL = 34, padR = 14, padT = 30, splitY = h * 0.57;
    var pw = w - padL - padR, phTop = splitY - padT - 18;

    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1;
    strokeBox(ctx, padL, padT, pw, phTop);

    saveCtx(ctx);
    setDash(ctx, [3, 3]);
    ctx.strokeStyle = 'rgba(148, 206, 210, 0.25)';
    [0.56, 1.00].forEach(function (rxNorm) {
      var xRef = padL + (rxNorm / 1.48) * pw;
      ctx.beginPath(); ctx.moveTo(xRef, padT); ctx.lineTo(xRef, padT + phTop); ctx.stroke();
    });
    restoreCtx(ctx);

    function drawCurve(arr, maxVal, color, dashed) {
      saveCtx(ctx);
      if (dashed) setDash(ctx, [4, 3]);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (var i = 0; i < pts; i++) {
        var px = padL + (rp.r_norm[i] / 1.48) * pw;
        var py = padT + phTop - clamp(arr[i] / maxVal, 0, 1) * phTop;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      restoreCtx(ctx);
    }

    var maxPhi = Math.max(0.32, Math.max.apply(null, rp.phi_A), Math.max.apply(null, rp.phi_B));
    drawCurve(rp.phi_A, maxPhi, rgbaStr(pal.aRgb, 0.95), false);
    drawCurve(rp.phi_B, maxPhi, rgbaStr(pal.bRgb, 0.95), false);
    drawCurve(rp.nb_oligomer_variance, 2.8, '#fda4af', true);

    ctx.fillStyle = '#9ec5bf';
    ctx.font = '600 9px ui-monospace, monospace';
    ctx.textAlign = 'center';
    [0.0, 0.56, 1.0, 1.45].forEach(function (rv) {
      ctx.fillText(rv === 0.56 ? '0.56 (CS)' : (rv === 1.0 ? '1.0 R' : rv.toFixed(1)), padL + (rv / 1.48) * pw, padT + phTop + 11);
    });
    fillPill(ctx, 8, 5, 'Radial phi_A, phi_B & N&B Border Peak', pal.text);
    var frap = opts && opts.frapInfo;
    if (frap && frap.active) {
      fillPill(ctx, w - 134, 5, 'FRAP I=' + (frap.recovery * 100).toFixed(0) + '%', '#7dd3fc');
    } else {
      fillPill(ctx, w - 138, 5, 'A:Teal B:Gold N&B:Rose', '#cbd5e1');
    }

    // Bottom Plot: 6-Model Ensemble Bars + Current L(tau)/G(tau)/F(tau) Fate
    var m = ens.models;
    var bars = [
      { lbl: 'M1 Sticker', v: m.stickers_spacers.llps_score, c: rgbaStr(pal.aRgb, 0.92) },
      { lbl: 'M2 Flory chi', v: m.flory_huggins.llps_score, c: '#38bdf8' },
      { lbl: 'M3 Pappu Rg', v: m.polymer_collapse.llps_score, c: '#a78bfa' },
      { lbl: 'M4 Hyd dS', v: m.ribeiro_hydration.llps_score, c: rgbaStr(pal.bRgb, 0.92) },
      { lbl: 'M5 Feric S_i', v: m.feric_layering.segregation_score, c: '#fb923c' },
      { lbl: 'M6 Arrest F', v: st.F_tau, c: rgbaStr(pal.fibRgb, 0.95) }
    ];
    var barAreaY = splitY + 8, barH = 12, gap = 4;
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textBaseline = 'middle';
    for (var bi = 0; bi < bars.length; bi++) {
      var by = barAreaY + bi * (barH + gap);
      ctx.fillStyle = '#cbd5e1';
      ctx.textAlign = 'left';
      ctx.fillText(bars[bi].lbl, 10, by + barH / 2);
      var bx0 = 92, bwMax = w - bx0 - 44;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(bx0, by, bwMax, barH);
      ctx.fillStyle = bars[bi].c;
      ctx.fillRect(bx0, by, clamp(bars[bi].v, 0, 1) * bwMax, barH);
      ctx.fillStyle = pal.text;
      ctx.textAlign = 'right';
      ctx.fillText((bars[bi].v * 100).toFixed(0) + '%', w - 8, by + barH / 2);
    }
  }

  // Animated Phase-Layering Engine for #layering-canvas (droplet coalescence, Neumann vectors, partitioning clients)
  function drawAnimatedLayeringCanvas(canvas, layering, animPhase, pal) {
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var w = canvas.width || 560, h = canvas.height || 260;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    var topo = layering.topology || '';
    var cx = w * 0.44, cy = h * 0.52;
    var rO = Math.min(w, h) * 0.36 * (1 + 0.018 * Math.sin(animPhase * 2.0));
    var rI = rO * 0.54 * (1 + 0.025 * Math.cos(animPhase * 1.7));

    if (topo.indexOf('Concentric') >= 0) {
      var gShell = ctx.createRadialGradient(cx, cy, rI * 0.85, cx, cy, rO);
      gShell.addColorStop(0, rgbaStr(pal.bRgb, 0.25));
      gShell.addColorStop(0.7, rgbaStr(pal.bRgb, 0.58));
      gShell.addColorStop(1, rgbaStr(pal.bRgb, 0.10));
      ctx.fillStyle = gShell; ctx.beginPath(); ctx.arc(cx, cy, rO, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = rgbaStr(pal.bRgb, 0.9); ctx.lineWidth = 2; ctx.stroke();

      var gCore = ctx.createRadialGradient(cx - rI * 0.2, cy - rI * 0.2, 2, cx, cy, rI);
      gCore.addColorStop(0, rgbaStr(pal.aRgb, 0.95));
      gCore.addColorStop(1, rgbaStr(pal.aRgb, 0.38));
      ctx.fillStyle = gCore; ctx.beginPath(); ctx.arc(cx, cy, rI, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = rgbaStr(pal.aRgb, 0.95); ctx.lineWidth = 1.8; ctx.stroke();
    } else if (topo.indexOf('Inverted') >= 0) {
      var gAo = ctx.createRadialGradient(cx, cy, rI * 0.85, cx, cy, rO);
      gAo.addColorStop(0, rgbaStr(pal.aRgb, 0.25)); gAo.addColorStop(1, rgbaStr(pal.aRgb, 0.58));
      ctx.fillStyle = gAo; ctx.beginPath(); ctx.arc(cx, cy, rO, 0, Math.PI * 2); ctx.fill();
      var gBc = ctx.createRadialGradient(cx, cy, 2, cx, cy, rI);
      gBc.addColorStop(0, rgbaStr(pal.bRgb, 0.95)); gBc.addColorStop(1, rgbaStr(pal.bRgb, 0.35));
      ctx.fillStyle = gBc; ctx.beginPath(); ctx.arc(cx, cy, rI, 0, Math.PI * 2); ctx.fill();
    } else if (topo.indexOf('Janus') >= 0) {
      var sep = rO * 0.38;
      ctx.fillStyle = rgbaStr(pal.aRgb, 0.65); ctx.beginPath(); ctx.arc(cx - sep, cy, rO * 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgbaStr(pal.bRgb, 0.65); ctx.beginPath(); ctx.arc(cx + sep, cy, rO * 0.7, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = rgbaStr(pal.aRgb, 0.55); ctx.beginPath(); ctx.arc(cx, cy, rO, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgbaStr(pal.bRgb, 0.35); ctx.beginPath(); ctx.arc(cx, cy, rO * 0.88, 0, Math.PI * 2); ctx.fill();
    }

    // Orbiting fluorescent client probes partitioning according to client_kp
    var kp = Number(layering.client_kp || 0.7);
    for (var pi = 0; pi < 14; pi++) {
      var pAng = (pi / 14) * Math.PI * 2 + animPhase * (0.45 + 0.05 * (pi % 3));
      var targetR = pi < Math.round(14 * clamp(kp, 0.1, 0.92)) ? rI * 0.65 : (rI + (rO - rI) * 0.58);
      var px = cx + Math.cos(pAng) * targetR * (0.65 + 0.35 * Math.sin(animPhase + pi));
      var py = cy + Math.sin(pAng) * targetR * (0.65 + 0.35 * Math.cos(animPhase + pi));
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.arc(px, py, 2.8, 0, Math.PI * 2); ctx.fill();
    }

    // Right-side live Feric tension triangle & spreading readout
    var tx = w * 0.73;
    fillPill(ctx, tx, 18, topo.split('(')[0].trim(), pal.text);
    fillPill(ctx, tx, 46, 'gamma_AC = ' + layering.gamma_AC_uN_m.toFixed(3) + ' uN/m', '#6ee7b7');
    fillPill(ctx, tx, 72, 'gamma_BC = ' + layering.gamma_BC_uN_m.toFixed(3) + ' uN/m', '#fde68a');
    fillPill(ctx, tx, 98, 'gamma_AB = ' + layering.gamma_AB_uN_m.toFixed(3) + ' uN/m', '#bae6fd');
    fillPill(ctx, tx, 130, 'S_A = ' + layering.S_A.toFixed(3), layering.S_A > 0 ? '#6ee7b7' : '#fda4af');
    fillPill(ctx, tx, 156, 'S_B = ' + layering.S_B.toFixed(3), layering.S_B > 0 ? '#6ee7b7' : '#fda4af');
    fillPill(ctx, tx, 182, 'S_C = ' + layering.S_C.toFixed(3), '#cbd5e1');
    fillPill(ctx, tx, 212, 'Client K_p = ' + kp.toFixed(3), '#f8fafc');
  }

  function renderAllPanes(targets, ens, st, opts) {
    opts = opts || {};
    var pal = getPalette(opts.colormap || 'viridis', !!opts.cbOn);
    var animPhase = Number(opts.animPhase || 0.0);

    if (targets.molecular && targets.molecular.getContext) {
      var ctx1 = targets.molecular.getContext('2d');
      if (ctx1) drawPane1Molecular(targets.molecular, ctx1, ens, st, animPhase, pal, opts);
    }
    if (targets.field && targets.field.getContext) {
      var ctx2 = targets.field.getContext('2d');
      if (ctx2) drawPane2Field(targets.field, ctx2, ens, st, opts.scanNormY, pal, opts);
    }
    if (targets.contacts && targets.contacts.getContext) {
      var ctx3 = targets.contacts.getContext('2d');
      if (ctx3) drawPane3Contacts(targets.contacts, ctx3, ens, st, opts.hoverCell, pal);
    }
    if (targets.profiles && targets.profiles.getContext) {
      var ctx4 = targets.profiles.getContext('2d');
      if (ctx4) drawPane4Profiles(targets.profiles, ctx4, ens, st, pal, opts);
    }
    if (targets.layering && ens.layering) {
      drawAnimatedLayeringCanvas(targets.layering, ens.layering, animPhase, pal);
    }
  }

  var api = {
    COLORMAPS: COLORMAPS,
    CONTACT_PAD: CONTACT_PAD,
    getPalette: getPalette,
    renderAllPanes: renderAllPanes,
    drawAnimatedLayeringCanvas: drawAnimatedLayeringCanvas
  };

  if (root) root.LlpsMechanismTheater = api;
  if (typeof globalThis !== 'undefined') globalThis.LlpsMechanismTheater = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
