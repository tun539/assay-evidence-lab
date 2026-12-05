'use strict';

/**
 * LlpsFigures: Publication-Grade Multi-Panel Vector Figure Suite
 * Faithfully reproduces quantitative figures from:
 *  - Ribeiro et al. (2019) Nat. Rev. Chem. Fig 1a/b & hydration entropy balance
 *  - Kityk, Kopp & Mayer (2018) Mol. Cell 69 (PDB: 5NRO) Fig 3C/D, 4E-G, 5B
 *  - Reichmann et al. (2018) Mol. Cell 69 Fig 1-3 & Mogk et al. (2018) Fig 1
 *  - Leon-Ortiz et al. (2018) Mol. Cell 69 Fig 1, Fig 2, Fig 5
 *  - Babinchak & Surewicz (2020) Fig 1-4, Avci (2018), Shemesh (2018), Schwarz (2018), Sepulveda (2018)
 */
const LlpsFigures = (() => {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  function svgGridLines(x0, y0, w, h, nY) {
    const out = [];
    for (let i = 0; i <= nY; i++) {
      const y = y0 + (i / nY) * h;
      out.push(`<line x1="${x0}" y1="${y.toFixed(1)}" x2="${x0 + w}" y2="${y.toFixed(1)}" stroke="#e2ece6" stroke-width="1"/>`);
    }
    out.push(`<polyline points="${x0},${y0} ${x0},${y0 + h} ${x0 + w},${y0 + h}" fill="none" stroke="#334155" stroke-width="1.3"/>`);
    return out.join('');
  }

  // 1. Ribeiro et al. (2019) Fig 1a & 1b Dual Free-Energy Landscape
  function renderRibeiroEnergy(thermo) {
    const isMut = Boolean(thermo && (thermo.specId === 'TAU_P301L' || thermo.specId === 'FUS_G156E' || (thermo.fracImmobile || 0) > 0.45));
    const hasAtpOrChap = Boolean(thermo && ((thermo.atpMm || 0) >= 5 || (thermo.pullingForcePN || 0) > 10));
    const gDrop = isMut ? -3.1 : -2.2;
    const gLsptB = hasAtpOrChap ? 4.4 : (isMut ? 1.0 : 3.4);
    const gLspt = isMut ? -6.0 : -4.4;

    const toY1 = g => 100 - g * 7.2;
    const ptsWt = [
      [62, 0.0], [110, 0.0], [134, 4.1], [174, 4.1], [198, -2.2], [250, -2.2], [274, 3.4], [312, 3.4], [336, -4.4], [392, -4.4]
    ];
    const ptsActive = [
      [62, 0.0], [110, 0.0], [134, isMut ? 2.5 : 4.1], [174, isMut ? 2.5 : 4.1], [198, gDrop], [250, gDrop], [274, gLsptB], [312, gLsptB], [336, gLspt], [392, gLspt]
    ];
    const pathD = arr => arr.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${toY1(p[1]).toFixed(1)}`).join(' ');

    const toY2 = g => 248 - g * 5.8;
    const ptsB = [
      [54, 3.4], [96, 3.4], [110, 4.2], [128, 4.2], [146, -3.2], [190, -3.2],
      [204, 0.4], [244, 0.4], [258, -1.8], [296, -1.8], [310, -0.5], [326, -0.5],
      [340, -2.1], [378, -2.1], [392, 2.9], [412, 2.9], [428, -5.8], [478, -5.8]
    ];
    const pathB = ptsB.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${toY2(p[1]).toFixed(1)}`).join(' ');

    const rawDh = Number(thermo?.dHDemixKj ?? thermo?.dH_kJ ?? thermo?.hydration?.dH_kJ ?? -1.40);
    const rawTds = Number(thermo?.minusTdSH2OKj ?? thermo?.minus_TdS_kJ ?? thermo?.hydration?.minus_TdS_kJ ?? -2.21);
    const rawDg = Number(thermo?.dGDemixKj ?? thermo?.dG_kJ ?? (rawDh + rawTds));
    const dH = (Number.isFinite(rawDh) ? rawDh : -1.40).toFixed(2);
    const tds = (Number.isFinite(rawTds) ? rawTds : -2.21).toFixed(2);
    const dG = (Number.isFinite(rawDg) ? rawDg : -3.61).toFixed(2);

    return `<svg viewBox="0 0 600 320" role="img" aria-label="Ribeiro 2019 dual free-energy landscape and hydration enthalpy-entropy split">
      <text x="16" y="18" font-size="11.5" font-weight="700" fill="#0f2922">a · Ribeiro et al. (2019) Fig 1a: Free IDPs -> Droplet -> LSPT (k_BT)</text>
      <text x="415" y="18" font-size="10.5" font-weight="700" fill="#1d4ed8">ΔH=${dH} | -TΔS_H2O=${tds} kJ/mol</text>
      <polyline points="42,26 42,158 408,158" fill="none" stroke="#334155" stroke-width="1.3"/>
      <text x="20" y="96" font-size="11" font-weight="700" fill="#334155">G</text>
      <path d="${pathD(ptsWt)}" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="4 3"/>
      <path d="${pathD(ptsActive)}" fill="none" stroke="#0f4c5c" stroke-width="2.5"/>
      <text x="64" y="${(toY1(0) + 14).toFixed(1)}" font-size="10" font-weight="700" fill="#1e293b">Free IDPs</text>
      <text x="202" y="${(toY1(gDrop) + 14).toFixed(1)}" font-size="10" font-weight="700" fill="#1e293b">Droplet</text>
      <text x="348" y="${(toY1(gLspt) + 14).toFixed(1)}" font-size="10" font-weight="700" fill="#991b1b">LSPT</text>
      <rect x="424" y="34" width="160" height="106" rx="8" fill="#f8fafc" stroke="#cbd5e1"/>
      <text x="434" y="52" font-size="10.5" font-weight="700" fill="#0f172a">Hydration Entropy Driver</text>
      <rect x="434" y="64" width="${Math.min(130, Math.abs(Number(dH)) * 18 + 18).toFixed(0)}" height="12" rx="3" fill="#2563eb"/>
      <text x="434" y="90" font-size="9.5" fill="#1e3a8a">ΔH_demix = ${dH} kJ/mol</text>
      <rect x="434" y="96" width="${Math.min(130, Math.abs(Number(tds)) * 18 + 26).toFixed(0)}" height="12" rx="3" fill="#059669"/>
      <text x="434" y="122" font-size="9.5" fill="#065f46">-TΔS_H2O = ${tds} kJ/mol</text>
      <text x="434" y="135" font-size="9.5" font-weight="700" fill="#0f172a">ΔG_net = ${dG} kJ/mol</text>

      <text x="16" y="176" font-size="11.2" font-weight="700" fill="#0f2922">b · Intramolecular Folding vs Intermolecular Aggregation Funnel (Fig 1b)</text>
      <polyline points="42,196 42,298 584,298" fill="none" stroke="#334155" stroke-width="1.3"/>
      <line x1="46" y1="204" x2="246" y2="204" stroke="#64748b" stroke-width="1.4"/>
      <line x1="256" y1="204" x2="570" y2="204" stroke="#64748b" stroke-width="1.4"/>
      <text x="90" y="198" font-size="9.5" font-weight="700" fill="#475569">Intramolecular interactions</text>
      <text x="348" y="198" font-size="9.5" font-weight="700" fill="#991b1b">Intermolecular interactions</text>
      <path d="${pathB}" fill="none" stroke="#0f4c5c" stroke-width="2.4"/>
      <text x="52" y="${(toY2(3.4) + 12).toFixed(1)}" font-size="9.5" fill="#334155">Unfolded</text>
      <text x="148" y="${(toY2(-3.2) + 13).toFixed(1)}" font-size="9.5" font-weight="700" fill="#065f46">Folded</text>
      <text x="200" y="${(toY2(0.4) + 13).toFixed(1)}" font-size="9" fill="#b45309">Part. folded</text>
      <text x="256" y="${(toY2(-1.8) + 13).toFixed(1)}" font-size="9.5" fill="#9a3412">Oligomers</text>
      <text x="336" y="${(toY2(-2.1) + 13).toFixed(1)}" font-size="9" fill="#9a3412">Amorphous agg.</text>
      <text x="424" y="${(toY2(-5.8) + 12).toFixed(1)}" font-size="9.5" font-weight="700" fill="#991b1b">Amyloid fibrils</text>
      <text x="252" y="313" font-size="10.5" font-weight="700" fill="#334155">Reaction coordinate -></text>
    </svg>`;
  }

  // 2. Kityk, Kopp & Mayer (2018, PDB: 5NRO) Single-Turnover ATPase, HSPA8 Conservation & Luciferase Refolding
  function renderKityk5Nro(mutantFocus) {
    const barsA = [
      { name: 'WT basal', v: 1.0, col: '#64748b' },
      { name: 'WT+σ32', v: 3.7, col: '#0ea5e9' },
      { name: 'WT+DnaJ', v: 11.7, col: '#0f766e' },
      { name: 'WT+Both', v: 23.0, col: '#115e59' },
      { name: 'Q378A+DnaJ', v: 3.0, col: '#f59e0b' },
      { name: 'Q378A+Both', v: 5.0, col: '#d97706' },
      { name: 'D477A+DnaJ', v: 1.7, col: '#f43f5e' },
      { name: 'D477A+Both', v: 5.3, col: '#be123c' },
    ];
    const hspa8 = [
      { name: 'HSPA8 wt', v: 1.0, col: '#0f766e' },
      { name: 'E218A', v: 0.14, col: '#e11d48' },
      { name: 'Q376A', v: 0.22, col: '#d97706' },
      { name: 'D479A', v: 0.19, col: '#be123c' },
    ];
    const maxA = 25;
    const svgBarsA = barsA.map((b, i) => {
      const x = 44 + i * 32, h = (b.v / maxA) * 165, y = 212 - h;
      const hi = mutantFocus && b.name.toLowerCase().includes(mutantFocus.toLowerCase()) ? 'stroke="#0f172a" stroke-width="2"' : '';
      return `<rect x="${x}" y="${y.toFixed(1)}" width="22" height="${h.toFixed(1)}" rx="3" fill="${b.col}" ${hi}/><text x="${x + 11}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="8.8" font-weight="700" fill="#1e293b">${b.v}×</text><text x="${x + 11}" y="226" text-anchor="end" transform="rotate(-38 ${x + 11} 226)" font-size="8.2" fill="#334155">${b.name}</text>`;
    }).join('');

    const svgBarsB = hspa8.map((b, i) => {
      const x = 352 + i * 54, h = b.v * 76, y = 128 - h;
      return `<rect x="${x}" y="${y.toFixed(1)}" width="34" height="${h.toFixed(1)}" rx="3" fill="${b.col}"/><text x="${x + 17}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#1e293b">${Math.round(b.v * 100)}%</text><text x="${x + 17}" y="142" text-anchor="middle" font-size="8.8" fill="#334155">${b.name}</text>`;
    }).join('');

    // Panel C: Luciferase Refolding 0..60 min (Fig 3D/4D)
    const poly = (rate, amp) => {
      const pts = [];
      for (let m = 0; m <= 60; m += 5) {
        const px = 352 + (m / 60) * 215;
        const val = amp * (1 - Math.exp(-rate * m));
        const py = 278 - (val / 85) * 90;
        pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      }
      return pts.join(' ');
    };

    return `<svg viewBox="0 0 600 315" role="img" aria-label="Kityk 2018 PDB 5NRO Hsp70 J-domain synergistic ATPase and luciferase refolding">
      <text x="16" y="18" font-size="10.4" font-weight="700" fill="#0f2922">Fig 3C/4E · DnaK ATPase (basal 0.0007 s⁻¹)</text>
      ${svgGridLines(38, 42, 266, 170, 5)}
      ${svgBarsA}
      <text x="334" y="18" font-size="10.4" font-weight="700" fill="#0f2922">Fig 5B · HSPA8 + Hdj1 (**** p &lt; 0.0001)</text>
      ${svgGridLines(346, 42, 224, 86, 3)}
      ${svgBarsB}
      <text x="334" y="172" font-size="10.4" font-weight="700" fill="#0f2922">Fig 3D/4D · Luciferase Refolding (0->60 min)</text>
      ${svgGridLines(346, 186, 226, 92, 4)}
      <polyline points="${poly(0.072, 78)}" fill="none" stroke="#0f766e" stroke-width="2.5"/>
      <polyline points="${poly(0.036, 31)}" fill="none" stroke="#d97706" stroke-width="2.2" stroke-dasharray="5 3"/>
      <polyline points="${poly(0.029, 24)}" fill="none" stroke="#be123c" stroke-width="2.2" stroke-dasharray="2 3"/>
      <rect x="354" y="186" width="142" height="44" rx="4" fill="rgba(255,255,255,0.88)"/>
      <text x="360" y="198" font-size="8.8" font-weight="700" fill="#0f766e">■ DnaK wt (78%)</text>
      <text x="360" y="211" font-size="8.8" font-weight="700" fill="#d97706">-- Q378A (31%)</text>
      <text x="360" y="224" font-size="8.8" font-weight="700" fill="#be123c">·· D477A (24%, 2.3× Kd)</text>
    </svg>`;
  }

  // 3. Reichmann (2018) ROS/polyP Switch + Mogk (2018) Compartmental Fate Cascade
  function renderReichmannMogk(oxLevelPct) {
    const ros = Math.max(0, Math.min(100, oxLevelPct ?? 45)) / 100;
    const atp = 100 - 50 * ros;
    const polyp = 2 + 38 * ros;
    const hsp33 = 8 + 84 * ros;
    const p20s = 22 + 60 * ros;
    const sg = 4 + 72 * ros;

    const metrics = [
      { k: 'Cellular ATP', v: atp, col: '#0284c7' },
      { k: 'polyP (via PPK)', v: polyp, col: '#7c3aed' },
      { k: 'Hsp33/Get3/Prx', v: hsp33, col: '#d97706' },
      { k: '20S / i20S Act.', v: p20s, col: '#e11d48' },
      { k: 'eIF2a-P SG LLPS', v: sg, col: '#059669' },
    ];
    const bars = metrics.map((m, i) => {
      const x = 44 + i * 52, h = (m.v / 100) * 165, y = 220 - h;
      return `<rect x="${x}" y="${y.toFixed(1)}" width="34" height="${h.toFixed(1)}" rx="4" fill="${m.col}"/><text x="${x + 17}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#0f172a">${m.v.toFixed(0)}%</text><text x="${x + 17}" y="238" text-anchor="end" transform="rotate(-25 ${x + 17} 238)" font-size="8.8" fill="#334155">${m.k}</text>`;
    }).join('');

    const stages = [
      { title: '1. Intermediates (nm)', desc: 'Cleaved / Misfolded', bg: '#e2e8f0', x: 326, y: 46, w: 126 },
      { title: '2. Aggregates 20-200 nm', desc: 'Amyloids & disordered', bg: '#cbd5e1', x: 460, y: 46, w: 128 },
      { title: '3. Inclusions >= 2 um', desc: 'Amyloid / Sequestrosome', bg: '#fecdd3', x: 326, y: 126, w: 126 },
      { title: '4. Disagg -> Native/26S', desc: 'Hsp70+110 (15 pN) / 20S', bg: '#ccfbf1', x: 460, y: 126, w: 128 },
      { title: '5. Autophagy 0.5-1 um', desc: 'V-ATPase lysosome fusion', bg: '#dcfce7', x: 326, y: 206, w: 126 },
      { title: '6. Exophers >= 4 um', desc: 'Extruded inclusion shed', bg: '#fef3c7', x: 460, y: 206, w: 128 },
    ];
    const stageBoxes = stages.map(s => `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="64" rx="7" fill="${s.bg}" stroke="#64748b"/><text x="${s.x + 8}" y="${s.y + 22}" font-size="9.2" font-weight="700" fill="#0f172a">${s.title}</text><text x="${s.x + 8}" y="${s.y + 41}" font-size="8.2" fill="#334155">${s.desc}</text>`).join('');

    return `<svg viewBox="0 0 600 315" role="img" aria-label="Reichmann 2018 ROS proteostasis shift and Mogk 2018 compartmental fates">
      <text x="16" y="18" font-size="10.4" font-weight="700" fill="#0f2922">Reichmann (2018) ROS/HOCl Shift (${(ros * 100).toFixed(0)}% Load)</text>
      ${svgGridLines(34, 48, 274, 172, 4)}
      ${bars}
      <text x="326" y="18" font-size="10.4" font-weight="700" fill="#0f2922">Mogk (2018) Fig 1 · Spatial Clearance Scale</text>
      ${stageBoxes}
    </svg>`;
  }

  // 4. Complete Leon-Ortiz (2018) Fig 1, Fig 2, and Fig 5 Interactive Multi-Panel Reproduction
  function renderLeonOrtizPanel(subFig) {
    if (subFig === 'fig1') {
      const bars = [
        { k: 'WT', v: 0.06, n: '3175', c: '#475569' },
        { k: 'rtel-1', v: 1.64, n: '2625', c: '#0f766e' },
        { k: 'lig-4', v: 0.52, n: '1525', c: '#0284c7' },
        { k: 'rtel-1;lig-4', v: 2.72, n: '1141', c: '#d97706' },
        { k: 'polq-1', v: 0.35, n: '2267', c: '#6366f1' },
        { k: 'rtel-1;polq-1', v: 3.00, n: '400', c: '#b91c1c' },
      ];
      const svgB = bars.map((b, i) => {
        const x = 44 + i * 54, h = (b.v / 3.4) * 145, y = 248 - h;
        return `<rect x="${x}" y="${y.toFixed(1)}" width="34" height="${h.toFixed(1)}" rx="3" fill="${b.c}"/><text x="${x + 17}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#0f172a">${b.v.toFixed(2)}</text><text x="${x + 17}" y="264" text-anchor="middle" font-size="8.6" font-weight="700" fill="#1e293b">${b.k}</text><text x="${x + 17}" y="276" text-anchor="middle" font-size="7.8" fill="#64748b">n=${b.n}</text>`;
      }).join('');
      return `<svg viewBox="0 0 600 315" role="img" aria-label="Leon-Ortiz 2018 Fig 1 mIn1 inversion, NHEJ/TMEJ Ht-REC, and sterility">
        <text x="16" y="18" font-size="11" font-weight="700" fill="#0f2922">A · Chromosome II mIn1 Balanced Inversion Reporter</text>
        <rect x="44" y="32" width="510" height="12" rx="6" fill="#334155"/><rect x="135" y="30" width="6" height="16" fill="#ef4444"/><text x="138" y="27" font-size="9" font-weight="700" fill="#b91c1c" text-anchor="middle">dpy-25</text>
        <rect x="44" y="54" width="510" height="12" rx="6" fill="#64748b"/><rect x="150" y="52" width="6" height="16" fill="#ef4444"/><text x="153" y="79" font-size="9" font-weight="700" fill="#b91c1c" text-anchor="middle">rol-1</text>
        <rect x="215" y="51" width="44" height="18" rx="3" fill="#16a34a"/><text x="237" y="64" font-size="9" font-weight="700" fill="#fff" text-anchor="middle">GFP</text>
        <text x="285" y="79" font-size="9" font-weight="700" fill="#0f172a">mIn1 Inversion</text>
        <text x="16" y="100" font-size="10.8" font-weight="700" fill="#0f2922">B · % Heterologous Recombinant Progeny (p &lt; 0.0001 rtel-1 vs WT)</text>
        ${svgGridLines(36, 106, 336, 142, 4)}
        ${svgB}
        <text x="394" y="100" font-size="10.8" font-weight="700" fill="#0f2922">C · rtel-1 Sterility % (p&lt;0.0001)</text>
        ${svgGridLines(394, 106, 180, 142, 4)}
        <rect x="425" y="${(248 - 0.506 * 130).toFixed(1)}" width="44" height="${(0.506 * 130).toFixed(1)}" rx="3" fill="#64748b"/>
        <text x="447" y="${(243 - 0.506 * 130).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700">50.6%</text>
        <rect x="502" y="${(248 - 0.971 * 130).toFixed(1)}" width="44" height="${(0.971 * 130).toFixed(1)}" rx="3" fill="#be123c"/>
        <text x="524" y="${(243 - 0.971 * 130).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700">97.1%</text>
        <text x="447" y="264" text-anchor="middle" font-size="9">Parental n=185</text>
        <text x="524" y="264" text-anchor="middle" font-size="9" font-weight="700" fill="#be123c">Recomb n=35</text>
      </svg>`;
    }

    if (subFig === 'fig5') {
      const via = [
        { k: 'WT', v: 99.6, c: '#0f172a' }, { k: 'msh-2', v: 98.1, c: '#64748b' },
        { k: 'rtel-1', v: 98.4, c: '#0f766e' }, { k: 'rtel1;msh2', v: 97.3, c: '#0284c7' },
        { k: 'mus81;rtel1', v: 0.0, c: '#be123c' }, { k: 'rcq5;rtel1', v: 0.0, c: '#991b1b' },
      ];
      const svgV = via.map((b, i) => {
        const x = 42 + i * 42, h = (b.v / 100) * 105, y = 148 - h;
        return `<rect x="${x}" y="${y.toFixed(1)}" width="26" height="${Math.max(2, h).toFixed(1)}" rx="2" fill="${b.c}"/><text x="${x + 13}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="8.2" font-weight="700">${b.v === 0 ? '0% Lethal' : b.v.toFixed(0)}</text><text x="${x + 13}" y="162" text-anchor="end" transform="rotate(-24 ${x + 13} 162)" font-size="8">${b.k}</text>`;
      }).join('');
      const mapV = [{ k: 'WT', v: 2.08, c: '#64748b' }, { k: 'msh-2', v: 2.48, c: '#0ea5e9' }, { k: 'rtel-1', v: 5.29, c: '#1e3a8a' }, { k: 'msh-2 rtel-1', v: 3.56, c: '#84cc16' }];
      const svgM = mapV.map((b, i) => {
        const y = 44 + i * 24, w = (b.v / 6.5) * 195;
        return `<rect x="366" y="${y}" width="${w.toFixed(1)}" height="16" rx="3" fill="${b.c}"/><text x="${372 + w}" y="${y + 12}" font-size="9" font-weight="700" fill="#0f172a">${b.v} cM (${b.k})</text>`;
      }).join('');
      const tel = [
        { k: 'Loss -Cre', v: 1.2, c: '#94a3b8' }, { k: 'Loss +Cre', v: 5.9, c: '#0f172a' },
        { k: 'Fragile -Cre', v: 3.8, c: '#94a3b8' }, { k: 'Fragile +Cre', v: 9.7, c: '#be123c' },
        { k: 'IdU -Cre (1.5)', v: 15.0, c: '#0f766e' }, { k: 'IdU +Cre (0.94)', v: 9.4, c: '#d97706' },
      ];
      const svgT = tel.map((b, i) => {
        const x = 68 + i * 82, h = (b.v / 16) * 85, y = 285 - h;
        return `<rect x="${x}" y="${y.toFixed(1)}" width="44" height="${h.toFixed(1)}" rx="3" fill="${b.c}"/><text x="${x + 22}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="8.8" font-weight="700">${b.v}${b.k.startsWith('IdU') ? '×0.1 kb/m' : '%'}</text><text x="${x + 22}" y="299" text-anchor="middle" font-size="8.5" fill="#1e293b">${b.k}</text>`;
      }).join('');
      return `<svg viewBox="0 0 600 315" role="img" aria-label="Leon-Ortiz 2018 Fig 5 lethality, Chr V genetic map distance, telomere fragility, and DNA combing">
        <text x="16" y="18" font-size="10.8" font-weight="700" fill="#0f2922">A · Embryonic Viability (% · mus-81/rcq-5 Synthetic Lethal)</text>
        ${svgGridLines(32, 32, 268, 116, 4)}
        ${svgV}
        <text x="358" y="18" font-size="10.8" font-weight="700" fill="#0f2922">B · Chr. V (dpy-11..unc-42) Map Distance (cM)</text>
        <polyline points="366,34 366,144 580,144" fill="none" stroke="#334155" stroke-width="1.2"/>
        ${svgM}
        <text x="16" y="192" font-size="10.8" font-weight="700" fill="#0f2922">D/E/G · Rtel1 KO (-Cre vs +Cre): Telomere Loss, Fragile Telomeres &amp; Combing Rate (p&lt;0.0001)</text>
        ${svgGridLines(44, 198, 520, 88, 3)}
        ${svgT}
      </svg>`;
    }

    // Default Fig 2: Helicases & DAPI Diakinesis Bodies 6 vs 12
    const fig2a = [
      { k: 'WT', v: 0.06, c: '#475569' }, { k: 'rtel-1', v: 1.64, c: '#0f766e' },
      { k: 'him-6/BLM', v: 6.64, c: '#1e3a8a' }, { k: 'dog-1', v: 0.05, c: '#94a3b8' },
      { k: 'rcq-5', v: 0.06, c: '#94a3b8' }, { k: 'brc-1', v: 1.92, c: '#d97706' },
    ];
    const svg2a = fig2a.map((b, i) => {
      const x = 40 + i * 44, h = (b.v / 7.2) * 110, y = 148 - h;
      return `<rect x="${x}" y="${y.toFixed(1)}" width="28" height="${Math.max(2, h).toFixed(1)}" rx="3" fill="${b.c}"/><text x="${x + 14}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="8.6" font-weight="700">${b.v}%</text><text x="${x + 14}" y="162" text-anchor="end" transform="rotate(-22 ${x + 14} 162)" font-size="8">${b.k}</text>`;
    }).join('');
    // Fig 2F DAPI Bodies Histogram bins [6,7,8,9,10,11,12]
    const bins = [6, 7, 8, 9, 10, 11, 12];
    const dWt = [96, 2, 0, 0, 0, 0, 0];
    const dHim6 = [13, 35, 35, 10, 7, 0, 0];
    const dRtelSyp = [0, 3, 2, 5, 11, 41, 38];
    const svgDapi = bins.map((bn, idx) => {
      const gx = 56 + idx * 72;
      const hw = (dWt[idx] / 100) * 86, hh = (dHim6[idx] / 100) * 86, hrs = (dRtelSyp[idx] / 100) * 86;
      return `<rect x="${gx}" y="${(286 - hw).toFixed(1)}" width="16" height="${hw.toFixed(1)}" fill="#0f766e"/>
              <rect x="${gx + 18}" y="${(286 - hh).toFixed(1)}" width="16" height="${hh.toFixed(1)}" fill="#d97706"/>
              <rect x="${gx + 36}" y="${(286 - hrs).toFixed(1)}" width="16" height="${hrs.toFixed(1)}" fill="#4338ca"/>
              <text x="${gx + 26}" y="300" text-anchor="middle" font-size="9.5" font-weight="700">${bn}</text>`;
    }).join('');

    return `<svg viewBox="0 0 600 315" role="img" aria-label="Leon-Ortiz 2018 Fig 2 BLM/BRCA1 Ht-REC, sterility, and DAPI diakinesis distribution">
      <text x="16" y="18" font-size="10.8" font-weight="700" fill="#0f2922">A/C · Helicase &amp; BRCA1 % Ht-REC (p &lt; 0.0001)</text>
      ${svgGridLines(34, 34, 272, 114, 4)}
      ${svg2a}
      <text x="336" y="18" font-size="10.8" font-weight="700" fill="#0f2922">B/D · Recombinant Sterility %</text>
      ${svgGridLines(342, 34, 232, 114, 4)}
      <rect x="358" y="144" width="38" height="4" fill="#94a3b8"/><text x="377" y="140" font-size="8.5" text-anchor="middle">him6 3%</text>
      <rect x="404" y="42" width="38" height="106" fill="#be123c"/><text x="423" y="39" font-size="8.5" text-anchor="middle" font-weight="700" fill="#be123c">100%</text>
      <rect x="470" y="136" width="38" height="12" fill="#94a3b8"/><text x="489" y="132" font-size="8.5" text-anchor="middle">brc1 10%</text>
      <rect x="516" y="71" width="38" height="77" fill="#d97706"/><text x="535" y="67" font-size="8.5" text-anchor="middle" font-weight="700" fill="#b45309">72.2%</text>
      <text x="16" y="190" font-size="10.8" font-weight="700" fill="#0f2922">F/G · DAPI Diakinesis Bodies per Oocyte (6 Bivalents vs 7-12 Univalents)</text>
      <text x="392" y="190" font-size="9" font-weight="700"><tspan fill="#0f766e">■ WT (6)</tspan> <tspan fill="#d97706">■ him-6</tspan> <tspan fill="#4338ca">■ rtel-1;syp-2</tspan></text>
      ${svgGridLines(44, 198, 520, 88, 3)}
      ${svgDapi}
    </svg>`;
  }

  // 5. Babinchak (2020) LSPT/Amyloid + Avci (2018) ERAD-L/M + Shemesh (2018) Germline Reset
  function renderBabinchakAvciShemesh() {
    const lagPts = [], larksPts = [], sCurve = (t, t50, k) => 100 / (1 + Math.exp(-k * (t - t50)));
    for (let h = 0; h <= 24; h += 1.5) {
      const px = 42 + (h / 24) * 238;
      lagPts.push(`${px.toFixed(1)},${(148 - sCurve(h, 9.5, 0.72) * 1.04).toFixed(1)}`);
      larksPts.push(`${px.toFixed(1)},${(148 - sCurve(h, 5.0, 0.35) * 0.42).toFixed(1)}`);
    }
    // Avci & Lemberg (2018) ERAD-L (Der1) vs ERAD-M (Dfm1) + Shemesh (2018) V-ATPase germline reset
    const shPts = [];
    for (let m = 0; m <= 60; m += 5) {
      const px = 342 + (m / 60) * 232;
      const agg = 96 * Math.exp(-0.048 * m) + 4;
      shPts.push(`${px.toFixed(1)},${(282 - agg * 0.88).toFixed(1)}`);
    }
    return `<svg viewBox="0 0 600 315" role="img" aria-label="Babinchak 2020 ThT amyloid maturation, Avci 2018 ERAD-L/M, and Shemesh 2018 V-ATPase reset">
      <text x="16" y="18" font-size="10.8" font-weight="700" fill="#0f2922">Babinchak et al. (2020) Fig 2-4 · Cross-β ThT Nucleation vs LARKS</text>
      ${svgGridLines(38, 34, 246, 114, 4)}
      <polyline points="${lagPts.join(' ')}" fill="none" stroke="#be123c" stroke-width="2.5"/>
      <polyline points="${larksPts.join(' ')}" fill="none" stroke="#0f766e" stroke-width="2.2" stroke-dasharray="5 3"/>
      <text x="160" y="64" font-size="9" font-weight="700" fill="#be123c">Steric Zipper (4.7 Å / 10-12 Å)</text>
      <text x="160" y="114" font-size="9" font-weight="700" fill="#0f766e">Reversible LARKS gel</text>
      <text x="336" y="18" font-size="10.8" font-weight="700" fill="#0f2922">Avci &amp; Lemberg (2018) ERAD-L vs ERAD-M</text>
      <rect x="338" y="38" width="116" height="98" rx="8" fill="#eff6ff" stroke="#3b82f6"/>
      <text x="348" y="58" font-size="9.5" font-weight="700" fill="#1e3a8a">ERAD-L (Der1)</text>
      <text x="348" y="76" font-size="8.6" fill="#334155">Usa1-Hrd1-Hrd3-Yos9</text>
      <text x="348" y="92" font-size="8.6" fill="#334155">Lumenal retrotransloc.</text>
      <text x="348" y="114" font-size="9" font-weight="700" fill="#1d4ed8">-> Ubx2 -> Cdc48</text>
      <rect x="466" y="38" width="118" height="98" rx="8" fill="#fef3c7" stroke="#d97706"/>
      <text x="476" y="58" font-size="9.5" font-weight="700" fill="#92400e">ERAD-M (Dfm1)</text>
      <text x="476" y="76" font-size="8.6" fill="#334155">Rhomboid lipid thins</text>
      <text x="476" y="92" font-size="8.6" fill="#334155">SHP box -> Cdc48</text>
      <text x="476" y="114" font-size="8.5" font-weight="700" fill="#b45309">dfm1Δ -> ChrII Hrd1</text>

      <text x="16" y="182" font-size="10.8" font-weight="700" fill="#0f2922">Jee (2018) miR-486 Ago2 vs Dunlap (2018) FRQ-WCC Clock</text>
      <rect x="24" y="198" width="262" height="86" rx="8" fill="#f8fafc" stroke="#cbd5e1"/>
      <text x="36" y="218" font-size="9.5" font-weight="700" fill="#0f2922">Erythroid Ago2 Slicing (3'U vs Canonical):</text>
      <text x="36" y="238" font-size="9" fill="#334155">• miR-451: Dicer-independent Ago2 + PARN trimming</text>
      <text x="36" y="255" font-size="9" fill="#334155">• miR-486: Dicer duplex -> Ago2 star-strand nick</text>
      <text x="36" y="272" font-size="9" font-weight="700" fill="#0f766e">• FRQ/PER IDR: ~50-100 CK1 phosphosite rack (24h)</text>

      <text x="336" y="182" font-size="10.8" font-weight="700" fill="#0f2922">Shemesh (2018) Germline V-ATPase Aggregate Reset</text>
      ${svgGridLines(338, 194, 242, 92, 3)}
      <polyline points="${shPts.join(' ')}" fill="none" stroke="#059669" stroke-width="2.5"/>
      <text x="386" y="216" font-size="8.8" font-weight="700" fill="#065f46">MSP -> GLD-1↓ -> V-ATPase↑ -> -34% ATP/ADP</text>
    </svg>`;
  }

  return {
    esc,
    renderRibeiroEnergy,
    renderKityk5Nro,
    renderReichmannMogk,
    renderLeonOrtizPanel,
    renderBabinchakAvciShemesh,
  };
})();

if (typeof globalThis !== 'undefined') globalThis.LlpsFigures = LlpsFigures;
if (typeof module !== 'undefined' && module.exports) module.exports = LlpsFigures;
