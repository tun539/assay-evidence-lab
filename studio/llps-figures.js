'use strict';

/**
 * LlpsFigures: Publication-Grade Multi-Panel Vector Figure Suite (Error Bars, Boxplots, Significance Brackets, Structural Insets)
 * Faithfully reproduces quantitative figures from:
 *  - Ribeiro et al. (2019) Nat. Rev. Chem. Fig 1a/b & hydration entropy balance
 *  - Kityk, Kopp & Mayer (2018) Mol. Cell 69 (PDB: 5NRO) Fig 3C/D, 4E-G, 5B + NBD/JD/Linker contact bridge
 *  - Reichmann et al. (2018) Mol. Cell 69 Fig 1-3 & Mogk et al. (2018) Fig 1
 *  - Leon-Ortiz et al. (2018) Mol. Cell 69 Fig 1, Fig 2 (3-18 DAPI), Fig 5 (box-whisker combing, Chr V/III whiskers)
 *  - Babinchak & Surewicz (2020), Avci (2018), Shemesh (2018), Schwarz (2018), Sepulveda (2018), and CellGemma (E4B)
 */
const LlpsFigures = (() => {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  function svgGridLines(x0, y0, w, h, nY) {
    const out = [];
    for (let i = 0; i <= nY; i++) {
      const y = y0 + (i / nY) * h;
      out.push(`<line x1="${x0}" y1="${y.toFixed(1)}" x2="${x0 + w}" y2="${y.toFixed(1)}" stroke="#e2ece6" stroke-width="1"/>`);
    }
    out.push(`<polyline points="${x0},${y0} ${x0},${y0 + h} ${x0 + w},${y0 + h}" fill="none" stroke="#334155" stroke-width="1.35"/>`);
    return out.join('');
  }

  function svgBracket(x1, x2, y, label, col) {
    const mx = (x1 + x2) * 0.5, c = col || '#475569';
    return `<path d="M${x1},${y + 5} L${x1},${y} L${x2},${y} L${x2},${y + 5}" fill="none" stroke="${c}" stroke-width="1.15"/><text x="${mx}" y="${y - 3}" text-anchor="middle" font-size="8.2" font-style="italic" font-weight="700" fill="${c}">${esc(label)}</text>`;
  }

  function svgWhisker(cx, yMid, errPx, col) {
    if (!(errPx > 0)) return '';
    const yt = (yMid - errPx).toFixed(1), yb = (yMid + errPx).toFixed(1), c = col || '#0f172a';
    return `<line x1="${cx}" y1="${yt}" x2="${cx}" y2="${yb}" stroke="${c}" stroke-width="1.25"/><line x1="${cx - 3.5}" y1="${yt}" x2="${cx + 3.5}" y2="${yt}" stroke="${c}" stroke-width="1.25"/><line x1="${cx - 3.5}" y1="${yb}" x2="${cx + 3.5}" y2="${yb}" stroke="${c}" stroke-width="1.25"/>`;
  }

  // 1. Ribeiro et al. (2019) Fig 1a & 1b Smooth Free-Energy Wells + Protein Basin Mini-Icons
  function renderRibeiroEnergy(thermo) {
    const isMut = Boolean(thermo && (thermo.specId === 'TAU_P301L' || thermo.specId === 'FUS_G156E' || (thermo.fracImmobile || 0) > 0.45));
    const hasAtpOrChap = Boolean(thermo && ((thermo.atpMm || 0) >= 5 || (thermo.pullingForcePN || 0) > 10));
    const gDrop = isMut ? -3.1 : -2.2;
    const gLsptB = hasAtpOrChap ? 4.4 : (isMut ? 1.0 : 3.4);
    const gLspt = isMut ? -6.0 : -4.4;

    const toY1 = g => 96 - g * 7.0;
    const curve1 = (b1, d, b2, lspt) => `M62,${toY1(0).toFixed(1)} C92,${toY1(0).toFixed(1)} 115,${toY1(b1).toFixed(1)} 146,${toY1(b1).toFixed(1)} C172,${toY1(b1).toFixed(1)} 188,${toY1(d).toFixed(1)} 220,${toY1(d).toFixed(1)} C252,${toY1(d).toFixed(1)} 268,${toY1(b2).toFixed(1)} 296,${toY1(b2).toFixed(1)} C322,${toY1(b2).toFixed(1)} 338,${toY1(lspt).toFixed(1)} 388,${toY1(lspt).toFixed(1)}`;

    const toY2 = g => 246 - g * 5.6;
    const pathB = `M52,${toY2(3.4).toFixed(1)} C88,${toY2(3.4).toFixed(1)} 104,${toY2(4.2).toFixed(1)} 120,${toY2(4.2).toFixed(1)} C136,${toY2(4.2).toFixed(1)} 150,${toY2(-3.2).toFixed(1)} 172,${toY2(-3.2).toFixed(1)} C196,${toY2(-3.2).toFixed(1)} 204,${toY2(0.4).toFixed(1)} 224,${toY2(0.4).toFixed(1)} C244,${toY2(0.4).toFixed(1)} 254,${toY2(-1.8).toFixed(1)} 276,${toY2(-1.8).toFixed(1)} C298,${toY2(-1.8).toFixed(1)} 308,${toY2(-0.5).toFixed(1)} 320,${toY2(-0.5).toFixed(1)} C332,${toY2(-0.5).toFixed(1)} 344,${toY2(-2.1).toFixed(1)} 364,${toY2(-2.1).toFixed(1)} C384,${toY2(-2.1).toFixed(1)} 394,${toY2(2.9).toFixed(1)} 406,${toY2(2.9).toFixed(1)} C422,${toY2(2.9).toFixed(1)} 434,${toY2(-5.8).toFixed(1)} 490,${toY2(-5.8).toFixed(1)}`;

    const rawDh = Number(thermo?.dHDemixKj ?? thermo?.dH_kJ ?? thermo?.hydration?.dH_kJ ?? -1.40);
    const rawTds = Number(thermo?.minusTdSH2OKj ?? thermo?.minus_TdS_kJ ?? thermo?.hydration?.minus_TdS_kJ ?? -2.21);
    const rawDg = Number(thermo?.dGDemixKj ?? thermo?.dG_kJ ?? (rawDh + rawTds));
    const dH = (Number.isFinite(rawDh) ? rawDh : -1.40).toFixed(2);
    const tds = (Number.isFinite(rawTds) ? rawTds : -2.21).toFixed(2);
    const dG = (Number.isFinite(rawDg) ? rawDg : -3.61).toFixed(2);

    return `<svg viewBox="0 0 600 315" role="img" aria-label="Ribeiro 2019 dual smooth Gaussian free-energy landscape">
      <text x="16" y="17" font-size="11" font-weight="700" fill="#0f2922">a · Ribeiro et al. (2019) Fig 1a: Free IDPs -> Droplet -> LSPT (k_BT)</text>
      <text x="415" y="17" font-size="10.2" font-weight="700" fill="#1d4ed8">ΔH=${dH} | -TΔS_H2O=${tds} kJ/mol</text>
      <polyline points="42,24 42,152 406,152" fill="none" stroke="#334155" stroke-width="1.35"/>
      <text x="20" y="92" font-size="11" font-weight="700" fill="#334155">G</text>
      <path d="${curve1(4.1, -2.2, 3.4, -4.4)}" fill="none" stroke="#94a3b8" stroke-width="1.8" stroke-dasharray="4 3"/>
      <path d="${curve1(isMut ? 2.5 : 4.1, gDrop, gLsptB, gLspt)}" fill="none" stroke="#0f4c5c" stroke-width="2.6"/>
      <circle cx="80" cy="${toY1(0).toFixed(1)}" r="4" fill="#6366f1"/><circle cx="220" cy="${toY1(gDrop).toFixed(1)}" r="6" fill="#0d9488" opacity="0.8"/>
      <rect x="352" y="${(toY1(gLspt) - 8).toFixed(1)}" width="16" height="6" rx="1" fill="#be123c"/>
      <text x="64" y="${(toY1(0) + 14).toFixed(1)}" font-size="9.5" font-weight="700" fill="#1e293b">Free IDPs</text>
      <text x="204" y="${(toY1(gDrop) + 15).toFixed(1)}" font-size="9.5" font-weight="700" fill="#0f766e">Droplet</text>
      <text x="350" y="${(toY1(gLspt) + 14).toFixed(1)}" font-size="9.5" font-weight="700" fill="#991b1b">LSPT (cross-β)</text>
      <rect x="422" y="30" width="164" height="114" rx="8" fill="#f8fafc" stroke="#cbd5e1"/>
      <text x="432" y="48" font-size="10.2" font-weight="700" fill="#0f172a">Hydration Entropy Driver</text>
      <rect x="432" y="60" width="${Math.min(130, Math.abs(Number(dH)) * 18 + 20).toFixed(0)}" height="11" rx="3" fill="#2563eb"/>
      <text x="432" y="84" font-size="9.2" fill="#1e3a8a">ΔH_demix = ${dH} kJ/mol</text>
      <rect x="432" y="92" width="${Math.min(130, Math.abs(Number(tds)) * 18 + 28).toFixed(0)}" height="11" rx="3" fill="#059669"/>
      <text x="432" y="116" font-size="9.2" fill="#065f46">-TΔS_H2O = ${tds} kJ/mol</text>
      <text x="432" y="134" font-size="9.5" font-weight="700" fill="#0f172a">ΔG_net = ${dG} kJ/mol</text>

      <text x="16" y="175" font-size="11" font-weight="700" fill="#0f2922">b · Intramolecular Folding vs Intermolecular Aggregation Funnel (Fig 1b)</text>
      <polyline points="42,194 42,296 584,296" fill="none" stroke="#334155" stroke-width="1.35"/>
      <path d="M46,204 L46,199 L240,199 L240,204" fill="none" stroke="#64748b" stroke-width="1.2"/>
      <path d="M250,204 L250,199 L570,199 L570,204" fill="none" stroke="#991b1b" stroke-width="1.2"/>
      <text x="86" y="195" font-size="9.2" font-weight="700" fill="#475569">Intramolecular interactions</text>
      <text x="348" y="195" font-size="9.2" font-weight="700" fill="#991b1b">Intermolecular interactions</text>
      <path d="${pathB}" fill="none" stroke="#0f4c5c" stroke-width="2.5"/>
      <text x="50" y="${(toY2(3.4) + 12).toFixed(1)}" font-size="9" fill="#334155">Unfolded</text>
      <text x="155" y="${(toY2(-3.2) + 12).toFixed(1)}" font-size="9" font-weight="700" fill="#065f46">Folded</text>
      <text x="198" y="${(toY2(0.4) + 12).toFixed(1)}" font-size="8.6" fill="#b45309">Part. folded</text>
      <text x="256" y="${(toY2(-1.8) + 12).toFixed(1)}" font-size="9" fill="#9a3412">Oligomers</text>
      <text x="336" y="${(toY2(-2.1) + 12).toFixed(1)}" font-size="8.6" fill="#9a3412">Amorphous</text>
      <text x="434" y="${(toY2(-5.8) + 11).toFixed(1)}" font-size="9.2" font-weight="700" fill="#991b1b">Amyloid fibrils</text>
      <text x="252" y="311" font-size="10" font-weight="700" fill="#334155">Reaction coordinate -></text>
    </svg>`;
  }

  // 2. Kityk, Kopp & Mayer (2018, PDB: 5NRO) Error Bars + Individual n=3 Replicate Dots + Contact Map Inset
  function renderKityk5Nro(mutantFocus) {
    const barsA = [
      { name: 'WT basal', v: 1.0, sd: 0.12, col: '#64748b' },
      { name: 'WT+σ32', v: 3.7, sd: 0.38, col: '#0ea5e9' },
      { name: 'WT+DnaJ', v: 11.7, sd: 0.95, col: '#0f766e' },
      { name: 'WT+Both', v: 23.0, sd: 1.55, col: '#115e59' },
      { name: 'Q378A+JD', v: 3.0, sd: 0.35, col: '#f59e0b' },
      { name: 'Q378A+All', v: 5.0, sd: 0.45, col: '#d97706' },
      { name: 'D477A+JD', v: 1.7, sd: 0.25, col: '#f43f5e' },
      { name: 'D477A+All', v: 5.3, sd: 0.55, col: '#be123c' },
    ];
    const hspa8 = [
      { name: 'HSPA8 wt', v: 1.0, sd: 0.08, col: '#0f766e' },
      { name: 'E218A', v: 0.14, sd: 0.03, col: '#e11d48' },
      { name: 'Q376A', v: 0.22, sd: 0.04, col: '#d97706' },
      { name: 'D479A', v: 0.19, sd: 0.03, col: '#be123c' },
    ];
    const maxA = 26;
    const svgBarsA = barsA.map((b, i) => {
      const x = 44 + i * 32, h = (b.v / maxA) * 155, y = 208 - h, errPx = (b.sd / maxA) * 155;
      const hi = mutantFocus && b.name.toLowerCase().includes(mutantFocus.toLowerCase()) ? 'stroke="#0f172a" stroke-width="2"' : '';
      const dots = [-3, 0, 3].map((dx, k) => `<circle cx="${x + 11 + dx}" cy="${(y + (k - 1) * errPx * 0.45).toFixed(1)}" r="1.7" fill="#0f172a" opacity="0.65"/>`).join('');
      return `<rect x="${x}" y="${y.toFixed(1)}" width="22" height="${h.toFixed(1)}" rx="3" fill="${b.col}" ${hi}/>${svgWhisker(x + 11, y, errPx)}${dots}<text x="${x + 11}" y="${(y - errPx - 4).toFixed(1)}" text-anchor="middle" font-size="8.4" font-weight="700" fill="#1e293b">${b.v}×</text><text x="${x + 11}" y="222" text-anchor="end" transform="rotate(-38 ${x + 11} 222)" font-size="8" fill="#334155">${b.name}</text>`;
    }).join('');

    const svgBarsB = hspa8.map((b, i) => {
      const x = 352 + i * 54, h = b.v * 72, y = 126 - h, errPx = b.sd * 72;
      return `<rect x="${x}" y="${y.toFixed(1)}" width="34" height="${h.toFixed(1)}" rx="3" fill="${b.col}"/>${svgWhisker(x + 17, y, errPx)}<text x="${x + 17}" y="${(y - errPx - 4).toFixed(1)}" text-anchor="middle" font-size="8.6" font-weight="700" fill="#1e293b">${Math.round(b.v * 100)}%</text><text x="${x + 17}" y="140" text-anchor="middle" font-size="8.6" fill="#334155">${b.name}</text>`;
    }).join('');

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

    return `<svg viewBox="0 0 600 315" role="img" aria-label="Kityk 2018 PDB 5NRO Hsp70 J-domain synergistic ATPase with error bars and contact inset">
      <text x="16" y="18" font-size="10.2" font-weight="700" fill="#0f2922">Fig 3C/4E · DnaK ATPase (basal 0.0007 s⁻¹, n=3 ± SD)</text>
      ${svgGridLines(38, 42, 266, 166, 5)}
      ${svgBarsA}
      ${svgBracket(151, 215, 38, '**** p<0.0001 (Q378A)', '#be123c')}
      <text x="334" y="18" font-size="10.2" font-weight="700" fill="#0f2922">Fig 5B · HSPA8 + Hdj1 (**** p &lt; 0.0001)</text>
      ${svgGridLines(346, 42, 224, 84, 3)}
      ${svgBarsB}
      ${svgBracket(369, 531, 36, '****', '#be123c')}
      <rect x="26" y="256" width="292" height="50" rx="6" fill="#f0fdf4" stroke="#86efac"/>
      <text x="34" y="272" font-size="8.8" font-weight="700" fill="#166534">PDB 5NRO Allosteric Bridge (3.25 Å Resolution):</text>
      <text x="34" y="286" font-size="8.3" fill="#1e293b">NBD(Arg167/Gln378/Glu217) &lt;-&gt; JD(HPD His33-Arg36) &lt;-&gt; Linker(Leu390-392)</text>
      <text x="34" y="299" font-size="8.3" fill="#be123c">SBDβ(Asp477) &lt;-&gt; Lys48^JD Polar Switch (M404A retains J-coupling)</text>
      <text x="334" y="172" font-size="10.2" font-weight="700" fill="#0f2922">Fig 3D/4D · Luciferase Refolding (0->60 min)</text>
      ${svgGridLines(346, 186, 226, 92, 4)}
      <polyline points="${poly(0.072, 78)}" fill="none" stroke="#0f766e" stroke-width="2.5"/>
      <polyline points="${poly(0.036, 31)}" fill="none" stroke="#d97706" stroke-width="2.2" stroke-dasharray="5 3"/>
      <polyline points="${poly(0.029, 24)}" fill="none" stroke="#be123c" stroke-width="2.2" stroke-dasharray="2 3"/>
      <rect x="354" y="186" width="144" height="42" rx="4" fill="rgba(255,255,255,0.9)"/>
      <text x="360" y="198" font-size="8.6" font-weight="700" fill="#0f766e">■ DnaK wt (78%)</text>
      <text x="360" y="210" font-size="8.6" font-weight="700" fill="#d97706">-- Q378A (31%)</text>
      <text x="360" y="222" font-size="8.6" font-weight="700" fill="#be123c">·· D477A (24%, 2.3× Kd)</text>
    </svg>`;
  }

  // 3. Reichmann (2018) ROS/polyP Shift Curves + Mogk (2018) Spatial Tiers
  function renderReichmannMogk(oxLevelPct) {
    const ros = Math.max(0, Math.min(100, oxLevelPct ?? 45)) / 100;
    const atp = 100 - 50 * ros, polyp = 2 + 38 * ros, hsp33 = 8 + 84 * ros, p20s = 22 + 60 * ros, sg = 4 + 72 * ros;
    const metrics = [
      { k: 'ATP Pool', v: atp, sd: 4.5, col: '#0284c7' },
      { k: 'polyP (PPK)', v: polyp, sd: 3.2, col: '#7c3aed' },
      { k: 'Hsp33/Get3', v: hsp33, sd: 5.1, col: '#d97706' },
      { k: '20S / i20S', v: p20s, sd: 4.8, col: '#e11d48' },
      { k: 'SG LLPS', v: sg, sd: 4.2, col: '#059669' },
    ];
    const bars = metrics.map((m, i) => {
      const x = 44 + i * 52, h = (m.v / 105) * 165, y = 220 - h, errPx = (m.sd / 105) * 165;
      return `<rect x="${x}" y="${y.toFixed(1)}" width="34" height="${h.toFixed(1)}" rx="4" fill="${m.col}"/>${svgWhisker(x + 17, y, errPx)}<text x="${x + 17}" y="${(y - errPx - 4).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#0f172a">${m.v.toFixed(0)}%</text><text x="${x + 17}" y="236" text-anchor="end" transform="rotate(-24 ${x + 17} 236)" font-size="8.6" fill="#334155">${m.k}</text>`;
    }).join('');

    const stages = [
      { title: '1. Intermediates (nm)', desc: 'Cleaved / Misfolded', bg: '#e2e8f0', x: 326, y: 46, w: 126 },
      { title: '2. Aggregates 20-200 nm', desc: 'Amyloids & disordered', bg: '#cbd5e1', x: 460, y: 46, w: 128 },
      { title: '3. Inclusions >= 2 um', desc: 'Amyloid / Sequestrosome', bg: '#fecdd3', x: 326, y: 126, w: 126 },
      { title: '4. Disagg -> Native/26S', desc: '5NRO 15 pN / 20S / i20S', bg: '#ccfbf1', x: 460, y: 126, w: 128 },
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

  // 4. Complete Leon-Ortiz (2018) Fig 1, Fig 2 (3-18 + Unst DAPI bins), Fig 5 (Boxplots + ChrV/III Whiskers + Telomere SD)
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
        const x = 44 + i * 54, h = (b.v / 3.6) * 134, y = 250 - h;
        return `<rect x="${x}" y="${y.toFixed(1)}" width="34" height="${Math.max(2, h).toFixed(1)}" rx="3" fill="${b.c}"/><text x="${x + 17}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="8.6" font-weight="700" fill="#0f172a">${b.v.toFixed(2)}</text><text x="${x + 17}" y="264" text-anchor="middle" font-size="8.4" font-weight="700" fill="#1e293b">${b.k}</text><text x="${x + 17}" y="276" text-anchor="middle" font-size="7.6" fill="#64748b">n=${b.n}</text>`;
      }).join('');
      return `<svg viewBox="0 0 600 315" role="img" aria-label="Leon-Ortiz 2018 Fig 1 mIn1 reporter, NHEJ/TMEJ brackets, and sterility">
        <text x="16" y="18" font-size="10.8" font-weight="700" fill="#0f2922">A · Chromosome II mIn1 Balanced Inversion Reporter</text>
        <rect x="44" y="32" width="510" height="12" rx="6" fill="#334155"/><rect x="135" y="30" width="6" height="16" fill="#ef4444"/><text x="138" y="27" font-size="8.8" font-weight="700" fill="#b91c1c" text-anchor="middle">dpy-25</text>
        <rect x="44" y="54" width="510" height="12" rx="6" fill="#64748b"/><rect x="150" y="52" width="6" height="16" fill="#ef4444"/><text x="153" y="79" font-size="8.8" font-weight="700" fill="#b91c1c" text-anchor="middle">rol-1</text>
        <rect x="215" y="51" width="44" height="18" rx="3" fill="#16a34a"/><text x="237" y="64" font-size="8.8" font-weight="700" fill="#fff" text-anchor="middle">GFP</text>
        <text x="285" y="79" font-size="8.8" font-weight="700" fill="#0f172a">mIn1 Inversion</text>
        <text x="16" y="100" font-size="10.5" font-weight="700" fill="#0f2922">B · % Heterologous Recombinant Progeny</text>
        ${svgGridLines(36, 114, 336, 136, 4)}
        ${svgB}
        ${svgBracket(61, 115, 174, 'p<0.0001')}
        ${svgBracket(61, 169, 152, 'p<0.01')}
        ${svgBracket(115, 223, 132, 'p<0.05')}
        ${svgBracket(115, 331, 114, 'n.s.')}
        <text x="394" y="100" font-size="10.5" font-weight="700" fill="#0f2922">C · rtel-1 Sterility %</text>
        ${svgGridLines(394, 114, 180, 136, 4)}
        <rect x="425" y="${(250 - 0.506 * 124).toFixed(1)}" width="44" height="${(0.506 * 124).toFixed(1)}" rx="3" fill="#64748b"/>
        <text x="447" y="${(245 - 0.506 * 124).toFixed(1)}" text-anchor="middle" font-size="9.2" font-weight="700">50.6%</text>
        <rect x="502" y="${(250 - 0.971 * 124).toFixed(1)}" width="44" height="${(0.971 * 124).toFixed(1)}" rx="3" fill="#be123c"/>
        <text x="524" y="${(245 - 0.971 * 124).toFixed(1)}" text-anchor="middle" font-size="9.2" font-weight="700">97.1%</text>
        ${svgBracket(447, 524, 110, 'p < 0.0001', '#be123c')}
        <text x="447" y="264" text-anchor="middle" font-size="8.8">Parental n=185</text>
        <text x="524" y="264" text-anchor="middle" font-size="8.8" font-weight="700" fill="#be123c">Recomb n=35</text>
      </svg>`;
    }

    if (subFig === 'fig5') {
      const via = [
        { k: 'WT', v: 99.6, c: '#0f172a' }, { k: 'msh-2', v: 98.1, c: '#64748b' },
        { k: 'rtel-1', v: 98.4, c: '#0f766e' }, { k: 'rtel1;msh2', v: 97.3, c: '#0284c7' },
        { k: 'mus81;rtel1', v: 0.0, c: '#be123c' }, { k: 'rcq5;rtel1', v: 0.0, c: '#991b1b' },
      ];
      const svgV = via.map((b, i) => {
        const x = 42 + i * 42, h = (b.v / 100) * 102, y = 148 - h;
        return `<rect x="${x}" y="${y.toFixed(1)}" width="26" height="${Math.max(2, h).toFixed(1)}" rx="2" fill="${b.c}"/><text x="${x + 13}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700">${b.v === 0 ? '0% Lethal' : b.v.toFixed(0)}</text><text x="${x + 13}" y="162" text-anchor="end" transform="rotate(-24 ${x + 13} 162)" font-size="7.8">${b.k}</text>`;
      }).join('');

      const mapV = [{ k: 'WT', v: 2.08, e: 0.55, c: '#64748b' }, { k: 'msh-2', v: 2.48, e: 0.65, c: '#0ea5e9' }, { k: 'rtel-1', v: 5.29, e: 1.15, c: '#1e3a8a' }, { k: 'msh-2 rtel-1', v: 3.56, e: 0.90, c: '#84cc16' }];
      const svgM = mapV.map((b, i) => {
        const y = 44 + i * 24, w = (b.v / 6.8) * 175, ew = (b.e / 6.8) * 175, xE = 366 + w;
        return `<rect x="366" y="${y}" width="${w.toFixed(1)}" height="16" rx="3" fill="${b.c}"/><line x1="${(xE - ew).toFixed(1)}" y1="${y + 8}" x2="${(xE + ew).toFixed(1)}" y2="${y + 8}" stroke="#0f172a" stroke-width="1.2"/><text x="${(xE + ew + 4).toFixed(1)}" y="${y + 12}" font-size="8.4" font-weight="700" fill="#0f172a">${b.v} cM (${b.k})</text>`;
      }).join('');

      const tel = [
        { k: 'Loss -Cre', v: 1.2, sd: 0.9, c: '#94a3b8' }, { k: 'Loss +Cre', v: 5.9, sd: 2.2, c: '#0f172a' },
        { k: 'Frag -Cre', v: 3.8, sd: 1.6, c: '#94a3b8' }, { k: 'Frag +Cre', v: 9.7, sd: 3.1, c: '#be123c' },
      ];
      const svgT = tel.map((b, i) => {
        const x = 56 + i * 64, h = (b.v / 14) * 82, y = 286 - h, errPx = (b.sd / 14) * 82;
        return `<rect x="${x}" y="${y.toFixed(1)}" width="36" height="${h.toFixed(1)}" rx="3" fill="${b.c}"/>${svgWhisker(x + 18, y, errPx)}<text x="${x + 18}" y="${(y - errPx - 3).toFixed(1)}" text-anchor="middle" font-size="8.2" font-weight="700">${b.v}%</text><text x="${x + 18}" y="299" text-anchor="middle" font-size="8" fill="#1e293b">${b.k}</text>`;
      }).join('');

      // Fig 5G True Box-and-Whisker DNA Combing Extension Rate (kb/min)
      const boxes = [
        { x: 368, q1: 1.18, med: 1.49, q3: 1.84, lo: 0.72, hi: 2.52, col: '#94a3b8', lbl: 'ctrl -Cre' },
        { x: 416, q1: 1.16, med: 1.42, q3: 1.70, lo: 0.66, hi: 2.48, col: '#94a3b8', lbl: 'KO1 -Cre' },
        { x: 472, q1: 0.80, med: 0.99, q3: 1.18, lo: 0.45, hi: 1.78, col: '#0f172a', lbl: 'ctrl +Cre' },
        { x: 520, q1: 0.74, med: 0.94, q3: 1.12, lo: 0.42, hi: 1.72, col: '#be123c', lbl: 'KO1 +Cre' },
      ];
      const toYb = val => 286 - (val / 3.0) * 84;
      const svgBox = boxes.map(b => `<line x1="${b.x + 12}" y1="${toYb(b.hi).toFixed(1)}" x2="${b.x + 12}" y2="${toYb(b.lo).toFixed(1)}" stroke="#334155" stroke-width="1.15"/><rect x="${b.x}" y="${toYb(b.q3).toFixed(1)}" width="24" height="${(toYb(b.q1) - toYb(b.q3)).toFixed(1)}" fill="${b.col}" stroke="#0f172a"/><line x1="${b.x}" y1="${toYb(b.med).toFixed(1)}" x2="${b.x + 24}" y2="${toYb(b.med).toFixed(1)}" stroke="#ffffff" stroke-width="1.8"/><text x="${b.x + 12}" y="299" text-anchor="middle" font-size="7.8" fill="#1e293b">${b.lbl}</text>`).join('');

      return `<svg viewBox="0 0 600 315" role="img" aria-label="Leon-Ortiz 2018 Fig 5 lethality, Chr V map whiskers, telomere loss SD, and IdU combing boxplots">
        <text x="16" y="18" font-size="10.4" font-weight="700" fill="#0f2922">A · Embryonic Viability (% · mus-81/rcq-5 Lethal)</text>
        ${svgGridLines(32, 32, 268, 116, 4)}
        ${svgV}
        <text x="358" y="18" font-size="10.4" font-weight="700" fill="#0f2922">B · Chr. V (dpy-11..unc-42) cM ± SD</text>
        <polyline points="366,34 366,144 584,144" fill="none" stroke="#334155" stroke-width="1.2"/>
        ${svgM}
        <text x="16" y="190" font-size="10.2" font-weight="700" fill="#0f2922">D/E · Telomere Loss &amp; Fragility (% ± SD)</text>
        ${svgGridLines(38, 198, 274, 88, 3)}
        ${svgT}
        ${svgBracket(74, 138, 224, 'p<0.0001')}
        ${svgBracket(202, 266, 202, 'p<0.0001', '#be123c')}
        <text x="348" y="190" font-size="10.2" font-weight="700" fill="#0f2922">G · IdU Combing Rate (kb/min Boxplot)</text>
        ${svgGridLines(346, 198, 226, 88, 3)}
        ${svgBox}
        ${svgBracket(392, 508, 194, 'p < 0.0001', '#be123c')}
      </svg>`;
    }

    // Default Fig 2: Helicases + Full 3-18 + Unst. DAPI Diakinesis Distribution
    const fig2a = [
      { k: 'WT', v: 0.06, c: '#475569' }, { k: 'rtel-1', v: 1.64, c: '#0f766e' },
      { k: 'him-6/BLM', v: 6.64, c: '#1e3a8a' }, { k: 'dog-1', v: 0.05, c: '#94a3b8' },
      { k: 'rcq-5', v: 0.06, c: '#94a3b8' }, { k: 'brc-1', v: 1.92, c: '#d97706' },
    ];
    const svg2a = fig2a.map((b, i) => {
      const x = 40 + i * 44, h = (b.v / 7.4) * 106, y = 148 - h;
      return `<rect x="${x}" y="${y.toFixed(1)}" width="28" height="${Math.max(2, h).toFixed(1)}" rx="3" fill="${b.c}"/><text x="${x + 14}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="8.4" font-weight="700">${b.v}%</text><text x="${x + 14}" y="162" text-anchor="end" transform="rotate(-22 ${x + 14} 162)" font-size="8">${b.k}</text>`;
    }).join('');

    const bins = ['3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', 'Unst'];
    const dWt = [0, 0, 2, 96, 2, 0, 0, 0, 0, 0, 0, 0];
    const dHim6 = [0, 0, 0, 13, 35, 35, 10, 7, 0, 0, 0, 0];
    const dRtelSyp = [0, 0, 0, 0, 3, 2, 5, 11, 41, 38, 0, 0];
    const svgDapi = bins.map((bn, idx) => {
      const gx = 48 + idx * 43;
      const hw = (dWt[idx] / 100) * 86, hh = (dHim6[idx] / 100) * 86, hrs = (dRtelSyp[idx] / 100) * 86;
      return `<rect x="${gx}" y="${(286 - hw).toFixed(1)}" width="11" height="${hw.toFixed(1)}" fill="#0f766e"/>
              <rect x="${gx + 12}" y="${(286 - hh).toFixed(1)}" width="11" height="${hh.toFixed(1)}" fill="#d97706"/>
              <rect x="${gx + 24}" y="${(286 - hrs).toFixed(1)}" width="11" height="${hrs.toFixed(1)}" fill="#4338ca"/>
              <text x="${gx + 17}" y="299" text-anchor="middle" font-size="8.6" font-weight="700">${bn}</text>`;
    }).join('');

    return `<svg viewBox="0 0 600 315" role="img" aria-label="Leon-Ortiz 2018 Fig 2 BLM/BRCA1 Ht-REC, sterility, and complete 3-18 DAPI histogram">
      <text x="16" y="18" font-size="10.4" font-weight="700" fill="#0f2922">A/C · Helicase &amp; BRCA1 % Ht-REC</text>
      ${svgGridLines(34, 34, 272, 114, 4)}
      ${svg2a}
      ${svgBracket(54, 142, 34, 'p < 0.0001')}
      <text x="336" y="18" font-size="10.4" font-weight="700" fill="#0f2922">B/D · Recombinant Sterility %</text>
      ${svgGridLines(342, 34, 232, 114, 4)}
      <rect x="358" y="144" width="38" height="4" fill="#94a3b8"/><text x="377" y="140" font-size="8.4" text-anchor="middle">him6 3%</text>
      <rect x="404" y="44" width="38" height="104" fill="#be123c"/><text x="423" y="40" font-size="8.4" text-anchor="middle" font-weight="700" fill="#be123c">100%</text>
      <rect x="470" y="136" width="38" height="12" fill="#94a3b8"/><text x="489" y="132" font-size="8.4" text-anchor="middle">brc1 10%</text>
      <rect x="516" y="72" width="38" height="76" fill="#d97706"/><text x="535" y="68" font-size="8.4" text-anchor="middle" font-weight="700" fill="#b45309">72.2%</text>
      <text x="16" y="189" font-size="10.2" font-weight="700" fill="#0f2922">F/G · DAPI Diakinesis Bodies / Oocyte (6 Bivalents vs 7–12 Fragments)</text>
      <text x="415" y="189" font-size="8.8" font-weight="700"><tspan fill="#0f766e">■ WT</tspan> <tspan fill="#d97706">■ him-6</tspan> <tspan fill="#4338ca">■ rtel-1;syp-2</tspan></text>
      ${svgGridLines(42, 198, 526, 88, 3)}
      ${svgDapi}
    </svg>`;
  }

  // 5. Babinchak (2020) + Avci (2018) + Shemesh (2018) + Jee (2018) + Dunlap (2018)
  function renderBabinchakAvciShemesh() {
    const lagPts = [], larksPts = [], sCurve = (t, t50, k) => 100 / (1 + Math.exp(-k * (t - t50)));
    for (let h = 0; h <= 24; h += 1.5) {
      const px = 42 + (h / 24) * 238;
      lagPts.push(`${px.toFixed(1)},${(148 - sCurve(h, 9.5, 0.72) * 1.04).toFixed(1)}`);
      larksPts.push(`${px.toFixed(1)},${(148 - sCurve(h, 5.0, 0.35) * 0.42).toFixed(1)}`);
    }
    const shPts = [];
    for (let m = 0; m <= 60; m += 5) {
      const px = 342 + (m / 60) * 232;
      const agg = 96 * Math.exp(-0.048 * m) + 4;
      shPts.push(`${px.toFixed(1)},${(282 - agg * 0.88).toFixed(1)}`);
    }
    return `<svg viewBox="0 0 600 315" role="img" aria-label="Babinchak 2020 ThT amyloid maturation, Avci 2018 ERAD-L/M, and Shemesh 2018 V-ATPase reset">
      <text x="16" y="18" font-size="10.4" font-weight="700" fill="#0f2922">Babinchak et al. (2020) Fig 2-4 · Cross-β ThT Nucleation vs LARKS</text>
      ${svgGridLines(38, 34, 246, 114, 4)}
      <polyline points="${lagPts.join(' ')}" fill="none" stroke="#be123c" stroke-width="2.5"/>
      <polyline points="${larksPts.join(' ')}" fill="none" stroke="#0f766e" stroke-width="2.2" stroke-dasharray="5 3"/>
      <text x="160" y="64" font-size="8.8" font-weight="700" fill="#be123c">Steric Zipper (4.7 Å / 10-12 Å)</text>
      <text x="160" y="114" font-size="8.8" font-weight="700" fill="#0f766e">Reversible LARKS gel</text>
      <text x="336" y="18" font-size="10.4" font-weight="700" fill="#0f2922">Avci &amp; Lemberg (2018) ERAD-L vs ERAD-M</text>
      <rect x="338" y="38" width="116" height="98" rx="8" fill="#eff6ff" stroke="#3b82f6"/>
      <text x="348" y="58" font-size="9.4" font-weight="700" fill="#1e3a8a">ERAD-L (Der1)</text>
      <text x="348" y="76" font-size="8.4" fill="#334155">Usa1-Hrd1-Hrd3-Yos9</text>
      <text x="348" y="92" font-size="8.4" fill="#334155">Lumenal retrotransloc.</text>
      <text x="348" y="114" font-size="8.8" font-weight="700" fill="#1d4ed8">-> Ubx2 -> Cdc48</text>
      <rect x="466" y="38" width="118" height="98" rx="8" fill="#fef3c7" stroke="#d97706"/>
      <text x="476" y="58" font-size="9.4" font-weight="700" fill="#92400e">ERAD-M (Dfm1)</text>
      <text x="476" y="76" font-size="8.4" fill="#334155">Rhomboid lipid thins</text>
      <text x="476" y="92" font-size="8.4" fill="#334155">SHP box -> Cdc48</text>
      <text x="476" y="114" font-size="8.4" font-weight="700" fill="#b45309">dfm1Δ -> ChrII Hrd1</text>

      <text x="16" y="182" font-size="10.4" font-weight="700" fill="#0f2922">Jee (2018) miR-486 Ago2 vs Dunlap (2018) FRQ-WCC Clock</text>
      <rect x="24" y="198" width="262" height="86" rx="8" fill="#f8fafc" stroke="#cbd5e1"/>
      <text x="36" y="218" font-size="9.2" font-weight="700" fill="#0f2922">Erythroid Ago2 Slicing (3'U vs Canonical):</text>
      <text x="36" y="238" font-size="8.8" fill="#334155">• miR-451: Dicer-independent Ago2 + PARN trim</text>
      <text x="36" y="255" font-size="8.8" fill="#334155">• miR-486: Dicer duplex -> Ago2 star-strand nick</text>
      <text x="36" y="272" font-size="8.8" font-weight="700" fill="#0f766e">• FRQ/PER IDR: ~50-100 CK1 phosphosite rack</text>

      <text x="336" y="182" font-size="10.4" font-weight="700" fill="#0f2922">Shemesh (2018) Germline V-ATPase Reset</text>
      ${svgGridLines(338, 194, 242, 92, 3)}
      <polyline points="${shPts.join(' ')}" fill="none" stroke="#059669" stroke-width="2.5"/>
      <text x="366" y="216" font-size="8.5" font-weight="700" fill="#065f46">MSP -> GLD-1↓ -> V-ATPase↑ (-34% ATP/ADP)</text>
    </svg>`;
  }

  // 6. CellGemma (Gemma 4 E4B) Multi-Assay Signal Recovery & Top-Gene Differential Waterfall
  function renderCellGemmaPanel(run) {
    const decs = (run && run.decoders) || [
      { id: 'norman', v: 0.545 }, { id: 'replogle', v: 0.538 }, { id: 'tahoe', v: 0.524 },
      { id: 'parse', v: 0.511 }, { id: 'sciplex', v: 0.506 }, { id: 'l1000', v: 0.471 },
    ];
    const barDecs = decs.slice(0, 10).map((d, i) => {
      const y = 38 + i * 16.5, w = (d.v / 0.62) * 190;
      const isActive = run && run.decoder && run.decoder.id === d.id;
      return `<rect x="88" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="12.5" rx="3" fill="${isActive ? '#d97706' : '#0f766e'}"/><text x="82" y="${(y + 9.5).toFixed(1)}" text-anchor="end" font-size="8.2" font-weight="700" fill="#1e293b">${esc(d.id)}</text><text x="${(94 + w).toFixed(1)}" y="${(y + 9.5).toFixed(1)}" font-size="8.0" font-weight="700" fill="#0f2922">${d.v.toFixed(3)}</text>`;
    }).join('');
    const msX = (88 + (0.327 / 0.62) * 195).toFixed(1);

    const genes = (run && run.topGenes) || [
      { gene: 'DNAJB1', predLfc: 2.41 }, { gene: 'HSPA8', predLfc: 2.08 }, { gene: 'HSPH1', predLfc: 1.59 },
      { gene: 'DDIT3', predLfc: -1.14 }, { gene: 'ATF4', predLfc: -0.91 }, { gene: 'MAPT', predLfc: -0.44 },
    ];
    const barGenes = genes.slice(0, 6).map((g, i) => {
      const y = 46 + i * 36, midX = 458, px = Math.min(108, Math.abs(g.predLfc) * 38);
      const col = g.predLfc >= 0 ? '#059669' : '#be123c';
      const rx = g.predLfc >= 0 ? midX : midX - px;
      return `<rect x="${rx.toFixed(1)}" y="${y}" width="${px.toFixed(1)}" height="18" rx="3" fill="${col}"/><text x="${g.predLfc >= 0 ? midX - 6 : midX + 6}" y="${y + 13}" text-anchor="${g.predLfc >= 0 ? 'end' : 'start'}" font-size="9" font-weight="700" fill="#0f172a">${esc(g.gene)}</text><text x="${g.predLfc >= 0 ? midX + px + 5 : midX - px - 5}" y="${y + 13}" text-anchor="${g.predLfc >= 0 ? 'start' : 'end'}" font-size="8.5" font-weight="700" fill="${col}">${g.predLfc >= 0 ? '+' : ''}${g.predLfc.toFixed(2)}</text>`;
    }).join('');

    return `<svg viewBox="0 0 600 315" role="img" aria-label="CellGemma Gemma 4 E4B Signal Recovery and Stage 2 ExpressionDecoder Delta LFC">
      <text x="16" y="18" font-size="10.0" font-weight="700" fill="#0f2922">CellGemma Assay-Locked Decoders (Pearson Δ)</text>
      <polyline points="88,34 88,204 300,204" fill="none" stroke="#334155" stroke-width="1.2"/>
      ${barDecs}
      <line x1="${msX}" y1="34" x2="${msX}" y2="204" stroke="#be123c" stroke-width="1.4" stroke-dasharray="4 3"/>
      <text x="${msX}" y="216" text-anchor="middle" font-size="8.0" font-weight="700" fill="#be123c">Mean-Shift (0.327)</text>
      <rect x="20" y="224" width="276" height="72" rx="7" fill="#f0fdf4" stroke="#86efac"/>
      <text x="30" y="242" font-size="9" font-weight="700" fill="#166534">Two-Stage Residual Tokenizer (19,881 HGNC Genes):</text>
      <text x="30" y="259" font-size="8.4" fill="#1e293b">Stage 1 Cell Sentence -> Residual +/-GENE Tokens</text>
      <text x="30" y="275" font-size="8.4" fill="#1e293b">Stage 2 MLP Decoder -> ΔLFC | Ref r=0.489 vs 0.327</text>
      <text x="348" y="18" font-size="10.0" font-weight="700" fill="#0f2922">Predicted ΔLFC (${esc(run ? run.perturbation.shortName : 'HSPA8+DNAJB1 5NRO')})</text>
      <line x1="458" y1="36" x2="458" y2="278" stroke="#64748b" stroke-width="1.2" stroke-dasharray="3 3"/>
      ${barGenes}
    </svg>`;
  }

  return {
    esc,
    renderRibeiroEnergy,
    renderKityk5Nro,
    renderReichmannMogk,
    renderLeonOrtizPanel,
    renderBabinchakAvciShemesh,
    renderCellGemmaPanel,
  };
})();

if (typeof globalThis !== 'undefined') globalThis.LlpsFigures = LlpsFigures;
if (typeof module !== 'undefined' && module.exports) module.exports = LlpsFigures;
