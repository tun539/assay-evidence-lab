'use strict';

const byId = id => document.getElementById(id);
const value = id => byId(id).value.trim();

const PRESETS = {
  puromycin: {
    label: 'Puromycin (Treloar 1974 · Distinct Vmax)',
    origin: 'R datasets / Puromycin · Treloar (1974)',
    xu: 'ppm',
    yu: 'counts/min/min',
    csv: () => ['conc,rate,state', ...window.assayResults.rows.map(r => [r.conc, r.rate, r.state].join(','))].join('\n'),
  },
  tight: {
    label: 'Tight-Binding Inhibition Sim',
    origin: 'Simulated tight-binding Km shift (Km = 0.03 vs 0.36 µM)',
    xu: 'µM',
    yu: 'nmol/min/mg',
    csv: () => [
      'conc,rate,state',
      '0.01,43.8,untreated', '0.01,46.4,untreated',
      '0.03,88.2,untreated', '0.03,91.9,untreated',
      '0.09,132.7,untreated', '0.09,137.4,untreated',
      '0.27,159.5,untreated', '0.27,164.6,untreated',
      '0.81,171.2,untreated', '0.81,175.8,untreated',
      '2.43,175.6,untreated', '2.43,179.9,untreated',
      '0.01,4.4,treated', '0.01,5.2,treated',
      '0.03,12.6,treated', '0.03,14.5,treated',
      '0.09,33.8,treated', '0.09,36.7,treated',
      '0.27,73.5,treated', '0.27,77.4,treated',
      '0.81,119.4,treated', '0.81,124.2,treated',
      '2.43,150.8,treated', '2.43,155.7,treated',
    ].join('\n'),
  },
  shared: {
    label: 'Shared Null Control',
    origin: 'Simulated shared null control (common Vmax = 160, Km = 0.15 mM)',
    xu: 'mM',
    yu: 'µmol/min/mg',
    csv: () => [
      'conc,rate,state',
      '0.02,16.2,untreated', '0.02,19.8,untreated',
      '0.06,45.2,untreated', '0.06,49.4,untreated',
      '0.15,74.8,untreated', '0.15,79.2,untreated',
      '0.40,117.2,untreated', '0.40,121.4,untreated',
      '1.00,133.5,untreated', '1.00,138.9,untreated',
      '2.50,151.8,untreated', '2.50,156.4,untreated',
      '0.02,18.2,treated', '0.02,21.6,treated',
      '0.06,41.8,treated', '0.06,46.4,treated',
      '0.15,81.0,treated', '0.15,85.2,treated',
      '0.40,111.4,treated', '0.40,115.6,treated',
      '1.00,139.2,treated', '1.00,144.6,treated',
      '2.50,145.6,treated', '2.50,150.2,treated',
    ].join('\n'),
  },
};

let record;
let colabRef = null;
let pracAnswers = { q1: null, q2: null };
let activePreset = 'puromycin';
let cbMode = typeof document !== 'undefined' && document.body.classList.contains('cb-mode');

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtTick(v) {
  if (!Number.isFinite(v) || Math.abs(v) < 1e-12) return '0';
  const a = Math.abs(v);
  if (a >= 100) return v.toFixed(0);
  if (a >= 10) return v.toFixed(1).replace(/\.0$/, '');
  return Number(v.toPrecision(3)).toString();
}

function getPalette() {
  return cbMode
    ? {
        treated: '#0072b2',
        untreated: '#d55e00',
        shared: '#475569',
        ood: '#cc79a7',
        oodFill: 'rgba(204, 121, 167, 0.13)',
      }
    : {
        treated: '#0b7a5c',
        untreated: '#b85627',
        shared: '#475569',
        ood: '#7c3aed',
        oodFill: 'rgba(124, 58, 237, 0.10)',
      };
}

function setPresetActive(key) {
  activePreset = key;
  document.querySelectorAll('#prac-presets [data-preset]').forEach(btn => {
    const on = btn.dataset.preset === key;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
}

function resetResult() {
  record = null;
  pracAnswers = { q1: null, q2: null };
  byId('result').hidden = true;
  byId('feedback').textContent = '';
  const ch = byId('prac-challenge');
  if (ch) ch.replaceChildren();
}

function renderKpiStrip(fits, unitX, unitY) {
  const sharedPooled = fits.shared.pooled;
  const sepPooled = fits.separate.pooled;
  const sepBetter = sepPooled < sharedPooled;
  const improvPct = sharedPooled > 0 ? ((sharedPooled - sepPooled) / sharedPooled) * 100 : 0;
  const deltaAbs = Math.abs(sharedPooled - sepPooled);
  const folds = fits.shared.folds;
  const bestBadge = sepBetter
    ? '<span class="prac-badge">Separate wins</span>'
    : '<span class="prac-badge neutral">Shared wins</span>';
  const gainSign = improvPct >= 0 ? '+' : '−';
  const gainSub = improvPct >= 0
    ? `Separate cuts RMSE by ${deltaAbs.toFixed(3)} ${esc(unitY)}`
    : `Separate raises RMSE by ${deltaAbs.toFixed(3)} ${esc(unitY)}`;

  byId('prac-kpi-strip').innerHTML = `
    <article class="prac-kpi">
      <div class="prac-kpi-label"><span>Best Hypothesis</span>${bestBadge}</div>
      <div class="prac-kpi-val">${sepBetter ? 'Separate Curves' : 'Shared Curve'}</div>
      <div class="prac-kpi-sub">${folds.length} concentration folds (${folds.length ? `${folds[0].conc}–${folds[folds.length - 1].conc} ${esc(unitX)}` : '—'})</div>
    </article>
    <article class="prac-kpi">
      <div class="prac-kpi-label"><span>Separate Pooled RMSE</span><span class="prac-badge">k = 4</span></div>
      <div class="prac-kpi-val">${sepPooled.toFixed(3)}</div>
      <div class="prac-kpi-sub">${esc(unitY)} · Equal-conc ${fits.separate.balanced.toFixed(3)}</div>
    </article>
    <article class="prac-kpi">
      <div class="prac-kpi-label"><span>Shared Pooled RMSE</span><span class="prac-badge neutral">k = 2</span></div>
      <div class="prac-kpi-val">${sharedPooled.toFixed(3)}</div>
      <div class="prac-kpi-sub">${esc(unitY)} · Equal-conc ${fits.shared.balanced.toFixed(3)}</div>
    </article>
    <article class="prac-kpi">
      <div class="prac-kpi-label"><span>Generalization Δ</span><span class="prac-badge ood">OOD CV</span></div>
      <div class="prac-kpi-val">${gainSign}${Math.abs(improvPct).toFixed(1)}%</div>
      <div class="prac-kpi-sub">${gainSub}</div>
    </article>
  `;
}

function renderCurveSvg(rows, fits, unitX, unitY) {
  const svg = byId('prac-curve-svg');
  const pal = getPalette();
  const W = 660, H = 340;
  const pad = { l: 64, r: 22, t: 26, b: 48 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;

  const pS = fits.shared.params.shared;
  const pT = fits.separate.params.treated;
  const pU = fits.separate.params.untreated;
  const mm = (p, s) => (p.vmax * s) / (p.km + s);

  const levels = fits.shared.folds.map(f => f.conc);
  const maxS = levels[levels.length - 1];
  const xMax = maxS * 1.28;
  const sGrid = Array.from({ length: 96 }, (_, i) => (xMax * i) / 95);
  const yMax = Math.max(
    ...rows.map(r => r.rate),
    mm(pT, xMax),
    mm(pU, xMax),
    mm(pS, xMax),
    1e-6
  ) * 1.12;

  const sx = x => pad.l + (x / xMax) * pw;
  const sy = y => pad.t + ph - (y / yMax) * ph;
  const oodX = sx(maxS);

  const parts = [];
  // Shaded OOD extrapolation zone beyond [max S]
  parts.push(`<rect x="${oodX.toFixed(1)}" y="${pad.t}" width="${(W - pad.r - oodX).toFixed(1)}" height="${ph}" fill="${pal.oodFill}"></rect>`);
  parts.push(`<line x1="${oodX.toFixed(1)}" x2="${oodX.toFixed(1)}" y1="${pad.t}" y2="${pad.t + ph}" stroke="${pal.ood}" stroke-dasharray="5 4" stroke-width="1.6"></line>`);
  parts.push(`<text x="${((oodX + W - pad.r) / 2).toFixed(1)}" y="${pad.t + 16}" text-anchor="middle" fill="${pal.ood}" style="font-size:11px;font-weight:700">OOD Zone</text>`);
  parts.push(`<text x="${((oodX + W - pad.r) / 2).toFixed(1)}" y="${pad.t + 30}" text-anchor="middle" fill="${pal.ood}" style="font-size:10.5px">&gt; ${esc(fmtTick(maxS))} ${esc(unitX)}</text>`);

  // Gridlines & ticks
  for (let i = 0; i <= 4; i++) {
    const yv = (yMax * i) / 4;
    const py = sy(yv);
    parts.push(`<line x1="${pad.l}" x2="${W - pad.r}" y1="${py.toFixed(1)}" y2="${py.toFixed(1)}" stroke="#dce7df" stroke-width="1"></line>`);
    parts.push(`<text x="${pad.l - 8}" y="${(py + 4).toFixed(1)}" text-anchor="end">${esc(fmtTick(yv))}</text>`);
  }
  for (let i = 0; i <= 5; i++) {
    const xv = (xMax * i) / 5;
    const px = sx(xv);
    parts.push(`<line x1="${px.toFixed(1)}" x2="${px.toFixed(1)}" y1="${pad.t}" y2="${pad.t + ph}" stroke="#edf3ee" stroke-width="1"></line>`);
    parts.push(`<text x="${px.toFixed(1)}" y="${pad.t + ph + 18}" text-anchor="middle">${esc(fmtTick(xv))}</text>`);
  }
  parts.push(`<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="none" stroke="#b9ccc0" stroke-width="1"></rect>`);

  const curvePath = p => sGrid
    .map((s, idx) => `${idx === 0 ? 'M' : 'L'}${sx(s).toFixed(1)} ${sy(mm(p, s)).toFixed(1)}`)
    .join(' ');

  // Curves: dashed Shared + solid Separate (untreated & treated) + optional Colab reference overlay
  parts.push(`<path d="${curvePath(pS)}" fill="none" stroke="${pal.shared}" stroke-width="2.3" stroke-dasharray="6 4"><title>${esc(`Shared curve: Vmax=${pS.vmax.toFixed(2)} ${unitY}, Km=${pS.km.toFixed(4)} ${unitX}`)}</title></path>`);
  parts.push(`<path d="${curvePath(pU)}" fill="none" stroke="${pal.untreated}" stroke-width="2.8"><title>${esc(`Untreated separate: Vmax=${pU.vmax.toFixed(2)} ${unitY}, Km=${pU.km.toFixed(4)} ${unitX}`)}</title></path>`);
  parts.push(`<path d="${curvePath(pT)}" fill="none" stroke="${pal.treated}" stroke-width="2.8"><title>${esc(`Treated separate: Vmax=${pT.vmax.toFixed(2)} ${unitY}, Km=${pT.km.toFixed(4)} ${unitX}`)}</title></path>`);
  if (colabRef) {
    parts.push(`<path d="${curvePath(colabRef.untreated)}" fill="none" stroke="${pal.ood}" stroke-width="2" stroke-dasharray="2 4"><title>${esc(`Colab Untreated: Vmax=${colabRef.untreated.vmax.toFixed(2)}, Km=${colabRef.untreated.km.toFixed(4)}`)}</title></path>`);
    parts.push(`<path d="${curvePath(colabRef.treated)}" fill="none" stroke="${pal.ood}" stroke-width="2" stroke-dasharray="2 4"><title>${esc(`Colab Treated: Vmax=${colabRef.treated.vmax.toFixed(2)}, Km=${colabRef.treated.km.toFixed(4)}`)}</title></path>`);
  }

  // Km pins along each separate curve (when within plot domain)
  for (const [label, p, col] of [['Treated', pT, pal.treated], ['Untreated', pU, pal.untreated]]) {
    if (p.km <= xMax) {
      const kx = sx(p.km), ky = sy(mm(p, p.km));
      parts.push(`<line x1="${kx.toFixed(1)}" x2="${kx.toFixed(1)}" y1="${ky.toFixed(1)}" y2="${pad.t + ph}" stroke="${col}" stroke-opacity="0.4" stroke-dasharray="2 3"></line>`);
      parts.push(`<circle cx="${kx.toFixed(1)}" cy="${ky.toFixed(1)}" r="3.4" fill="#ffffff" stroke="${col}" stroke-width="1.8"><title>${esc(`${label} apparent Km = ${p.km.toPrecision(4)} ${unitX}`)}</title></circle>`);
    }
  }

  // Observations: circles for treated, rotated squares (diamonds) for untreated
  for (const r of rows) {
    const px = sx(r.conc), py = sy(r.rate);
    const col = r.state === 'treated' ? pal.treated : pal.untreated;
    const predSep = mm(r.state === 'treated' ? pT : pU, r.conc);
    const tip = `${r.state} · [S]=${r.conc} ${unitX} · observed=${r.rate} ${unitY} · separate=${predSep.toFixed(1)} · shared=${mm(pS, r.conc).toFixed(1)}`;
    if (r.state === 'treated') {
      parts.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.8" fill="${col}" stroke="#ffffff" stroke-width="1.3"><title>${esc(tip)}</title></circle>`);
    } else {
      const d = 5.1;
      parts.push(`<polygon points="${px.toFixed(1)},${(py - d).toFixed(1)} ${(px + d).toFixed(1)},${py.toFixed(1)} ${px.toFixed(1)},${(py + d).toFixed(1)} ${(px - d).toFixed(1)},${py.toFixed(1)}" fill="${col}" stroke="#ffffff" stroke-width="1.3"><title>${esc(tip)}</title></polygon>`);
    }
  }

  parts.push(`<text class="axis-title" x="${(pad.l + pw / 2).toFixed(1)}" y="${H - 10}" text-anchor="middle">Substrate concentration [S] (${esc(unitX)})</text>`);
  parts.push(`<text class="axis-title" transform="translate(17 ${(pad.t + ph / 2).toFixed(1)}) rotate(-90)" text-anchor="middle">Initial rate (${esc(unitY)})</text>`);

  svg.innerHTML = parts.join('');
  byId('prac-curve-legend').innerHTML =
    `<span><i class="prac-swatch" style="background:${pal.treated}"></i>Treated (● solid)</span>` +
    `<span><i class="prac-swatch" style="background:${pal.untreated}"></i>Untreated (◆ solid)</span>` +
    `<span><i class="prac-swatch" style="border-top:2px dashed ${pal.shared};height:2px;background:transparent"></i>Shared null (dashed)</span>` +
    (colabRef ? `<span><i class="prac-swatch" style="border-top:2px dotted ${pal.ood};height:2px;background:transparent"></i>${esc(colabRef.label)}</span>` : '') +
    `<span><i class="prac-swatch" style="background:${pal.oodFill};border:1px solid ${pal.ood}"></i>OOD Extrapolation</span>`;
  byId('prac-curve-note').textContent =
    `Separate fits estimate Treated Vmax = ${pT.vmax.toPrecision(4)} (Km = ${pT.km.toPrecision(3)} ${unitX}) vs. Untreated Vmax = ${pU.vmax.toPrecision(4)} (Km = ${pU.km.toPrecision(3)} ${unitX}); Shared forces Vmax = ${pS.vmax.toPrecision(4)}, Km = ${pS.km.toPrecision(3)}.` +
    (colabRef ? ` Colab reference (${colabRef.label}): Treated Vmax=${colabRef.treated.vmax.toPrecision(4)} / Untreated Vmax=${colabRef.untreated.vmax.toPrecision(4)}.` : '') +
    ` Predictions beyond ${maxS} ${unitX} enter the unobserved OOD extrapolation zone.`;
}

function renderFoldSvg(fits, unitX, unitY) {
  const svg = byId('prac-fold-svg');
  const pal = getPalette();
  const W = 660, H = 340;
  const pad = { l: 64, r: 22, t: 30, b: 54 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;

  const folds = fits.shared.folds.map((f, i) => ({
    conc: f.conc,
    n: f.n,
    shared: Math.sqrt(f.mse),
    separate: Math.sqrt(fits.separate.folds[i].mse),
    isEndpoint: i === 0 || i === fits.shared.folds.length - 1,
  }));

  const yMax = Math.max(...folds.flatMap(f => [f.shared, f.separate]), 1e-6) * 1.18;
  const sy = v => pad.t + ph - (v / yMax) * ph;
  const slotW = pw / folds.length;
  const barW = Math.min(26, slotW * 0.34);

  const parts = [];
  for (let i = 0; i <= 4; i++) {
    const yv = (yMax * i) / 4;
    const py = sy(yv);
    parts.push(`<line x1="${pad.l}" x2="${W - pad.r}" y1="${py.toFixed(1)}" y2="${py.toFixed(1)}" stroke="#dce7df" stroke-width="1"></line>`);
    parts.push(`<text x="${pad.l - 8}" y="${(py + 4).toFixed(1)}" text-anchor="end">${esc(fmtTick(yv))}</text>`);
  }

  folds.forEach((f, i) => {
    const slotLeft = pad.l + slotW * i;
    const cx = slotLeft + slotW / 2;
    if (f.isEndpoint) {
      parts.push(`<rect x="${(slotLeft + 3).toFixed(1)}" y="${pad.t}" width="${Math.max(4, slotW - 6).toFixed(1)}" height="${ph}" rx="6" fill="${pal.oodFill}" stroke="${pal.ood}" stroke-opacity="0.45" stroke-dasharray="3 3"></rect>`);
      parts.push(`<text x="${cx.toFixed(1)}" y="${pad.t + 14}" text-anchor="middle" fill="${pal.ood}" style="font-size:10.5px;font-weight:700">OOD</text>`);
    }
    const ySh = sy(f.shared), ySep = sy(f.separate);
    const hSh = Math.max(1, pad.t + ph - ySh);
    const hSep = Math.max(1, pad.t + ph - ySep);
    const xSh = cx - barW - 1.5;
    const xSep = cx + 1.5;

    parts.push(`<rect x="${xSh.toFixed(1)}" y="${ySh.toFixed(1)}" width="${barW.toFixed(1)}" height="${hSh.toFixed(1)}" rx="3" fill="${pal.shared}"><title>${esc(`Fold [S]=${f.conc} ${unitX} (${f.n} rows) · Shared RMSE = ${f.shared.toFixed(3)} ${unitY}`)}</title></rect>`);
    parts.push(`<rect x="${xSep.toFixed(1)}" y="${ySep.toFixed(1)}" width="${barW.toFixed(1)}" height="${hSep.toFixed(1)}" rx="3" fill="${pal.treated}"><title>${esc(`Fold [S]=${f.conc} ${unitX} (${f.n} rows) · Separate RMSE = ${f.separate.toFixed(3)} ${unitY}`)}</title></rect>`);

    if (folds.length <= 10) {
      parts.push(`<text x="${(xSh + barW / 2).toFixed(1)}" y="${(ySh - 4).toFixed(1)}" text-anchor="middle" style="font-size:10px;font-weight:600">${esc(f.shared.toFixed(1))}</text>`);
      parts.push(`<text x="${(xSep + barW / 2).toFixed(1)}" y="${(ySep - 4).toFixed(1)}" text-anchor="middle" style="font-size:10px;font-weight:600">${esc(f.separate.toFixed(1))}</text>`);
    }
    parts.push(`<text x="${cx.toFixed(1)}" y="${pad.t + ph + 16}" text-anchor="middle" style="font-size:11.5px;font-weight:${f.isEndpoint ? '700' : '500'}">${esc(String(f.conc))}</text>`);
    if (f.isEndpoint) {
      parts.push(`<text x="${cx.toFixed(1)}" y="${pad.t + ph + 29}" text-anchor="middle" fill="${pal.ood}" style="font-size:9.8px;font-weight:650">${i === 0 ? 'OOD low' : 'OOD high'}</text>`);
    }
  });

  parts.push(`<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="none" stroke="#b9ccc0" stroke-width="1"></rect>`);
  parts.push(`<text class="axis-title" x="${(pad.l + pw / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle">Held-out concentration [S] (${esc(unitX)})</text>`);
  parts.push(`<text class="axis-title" transform="translate(17 ${(pad.t + ph / 2).toFixed(1)}) rotate(-90)" text-anchor="middle">Fold RMSE (${esc(unitY)})</text>`);

  svg.innerHTML = parts.join('');
  const endLow = folds[0], endHigh = folds[folds.length - 1];
  byId('prac-fold-legend').innerHTML =
    `<span><i class="prac-swatch" style="background:${pal.shared}"></i>Shared RMSE</span>` +
    `<span><i class="prac-swatch" style="background:${pal.treated}"></i>Separate RMSE</span>` +
    `<span><i class="prac-swatch" style="background:${pal.oodFill};border:1px solid ${pal.ood}"></i>Endpoint OOD Folds</span>`;
  byId('prac-fold-note').textContent =
    `Endpoint folds at ${endLow.conc} ${unitX} (Shared ${endLow.shared.toFixed(2)} vs Separate ${endLow.separate.toFixed(2)}) and ${endHigh.conc} ${unitX} (Shared ${endHigh.shared.toFixed(2)} vs Separate ${endHigh.separate.toFixed(2)}) force boundary extrapolation outside the remaining training [S] range.`;
}

function buildPracticalChallengeSpec(fits, unitX, unitY) {
  const sharedRmse = fits.shared.pooled, sepRmse = fits.separate.pooled;
  const sepBetter = sepRmse < sharedRmse;
  const levels = fits.shared.folds.map(f => f.conc);
  const minS = levels[0], maxS = levels[levels.length - 1];
  const endRmse = Math.max(Math.sqrt(fits.separate.folds[0].mse), Math.sqrt(fits.separate.folds[levels.length - 1].mse));
  return [
    {
      key: 'q1',
      prompt: 'Q1. Based on leave-one-concentration-out holdout RMSE (' + sharedRmse.toFixed(3) + ' vs ' + sepRmse.toFixed(3) + ' ' + unitY + '), which model predicts unseen concentrations better?',
      options: [
        { value: 'separate', label: 'Separate Vmax / curves (' + sepRmse.toFixed(3) + ' ' + unitY + ')' },
        { value: 'shared', label: 'Shared Vmax & Km (' + sharedRmse.toFixed(3) + ' ' + unitY + ')' },
      ],
      answer: sepBetter ? 'separate' : 'shared',
      explain: ok => ok
        ? (sepBetter
          ? 'Q1: Correct! Separate Vmax / curves lower pooled holdout RMSE (' + sepRmse.toFixed(3) + ' vs ' + sharedRmse.toFixed(3) + ' ' + unitY + '), showing preparation-dependent kinetics.'
          : 'Q1: Correct! Shared curve (' + sharedRmse.toFixed(3) + ' ' + unitY + ') matches or beats separate curves (' + sepRmse.toFixed(3) + ' ' + unitY + '), favoring a single curve.')
        : (sepBetter
          ? 'Q1: Not quite — separate Vmax / curves achieved lower holdout RMSE (' + sepRmse.toFixed(3) + ' vs ' + sharedRmse.toFixed(3) + ' ' + unitY + ').'
          : 'Q1: Not quite — the shared model (' + sharedRmse.toFixed(3) + ' ' + unitY + ') has RMSE <= separate (' + sepRmse.toFixed(3) + ' ' + unitY + ').'),
    },
    {
      key: 'q2',
      prompt: 'Q2. Does extrapolating beyond [' + minS + ', ' + maxS + '] ' + unitX + ' risk out-of-distribution (OOD) plateau or Km bias?',
      options: [
        { value: 'yes', label: 'Yes, extrapolation beyond [' + minS + ', ' + maxS + '] ' + unitX + ' risks OOD plateau bias' },
        { value: 'no', label: 'No, Michaelis–Menten fits eliminate OOD plateau bias outside [' + minS + ', ' + maxS + '] ' + unitX },
      ],
      answer: 'yes',
      explain: ok => ok
        ? 'Q2: Correct! Outside [' + minS + ', ' + maxS + '] ' + unitX + ' is OOD (max endpoint fold RMSE = ' + endRmse.toFixed(3) + ' ' + unitY + '); Vmax plateau or substrate inhibition is unobserved beyond max [S].'
        : 'Q2: Not quite — predicting outside [' + minS + ', ' + maxS + '] ' + unitX + ' is OOD extrapolation (max endpoint fold RMSE = ' + endRmse.toFixed(3) + ' ' + unitY + ') and risks plateau/inhibition bias.',
    },
  ];
}

function renderPracticalChallenge(fits, unitX, unitY) {
  let box = byId('prac-challenge');
  if (!box) {
    box = document.createElement('div');
    box.id = 'prac-challenge';
    box.className = 'prac-challenge';
    const details = byId('rubric').closest('details');
    if (details && details.parentNode) details.insertAdjacentElement('afterend', box);
    else byId('result').appendChild(box);
  }
  const qs = buildPracticalChallengeSpec(fits, unitX, unitY);
  const draw = () => {
    box.replaceChildren();
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px';
    const title = document.createElement('strong');
    title.textContent = 'Practical Checkpoint · Self-Check';
    const scoreEl = document.createElement('span');
    scoreEl.id = 'prac-challenge-score';
    scoreEl.style.fontWeight = '600';
    head.append(title, scoreEl);
    box.append(head);

    let score = 0;
    const notes = [];
    for (const q of qs) {
      const card = document.createElement('div');
      card.style.cssText = 'background:#ffffff;border:1px solid #d4dfd5;border-radius:8px;padding:10px';
      const p = document.createElement('p');
      p.style.cssText = 'margin:0 0 8px;font-weight:600';
      p.textContent = q.prompt;
      card.append(p);
      const picked = pracAnswers[q.key];
      if (picked !== null) {
        const ok = picked === q.answer;
        if (ok) score++;
        notes.push(q.explain(ok));
      }
      for (const opt of q.options) {
        const btn = document.createElement('button');
        btn.type = 'button';
        const active = picked === opt.value;
        btn.setAttribute('aria-pressed', String(active));
        btn.textContent = opt.label;
        btn.style.cssText = active
          ? 'background:#17493d;color:#ffffff;border-color:#17493d;text-align:left'
          : 'background:#ffffff;color:#13312a;border-color:#94afa0;text-align:left';
        btn.onclick = () => { pracAnswers[q.key] = opt.value; draw(); };
        card.append(btn);
      }
      box.append(card);
    }
    scoreEl.textContent = 'Score: ' + score + ' / 2';
    const fb = document.createElement('p');
    fb.id = 'prac-challenge-feedback';
    fb.setAttribute('role', 'status');
    fb.style.cssText = 'margin:0;font-weight:600';
    fb.textContent = notes.length ? notes.join(' ') : 'Answer both questions to check your interpretation.';
    box.append(fb);
  };
  draw();
}

function loadPresetFields(key) {
  const p = PRESETS[key];
  if (!p) return;
  resetResult();
  setPresetActive(key);
  byId('csv').value = p.csv();
  byId('origin').value = p.origin;
  byId('xu').value = p.xu;
  byId('yu').value = p.yu;
  byId('file').value = '';
}

function example() {
  loadPresetFields('puromycin');
}

function showTask() {
  byId('task').textContent = value('track') === 'ug'
    ? 'Predict whether the two preparations share a curve. Fit both models, read one fold and use its units to explain a prediction error.'
    : 'Compare observation-weighted and concentration-weighted errors. Independently reproduce one fold from the exported predictions, then propose a replication design that separates treatment from run.';
}

function addTableRow(id, items) {
  const row = byId(id).insertRow();
  for (const item of items) row.insertCell().textContent = item;
}

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function loadCsvFile(file) {
  if (!file) return;
  resetResult();
  if (file.size > 250000) {
    byId('feedback').textContent = 'Choose a plain CSV smaller than 250 KB.';
    return;
  }
  try {
    const content = await file.text();
    setPresetActive('');
    byId('csv').value = content;
    byId('origin').value = file.name;
    byId('xu').value = '';
    byId('yu').value = '';
    byId('feedback').textContent = 'Loaded ' + file.name + ' locally in browser (100% private). Enter both units and click Fit and validate models.';
  } catch {
    byId('feedback').textContent = 'Could not read the selected file.';
  }
}

function runFit() {
  resetResult();
  try {
    if (['origin', 'xu', 'yu'].some(id => !value(id))) {
      throw Error('Record a source and both measurement units.');
    }
    const unitX = value('xu'), unitY = value('yu');
    const rows = parseAssay(value('csv'));
    const fits = compareCurves(rows);
    record = {
      schema: 'assay-practical/1',
      created: new Date().toISOString(),
      track: value('track'),
      hypothesis: value('hyp'),
      source: value('origin'),
      concentrationUnit: unitX,
      rateUnit: unitY,
      method: 'Positive Michaelis–Menten nonlinear least squares; leave one concentration out in both states',
      rows,
      fits,
    };

    for (const id of ['scores', 'folds']) byId(id).replaceChildren();
    for (const [key, f] of Object.entries(fits)) {
      addTableRow('scores', [key, f.pooled.toFixed(3), f.balanced.toFixed(3)]);
    }
    fits.shared.folds.forEach((f, i) => {
      const tag = (i === 0 || i === fits.shared.folds.length - 1) ? ' (OOD)' : '';
      addTableRow('folds', [
        f.conc + tag,
        f.n,
        Math.sqrt(f.mse).toFixed(3),
        Math.sqrt(fits.separate.folds[i].mse).toFixed(3),
      ]);
    });

    byId('params').textContent = Object.entries(fits).flatMap(([model, f]) =>
      Object.entries(f.params).map(([state, p]) =>
        model + ' / ' + state + '   Vmax = ' + p.vmax.toPrecision(5) + ' ' + unitY + '   Km = ' + p.km.toPrecision(5) + ' ' + unitX
      )
    ).join('\n');
    byId('info').textContent = rows.length + ' observations · ' + fits.shared.folds.length + ' concentration folds. Smaller RMSE indicates closer predictions (' + unitY + ').';
    byId('warn').textContent = Object.values(fits).some(f => f.boundary)
      ? 'A fit reached the Km search boundary. Interpret its parameters as weakly constrained.'
      : 'Apparent Km is the concentration at half the fitted plateau. The assay alone cannot establish equilibrium binding affinity.';
    byId('rubric').textContent = value('track') === 'ug'
      ? 'Give both model scores and their units. Explain why all repeats at a concentration were held out together. Identify the experimental unit.'
      : 'Average squared residuals within each held concentration, then take the square root of their equally weighted mean. Compare rankings. Discuss endpoint extrapolation, preparation effects and the independent data needed for validation.';

    renderKpiStrip(fits, unitX, unitY);
    renderCurveSvg(rows, fits, unitX, unitY);
    renderFoldSvg(fits, unitX, unitY);
    renderPracticalChallenge(fits, unitX, unitY);
    byId('result').hidden = false;
    byId('feedback').textContent = 'Fit complete. Review the curves, fold errors and record your interpretation below.';
  } catch (error) {
    byId('feedback').textContent = error.message;
  }
}

function buildMarkdownReport() {
  const { fits, rows, source, concentrationUnit: ux, rateUnit: uy, track, created } = record;
  const shared = fits.shared, sep = fits.separate;
  const winner = sep.pooled < shared.pooled ? 'Separate curves' : 'Shared curve';
  const improvPct = shared.pooled > 0 ? ((shared.pooled - sep.pooled) / shared.pooled) * 100 : 0;
  const paramRows = Object.entries(fits).flatMap(([model, f]) =>
    Object.entries(f.params).map(([state, p]) =>
      `| ${model} | ${state} | ${p.vmax.toPrecision(5)} ${uy} | ${p.km.toPrecision(5)} ${ux} | ${p.boundary ? 'Boundary' : 'Interior'} |`
    )
  );
  const foldRows = shared.folds.map((f, i) => {
    const sR = Math.sqrt(f.mse).toFixed(3);
    const pR = Math.sqrt(sep.folds[i].mse).toFixed(3);
    const regime = (i === 0 || i === shared.folds.length - 1) ? 'OOD Endpoint' : 'In-Domain';
    return `| ${f.conc} ${ux} | ${regime} | ${f.n} | ${sR} ${uy} | ${pR} ${uy} |`;
  });
  const chScore = byId('prac-challenge-score')?.textContent || 'Not answered';

  return [
    `# Enzyme Kinetics Practical Audit — ${source}`,
    ``,
    `- **Generated:** ${created}`,
    `- **Learning track:** ${track === 'ug' ? 'Undergraduate (30 min)' : 'Graduate (60 min)'}`,
    `- **Observations:** ${rows.length} across ${shared.folds.length} shared substrate concentrations`,
    `- **Best Leave-1-[S]-Out Hypothesis:** ${winner} (Δ RMSE = ${improvPct >= 0 ? '−' : '+'}${Math.abs(improvPct).toFixed(1)}% relative to Shared)`,
    ``,
    `## Pre-Fit Hypothesis`,
    ``,
    value('hyp') || '_No pre-fit hypothesis recorded._',
    ``,
    `## Model Comparison (Leave-One-Concentration-Out CV)`,
    ``,
    `| Parameter Sharing | Observation-Weighted RMSE | Equal-Concentration RMSE |`,
    `|---|---:|---:|`,
    `| shared | ${shared.pooled.toFixed(3)} ${uy} | ${shared.balanced.toFixed(3)} ${uy} |`,
    `| separate | ${sep.pooled.toFixed(3)} ${uy} | ${sep.balanced.toFixed(3)} ${uy} |`,
    ``,
    `## Full-Data Fitted Parameters`,
    ``,
    `| Model | State | Apparent Vmax | Apparent Km | Search Status |`,
    `|---|---|---:|---:|---|`,
    ...paramRows,
    ``,
    `## Concentration Holdout Folds`,
    ``,
    `| Held [S] | Regime | Rows | Shared RMSE | Separate RMSE |`,
    `|---|---|---:|---:|---:|`,
    ...foldRows,
    ``,
    `## Interpretation & Self-Check`,
    ``,
    `- **Self-Check:** ${chScore}`,
    `- **Student Interpretation:** ${value('answer') || '_No written interpretation recorded._'}`,
    ``,
    `_Generated 100% locally in browser by Assay Evidence Studio._`,
  ].join('\n');
}

// Event bindings
byId('example').onclick = example;
byId('track').onchange = () => { resetResult(); showTask(); };
for (const id of ['csv', 'origin', 'xu', 'yu']) {
  byId(id).addEventListener('input', () => {
    if (id === 'csv') setPresetActive('');
    resetResult();
  });
}
byId('hyp').addEventListener('input', () => {
  if (record) record.hypothesis = value('hyp');
});

document.querySelectorAll('#prac-presets [data-preset]').forEach(btn => {
  btn.onclick = () => {
    loadPresetFields(btn.dataset.preset);
    runFit();
  };
});

function syncCbState(next) {
  cbMode = Boolean(next);
  document.body.classList.toggle('cb-mode', cbMode);
  byId('prac-cb').setAttribute('aria-pressed', String(cbMode));
  if (record) {
    renderCurveSvg(record.rows, record.fits, record.concentrationUnit, record.rateUnit);
    renderFoldSvg(record.fits, record.concentrationUnit, record.rateUnit);
  }
}

byId('prac-cb').onclick = () => {
  const next = !cbMode;
  syncCbState(next);
  if (typeof StudioPrefs !== 'undefined' && typeof StudioPrefs.save === 'function') {
    StudioPrefs.save({ colorblind: next });
  }
};

window.addEventListener('studio-prefs-change', () => {
  const next = document.body.classList.contains('cb-mode');
  if (next !== cbMode) syncCbState(next);
});

window.addEventListener('load', () => {
  const next = document.body.classList.contains('cb-mode');
  if (next !== cbMode) syncCbState(next);
});

byId('file').onchange = () => loadCsvFile(byId('file').files[0]);

const csvEl = byId('csv');
csvEl.addEventListener('dragenter', e => {
  e.preventDefault();
  csvEl.classList.add('is-dragover');
});
csvEl.addEventListener('dragover', e => {
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  csvEl.classList.add('is-dragover');
});
csvEl.addEventListener('dragleave', () => csvEl.classList.remove('is-dragover'));
csvEl.addEventListener('drop', e => {
  e.preventDefault();
  csvEl.classList.remove('is-dragover');
  const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (file) loadCsvFile(file);
});

byId('run').onclick = runFit;

byId('save').onclick = () => {
  if (record) {
    download(
      'assay-lab-record.json',
      JSON.stringify({ ...record, interpretation: value('answer') }, null, 2),
      'application/json'
    );
  }
};

byId('pred').onclick = () => {
  if (!record) return;
  const lines = ['model,held_concentration,state,observed_rate,predicted_rate'];
  for (const [model, fit] of Object.entries(record.fits)) {
    for (const p of fit.predictions) {
      lines.push([model, p.conc, p.state, p.rate, p.prediction].join(','));
    }
  }
  download('held-out-predictions.csv', lines.join('\n') + '\n', 'text/csv');
};

byId('export-md').onclick = () => {
  if (!record) {
    byId('feedback').textContent = 'Run "Fit and validate models" before exporting a Markdown report.';
    return;
  }
  download('assay-practical-report.md', buildMarkdownReport() + '\n', 'text/markdown;charset=utf-8');
};

byId('share-link').onclick = () => {
  const params = {
    preset: activePreset,
    track: value('track'),
    ux: value('unit-x'),
    uy: value('unit-y'),
  };
  const shared = typeof StudioPrefs !== 'undefined' && typeof StudioPrefs.copyPermalink === 'function'
    ? StudioPrefs.copyPermalink(params)
    : '';
  if (shared) byId('feedback').textContent = 'Copied stateful practical permalink to clipboard.';
};

byId('prac-colab-import').onchange = async e => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    if (file.size > 2_000_000) throw Error('Colab fit JSON exceeds 2 MB limit.');
    const parsed = JSON.parse(await file.text());
    if (Array.isArray(parsed.observations) && parsed.observations.length >= 6) {
      const csvRows = ['conc,rate,state', ...parsed.observations.map(r => `${r.conc},${r.rate},${r.state}`)];
      byId('csv').value = csvRows.join('\n');
      if (parsed.dataset || parsed.label) byId('source').value = String(parsed.dataset || parsed.label);
      if (parsed.unitX || parsed.xu) byId('unit-x').value = String(parsed.unitX || parsed.xu);
      if (parsed.unitY || parsed.yu) byId('unit-y').value = String(parsed.unitY || parsed.yu);
      colabRef = null;
      setPresetActive('');
      runFit();
      byId('feedback').textContent = `Loaded ${parsed.observations.length} Colab observations and refitted locally.`;
    } else {
      const tP = parsed.treated || (Number.isFinite(parsed.vmax_treated) && Number.isFinite(parsed.km_treated) ? { vmax: parsed.vmax_treated, km: parsed.km_treated } : null);
      const uP = parsed.untreated || (Number.isFinite(parsed.vmax_untreated) && Number.isFinite(parsed.km_untreated) ? { vmax: parsed.vmax_untreated, km: parsed.km_untreated } : null);
      if (!tP || !uP || !(tP.vmax > 0 && tP.km > 0 && uP.vmax > 0 && uP.km > 0)) {
        throw Error('Expected { treated: { vmax, km }, untreated: { vmax, km } } or { observations: [...] }.');
      }
      colabRef = {
        treated: { vmax: Number(tP.vmax), km: Number(tP.km) },
        untreated: { vmax: Number(uP.vmax), km: Number(uP.km) },
        label: String(parsed.label || 'Colab fit ref').slice(0, 48),
      };
      if (record) renderCurveSvg(record.rows, record.fits, record.concentrationUnit, record.rateUnit);
      byId('feedback').textContent = `Overlaid ${colabRef.label} against browser nonlinear fit.`;
    }
  } catch (err) {
    byId('feedback').textContent = 'Colab import failed: ' + err.message;
  } finally {
    e.target.value = '';
  }
};

byId('save-evidence').onclick = () => {
  if (!record) return;
  try {
    const shared = record.fits.shared, separate = record.fits.separate;
    const qs = buildPracticalChallengeSpec(record.fits, record.concentrationUnit, record.rateUnit);
    let score = 0;
    let answered = 0;
    for (const q of qs) {
      if (pracAnswers[q.key] !== null) {
        answered++;
        if (pracAnswers[q.key] === q.answer) score++;
      }
    }
    evidenceRecords.capture({
      kind: 'measured',
      title: 'Practical fit · ' + record.source.slice(0, 80),
      dataset: record.source,
      method: record.method,
      metric: 'Separate-curves pooled RMSE',
      unit: record.rateUnit,
      value: Number(separate.pooled.toFixed(3)),
      source: 'studio/practical.html',
      details: {
        comparisonKey: 'practical-' + record.source + '-' + record.rateUnit,
        track: record.track,
        observations: record.rows.length,
        concentrationFolds: shared.folds.length,
        concentrationUnit: record.concentrationUnit,
        sharedPooledRmse: Number(shared.pooled.toFixed(3)),
        sharedBalancedRmse: Number(shared.balanced.toFixed(3)),
        separatePooledRmse: Number(separate.pooled.toFixed(3)),
        separateBalancedRmse: Number(separate.balanced.toFixed(3)),
        hypothesis: record.hypothesis || undefined,
        interpretation: value('answer') || undefined,
        selfCheckScore: score,
        selfCheckTotal: qs.length,
        selfCheck: `${score}/${qs.length} correct (${answered}/${qs.length} answered)`,
      },
    });
    byId('save-status').textContent = `Saved fitted practical results (self-check ${score}/${qs.length}) to the evidence workspace.`;
  } catch (error) {
    byId('save-status').textContent = 'Could not save the practical run. ' + error.message;
  }
};

example();
if (typeof location !== 'undefined' && location.search) {
  const q = new URLSearchParams(location.search);
  const p = q.get('preset');
  if (p && PRESETS[p]) loadPresetFields(p);
  if (['ug', 'grad'].includes(q.get('track'))) byId('track').value = q.get('track');
  if (q.get('ux')) byId('unit-x').value = q.get('ux').slice(0, 24);
  if (q.get('uy')) byId('unit-y').value = q.get('uy').slice(0, 24);
}
showTask();
runFit();
