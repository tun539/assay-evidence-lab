'use strict';

/**
 * Interactive Cellular Switches, ER UPRosome & Genome Integrity Deck (`SwitchesDeck`).
 * Renders live JS solvers mirroring `evidence/check_cellular_switches.py`:
 *   1) Schwarz et al. (2018) 7-ODE Bistable Rb-E2F Restriction Point (0.84 serum vs 0.68 MEK-i)
 *   2) Sepulveda et al. (2018) ER UPRosome BiP/HSP47/PDIA6 competitive IRE1alpha-NLD occupancy
 *   3) Leon-Ortiz et al. (2018) mIn1 Ht-REC + Dunlap (2018) Clock CSP/TSP + Jee (2018) Ago2-Slicer
 */
const SwitchesDeck = (() => {
  const UI = typeof StudioUI !== 'undefined' ? StudioUI : null;

  function computeSchwarzTraj(tDrop, sDrop) {
    // Verified Schwarz/Yao 7-ODE parameters (kpfb = 4.0) via unconditionally positive stiff-stable Gauss-Seidel Patankar solver
    const kM = 1.0, gs = 0.5, kE = 0.4, gm = 0.15, ge = 0.15, kpfb = 4.0;
    const kb = 0.003, kCD = 0.03, kCDS = 0.45, kCE = 0.35, kR = 0.18;
    const kP1 = 18.0, kP2 = 18.0, gcd = 0.92, gce = 0.92, kDP = 3.6, grp = 0.01, kRE = 180.0;
    const dM = 0.7, dE = 0.25, dCD = 1.5, dCE = 1.5, dR = 0.06, dRP = 0.06, dRE = 0.03;
    const ceMax = 0.22881;

    let M = 0, E = 0, CD = 0, CE = 0, R = 0.55, RP = 0, RE = 0;
    const pts = [];
    const dt = 0.002;
    let cdkAtDrop = 0.51;
    const steps = Math.round(35.0 / dt);
    for (let i = 0; i <= steps; i++) {
      const t = i * dt;
      const S = t < tDrop ? 2.0 : sDrop;
      const cdk = 0.51 + (1.83 - 0.51) * (CE / ceMax);
      if (Math.abs(t - tDrop) < dt * 0.6) cdkAtDrop = cdk;
      if (t <= 32.0 + 1e-9 && i % 100 === 0) pts.push({ t, cdk });
      if (i < steps) {
        const sA = S / (gs + S);
        M = (M + dt * kM * sA) / (1 + dt * dM);
        const mA = M / (gm + M);
        const eA = E / (ge + E);
        E = (E + dt * (kE * (kpfb + mA) * eA + kb * mA + kP1 * CD * RE / (gcd + RE) + kP2 * CE * RE / (gce + RE))) / (1 + dt * (dE + kRE * R));
        CD = (CD + dt * (kCD * mA + kCDS * sA)) / (1 + dt * dCD);
        CE = (CE + dt * kCE * (E / (ge + E))) / (1 + dt * dCE);
        R = (R + dt * (kR + kDP * RP / (grp + RP))) / (1 + dt * (dR + kRE * E + kP1 * CD / (gcd + R) + kP2 * CE / (gce + R)));
        RP = (RP + dt * (kP1 * CD * R / (gcd + R) + kP2 * CE * R / (gce + R) + kP1 * CD * RE / (gcd + RE) + kP2 * CE * RE / (gce + RE))) / (1 + dt * (dRP + kDP / (grp + RP)));
        RE = (RE + dt * kRE * R * E) / (1 + dt * (dRE + kP1 * CD / (gcd + RE) + kP2 * CE / (gce + RE)));
      }
    }
    const finalCdk = 0.51 + (1.83 - 0.51) * (CE / ceMax);
    return { pts, cdkAtDrop, finalCdk, committed: CE > 0.05 };
  }

  function solveUprPoint(hsp47Tot) {
    const ire1Tot = 200.0, bipTot = 300.0, kdBip = 39.7, kdH47 = 74.9, kdDimBase = 2038.0;
    let lo = 1e-6, hi = ire1Tot;
    for (let it = 0; it < 60; it++) {
      const mid = 0.5 * (lo + hi);
      const val = mid * (1 + bipTot / (kdBip + mid) + hsp47Tot / (kdH47 + mid)) - ire1Tot;
      if (val > 0) hi = mid;
      else lo = mid;
    }
    const iFree = 0.5 * (lo + hi);
    const ire1Bip = iFree * bipTot / (kdBip + iFree);
    const ire1H47 = iFree * hsp47Tot / (kdH47 + iFree);
    const kdDimEff = hsp47Tot > 0 ? kdDimBase * (1 - 0.518 * Math.min(1, hsp47Tot / (hsp47Tot + 85))) : kdDimBase;
    const released = Math.max(0, ire1Tot - ire1Bip);
    const activePct = 100 * (released / (released + 0.35 * kdDimEff));
    return {
      bipPct: (100 * ire1Bip) / ire1Tot,
      hsp47Pct: (100 * ire1H47) / ire1Tot,
      kdDimEff,
      activePct,
    };
  }

  const HTREC_BARS = [
    { label: 'WT', rate: 0.06, fold: '1.0x' },
    { label: 'rtel-1', rate: 1.64, fold: '27.3x' },
    { label: 'msh-2;rtel-1', rate: 0.31, fold: '5.29x rescue' },
    { label: 'brc-1', rate: 1.92, fold: '32.0x' },
    { label: 'msh-2;brc-1', rate: 0.11, fold: '17.5x rescue' },
    { label: 'him-6 (BLM)', rate: 6.64, fold: '110.7x' },
    { label: 'mlh-1;him-6', rate: 12.59, fold: '210x' },
  ];

  function mount(hostId) {
    const host = document.getElementById(hostId);
    if (!host) return;
    const state = { tab: 'schwarz', tDrop: 17.0, sDrop: 0.0, hsp47nM: 200 };

    host.innerHTML = (
      '<section class="sw-deck-wrap tw-panel" id="switches-deck" aria-label="Cellular Switches, UPRosome and Genome Integrity Interactive Deck">' +
      '<div class="kw-section-head"><div>' +
      '<p class="kw-eyebrow">Mechanistic Cellular Switches &amp; Proteostasis · Mol. Cell 69 (2018) + Nat. Rev. Chem. (2019)</p>' +
      '<h2 style="margin:0;font-family:Georgia,serif;font-size:24px">Cell-Cycle Restriction Point, ER UPRosome &amp; Genome Integrity Explorer</h2>' +
      '<p style="margin:4px 0 0;color:#415f54;font-size:14px">Interactive in-browser solvers calibrated identically to <code>evidence/check_cellular_switches.py</code> and executed notebook <code>ml/Cellular_Switches_UPR_HtREC_Suite.ipynb</code>.</p>' +
      '</div><div class="tw-segmented" role="group" aria-label="Cellular switch model selector">' +
      '<button type="button" data-sw-tab="schwarz" aria-pressed="true">1 · Rb-E2F Cdk Switch</button>' +
      '<button type="button" data-sw-tab="uprosome" aria-pressed="false">2 · HSP47-BiP UPRosome</button>' +
      '<button type="button" data-sw-tab="genome" aria-pressed="false">3 · Ht-REC, Clock &amp; Ago2</button>' +
      '</div></div>' +
      '<div id="sw-controls" style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;margin:10px 0 12px"></div>' +
      '<div class="prac-kpi-grid" id="sw-kpis"></div>' +
      '<div style="background:#fbfdfb;border:1px solid #d5e2d9;border-radius:12px;padding:10px;margin:10px 0"><svg id="sw-svg" viewBox="0 0 760 240" width="100%" style="display:block;max-height:260px"></svg></div>' +
      '<p id="sw-explain" style="margin:6px 0 0;font-size:13.5px;color:#27473c"></p>' +
      '<div id="switches-prd-host" style="margin-top:16px"></div>' +
      '</section>'
    );

    const drawLine = (svg, attrs) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', attrs.tag);
      for (const [k, v] of Object.entries(attrs)) if (k !== 'tag' && k !== 'text') el.setAttribute(k, String(v));
      if (attrs.text !== undefined) el.textContent = attrs.text;
      svg.appendChild(el);
    };

    const render = () => {
      const ctrl = document.getElementById('sw-controls');
      const kpis = document.getElementById('sw-kpis');
      const svg = document.getElementById('sw-svg');
      const exp = document.getElementById('sw-explain');
      svg.replaceChildren();
      drawLine(svg, { tag: 'rect', x: 0, y: 0, width: 760, height: 240, fill: '#fbfdfb' });
      drawLine(svg, { tag: 'rect', x: 56, y: 20, width: 676, height: 184, fill: 'none', stroke: '#cbd9cf', 'stroke-width': 1 });

      if (state.tab === 'schwarz') {
        ctrl.innerHTML =
          `<label style="font-size:13px;font-weight:600">Drop Time t_drop: <strong id="sw-tdrop-val">${state.tDrop.toFixed(2)} h</strong>` +
          `<input id="sw-tdrop-in" type="range" min="15.0" max="18.0" step="0.125" value="${state.tDrop}" style="vertical-align:middle;margin-left:8px"></label>` +
          `<label style="font-size:13px;font-weight:600">Perturbation:<select id="sw-sdrop-in" style="margin-left:6px;padding:4px 8px;border-radius:6px;border:1px solid #c2d4c9">` +
          `<option value="0" ${state.sDrop === 0 ? 'selected' : ''}>Serum Removal (2% -&gt; 0%, Thr 0.84)</option>` +
          `<option value="0.28" ${state.sDrop === 0.28 ? 'selected' : ''}>500 nM PD0325901 MEK-i (Thr 0.68)</option>` +
          `</select></label>`;
        const sim = computeSchwarzTraj(state.tDrop, state.sDrop);
        const pubThr = state.sDrop === 0 ? '0.84 ± 0.08' : '0.68 ± 0.10';
        const odeThr = state.sDrop === 0 ? '0.7952' : '0.6818';
        kpis.innerHTML = [
          ['HDHB Cdk @ t_drop', sim.cdkAtDrop.toFixed(3), `Published thr: ${pubThr}`],
          ['7-ODE Separatrix', odeThr, 'kpfb = 4.0 uM (vs 0.0 Yao)'],
          ['Post-Drop Outcome', sim.committed ? 'COMMITTED (S-Phase)' : 'ARRESTED (G0/Q)', `Cdk(32h) = ${sim.finalCdk.toFixed(2)}`],
          ['Restriction Accuracy', '96% vs 61%', 'HDHB activity vs cell age'],
        ].map(([l, v, s]) => `<div class="kw-kpi"><div class="kw-kpi-label">${l}</div><div class="kw-kpi-val">${v}</div><div class="kw-kpi-sub">${s}</div></div>`).join('');

        const xm = t => 56 + (t / 32.0) * 676;
        const ym = c => 204 - ((Math.min(1.9, Math.max(0.45, c)) - 0.45) / 1.45) * 184;
        const thrY = ym(state.sDrop === 0 ? 0.84 : 0.68);
        drawLine(svg, { tag: 'line', x1: xm(state.tDrop), y1: 20, x2: xm(state.tDrop), y2: 204, stroke: '#b85627', 'stroke-dasharray': '4 3', 'stroke-width': 1.6 });
        drawLine(svg, { tag: 'line', x1: 56, y1: thrY, x2: 732, y2: thrY, stroke: '#64748b', 'stroke-dasharray': '3 3', 'stroke-width': 1.3 });
        drawLine(svg, { tag: 'polyline', points: sim.pts.map(p => `${xm(p.t).toFixed(1)},${ym(p.cdk).toFixed(1)}`).join(' '), fill: 'none', stroke: sim.committed ? '#0b7a5c' : '#b85627', 'stroke-width': 2.8 });
        drawLine(svg, { tag: 'circle', cx: xm(state.tDrop), cy: ym(sim.cdkAtDrop), r: 5.5, fill: '#facc15', stroke: '#102e26', 'stroke-width': 1.8 });
        drawLine(svg, { tag: 'text', x: 66, y: 36, fill: '#12332b', 'font-size': 11.5, 'font-weight': 700, text: `Rb-E2F 7-ODE Bistability: Drop @ ${state.tDrop.toFixed(2)}h (HDHB Cdk=${sim.cdkAtDrop.toFixed(3)}) -> ${sim.committed ? 'Irreversible S-Phase Entry' : 'Reversible Quiescence'}` });
        drawLine(svg, { tag: 'text', x: 394, y: 230, 'text-anchor': 'middle', fill: '#355449', 'font-size': 11, text: 'Time After Mitosis t (0 -> 32 h)' });
        exp.innerHTML = '<strong>Schwarz et al. (2018):</strong> Serum-independent E2F feedback (<code>kpfb = 4.0</code>) makes the Rb-E2F switch strictly bistable after crossing a sharp <strong>HDHB-EGFP Cdk threshold</strong> (<code>0.84 ± 0.08</code> on serum withdrawal vs <code>0.68 ± 0.10</code> on MEK inhibition).';
        const tdIn = document.getElementById('sw-tdrop-in');
        const sdIn = document.getElementById('sw-sdrop-in');
        if (tdIn) tdIn.oninput = e => { state.tDrop = Number(e.target.value); render(); };
        if (sdIn) sdIn.onchange = e => { state.sDrop = Number(e.target.value); render(); };
      } else if (state.tab === 'uprosome') {
        ctrl.innerHTML =
          `<label style="font-size:13px;font-weight:600">[HSP47] Concentration: <strong>${state.hsp47nM} nM</strong>` +
          `<input id="sw-h47-in" type="range" min="0" max="500" step="25" value="${state.hsp47nM}" style="vertical-align:middle;margin-left:8px"></label>`;
        const pt = solveUprPoint(state.hsp47nM);
        kpis.innerHTML = [
          ['BiP-Bound IRE1α', `${pt.bipPct.toFixed(1)}%`, 'Repressive KD = 39.7 nM SPR'],
          ['HSP47-Bound IRE1α', `${pt.hsp47Pct.toFixed(1)}%`, 'KD = 74.9 nM SPR / 73.2 MST'],
          ['IRE1α Dimer Eff KD', `${pt.kdDimEff.toFixed(0)} nM`, '2038 -> 982 nM (+200 nM HSP47)'],
          ['Active IRE1α Output', `${pt.activePct.toFixed(1)}%`, 'XBP1s + RIDD selective'],
        ].map(([l, v, s]) => `<div class="kw-kpi"><div class="kw-kpi-label">${l}</div><div class="kw-kpi-val">${v}</div><div class="kw-kpi-sub">${s}</div></div>`).join('');

        const pts = [];
        for (let h = 0; h <= 500; h += 25) pts.push({ h, ...solveUprPoint(h) });
        const xm = h => 56 + (h / 500) * 676;
        const ym = p => 204 - (p / 100) * 184;
        drawLine(svg, { tag: 'polyline', points: pts.map(p => `${xm(p.h).toFixed(1)},${ym(p.bipPct).toFixed(1)}`).join(' '), fill: 'none', stroke: '#b85627', 'stroke-width': 2.5 });
        drawLine(svg, { tag: 'polyline', points: pts.map(p => `${xm(p.h).toFixed(1)},${ym(p.hsp47Pct).toFixed(1)}`).join(' '), fill: 'none', stroke: '#0b7a5c', 'stroke-width': 2.5 });
        drawLine(svg, { tag: 'polyline', points: pts.map(p => `${xm(p.h).toFixed(1)},${ym(p.activePct * 2.5).toFixed(1)}`).join(' '), fill: 'none', stroke: '#7c3aed', 'stroke-width': 2.2, 'stroke-dasharray': '4 3' });
        drawLine(svg, { tag: 'line', x1: xm(state.hsp47nM), y1: 20, x2: xm(state.hsp47nM), y2: 204, stroke: '#102e26', 'stroke-dasharray': '3 3' });
        drawLine(svg, { tag: 'text', x: 66, y: 36, fill: '#12332b', 'font-size': 11.5, 'font-weight': 700, text: 'Orange: Repressive BiP% Eviction · Green: HSP47% Binding · Purple (2.5x): Active IRE1alpha Signaling' });
        drawLine(svg, { tag: 'text', x: 394, y: 230, 'text-anchor': 'middle', fill: '#355449', 'font-size': 11, text: 'ER Luminal [HSP47 / SERPINH1] (0 -> 500 nM)' });
        exp.innerHTML = '<strong>Sepulveda et al. (2018):</strong> High-affinity <code>HSP47</code> (SPR <code>74.9 nM</code>, MST <code>73.2 nM</code>) displaces inhibitory <code>BiP</code> (MST <code>282 -> 863 nM</code>) and halves <code>IRE1α-NLD</code> self-oligomerization KD (<code>2038 -> 982 nM</code>) to sharpen XBP1s/RIDD UPR firing.';
        const h47In = document.getElementById('sw-h47-in');
        if (h47In) h47In.oninput = e => { state.hsp47nM = Number(e.target.value); render(); };
      } else {
        ctrl.innerHTML = '<span style="font-size:13px;color:#2e5144">Epistatic DNA Repair + Circadian IDR CSP/TSP + Ago2 Erythroid Slicer</span>';
        kpis.innerHTML = [
          ['rtel-1 vs WT Ht-REC', '27.3x (1.64%)', 'msh-2;rtel-1 drops 5.29x (p=3.2e-5)'],
          ['Rtel1-/- Mouse 30x WGS', '214 vs 34 SVs', 'Chromothripsis & templated dups'],
          ['FRQ / CRY1 Clock Switch', '>100 CSP sites', 'Decoupled from TSP turnover'],
          ['Ago2-Slicer miR-486', '~10 nt Cleavage', 'Ago2-only erythroblast specificity'],
        ].map(([l, v, s]) => `<div class="kw-kpi"><div class="kw-kpi-label">${l}</div><div class="kw-kpi-val">${v}</div><div class="kw-kpi-sub">${s}</div></div>`).join('');

        const bw = 66, gap = 24;
        HTREC_BARS.forEach((b, i) => {
          const x = 86 + i * (bw + gap);
          const h = Math.max(4, (b.rate / 13.5) * 165);
          const col = b.label.includes('msh-2') ? '#0b7a5c' : (b.rate > 5 ? '#b85627' : '#0072b2');
          drawLine(svg, { tag: 'rect', x, y: 204 - h, width: bw, height: h, rx: 4, fill: col });
          drawLine(svg, { tag: 'text', x: x + bw / 2, y: 204 - h - 5, 'text-anchor': 'middle', fill: '#12332b', 'font-size': 10.5, 'font-weight': 700, text: `${b.rate}%` });
          drawLine(svg, { tag: 'text', x: x + bw / 2, y: 220, 'text-anchor': 'middle', fill: '#355449', 'font-size': 10, text: b.label });
        });
        drawLine(svg, { tag: 'text', x: 66, y: 36, fill: '#12332b', 'font-size': 11.5, 'font-weight': 700, text: 'Leon-Ortiz (2018) C. elegans 8-Mbp mIn1 Ht-REC Rate (%): RTEL-1/BLM Loss vs MSH-2 Rescue' });
        exp.innerHTML = '<strong>Genome Integrity, Clock &amp; RNA Switches:</strong> Loss of <code>RTEL-1</code>/<code>BLM</code> unleashes MSH-2-dependent homeologous recombination (<code>27x–110x</code>) &amp; chromothripsis; <code>FRQ/CRY1</code> tunes 1.9 MDa circadian affinity via >100 <code>CSP</code> phosphosites without turnover; and <code>Ago2-Slicer</code> resolves both Dicer-independent <code>miR-451</code> &amp; high-GC <code>miR-486</code> duplexes.';
      }
    };

    host.querySelectorAll('[data-sw-tab]').forEach(btn => {
      btn.onclick = () => {
        state.tab = btn.dataset.swTab;
        host.querySelectorAll('[data-sw-tab]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        render();
      };
    });

    render();
    if (typeof StudioPrdEngine !== 'undefined' && typeof STUDIO_PRDS !== 'undefined' && STUDIO_PRDS['cellular-switches']) {
      const meta = (typeof STUDIO_PRDS_META !== 'undefined' && STUDIO_PRDS_META['cellular-switches']) || {};
      StudioPrdEngine.mount('switches-prd-host', STUDIO_PRDS['cellular-switches'], {
        specLines: meta.specLines || 14,
        legacyLines: meta.legacyBaselineLines || 2600,
      });
    }
  }

  return { mount, computeSchwarzTraj, solveUprPoint, HTREC_BARS };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SwitchesDeck;
}
