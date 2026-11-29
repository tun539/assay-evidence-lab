'use strict';

(() => {
  const get = id => document.getElementById(id);
  const fmt4 = n => n.toFixed(4);
  const fmt3 = n => n.toFixed(3);
  const cell = (row, value) => {
    const td = row.insertCell();
    td.textContent = value;
    return td;
  };

  const SVG_W = 560;
  const SVG_H = 320;
  const BOX = { x0: 58, x1: 534, y0: 22, y1: 264, w: 476, h: 242 };
  const px = (v, min = 0, max = 1) => BOX.x0 + ((v - min) / (max - min || 1)) * BOX.w;
  const py = (v, min = 0, max = 1) => BOX.y1 - ((v - min) / (max - min || 1)) * BOX.h;

  const esc = s => String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

  function getPalette() {
    const cb = document.body.classList.contains('cb-mode');
    return cb
      ? {
          primary: '#0072b2',
          primaryFill: 'rgba(0, 114, 178, 0.14)',
          ref: '#d55e00',
          accent: '#005a8d',
          marker: '#cc79a7',
          diag: '#5c6f7b',
          grid: '#e2ebe5',
          axis: '#3e5868',
          ink: '#13312a',
          muted: '#445c6a',
          treatAll: '#e69f00',
        }
      : {
          primary: '#0b7a5c',
          primaryFill: 'rgba(11, 122, 92, 0.13)',
          ref: '#b85627',
          accent: '#17493d',
          marker: '#b85627',
          diag: '#6b887b',
          grid: '#e2ebe5',
          axis: '#496b5b',
          ink: '#13312a',
          muted: '#496359',
          treatAll: '#7c3aed',
        };
  }

  // --- Exact quantitative metrics computed strictly from activeBenchmark.rows (569 x 5 default) ---
  let activeBenchmark = benchmark;
  let rows = [];
  let N = 0;
  let totalPos = 0;
  let totalNeg = 0;
  let prevalence = 0;
  let uncertainty = 0;
  let logIdx = 0;
  let metricsByModel = [];
  let nFolds = 5;

  function buildRocCurveFromPairs(pairs, posCount, negCount) {
    const sorted = [...pairs].sort((a, b) => b.score - a.score);
    const pts = [{ fpr: 0, tpr: 0, threshold: 1 }];
    let tp = 0;
    let fp = 0;
    let i = 0;
    while (i < sorted.length) {
      const s = sorted[i].score;
      let gPos = 0;
      let gNeg = 0;
      while (i < sorted.length && sorted[i].score === s) {
        if (sorted[i].y === 1) gPos++;
        else gNeg++;
        i++;
      }
      tp += gPos;
      fp += gNeg;
      pts.push({ fpr: negCount ? fp / negCount : 0, tpr: posCount ? tp / posCount : 0, threshold: s });
    }
    if (pts[pts.length - 1].fpr < 1 || pts[pts.length - 1].tpr < 1) {
      pts.push({ fpr: 1, tpr: 1, threshold: 0 });
    }
    let auc = 0;
    for (let k = 1; k < pts.length; k++) {
      auc += 0.5 * (pts[k].fpr - pts[k - 1].fpr) * (pts[k].tpr + pts[k - 1].tpr);
    }
    return { pts, pooledAuc: auc };
  }

  function buildRocCurve(modelIdx) {
    return buildRocCurveFromPairs(rows.map(r => ({ score: r[3 + modelIdx], y: r[1] })), totalPos, totalNeg);
  }

  function buildDecisionCurve(modelIdx) {
    const curve = [];
    for (let step = 2; step <= 96; step += 2) {
      const t = step / 100;
      let tp = 0;
      let fp = 0;
      for (let i = 0; i < N; i++) {
        const pred = rows[i][3 + modelIdx] >= t;
        if (pred) {
          if (rows[i][1] === 1) tp++;
          else fp++;
        }
      }
      const w = t / (1 - t);
      curve.push({
        t,
        nb: (tp - fp * w) / N,
        nbAll: (totalPos - totalNeg * w) / N,
      });
    }
    return curve;
  }

  function computeModelMetrics(m, idx, refIdx) {
    const bins = Array.from({ length: 10 }, (_, k) => ({
      idx: k,
      lo: k * 0.1,
      hi: (k + 1) * 0.1,
      n: 0,
      sum: 0,
      positive: 0,
    }));
    let brierSum = 0;
    let deltaSum = 0;
    let logLossSum = 0;
    const foldSums = Array(nFolds).fill(0);
    const foldCounts = Array(nFolds).fill(0);

    for (let i = 0; i < N; i++) {
      const y = rows[i][1];
      const fold = rows[i][2] - 1;
      const p = rows[i][3 + idx];
      const sq = (p - y) * (p - y);
      const refSq = Math.pow(rows[i][3 + refIdx] - y, 2);
      brierSum += sq;
      deltaSum += sq - refSq;
      foldSums[fold] += sq;
      foldCounts[fold]++;
      const pClip = Math.min(1 - 1e-15, Math.max(1e-15, p));
      logLossSum -= y * Math.log(pClip) + (1 - y) * Math.log(1 - pClip);
      const b = bins[Math.min(9, Math.floor(p * 10))];
      b.n++;
      b.sum += p;
      b.positive += y;
    }

    let ece = 0;
    let reliability = 0;
    let resolution = 0;
    for (const b of bins) {
      if (!b.n) continue;
      b.mean = b.sum / b.n;
      b.observed = b.positive / b.n;
      b.gap = Math.abs(b.observed - b.mean);
      const w = b.n / N;
      ece += w * b.gap;
      reliability += w * (b.mean - b.observed) * (b.mean - b.observed);
      resolution += w * (b.observed - prevalence) * (b.observed - prevalence);
    }

    const brier = brierSum / N;
    const logLoss = logLossSum / N;
    const foldBrier = foldSums.map((s, f) => foldCounts[f] ? s / foldCounts[f] : 0);
    const roc = buildRocCurve(idx);
    const decision = buildDecisionCurve(idx);
    let foldAuc = Array.isArray(m.fold_auc) && m.fold_auc.length ? m.fold_auc : null;
    if (!foldAuc) {
      foldAuc = Array.from({ length: nFolds }, (_, f) => {
        const fp = rows.filter(r => r[2] === f + 1).map(r => ({ score: r[3 + idx], y: r[1] }));
        const pos = fp.reduce((s, r) => s + r.y, 0);
        return fp.length ? buildRocCurveFromPairs(fp, pos, fp.length - pos).pooledAuc : 0.5;
      });
    }
    const meanAuc = Number.isFinite(m.mean_auc)
      ? m.mean_auc
      : foldAuc.reduce((s, v) => s + v, 0) / foldAuc.length;

    return {
      idx,
      key: String(m.key),
      name: String(m.name || m.key),
      foldAuc,
      meanAuc,
      brier,
      deltaBrier: Number.isFinite(m.delta_brier) ? m.delta_brier : deltaSum / N,
      interval: Array.isArray(m.interval) && m.interval.length === 2 ? m.interval : [deltaSum / N, deltaSum / N],
      params: Array.isArray(m.params) ? m.params : foldAuc.map(() => ({})),
      bins,
      ece,
      logLoss,
      foldBrier,
      murphy: {
        uncertainty,
        resolution,
        reliability,
        binnedBrier: uncertainty - resolution + reliability,
      },
      roc: roc.pts,
      pooledAuc: roc.pooledAuc,
      decision,
    };
  }

  function loadBenchmarkData(data) {
    if (!data || !Array.isArray(data.models) || data.models.length < 2 || !Array.isArray(data.rows) || data.rows.length < 10) {
      throw Error('Expected JSON with { models: [...], rows: [[id, y, fold, ...probs], ...] } (at least 2 models and 10 rows).');
    }
    const mCount = data.models.length;
    for (const m of data.models) {
      if (!m || typeof m.key !== 'string' || !m.key.trim()) {
        throw Error('Each model entry must define a non-empty string key.');
      }
    }
    let maxFold = 1;
    let pos = 0;
    for (const r of data.rows) {
      if (!Array.isArray(r) || r.length < 3 + mCount || (r[1] !== 0 && r[1] !== 1) || !Number.isInteger(r[2]) || r[2] < 1) {
        throw Error('Invalid row format: expected [id, 0|1, fold>=1, ...probabilities].');
      }
      if (r[2] > maxFold) maxFold = r[2];
      pos += r[1];
      for (let j = 0; j < mCount; j++) {
        const p = r[3 + j];
        if (!Number.isFinite(p) || p < 0 || p > 1) throw Error('All predicted probabilities must be finite numbers in [0, 1].');
      }
    }
    if (pos === 0 || pos === data.rows.length) throw Error('Rows must contain both positive (1) and negative (0) classes.');

    activeBenchmark = {
      seed: data.seed ?? 'custom',
      bootstrap_replicates: data.bootstrap_replicates ?? 0,
      sklearn: data.sklearn ?? 'Colab export',
      models: data.models,
      rows: data.rows,
    };
    rows = activeBenchmark.rows;
    N = rows.length;
    totalPos = pos;
    totalNeg = N - pos;
    prevalence = totalPos / N;
    uncertainty = prevalence * (1 - prevalence);
    nFolds = maxFold;
    const foundLog = activeBenchmark.models.findIndex(m => m.key === 'logistic');
    logIdx = foundLog >= 0 ? foundLog : 0;

    metricsByModel = activeBenchmark.models.map((m, idx) => computeModelMetrics(m, idx, logIdx));
    const aucOrder = [...metricsByModel].sort((a, b) => b.meanAuc - a.meanAuc).map(x => x.key);
    const brierOrder = [...metricsByModel].sort((a, b) => a.brier - b.brier).map(x => x.key);
    for (const mm of metricsByModel) {
      mm.aurocRank = aucOrder.indexOf(mm.key) + 1;
      mm.brierRank = brierOrder.indexOf(mm.key) + 1;
    }
  }

  loadBenchmarkData(benchmark);

  function computeThresholdStats(modelIdx, threshold) {
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < N; i++) {
      const y = rows[i][1];
      const pred = rows[i][3 + modelIdx] >= threshold ? 1 : 0;
      counts[2 * y + pred]++;
    }
    const [tn, fp, fn, tp] = counts;
    const sens = tp / (tp + fn);
    const spec = tn / (tn + fp);
    const prec = tp + fp > 0 ? tp / (tp + fp) : null;
    const f1 = 2 * tp + fp + fn > 0 ? (2 * tp) / (2 * tp + fp + fn) : 0;
    const acc = (tp + tn) / N;
    const fpr = fp / (tn + fp);
    const guarded = threshold >= 0.99;
    const w = guarded ? null : threshold / (1 - threshold);
    const nb = guarded ? null : (tp - fp * w) / N;
    const nbAll = guarded ? null : (totalPos - totalNeg * w) / N;
    return { tn, fp, fn, tp, sens, spec, prec, f1, acc, fpr, guarded, w, nb, nbAll };
  }

  // --- Application state ---
  const state = {
    modelKey: 'logistic',
    threshold: 0.5,
    leftTab: 'reliability',
    rightTab: 'auc',
    overlayRef: false,
    preset: 'overview',
    challengeAnswers: { q1: null, q2: null },
  };

  const PRESETS = {
    overview: { modelKey: 'logistic', threshold: 0.5, leftTab: 'reliability', rightTab: 'auc', overlayRef: false },
    screening: { modelKey: 'svm', threshold: 0.25, leftTab: 'decision', rightTab: 'auc', overlayRef: true },
    confirm: { modelKey: 'logistic', threshold: 0.8, leftTab: 'roc', rightTab: 'auc', overlayRef: false },
    'rf-vs-lr': { modelKey: 'forest', threshold: 0.5, leftTab: 'reliability', rightTab: 'brier', overlayRef: true },
    'prior-floor': { modelKey: 'prior', threshold: 0.5, leftTab: 'reliability', rightTab: 'auc', overlayRef: true },
  };

  const select = get('model');
  function syncModelSelect(preferredKey) {
    select.replaceChildren();
    for (const m of activeBenchmark.models) {
      select.add(new Option(m.name, m.key));
    }
    const keys = activeBenchmark.models.map(m => m.key);
    select.value = keys.includes(preferredKey) ? preferredKey : keys[0];
  }
  syncModelSelect(state.modelKey);

  const activeMetric = () => metricsByModel[Math.max(0, select.selectedIndex)];

  // --- SVG Framing & Chart Rendering ---
  function svgFrame({ xTicks, yTicks, xMin = 0, xMax = 1, yMin = 0, yMax = 1, xTitle, yTitle, xFmt = v => v.toFixed(1), yFmt = v => v.toFixed(1) }) {
    const pal = getPalette();
    let out = '';
    for (const yt of yTicks) {
      const y = py(yt, yMin, yMax);
      out += `<line x1="${BOX.x0}" y1="${y.toFixed(1)}" x2="${BOX.x1}" y2="${y.toFixed(1)}" stroke="${pal.grid}" stroke-width="1"/>`;
      out += `<text x="${BOX.x0 - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11.5" fill="${pal.muted}">${esc(yFmt(yt))}</text>`;
    }
    if (xTicks) {
      for (const xt of xTicks) {
        const x = px(xt, xMin, xMax);
        out += `<line x1="${x.toFixed(1)}" y1="${BOX.y0}" x2="${x.toFixed(1)}" y2="${BOX.y1}" stroke="${pal.grid}" stroke-width="1"/>`;
        out += `<text x="${x.toFixed(1)}" y="${BOX.y1 + 17}" text-anchor="middle" font-size="11.5" fill="${pal.muted}">${esc(xFmt(xt))}</text>`;
      }
    }
    out += `<path d="M${BOX.x0} ${BOX.y0} V${BOX.y1} H${BOX.x1}" fill="none" stroke="${pal.axis}" stroke-width="1.3"/>`;
    out += `<text x="${((BOX.x0 + BOX.x1) / 2).toFixed(1)}" y="307" text-anchor="middle" font-size="12" font-weight="600" fill="${pal.ink}">${esc(xTitle)}</text>`;
    out += `<text x="15" y="${((BOX.y0 + BOX.y1) / 2).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="600" fill="${pal.ink}" transform="rotate(-90 15 ${((BOX.y0 + BOX.y1) / 2).toFixed(1)})">${esc(yTitle)}</text>`;
    return out;
  }

  function renderLeftChart(mm, st) {
    const pal = getPalette();
    const svg = get('reliability');
    const legend = get('left-legend');
    const explain = get('left-explain');
    const logRef = metricsByModel[logIdx];
    const showRef = state.overlayRef && mm.key !== 'logistic';
    const ticks01 = [0, 0.2, 0.4, 0.6, 0.8, 1];
    let body = '';

    if (state.leftTab === 'reliability') {
      body += svgFrame({
        xTicks: ticks01,
        yTicks: ticks01,
        xTitle: 'Mean predicted probability',
        yTitle: 'Observed malignant proportion',
      });
      // Perfect calibration diagonal & class-prior line
      body += `<line x1="${px(0)}" y1="${py(0)}" x2="${px(1)}" y2="${py(1)}" stroke="${pal.diag}" stroke-width="1.4" stroke-dasharray="5 4"/>`;
      const prevY = py(prevalence);
      body += `<line x1="${BOX.x0}" y1="${prevY.toFixed(1)}" x2="${BOX.x1}" y2="${prevY.toFixed(1)}" stroke="${pal.diag}" stroke-width="1" stroke-dasharray="2 3"/>`;
      body += `<text x="${BOX.x1 - 4}" y="${(prevY - 5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="${pal.muted}">Class prior ${(prevalence * 100).toFixed(1)}%</text>`;

      // Active threshold marker
      const tx = px(state.threshold);
      body += `<line x1="${tx.toFixed(1)}" y1="${BOX.y0}" x2="${tx.toFixed(1)}" y2="${BOX.y1}" stroke="${pal.marker}" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.75"/>`;
      body += `<text x="${Math.min(BOX.x1 - 4, Math.max(BOX.x0 + 4, tx + 4)).toFixed(1)}" y="${BOX.y0 + 12}" text-anchor="${state.threshold > 0.85 ? 'end' : 'start'}" font-size="11" font-weight="700" fill="${pal.marker}">τ=${state.threshold.toFixed(2)}</text>`;

      if (showRef) {
        const refPts = logRef.bins.filter(b => b.n > 0);
        if (refPts.length > 1) {
          body += `<polyline fill="none" stroke="${pal.ref}" stroke-width="1.8" stroke-dasharray="4 3" points="${refPts.map(b => `${px(b.mean).toFixed(1)},${py(b.observed).toFixed(1)}`).join(' ')}"/>`;
        }
        for (const b of refPts) {
          body += `<circle cx="${px(b.mean).toFixed(1)}" cy="${py(b.observed).toFixed(1)}" r="3.4" fill="${pal.ref}" opacity="0.85"/>`;
        }
      }

      const activeBins = mm.bins.filter(b => b.n > 0);
      if (activeBins.length > 1) {
        body += `<polyline fill="none" stroke="${pal.primary}" stroke-width="2.4" points="${activeBins.map(b => `${px(b.mean).toFixed(1)},${py(b.observed).toFixed(1)}`).join(' ')}"/>`;
      }
      for (const b of activeBins) {
        const x = px(b.mean);
        const y = py(b.observed);
        const yDiag = py(b.mean);
        const r = Math.min(8.5, Math.max(4, 3.2 + Math.sqrt(b.n) * 0.28));
        body += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${yDiag.toFixed(1)}" stroke="${pal.primary}" stroke-width="1.2" opacity="0.45"/>`;
        body += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${pal.primary}" stroke="#ffffff" stroke-width="1.4"/>`;
        const dy = b.observed > b.mean ? -9 : 14;
        body += `<text x="${(x + (b.mean > 0.85 ? -10 : 7)).toFixed(1)}" y="${Math.max(BOX.y0 + 12, Math.min(BOX.y1 - 4, y + dy)).toFixed(1)}" text-anchor="${b.mean > 0.85 ? 'end' : 'start'}" font-size="10.8" font-weight="600" fill="${pal.ink}">${b.n}</text>`;
      }

      legend.innerHTML =
        `<span><i class="kw-swatch" style="background:${pal.primary}"></i>${esc(mm.name)} (ECE ${fmt4(mm.ece)})</span>` +
        (showRef ? `<span><i class="kw-swatch" style="background:${pal.ref}"></i>Logistic ref (ECE ${fmt4(logRef.ece)})</span>` : '') +
        `<span><i class="kw-swatch" style="background:${pal.diag}"></i>y = x ideal</span>`;
      explain.innerHTML =
        `<div class="kw-explain-top"><span class="kw-explain-title">Murphy (1973) Brier Decomposition (10 bins)</span><span class="kw-eq-pill">Unc ${fmt4(mm.murphy.uncertainty)} − Res ${fmt4(mm.murphy.resolution)} + Rel ${fmt4(mm.murphy.reliability)} = ${fmt4(mm.murphy.binnedBrier)}</span></div>` +
        `<p>${mm.key === 'prior'
          ? `Predicting the training prevalence places all 569 specimens in bin [0.3, 0.4), giving ECE ${fmt4(mm.ece)} and Reliability ${fmt4(mm.murphy.reliability)} but zero Resolution (${fmt4(mm.murphy.resolution)}): calibrated yet useless for ranking.`
          : `${esc(mm.name)} reaches exact Brier ${fmt4(mm.brier)} (Log Loss ${fmt4(mm.logLoss)}, ECE ${fmt4(mm.ece)}). Resolution (${fmt4(mm.murphy.resolution)}) measures class separation across bins; Reliability (${fmt4(mm.murphy.reliability)}) measures squared deviation from the y = x diagonal.`}</p>`;
    } else if (state.leftTab === 'roc') {
      body += svgFrame({
        xTicks: ticks01,
        yTicks: ticks01,
        xTitle: 'False Positive Rate (1 − Specificity)',
        yTitle: 'True Positive Rate (Sensitivity)',
      });
      body += `<line x1="${px(0)}" y1="${py(0)}" x2="${px(1)}" y2="${py(1)}" stroke="${pal.diag}" stroke-width="1.4" stroke-dasharray="5 4"/>`;

      if (showRef) {
        const refD = logRef.roc.map((pt, i) => `${i === 0 ? 'M' : 'L'}${px(pt.fpr).toFixed(1)} ${py(pt.tpr).toFixed(1)}`).join(' ');
        body += `<path d="${refD}" fill="none" stroke="${pal.ref}" stroke-width="1.8" stroke-dasharray="4 3"/>`;
      }

      const dCurve = mm.roc.map((pt, i) => `${i === 0 ? 'M' : 'L'}${px(pt.fpr).toFixed(1)} ${py(pt.tpr).toFixed(1)}`).join(' ');
      const dArea = `${dCurve} L${px(1).toFixed(1)} ${py(0).toFixed(1)} L${px(0).toFixed(1)} ${py(0).toFixed(1)} Z`;
      body += `<path d="${dArea}" fill="${pal.primaryFill}"/>`;
      body += `<path d="${dCurve}" fill="none" stroke="${pal.primary}" stroke-width="2.5"/>`;

      // Active threshold operating marker
      const mx = px(st.fpr);
      const my = py(st.sens);
      body += `<line x1="${mx.toFixed(1)}" y1="${BOX.y1}" x2="${mx.toFixed(1)}" y2="${my.toFixed(1)}" stroke="${pal.marker}" stroke-width="1" stroke-dasharray="3 3"/>`;
      body += `<line x1="${BOX.x0}" y1="${my.toFixed(1)}" x2="${mx.toFixed(1)}" y2="${my.toFixed(1)}" stroke="${pal.marker}" stroke-width="1" stroke-dasharray="3 3"/>`;
      body += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="5.5" fill="${pal.marker}" stroke="#ffffff" stroke-width="1.8"/>`;
      const anchor = st.fpr > 0.68 ? 'end' : 'start';
      const dx = st.fpr > 0.68 ? -10 : 10;
      const dy = st.sens > 0.88 ? 16 : -9;
      body += `<text x="${(mx + dx).toFixed(1)}" y="${(my + dy).toFixed(1)}" text-anchor="${anchor}" font-size="11.2" font-weight="700" fill="${pal.marker}">τ=${state.threshold.toFixed(2)} (${(st.fpr * 100).toFixed(1)}%, ${(st.sens * 100).toFixed(1)}%)</text>`;

      legend.innerHTML =
        `<span><i class="kw-swatch" style="background:${pal.primary}"></i>${esc(mm.name)} (Mean fold ${fmt4(mm.meanAuc)} · Pooled ${fmt4(mm.pooledAuc)})</span>` +
        (showRef ? `<span><i class="kw-swatch" style="background:${pal.ref}"></i>Logistic ref (${fmt4(logRef.meanAuc)})</span>` : '') +
        `<span><i class="kw-swatch" style="background:${pal.marker}"></i>Active τ=${state.threshold.toFixed(2)}</span>`;
      explain.innerHTML =
        `<div class="kw-explain-top"><span class="kw-explain-title">Rank Discrimination vs. Probability Calibration</span><span class="kw-eq-pill">Mean Fold AUROC ${fmt4(mm.meanAuc)} · Pooled ${fmt4(mm.pooledAuc)}</span></div>` +
        `<p>ROC depends only on rank order, so monotonic score compression barely alters AUROC (${fmt4(mm.meanAuc)} for ${esc(mm.name)} vs. ${fmt4(logRef.meanAuc)} for Logistic), even when Brier (${fmt4(mm.brier)}) and Log Loss (${fmt4(mm.logLoss)}) diverge sharply. Active threshold τ=${state.threshold.toFixed(2)} sits at FPR ${(st.fpr * 100).toFixed(1)}%, TPR ${(st.sens * 100).toFixed(1)}%.</p>`;
    } else {
      // Decision Curve (Net Clinical Benefit)
      const dc = mm.decision;
      const yMin = -0.06;
      const yMax = 0.42;
      const yTicks = [-0.05, 0, 0.1, 0.2, 0.3, 0.4];
      const xTicks = [0.1, 0.3, 0.5, 0.7, 0.9];
      body += svgFrame({
        xTicks,
        yTicks,
        xMin: 0,
        xMax: 1,
        yMin,
        yMax,
        xTitle: 'Threshold probability τ',
        yTitle: 'Net Clinical Benefit',
        yFmt: v => v.toFixed(2),
      });

      // Treat None (NB = 0)
      const yZero = py(0, yMin, yMax);
      body += `<line x1="${BOX.x0}" y1="${yZero.toFixed(1)}" x2="${BOX.x1}" y2="${yZero.toFixed(1)}" stroke="${pal.diag}" stroke-width="1.3" stroke-dasharray="5 4"/>`;
      body += `<text x="${BOX.x1 - 4}" y="${(yZero + 13).toFixed(1)}" text-anchor="end" font-size="10.5" fill="${pal.muted}">Treat none (0.00)</text>`;

      // Treat All clipped cleanly to plot box
      const allPts = dc.filter(pt => pt.nbAll >= yMin - 0.01 && pt.nbAll <= yMax);
      if (allPts.length > 1) {
        const dAll = allPts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${px(pt.t).toFixed(1)} ${py(Math.max(yMin, pt.nbAll), yMin, yMax).toFixed(1)}`).join(' ');
        body += `<path d="${dAll}" fill="none" stroke="${pal.treatAll}" stroke-width="1.7" stroke-dasharray="3 3"/>`;
      }

      if (showRef) {
        const dRef = logRef.decision.map((pt, i) => `${i === 0 ? 'M' : 'L'}${px(pt.t).toFixed(1)} ${py(Math.max(yMin, Math.min(yMax, pt.nb)), yMin, yMax).toFixed(1)}`).join(' ');
        body += `<path d="${dRef}" fill="none" stroke="${pal.ref}" stroke-width="1.8" stroke-dasharray="4 3"/>`;
      }

      const dModel = dc.map((pt, i) => `${i === 0 ? 'M' : 'L'}${px(pt.t).toFixed(1)} ${py(Math.max(yMin, Math.min(yMax, pt.nb)), yMin, yMax).toFixed(1)}`).join(' ');
      body += `<path d="${dModel}" fill="none" stroke="${pal.primary}" stroke-width="2.5"/>`;

      // Active threshold marker
      const tx = px(Math.min(0.98, Math.max(0.02, state.threshold)));
      body += `<line x1="${tx.toFixed(1)}" y1="${BOX.y0}" x2="${tx.toFixed(1)}" y2="${BOX.y1}" stroke="${pal.marker}" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.8"/>`;
      if (!st.guarded) {
        const clampedNb = Math.max(yMin, Math.min(yMax, st.nb));
        const my = py(clampedNb, yMin, yMax);
        body += `<circle cx="${tx.toFixed(1)}" cy="${my.toFixed(1)}" r="5.2" fill="${pal.marker}" stroke="#ffffff" stroke-width="1.6"/>`;
        body += `<text x="${(tx + (state.threshold > 0.65 ? -9 : 9)).toFixed(1)}" y="${Math.max(BOX.y0 + 13, my - 8).toFixed(1)}" text-anchor="${state.threshold > 0.65 ? 'end' : 'start'}" font-size="11.2" font-weight="700" fill="${pal.marker}">NB ${st.nb >= 0 ? '+' : ''}${fmt4(st.nb)}</text>`;
      } else {
        body += `<text x="${(tx - 6).toFixed(1)}" y="${BOX.y0 + 14}" text-anchor="end" font-size="11" font-weight="700" fill="${pal.marker}">Guarded (τ ≥ 0.99)</text>`;
      }

      legend.innerHTML =
        `<span><i class="kw-swatch" style="background:${pal.primary}"></i>${esc(mm.name)}</span>` +
        (showRef ? `<span><i class="kw-swatch" style="background:${pal.ref}"></i>Logistic ref</span>` : '') +
        `<span><i class="kw-swatch" style="background:${pal.treatAll}"></i>Treat all</span>` +
        `<span><i class="kw-swatch" style="background:${pal.diag}"></i>Treat none</span>`;
      explain.innerHTML =
        `<div class="kw-explain-top"><span class="kw-explain-title">Decision Curve Analysis (Vickers &amp; Elkin)</span><span class="kw-eq-pill">NB = (TP − FP·τ/(1−τ)) / N</span></div>` +
        `<p>${st.guarded
          ? `Net Benefit is guarded at τ = ${state.threshold.toFixed(2)} (≥ 0.99) because the false-positive exchange weight τ/(1−τ) diverges near 1. Move τ below 0.99 to evaluate clinical utility.`
          : `At τ = ${state.threshold.toFixed(2)} (FP weight ${st.w.toFixed(2)}), ${esc(mm.name)} achieves Net Benefit ${st.nb >= 0 ? '+' : ''}${fmt4(st.nb)} vs. Treat-All (${st.nbAll >= 0 ? '+' : ''}${fmt4(st.nbAll)}) and Treat-None (0.0000).`}</p>`;
    }

    svg.innerHTML = body;
  }

  function renderRightChart(mm) {
    const pal = getPalette();
    const svg = get('folds');
    const legend = get('right-legend');
    const explain = get('right-explain');
    const logRef = metricsByModel[logIdx];
    const showRef = state.overlayRef && mm.key !== 'logistic';
    let body = '';

    if (state.rightTab === 'auc') {
      const yMax = 1.12;
      const yTicks = [0, 0.2, 0.4, 0.6, 0.8, 1];
      body += svgFrame({
        yTicks,
        yMin: 0,
        yMax,
        xTitle: 'Stratified outer fold (held-out specimens)',
        yTitle: 'Outer-fold AUROC',
      });
      const yPrior = py(0.5, 0, yMax);
      body += `<line x1="${BOX.x0}" y1="${yPrior.toFixed(1)}" x2="${BOX.x1}" y2="${yPrior.toFixed(1)}" stroke="${pal.diag}" stroke-width="1.3" stroke-dasharray="5 4"/>`;

      const yMean = py(mm.meanAuc, 0, yMax);
      body += `<line x1="${BOX.x0}" y1="${yMean.toFixed(1)}" x2="${BOX.x1}" y2="${yMean.toFixed(1)}" stroke="${pal.accent}" stroke-width="1.2" stroke-dasharray="3 3"/>`;

      mm.foldAuc.forEach((auc, i) => {
        const k = mm.foldAuc.length;
        const step = k <= 5 ? 84 : Math.floor((BOX.w - 92) / k);
        const bw = Math.min(42, Math.max(20, step - 10));
        const cx = BOX.x0 + 44 + i * step;
        const x = cx - bw / 2;
        const y = py(auc, 0, yMax);
        const h = Math.max(2, BOX.y1 - y);
        body += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" rx="4" fill="${pal.primary}"/>`;
        body += `<text x="${cx.toFixed(1)}" y="${(y - 7).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${pal.ink}">${fmt3(auc)}</text>`;
        body += `<text x="${cx.toFixed(1)}" y="${BOX.y1 + 17}" text-anchor="middle" font-size="11.5" fill="${pal.muted}">Fold ${i + 1}</text>`;
      });

      // Render baseline dashed overlay and dedicated right-lane pill badge (never overlaps Fold 5)
      body += `<line x1="${BOX.x0}" y1="${yPrior.toFixed(1)}" x2="${BOX.x1}" y2="${yPrior.toFixed(1)}" stroke="${pal.diag}" stroke-width="1.1" stroke-dasharray="5 4" opacity="0.5"/>`;
      body += `<rect x="${BOX.x1 - 70}" y="${(yPrior - 17).toFixed(1)}" width="68" height="14" rx="4" fill="#ffffff" fill-opacity="0.95" stroke="${pal.grid}" stroke-width="1"/>`;
      body += `<text x="${BOX.x1 - 36}" y="${(yPrior - 7).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="600" fill="${pal.muted}">Prior 0.50</text>`;

      const minAuc = Math.min(...mm.foldAuc);
      const maxAuc = Math.max(...mm.foldAuc);
      legend.innerHTML =
        `<span><i class="kw-swatch" style="background:${pal.primary}"></i>${esc(mm.name)} fold AUROC</span>` +
        `<span><i class="kw-swatch" style="background:${pal.diag}"></i>Prior 0.500 baseline</span>`;
      explain.innerHTML =
        `<div class="kw-explain-top"><span class="kw-explain-title">5-Fold Outer Ranking Stability</span><span class="kw-eq-pill">Mean ${fmt4(mm.meanAuc)} · Range ${fmt3(minAuc)}–${fmt3(maxAuc)}</span></div>` +
        `<p>Inner 4-fold tuning selects hyperparameters per split using AUROC on the training fold. Across the 5 shared outer splits, ${esc(mm.name)} spans ${fmt3(minAuc)} to ${fmt3(maxAuc)} (spread ${(maxAuc - minAuc).toFixed(3)}).</p>`;
    } else {
      // Fold Brier Error
      const maxVal = Math.max(...mm.foldBrier, showRef ? Math.max(...logRef.foldBrier) : 0);
      const yMax = mm.key === 'prior' ? 0.28 : Math.max(0.06, Math.ceil(maxVal * 130) / 100);
      const step = yMax > 0.15 ? 0.05 : 0.01;
      const yTicks = [];
      for (let v = 0; v <= yMax + 1e-9; v += step) yTicks.push(Number(v.toFixed(3)));

      body += svgFrame({
        yTicks,
        yMin: 0,
        yMax,
        xTitle: 'Stratified outer fold (held-out specimens)',
        yTitle: 'Fold Brier score (lower is better)',
        yFmt: v => v.toFixed(2),
      });

      const yPool = py(mm.brier, 0, yMax);
      body += `<line x1="${BOX.x0}" y1="${yPool.toFixed(1)}" x2="${BOX.x1}" y2="${yPool.toFixed(1)}" stroke="${pal.accent}" stroke-width="1.3" stroke-dasharray="4 3"/>`;

      if (showRef && logRef.brier <= yMax) {
        const yLog = py(logRef.brier, 0, yMax);
        body += `<line x1="${BOX.x0}" y1="${yLog.toFixed(1)}" x2="${BOX.x1}" y2="${yLog.toFixed(1)}" stroke="${pal.ref}" stroke-width="1.4" stroke-dasharray="2 3"/>`;
      }

      mm.foldBrier.forEach((fb, i) => {
        const k = mm.foldBrier.length;
        const step = k <= 5 ? 84 : Math.floor((BOX.w - 92) / k);
        const bw = Math.min(42, Math.max(20, step - 10));
        const cx = BOX.x0 + 44 + i * step;
        const x = cx - bw / 2;
        const y = py(fb, 0, yMax);
        const h = Math.max(2, BOX.y1 - y);
        body += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" rx="4" fill="${pal.primary}"/>`;
        body += `<text x="${cx.toFixed(1)}" y="${Math.max(BOX.y0 + 12, y - 6).toFixed(1)}" text-anchor="middle" font-size="11.2" font-weight="700" fill="${pal.ink}">${fmt4(fb)}</text>`;
        body += `<text x="${cx.toFixed(1)}" y="${BOX.y1 + 17}" text-anchor="middle" font-size="11.5" fill="${pal.muted}">Fold ${i + 1}</text>`;
      });

      const poolBadgeY = Math.max(BOX.y0 + 2, yPool - 17);
      body += `<rect x="${BOX.x1 - 74}" y="${poolBadgeY.toFixed(1)}" width="72" height="14" rx="4" fill="#ffffff" fill-opacity="0.95" stroke="${pal.grid}" stroke-width="1"/>`;
      body += `<text x="${BOX.x1 - 38}" y="${(poolBadgeY + 10.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="600" fill="${pal.accent}">Pool ${fmt4(mm.brier)}</text>`;

      if (showRef && logRef.brier <= yMax) {
        const yLog = py(logRef.brier, 0, yMax);
        let refBadgeY = Math.max(BOX.y0 + 2, yLog - 17);
        if (Math.abs(refBadgeY - poolBadgeY) < 16) refBadgeY = poolBadgeY + 17;
        body += `<rect x="${BOX.x1 - 74}" y="${refBadgeY.toFixed(1)}" width="72" height="14" rx="4" fill="#ffffff" fill-opacity="0.95" stroke="${pal.grid}" stroke-width="1"/>`;
        body += `<text x="${BOX.x1 - 38}" y="${(refBadgeY + 10.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="600" fill="${pal.ref}">Log ${fmt4(logRef.brier)}</text>`;
      }

      const worstIdx = mm.foldBrier.indexOf(Math.max(...mm.foldBrier)) + 1;
      const bestIdx = mm.foldBrier.indexOf(Math.min(...mm.foldBrier)) + 1;
      legend.innerHTML =
        `<span><i class="kw-swatch" style="background:${pal.primary}"></i>${esc(mm.name)} fold Brier</span>` +
        (showRef ? `<span><i class="kw-swatch" style="background:${pal.ref}"></i>Logistic ref (${fmt4(logRef.brier)})</span>` : '');
      explain.innerHTML =
        `<div class="kw-explain-top"><span class="kw-explain-title">Split-by-Split Probability Error</span><span class="kw-eq-pill">Best Fold ${bestIdx} (${fmt4(mm.foldBrier[bestIdx - 1])}) · Hardest Fold ${worstIdx} (${fmt4(mm.foldBrier[worstIdx - 1])})</span></div>` +
        `<p>Fold-level Brier scores expose split heterogeneity masked by pooled averages. ${esc(mm.name)} has lowest squared error on Fold ${bestIdx} (${fmt4(mm.foldBrier[bestIdx - 1])}) and highest on Fold ${worstIdx} (${fmt4(mm.foldBrier[worstIdx - 1])}).</p>`;
    }

    svg.innerHTML = body;
  }

  // --- UI Table, KPI Strip, Sandbox, and Checkpoint Renderers ---
  function renderModelsTable(activeKey) {
    const tbody = get('models');
    tbody.replaceChildren();
    for (const mm of metricsByModel) {
      const row = tbody.insertRow();
      row.className = 'clickable-row' + (mm.key === activeKey ? ' active-row' : '');
      row.dataset.modelKey = mm.key;
      const nameTd = row.insertCell();
      nameTd.innerHTML = `<strong>${esc(mm.name)}</strong>`;
      cell(row, `${fmt4(mm.meanAuc)} (#${mm.aurocRank})`);
      cell(row, `${fmt4(mm.brier)} (#${mm.brierRank})`);
      cell(row, mm.key === 'logistic'
        ? 'Reference (0.0000)'
        : `${mm.deltaBrier >= 0 ? '+' : ''}${fmt4(mm.deltaBrier)} [${mm.interval.map(fmt4).join(', ')}]`);
      cell(row, fmt4(mm.logLoss));
      cell(row, fmt4(mm.ece));
      cell(row, `${fmt4(mm.murphy.resolution)} / ${fmt4(mm.murphy.reliability)}`);
      row.onclick = () => {
        state.modelKey = mm.key;
        select.value = mm.key;
        state.preset = '';
        state.challengeAnswers.q1 = null;
        state.challengeAnswers.q2 = null;
        syncPresetButtons();
        render();
      };
    }

    const bestAuc = metricsByModel.find(x => x.aurocRank === 1) || metricsByModel[0];
    const worstBrier = [...metricsByModel].sort((a, b) => b.brier - a.brier)[0];
    const forest = metricsByModel.find(x => x.key === 'forest') || worstBrier;
    const logM = metricsByModel[logIdx] || metricsByModel[0];
    get('models-synthesis').innerHTML =
      `<strong>Key takeaway:</strong> ${esc(bestAuc.name)} leads both ranking (${fmt4(bestAuc.meanAuc)} AUROC) and calibration (Brier ${fmt4(bestAuc.brier)}, Δ ${fmt4(bestAuc.deltaBrier)}, Log Loss ${fmt4(bestAuc.logLoss)}, ECE ${fmt4(bestAuc.ece)}). ` +
      (forest && logM
        ? `By contrast, ${esc(forest.name)} reaches ${fmt4(forest.meanAuc)} AUROC with probability error Brier ${fmt4(forest.brier)} (${forest.deltaBrier >= 0 ? '+' : ''}${fmt4(forest.deltaBrier)} vs. ${esc(logM.name)}, Log Loss ${fmt4(forest.logLoss)}).`
        : '');
  }

  function renderKpiStrip(mm, st) {
    const strip = get('res-kpi-strip');
    const precStr = st.prec === null ? 'n/a (0 pred+)' : `${(100 * st.prec).toFixed(1)}%`;
    const nbStr = st.guarded ? 'Guarded (τ≥0.99)' : `${st.nb >= 0 ? '+' : ''}${fmt4(st.nb)}`;
    const nbSub = st.guarded
      ? 'Odds τ/(1−τ) diverges above 0.98'
      : `Treat-All ${st.nbAll >= 0 ? '+' : ''}${fmt4(st.nbAll)} · FP wt ${st.w.toFixed(2)}`;
    const deltaSub = mm.key === 'logistic' || mm.idx === logIdx
      ? 'Reference baseline (0.0000)'
      : `Δ ${mm.deltaBrier >= 0 ? '+' : ''}${fmt4(mm.deltaBrier)} [${mm.interval.map(fmt4).join(', ')}]`;
    const mCount = metricsByModel.length;
    const cards = [
      ['Mean Fold AUROC', fmt4(mm.meanAuc), `+${fmt4(mm.meanAuc - 0.5)} vs 0.500 prior · Rank #${mm.aurocRank}/${mCount}`],
      ['Pooled Brier Score', fmt4(mm.brier), deltaSub],
      ['ECE (10-Bin)', fmt4(mm.ece), `Rel ${fmt4(mm.murphy.reliability)} · Res ${fmt4(mm.murphy.resolution)} · Unc ${fmt4(mm.murphy.uncertainty)}`],
      ['Log Loss (BCE)', fmt4(mm.logLoss), `${N} held-out specimens · Rank #${[...metricsByModel].sort((a, b) => a.logLoss - b.logLoss).findIndex(x => x.key === mm.key) + 1}/${mCount}`],
      ['Sens / Spec @ τ', `${(100 * st.sens).toFixed(1)}% / ${(100 * st.spec).toFixed(1)}%`, `Prec ${precStr} · F1 ${fmt3(st.f1)} at τ=${state.threshold.toFixed(2)}`],
      ['Net Clinical Benefit', nbStr, nbSub],
    ];
    strip.innerHTML = cards.map(([lbl, val, sub]) =>
      `<article class="kw-kpi"><span class="kw-kpi-label">${esc(lbl)}</span><strong class="kw-kpi-val">${esc(val)}</strong><span class="kw-kpi-sub">${esc(sub)}</span></article>`
    ).join('');
  }

  function renderOutcomes() {
    const mm = activeMetric();
    const threshold = Number(get('threshold').value);
    state.threshold = threshold;
    const st = computeThresholdStats(mm.idx, threshold);

    for (const [id, n] of Object.entries({ tn: st.tn, fp: st.fp, fn: st.fn, tp: st.tp })) {
      get(id).textContent = n;
    }
    const cutoff = get('cutoff');
    cutoff.value = threshold.toFixed(2);
    cutoff.textContent = threshold.toFixed(2);

    const precTxt = st.prec === null ? 'n/a (0 pred+)' : `${(100 * st.prec).toFixed(1)}%`;
    const nbTxt = st.guarded ? 'Guarded (τ ≥ 0.99)' : `${st.nb >= 0 ? '+' : ''}${fmt4(st.nb)}`;
    get('rates').textContent =
      `Sensitivity ${(100 * st.sens).toFixed(1)}% · Specificity ${(100 * st.spec).toFixed(1)}% · Precision ${precTxt} · F1 ${fmt3(st.f1)} · Net Benefit ${nbTxt}`;

    const tiles = [
      ['Sensitivity (TPR)', `${(100 * st.sens).toFixed(1)}%`],
      ['Specificity (TNR)', `${(100 * st.spec).toFixed(1)}%`],
      ['Precision (PPV)', precTxt],
      ['F1 Score', fmt3(st.f1)],
      ['Accuracy', `${(100 * st.acc).toFixed(1)}%`],
      ['Net Benefit', nbTxt],
    ];
    get('res-op-tiles').innerHTML = tiles.map(([k, v]) =>
      `<div class="res-metric-tile"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`
    ).join('');

    renderKpiStrip(mm, st);
    renderLeftChart(mm, st);
    renderChallenge(mm, st);
  }

  function getChallengeSpec(mm, st) {
    const t = state.threshold;
    const q1 = {
      key: 'q1',
      prompt: `Q1. Relative to Logistic regression (AUROC 0.9934, Brier 0.0254), how does ${mm.name} (AUROC ${fmt4(mm.meanAuc)}, Brier ${fmt4(mm.brier)}, ECE ${fmt4(mm.ece)}) perform?`,
      options: [
        { value: 'better-both', label: 'Higher AUROC & lower Brier error (better ranking + calibration)' },
        { value: 'rank-high-brier-worse', label: 'Strong ranking (~0.99+ AUROC) yet worse Brier error (Δ > 0)' },
        { value: 'reference', label: 'Logistic reference baseline (Δ Brier = 0.0000)' },
        { value: 'prior-floor', label: 'Calibrated to class prior (ECE ≈ 0) with chance ranking (0.500)' },
      ],
      answer: mm.key === 'svm'
        ? 'better-both'
        : (mm.key === 'knn' || mm.key === 'forest')
          ? 'rank-high-brier-worse'
          : mm.key === 'logistic'
            ? 'reference'
            : 'prior-floor',
      explain: ok => `${ok ? 'Correct!' : 'Not quite.'} ${mm.name} records AUROC ${fmt4(mm.meanAuc)}, Brier ${fmt4(mm.brier)}, Log Loss ${fmt4(mm.logLoss)}, and ECE ${fmt4(mm.ece)} (Murphy Res ${fmt4(mm.murphy.resolution)}, Rel ${fmt4(mm.murphy.reliability)}).`,
    };

    let q2;
    if (st.guarded) {
      q2 = {
        key: 'q2',
        prompt: `Q2. At τ = ${t.toFixed(2)} (≥ 0.99) for ${mm.name} (Sens ${(100 * st.sens).toFixed(1)}%, Spec ${(100 * st.spec).toFixed(1)}%), why is Net Benefit guarded?`,
        options: [
          { value: 'guarded-spec', label: 'FP weight τ/(1−τ) diverges near 1; Specificity ≥ Sensitivity' },
          { value: 'guarded-sens', label: 'FP weight τ/(1−τ) diverges near 1; Sensitivity > Specificity' },
          { value: 'zero-brier', label: 'Brier score becomes undefined above τ = 0.99' },
        ],
        answer: st.spec >= st.sens ? 'guarded-spec' : 'guarded-sens',
        explain: ok => `${ok ? 'Correct!' : 'Not quite.'} As τ → 1, τ/(1−τ) → ∞, so Decision Curve Net Benefit is guarded for τ ≥ 0.99; here Specificity is ${(100 * st.spec).toFixed(1)}% vs. Sensitivity ${(100 * st.sens).toFixed(1)}%.`,
      };
    } else {
      const beats = st.nb > 0;
      const sensLead = st.sens >= st.spec;
      q2 = {
        key: 'q2',
        prompt: `Q2. At τ = ${t.toFixed(2)} for ${mm.name} (Sens ${(100 * st.sens).toFixed(1)}%, Spec ${(100 * st.spec).toFixed(1)}%, NB ${st.nb >= 0 ? '+' : ''}${fmt4(st.nb)}), which holds?`,
        options: [
          { value: 'beats-sens', label: 'Beats Treat-None (NB > 0) & Sensitivity ≥ Specificity' },
          { value: 'beats-spec', label: 'Beats Treat-None (NB > 0) & Specificity > Sensitivity' },
          { value: 'lose-sens', label: 'Does not beat Treat-None (NB ≤ 0) & Sensitivity ≥ Specificity' },
          { value: 'lose-spec', label: 'Does not beat Treat-None (NB ≤ 0) & Specificity > Sensitivity' },
        ],
        answer: `${beats ? 'beats' : 'lose'}-${sensLead ? 'sens' : 'spec'}`,
        explain: ok => `${ok ? 'Correct!' : 'Not quite.'} At τ = ${t.toFixed(2)}, Net Benefit is ${st.nb >= 0 ? '+' : ''}${fmt4(st.nb)} (${beats ? '> 0, beats Treat-None' : '≤ 0, does not beat Treat-None'}) with Sensitivity ${(100 * st.sens).toFixed(1)}% vs. Specificity ${(100 * st.spec).toFixed(1)}%.`,
      };
    }
    return [q1, q2];
  }

  function renderChallenge(mm, st) {
    const host = get('res-challenge-questions');
    const scoreEl = get('res-challenge-score');
    const fb = get('res-challenge-feedback');
    const qs = getChallengeSpec(mm, st);
    host.replaceChildren();
    let score = 0;
    const notes = [];

    for (const q of qs) {
      const card = document.createElement('div');
      card.className = 'res-challenge-q';
      const title = document.createElement('p');
      title.style.margin = '0';
      title.style.fontWeight = '600';
      title.style.fontSize = '13.4px';
      title.textContent = q.prompt;

      const opts = document.createElement('div');
      opts.className = 'res-challenge-opts';
      const picked = state.challengeAnswers[q.key];
      if (picked !== null) {
        const ok = picked === q.answer;
        if (ok) score++;
        notes.push(q.explain(ok));
      }

      for (const opt of q.options) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'kw-chip';
        btn.textContent = opt.label;
        btn.setAttribute('aria-pressed', String(picked === opt.value));
        btn.onclick = () => {
          state.challengeAnswers[q.key] = opt.value;
          renderChallenge(mm, st);
        };
        opts.append(btn);
      }
      card.append(title, opts);
      host.append(card);
    }

    scoreEl.textContent = `Score: ${score} / 2`;
    fb.textContent = notes.length
      ? notes.join(' · ')
      : 'Select answers above to verify your reading of ranking vs. probability calibration.';
  }

  function render() {
    const mm = activeMetric();
    state.modelKey = mm.key;

    const binsBody = get('bins');
    binsBody.replaceChildren();
    for (const b of mm.bins) {
      if (!b.n) continue;
      const row = binsBody.insertRow();
      [
        `[${b.lo.toFixed(1)}, ${b.hi.toFixed(1)}${b.idx === 9 ? ']' : ')'}`,
        fmt4(b.mean),
        fmt4(b.observed),
        b.n,
        fmt4(b.gap),
      ].forEach(v => cell(row, v));
    }

    const settings = get('settings');
    settings.replaceChildren(...mm.params.map((params, idx) => {
      const item = document.createElement('li');
      const txt = Object.entries(params).map(([k, v]) => `${k.split('__').at(-1)} = ${v}`).join(', ')
        || 'Class prior estimated from the training fold';
      item.textContent = `Fold ${idx + 1}: ${txt}`;
      return item;
    }));

    renderModelsTable(mm.key);
    renderRightChart(mm);
    renderOutcomes();
  }

  // --- Controls, Tabs, Presets, and Exports ---
  function syncPresetButtons() {
    for (const btn of document.querySelectorAll('#res-presets button')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.preset === state.preset));
    }
  }

  function syncTabButtons() {
    for (const btn of document.querySelectorAll('#res-left-tabs button')) {
      const on = btn.dataset.leftTab === state.leftTab;
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-selected', String(on));
    }
    for (const btn of document.querySelectorAll('#res-right-tabs button')) {
      const on = btn.dataset.rightTab === state.rightTab;
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-selected', String(on));
    }
    get('res-overlay-ref').setAttribute('aria-pressed', String(state.overlayRef));
  }

  select.onchange = () => {
    state.preset = '';
    state.challengeAnswers.q1 = null;
    state.challengeAnswers.q2 = null;
    syncPresetButtons();
    render();
  };

  get('threshold').oninput = () => {
    state.preset = '';
    state.challengeAnswers.q2 = null;
    syncPresetButtons();
    renderOutcomes();
  };

  for (const btn of document.querySelectorAll('[data-quick-tau]')) {
    btn.onclick = () => {
      get('threshold').value = btn.dataset.quickTau;
      state.preset = '';
      state.challengeAnswers.q2 = null;
      syncPresetButtons();
      renderOutcomes();
    };
  }

  for (const btn of document.querySelectorAll('#res-left-tabs button')) {
    btn.onclick = () => {
      state.leftTab = btn.dataset.leftTab;
      syncTabButtons();
      renderLeftChart(activeMetric(), computeThresholdStats(activeMetric().idx, state.threshold));
    };
  }

  for (const btn of document.querySelectorAll('#res-right-tabs button')) {
    btn.onclick = () => {
      state.rightTab = btn.dataset.rightTab;
      syncTabButtons();
      renderRightChart(activeMetric());
    };
  }

  get('res-overlay-ref').onclick = () => {
    state.overlayRef = !state.overlayRef;
    state.preset = '';
    syncPresetButtons();
    syncTabButtons();
    render();
  };

  get('res-cb').onclick = () => {
    const on = document.body.classList.toggle('cb-mode');
    get('res-cb').setAttribute('aria-pressed', String(on));
    render();
  };

  for (const btn of document.querySelectorAll('#res-presets button')) {
    btn.onclick = () => {
      const p = PRESETS[btn.dataset.preset];
      if (!p) return;
      state.preset = btn.dataset.preset;
      state.modelKey = p.modelKey;
      state.threshold = p.threshold;
      state.leftTab = p.leftTab;
      state.rightTab = p.rightTab;
      state.overlayRef = p.overlayRef;
      state.challengeAnswers.q1 = null;
      state.challengeAnswers.q2 = null;
      select.value = p.modelKey;
      get('threshold').value = String(p.threshold);
      syncPresetButtons();
      syncTabButtons();
      render();
    };
  }

  function downloadFile(name, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  get('export-left-svg').onclick = () => {
    const mm = activeMetric();
    const xml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_W} ${SVG_H}" width="${SVG_W}" height="${SVG_H}">${get('reliability').innerHTML}</svg>`;
    downloadFile(`wdbc-${mm.key}-${state.leftTab}.svg`, xml, 'image/svg+xml;charset=utf-8');
  };

  get('export-right-svg').onclick = () => {
    const mm = activeMetric();
    const xml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_W} ${SVG_H}" width="${SVG_W}" height="${SVG_H}">${get('folds').innerHTML}</svg>`;
    downloadFile(`wdbc-${mm.key}-fold-${state.rightTab}.svg`, xml, 'image/svg+xml;charset=utf-8');
  };

  get('download').onclick = () => {
    const lines = [['row', 'malignant', 'outer_fold', ...activeBenchmark.models.map(m => m.key)], ...rows];
    downloadFile('wdbc-out-of-fold-predictions.csv', lines.map(r => r.join(',')).join('\n') + '\n', 'text/csv');
  };

  get('export-md').onclick = () => {
    const mm = activeMetric();
    const st = computeThresholdStats(mm.idx, state.threshold);
    const md = [
      `# Cytology Calibration & Ranking Benchmark Audit (${mm.name})`,
      ``,
      `- **Dataset:** UCI Wisconsin Diagnostic Breast Cancer / Benchmark (${N} specimens: ${totalPos} malignant / ${totalNeg} benign, prevalence ${(prevalence * 100).toFixed(2)}%)`,
      `- **Protocol:** ${nFolds}×4 nested cross-validation, ${activeBenchmark.bootstrap_replicates} paired class-stratified bootstrap draws (seed ${activeBenchmark.seed}, ${activeBenchmark.sklearn})`,
      `- **Active Model & Threshold:** ${mm.name} at τ = ${state.threshold.toFixed(2)}`,
      ``,
      `## ${metricsByModel.length}-Model Quantitative Comparison`,
      ``,
      `| Model | Mean Fold AUROC | Pooled Brier | Δ Brier vs Reference (95% CI) | Log Loss (BCE) | ECE (10-bin) | Murphy Unc / Res / Rel |`,
      `|---|---:|---:|---:|---:|---:|---|`,
      ...metricsByModel.map(m => {
        const dStr = m.idx === logIdx ? 'Reference' : `${m.deltaBrier >= 0 ? '+' : ''}${fmt4(m.deltaBrier)} [${m.interval.map(fmt4).join(', ')}]`;
        return `| ${m.name} | ${fmt4(m.meanAuc)} | ${fmt4(m.brier)} | ${dStr} | ${fmt4(m.logLoss)} | ${fmt4(m.ece)} | ${fmt4(m.murphy.uncertainty)} / ${fmt4(m.murphy.resolution)} / ${fmt4(m.murphy.reliability)} |`;
      }),
      ``,
      `## Operating Point at τ = ${state.threshold.toFixed(2)} (${mm.name})`,
      ``,
      `- **Confusion Matrix:** TP = ${st.tp}, FP = ${st.fp}, FN = ${st.fn}, TN = ${st.tn}`,
      `- **Rates:** Sensitivity ${(100 * st.sens).toFixed(1)}%, Specificity ${(100 * st.spec).toFixed(1)}%, Precision ${st.prec === null ? 'n/a (0 pred+)' : (100 * st.prec).toFixed(1) + '%'}, F1 ${fmt3(st.f1)}`,
      `- **Net Clinical Benefit:** ${st.guarded ? 'Guarded (τ ≥ 0.99)' : `${st.nb >= 0 ? '+' : ''}${fmt4(st.nb)} (Treat-All ${st.nbAll >= 0 ? '+' : ''}${fmt4(st.nbAll)}, Treat-None 0.0000)`}`,
      ``,
      `Generated offline by Assay Evidence Studio (Research Benchmark Workbench).`,
    ].join('\n');
    downloadFile(`wdbc-${mm.key}-calibration-audit.md`, md + '\n', 'text/markdown;charset=utf-8');
  };

  get('share-link').onclick = () => {
    const params = {
      preset: state.preset,
      model: state.modelKey,
      t: state.threshold.toFixed(2),
      left: state.leftTab,
      right: state.rightTab,
      ref: state.overlayRef ? '1' : '0',
    };
    const shared = typeof StudioPrefs !== 'undefined' && typeof StudioPrefs.copyPermalink === 'function'
      ? StudioPrefs.copyPermalink(params)
      : '';
    if (shared) get('save-status').textContent = 'Copied stateful permalink snapshot to clipboard.';
  };

  get('res-import-colab').onchange = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 5_000_000) throw Error('Colab benchmark JSON exceeds 5 MB limit.');
      const parsed = JSON.parse(await file.text());
      loadBenchmarkData(parsed);
      state.preset = '';
      state.challengeAnswers.q1 = null;
      state.challengeAnswers.q2 = null;
      syncModelSelect(state.modelKey);
      syncPresetButtons();
      syncTabButtons();
      render();
      get('save-status').textContent = `Loaded Colab JSON benchmark (${activeBenchmark.models.length} models × ${N} specimens, ${nFolds} outer folds).`;
    } catch (err) {
      get('save-status').textContent = 'Colab import failed: ' + err.message;
    } finally {
      e.target.value = '';
    }
  };

  get('save-evidence').onclick = () => {
    const mm = activeMetric();
    const threshold = Number(get('threshold').value);
    const st = computeThresholdStats(mm.idx, threshold);
    const qs = getChallengeSpec(mm, st);
    let score = 0;
    let answered = 0;
    for (const q of qs) {
      if (state.challengeAnswers[q.key] !== null) {
        answered++;
        if (state.challengeAnswers[q.key] === q.answer) score++;
      }
    }
    try {
      evidenceRecords.capture({
        kind: 'measured',
        title: mm.name + ' · WDBC nested CV',
        dataset: `UCI Wisconsin Diagnostic Breast Cancer (${N} specimens)`,
        method: `${nFolds}×4 nested cross-validation`,
        metric: 'Pooled Brier score',
        unit: 'squared probability error',
        value: Number(mm.brier.toFixed(4)),
        source: 'https://archive.ics.uci.edu/dataset/17/breast%2Bcancer%2Bwisconsin%2Bdiagnostic',
        details: {
          comparisonKey: 'wdbc-569-nested-cv',
          model: mm.name,
          meanFoldAuroc: Number(mm.meanAuc.toFixed(4)),
          deltaBrierVsLogistic: mm.idx === logIdx ? 0 : Number(mm.deltaBrier.toFixed(4)),
          ece10Bin: Number(mm.ece.toFixed(4)),
          logLoss: Number(mm.logLoss.toFixed(4)),
          threshold: Number(threshold.toFixed(2)),
          sensitivity: Number(st.sens.toFixed(4)),
          specificity: Number(st.spec.toFixed(4)),
          netBenefit: st.guarded ? null : Number(st.nb.toFixed(4)),
          confusion: { tn: st.tn, fp: st.fp, fn: st.fn, tp: st.tp },
          selfCheckScore: score,
          selfCheckTotal: qs.length,
          selfCheck: `${score}/${qs.length} correct (${answered}/${qs.length} answered)`,
        },
      });
      get('save-status').textContent = `Saved ${mm.name} (Brier ${fmt4(mm.brier)}, ECE ${fmt4(mm.ece)}, AUROC ${fmt4(mm.meanAuc)}, self-check ${score}/${qs.length}) to the evidence workspace.`;
    } catch (error) {
      get('save-status').textContent = 'Could not save the benchmark run. ' + error.message;
    }
  };

  // Hydrate URL query snapshot if present
  if (typeof location !== 'undefined' && location.search) {
    const q = new URLSearchParams(location.search);
    const pKey = q.get('preset');
    if (pKey && PRESETS[pKey]) {
      const p = PRESETS[pKey];
      state.preset = pKey;
      state.modelKey = p.modelKey;
      state.threshold = p.threshold;
      state.leftTab = p.leftTab;
      state.rightTab = p.rightTab;
      state.overlayRef = p.overlayRef;
    }
    if (q.get('model') && activeBenchmark.models.some(m => m.key === q.get('model'))) {
      state.modelKey = q.get('model');
    }
    const tNum = Number(q.get('t'));
    if (q.has('t') && Number.isFinite(tNum) && tNum >= 0 && tNum <= 1) state.threshold = tNum;
    if (['reliability', 'roc', 'decision'].includes(q.get('left'))) state.leftTab = q.get('left');
    if (['auc', 'brier'].includes(q.get('right'))) state.rightTab = q.get('right');
    if (q.has('ref')) state.overlayRef = q.get('ref') === '1';
    select.value = state.modelKey;
    get('threshold').value = String(state.threshold);
  }

  syncPresetButtons();
  syncTabButtons();
  render();
})();
