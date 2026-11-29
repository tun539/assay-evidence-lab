'use strict';

(() => {
  const get = id => document.getElementById(id);
  const esc = s => String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

  const suite = typeof aiTrainingSuite !== 'undefined' ? aiTrainingSuite : { trains: [] };
  const allTrains = suite.trains || [];
  if (!allTrains.length) return;

  const state = {
    category: 'ALL',
    trainId: allTrains[0].id,
    checkpointIdx: Math.max(0, (allTrains[0].trainSeries || []).length - 1),
    plotMode: 'curve',
    audience: 'student',
    answers: {}, // { [trainId]: { q1: idx|null, q2: idx|null } }
  };

  function parseQueryInit() {
    if (typeof location === 'undefined' || !location.search) return;
    try {
      const q = new URLSearchParams(location.search);
      const cat = (q.get('cat') || '').toUpperCase();
      if (['ALL', 'DL', 'RL', 'ML'].includes(cat)) state.category = cat;
      const tid = q.get('train');
      if (tid && allTrains.some(t => t.id === tid)) state.trainId = tid;
      const plot = q.get('plot');
      if (plot === 'curve' || plot === 'ablation') state.plotMode = plot;
    } catch {}
  }

  function filteredTrains() {
    if (state.category === 'ALL') return allTrains;
    return allTrains.filter(t => t.category === state.category);
  }

  function activeTrain() {
    return allTrains.find(t => t.id === state.trainId) || filteredTrains()[0] || allTrains[0];
  }

  function getAnsState(tid) {
    if (!state.answers[tid]) state.answers[tid] = { q1: null, q2: null };
    return state.answers[tid];
  }

  function getPalette() {
    const cb = typeof document !== 'undefined' && document.body && document.body.classList.contains('cb-mode');
    return cb
      ? { train: '#0072b2', eval: '#d55e00', base: '#6b7280', primary: '#0072b2', mutedBar: '#8aa3b8', grid: '#e3ebe6', axis: '#3f5a69', ink: '#13312a' }
      : { train: '#1d4ed8', eval: '#0b7a5c', base: '#b85627', primary: '#0b7a5c', mutedBar: '#98b4a6', grid: '#e3ebe6', axis: '#496b5b', ink: '#13312a' };
  }

  function fmtVal(v) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return String(v);
    if (Math.abs(v) < 0.05) return v.toFixed(4);
    if (Math.abs(v) < 2) return v.toFixed(3);
    return v.toFixed(2);
  }

  function syncControls() {
    const sel = get('tr-select');
    const vis = filteredTrains();
    if (!vis.some(t => t.id === state.trainId)) {
      state.trainId = vis[0].id;
    }
    if (sel) {
      sel.innerHTML = vis.map(t => `<option value="${esc(t.id)}">${esc(t.code)} · ${esc(t.name)}</option>`).join('');
      sel.value = state.trainId;
    }
    const t = activeTrain();
    const slider = get('tr-checkpoint');
    const maxIdx = Math.max(0, t.trainSeries.length - 1);
    if (state.checkpointIdx > maxIdx) state.checkpointIdx = maxIdx;
    if (slider) {
      slider.max = String(maxIdx);
      slider.value = String(state.checkpointIdx);
    }
    const pt = t.trainSeries[state.checkpointIdx] || t.trainSeries[0];
    if (get('tr-checkpoint-label')) {
      get('tr-checkpoint-label').textContent = `Step ${pt.x}${state.checkpointIdx === maxIdx ? ' (Final)' : ''}`;
    }

    for (const btn of document.querySelectorAll('#tr-cat-filters [data-cat]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.cat === state.category));
    }
    for (const btn of document.querySelectorAll('.tr-tab[data-plot]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.plot === state.plotMode));
    }
    for (const btn of document.querySelectorAll('.tr-segmented [data-audience]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.audience === state.audience));
    }
  }

  function renderKpis(t) {
    const strip = get('tr-kpi-strip');
    if (!strip) return;
    const provText = t.provenanceKind === 'empirical-studio' ? 'Repo Empirical' : 'Colab PyTorch Ref';
    const cards = [
      { label: 'Active Pipeline', val: `${t.code} (${t.category})`, sub: t.framework },
      { label: t.primaryMetric, val: fmtVal(t.primaryValue), sub: t.primaryUnit },
      { label: `vs ${t.baselineName}`, val: fmtVal(t.baselineValue), sub: t.gainSummary },
      { label: 'Model Scale & Budget', val: t.params, sub: `${t.computeBudget} · ${t.convergencePoint}` },
      { label: 'Target Studio Lab', val: t.targetLabel, sub: t.targetLab },
      { label: 'Provenance Tier', val: provText, sub: t.notebook.replace('.ipynb', '') },
    ];
    strip.innerHTML = cards.map(c => (
      `<div class="kw-kpi"><div class="kw-kpi-label">${esc(c.label)}</div><div class="kw-kpi-val">${esc(c.val)}</div><div class="kw-kpi-sub">${esc(c.sub)}</div></div>`
    )).join('');
  }

  function renderTrajectorySvg(t) {
    const svg = get('tr-curve-svg');
    if (!svg) return;
    const pal = getPalette();
    const W = 600, H = 320;
    const pad = { l: 64, r: 22, t: 28, b: 44 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    if (state.plotMode === 'ablation') {
      const bars = t.ablationBars || [];
      const maxS = Math.max(1e-6, ...bars.map(b => b.score)) * 1.15;
      const rowH = ph / Math.max(1, bars.length);
      const parts = [
        `<rect x="0" y="0" width="${W}" height="${H}" fill="#fbfdfb" rx="8"/>`,
        `<text x="${pad.l}" y="19" font-size="12" font-weight="700" fill="${pal.ink}">${esc(t.code)} Ablation Comparison · ${esc(t.primaryUnit)} (${t.higherIsBetter ? 'higher is better' : 'lower is better'})</text>`,
      ];
      bars.forEach((b, i) => {
        const y = pad.t + i * rowH + rowH * 0.22;
        const bh = Math.max(18, rowH * 0.56);
        const bw = Math.max(4, (b.score / maxS) * (pw - 180));
        const bx = pad.l + 150;
        const fill = b.primary ? pal.primary : pal.mutedBar;
        parts.push(`<text x="${bx - 8}" y="${y + bh * 0.65}" text-anchor="end" font-size="11.5" font-weight="${b.primary ? '700' : '500'}" fill="${pal.ink}">${esc(b.label)}</text>`);
        parts.push(`<rect x="${bx}" y="${y}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="5" fill="${fill}"/>`);
        parts.push(`<text x="${(bx + bw + 6).toFixed(1)}" y="${y + bh * 0.65}" font-size="11.5" font-weight="700" fill="${pal.ink}">${esc(fmtVal(b.score))}</text>`);
      });
      svg.innerHTML = parts.join('');
      if (get('tr-checkpoint-readout')) {
        get('tr-checkpoint-readout').textContent = `Gain summary: ${t.gainSummary}`;
      }
      return;
    }

    const pts = t.trainSeries || [];
    const ys = pts.flatMap(p => [p.train, p.eval]).concat([t.baselinePlotVal]);
    const yMin = Math.min(...ys);
    const yMax = Math.max(...ys);
    const span = Math.max(1e-4, yMax - yMin);
    const loY = yMin - span * 0.14;
    const hiY = yMax + span * 0.14;
    const xMin = pts[0].x;
    const xMax = Math.max(xMin + 1, pts[pts.length - 1].x);

    const px = x => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
    const py = y => pad.t + (1 - (y - loY) / (hiY - loY)) * ph;

    const parts = [`<rect x="0" y="0" width="${W}" height="${H}" fill="#fbfdfb" rx="8"/>`];
    for (let k = 0; k <= 4; k++) {
      const yv = loY + (k / 4) * (hiY - loY);
      const yy = py(yv);
      parts.push(`<line x1="${pad.l}" y1="${yy.toFixed(1)}" x2="${W - pad.r}" y2="${yy.toFixed(1)}" stroke="${pal.grid}" stroke-width="1"/>`);
      parts.push(`<text x="${pad.l - 7}" y="${(yy + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="${pal.axis}">${esc(fmtVal(yv))}</text>`);
    }
    const baseY = py(t.baselinePlotVal);
    parts.push(`<line x1="${pad.l}" y1="${baseY.toFixed(1)}" x2="${W - pad.r}" y2="${baseY.toFixed(1)}" stroke="${pal.base}" stroke-width="1.8" stroke-dasharray="6 4"/>`);
    parts.push(`<text x="${W - pad.r - 4}" y="${(baseY - 5).toFixed(1)}" text-anchor="end" font-size="11" font-weight="600" fill="${pal.base}">Baseline: ${esc(fmtVal(t.baselinePlotVal))}</text>`);

    const trainD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${px(p.x).toFixed(1)},${py(p.train).toFixed(1)}`).join(' ');
    const evalD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${px(p.x).toFixed(1)},${py(p.eval).toFixed(1)}`).join(' ');
    parts.push(`<path d="${trainD}" fill="none" stroke="${pal.train}" stroke-width="2.2" opacity="0.72"/>`);
    parts.push(`<path d="${evalD}" fill="none" stroke="${pal.eval}" stroke-width="2.8"/>`);

    const selPt = pts[Math.min(state.checkpointIdx, pts.length - 1)] || pts[0];
    const sx = px(selPt.x);
    parts.push(`<line x1="${sx.toFixed(1)}" y1="${pad.t}" x2="${sx.toFixed(1)}" y2="${H - pad.b}" stroke="${pal.axis}" stroke-dasharray="3 3"/>`);
    for (const p of pts) {
      parts.push(`<circle cx="${px(p.x).toFixed(1)}" cy="${py(p.eval).toFixed(1)}" r="${p.x === selPt.x ? 5.2 : 3.2}" fill="${pal.eval}"/>`);
      parts.push(`<circle cx="${px(p.x).toFixed(1)}" cy="${py(p.train).toFixed(1)}" r="2.8" fill="${pal.train}"/>`);
    }
    parts.push(`<text x="${pad.l + pw / 2}" y="${H - 12}" text-anchor="middle" font-size="11.5" font-weight="600" fill="${pal.axis}">Training Progression · Active Step ${selPt.x}</text>`);
    parts.push(`<g font-size="11" font-weight="650"><rect x="${pad.l + 6}" y="8" width="10" height="10" rx="2" fill="${pal.train}"/><text x="${pad.l + 20}" y="17" fill="${pal.ink}">Train</text><rect x="${pad.l + 70}" y="8" width="10" height="10" rx="2" fill="${pal.eval}"/><text x="${pad.l + 84}" y="17" fill="${pal.ink}">Held-Out Eval</text></g>`);

    svg.innerHTML = parts.join('');
    if (get('tr-checkpoint-readout')) {
      get('tr-checkpoint-readout').textContent = `Step ${selPt.x}: Train = ${fmtVal(selPt.train)} · Held-Out Eval = ${fmtVal(selPt.eval)} · Baseline = ${fmtVal(t.baselinePlotVal)} (${t.primaryUnit})`;
    }
  }

  function renderArchCard(t) {
    if (get('tr-arch-name')) get('tr-arch-name').textContent = `${t.code} Architecture & Bridge`;
    if (get('tr-train-subtitle')) get('tr-train-subtitle').textContent = t.subtitle;
    const badge = get('tr-prov-badge');
    if (badge) {
      const isEmp = t.provenanceKind === 'empirical-studio';
      badge.className = `tr-badge ${isEmp ? 'prov-real' : 'prov-colab'}`;
      badge.textContent = isEmp ? 'Verified on Studio Dataset' : 'Colab PyTorch Reference';
    }
    if (get('tr-audience-note')) {
      get('tr-audience-note').textContent = t.audience[state.audience] || t.audience.student;
    }
    const specList = get('tr-spec-list');
    if (specList) {
      specList.innerHTML = [
        ['Loss & Objective', t.archSpec.lossFn],
        ['Optimizer & Schedule', `${t.archSpec.optimizer} · ${t.archSpec.lrSchedule}`],
        ['Safety & Anti-Leakage Audit', t.archSpec.safetyAudit],
        ['Notebook Source', `ml/${t.notebook}`],
      ].map(([k, v]) => `<div class="tr-spec-item"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
    }
    if (get('tr-prov-note')) get('tr-prov-note').textContent = t.provenanceNote;
    if (get('tr-colab-link')) get('tr-colab-link').href = suite.colabBase + t.notebook;
    if (get('tr-target-link')) {
      get('tr-target-link').href = t.targetLab;
      get('tr-target-link').textContent = `Open ${t.targetLabel} →`;
    }
    const exportBtn = get('tr-export-json');
    if (exportBtn) {
      const labels = {
        research: 'Download research.html JSON',
        practical: 'Download practical.html JSON',
        language: 'Download language.html JSON',
        workspace: 'Download workspace JSON',
      };
      exportBtn.textContent = labels[t.bridgeType] || 'Download Studio JSON';
    }
  }

  function renderLeaderboard() {
    const tbody = get('tr-table-body');
    if (!tbody) return;
    const rows = filteredTrains();
    tbody.innerHTML = rows.map(t => {
      const isCur = t.id === state.trainId;
      const clsBadge = t.category.toLowerCase();
      const prov = t.provenanceKind === 'empirical-studio' ? 'Studio Empirical' : 'Colab Ref';
      return `<tr data-id="${esc(t.id)}" class="${isCur ? 'tr-active' : ''}">` +
        `<td><strong>${esc(t.code)}</strong></td>` +
        `<td>${esc(t.name)}</td>` +
        `<td><span class="tr-badge ${clsBadge}">${esc(t.category)}</span></td>` +
        `<td><a href="${esc(t.targetLab)}">${esc(t.targetLabel)}</a></td>` +
        `<td><strong>${esc(fmtVal(t.primaryValue))}</strong> <span style="color:var(--kw-muted);font-size:12px">${esc(t.primaryUnit)}</span></td>` +
        `<td>${esc(fmtVal(t.baselineValue))} <span style="color:var(--kw-muted);font-size:12px">(${esc(t.baselineName)})</span></td>` +
        `<td>${esc(prov)}</td>` +
      `</tr>`;
    }).join('');
    for (const tr of tbody.querySelectorAll('tr[data-id]')) {
      tr.onclick = () => {
        state.trainId = tr.dataset.id;
        state.checkpointIdx = Math.max(0, activeTrain().trainSeries.length - 1);
        renderAll();
      };
    }
  }

  function renderChallenge(t) {
    const grid = get('tr-challenge-questions');
    const scoreEl = get('tr-challenge-score');
    const fb = get('tr-challenge-feedback');
    if (!grid) return;
    const ans = getAnsState(t.id);
    const qs = [
      ['q1', t.challenge.q1],
      ['q2', t.challenge.q2],
    ];
    let correct = 0;
    let answered = 0;
    grid.innerHTML = qs.map(([qk, q], qi) => {
      const chosen = ans[qk];
      if (chosen !== null) {
        answered++;
        if (chosen === q.correctIdx) correct++;
      }
      const optsHtml = q.options.map((opt, oi) => {
        const pressed = chosen === oi;
        const markCls = pressed ? (oi === q.correctIdx ? 'is-right' : 'is-wrong') : '';
        return `<button type="button" data-q="${qk}" data-oi="${oi}" aria-pressed="${pressed}" class="${markCls}">${esc(opt)}</button>`;
      }).join('');
      return `<div class="tr-q-card"><p>Q${qi + 1}. ${esc(q.prompt)}</p><div class="tr-q-opts">${optsHtml}</div></div>`;
    }).join('');

    for (const btn of grid.querySelectorAll('button[data-q]')) {
      btn.onclick = () => {
        const qk = btn.dataset.q;
        ans[qk] = Number(btn.dataset.oi);
        renderChallenge(activeTrain());
      };
    }
    if (scoreEl) scoreEl.textContent = `Score: ${correct} / 2`;
    if (fb) {
      if (answered === 0) {
        fb.textContent = `Select answers above to test your understanding of ${t.code}.`;
      } else {
        const lastKey = ans.q2 !== null ? 'q2' : 'q1';
        const qObj = t.challenge[lastKey];
        const ok = ans[lastKey] === qObj.correctIdx;
        fb.textContent = `${ok ? 'Correct: ' : 'Check reasoning: '}${qObj.explain}`;
      }
    }
  }

  function computeResearchStackingExport() {
    if (typeof benchmark === 'undefined' || !Array.isArray(benchmark.rows)) return null;
    const bRows = benchmark.rows;
    const stackProbs = new Array(bRows.length);
    for (let fold = 1; fold <= 5; fold++) {
      const tr = bRows.filter(r => r[2] !== fold);
      let bestW = [0.2, 0.7, 0.1];
      let bestLoss = Infinity;
      for (let w1 = 0; w1 <= 10; w1++) {
        for (let w2 = 0; w2 <= 10 - w1; w2++) {
          const w = [w1 / 10, w2 / 10, (10 - w1 - w2) / 10];
          const ll = tr.reduce((a, r) => {
            const p = Math.min(1 - 1e-12, Math.max(1e-12, w[0] * r[4] + w[1] * r[6] + w[2] * r[7]));
            return a - (r[1] * Math.log(p) + (1 - r[1]) * Math.log(1 - p));
          }, 0) / tr.length;
          if (ll < bestLoss) { bestLoss = ll; bestW = w; }
        }
      }
      for (let i = 0; i < bRows.length; i++) {
        if (bRows[i][2] === fold) {
          stackProbs[i] = Number((bestW[0] * bRows[i][4] + bestW[1] * bRows[i][6] + bestW[2] * bRows[i][7]).toFixed(6));
        }
      }
    }
    return {
      models: [
        { key: 'stack', name: 'ML-1 Nested Stack (LR+SVM+RF)' },
        { key: 'svm', name: 'RBF support vector machine' },
        { key: 'logistic', name: 'Logistic regression' },
        { key: 'forest', name: 'Random forest' },
      ],
      rows: bRows.map((r, i) => [r[0], r[1], r[2], stackProbs[i], r[6], r[4], r[7]]),
    };
  }

  function downloadBlob(filename, content, mime) {
    if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof document === 'undefined') return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type: mime }));
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
  }

  function buildWorkspaceRun(t) {
    const ans = getAnsState(t.id);
    const sc = (ans.q1 === t.challenge.q1.correctIdx ? 1 : 0) + (ans.q2 === t.challenge.q2.correctIdx ? 1 : 0);
    return {
      kind: t.provenanceKind === 'empirical-studio' ? 'measured' : 'simulated',
      title: `${t.code} · ${t.shortName}`,
      dataset: t.dataset,
      method: t.framework,
      metric: t.primaryMetric,
      unit: t.primaryUnit,
      value: Number(t.primaryValue),
      source: suite.repoBlobBase + t.notebook,
      details: {
        comparisonKey: t.comparisonKey,
        baselineName: t.baselineName,
        baselineValue: t.baselineValue,
        convergence: t.convergencePoint,
        params: t.params,
        provenanceKind: t.provenanceKind,
        selfCheckScore: sc,
        selfCheckTotal: 2,
      },
    };
  }

  function renderAll() {
    syncControls();
    const t = activeTrain();
    renderKpis(t);
    renderTrajectorySvg(t);
    renderArchCard(t);
    renderLeaderboard();
    renderChallenge(t);
  }

  function bindEvents() {
    for (const btn of document.querySelectorAll('#tr-cat-filters [data-cat]')) {
      btn.onclick = () => {
        state.category = btn.dataset.cat;
        const vis = filteredTrains();
        if (!vis.some(t => t.id === state.trainId) && vis.length) {
          state.trainId = vis[0].id;
        }
        state.checkpointIdx = Math.max(0, activeTrain().trainSeries.length - 1);
        renderAll();
      };
    }
    const sel = get('tr-select');
    if (sel) {
      sel.onchange = () => {
        state.trainId = sel.value;
        state.checkpointIdx = Math.max(0, activeTrain().trainSeries.length - 1);
        renderAll();
      };
    }
    const slider = get('tr-checkpoint');
    if (slider) {
      slider.oninput = () => {
        state.checkpointIdx = Number(slider.value);
        syncControls();
        renderTrajectorySvg(activeTrain());
      };
    }
    for (const btn of document.querySelectorAll('.tr-tab[data-plot]')) {
      btn.onclick = () => {
        state.plotMode = btn.dataset.plot;
        syncControls();
        renderTrajectorySvg(activeTrain());
      };
    }
    for (const btn of document.querySelectorAll('.tr-segmented [data-audience]')) {
      btn.onclick = () => {
        state.audience = btn.dataset.audience;
        syncControls();
        renderArchCard(activeTrain());
      };
    }
    const cb = get('tr-cb');
    if (cb) {
      cb.onclick = () => {
        const next = !document.body.classList.contains('cb-mode');
        document.body.classList.toggle('cb-mode', next);
        cb.setAttribute('aria-pressed', String(next));
        renderTrajectorySvg(activeTrain());
      };
    }
    if (get('tr-export-json')) {
      get('tr-export-json').onclick = () => {
        const t = activeTrain();
        let payload;
        let fname = `${t.id}-studio-export.json`;
        if (t.bridgeType === 'research') {
          payload = computeResearchStackingExport() || { note: 'Run ML-1 in Colab', summary: t };
          fname = 'ml1-wdbc-stacking-research.json';
        } else if (t.bridgeType === 'practical') {
          payload = suite.empiricalExports.practicalLaplaceRef;
          fname = 'ml4-puromycin-practical.json';
        } else if (t.bridgeType === 'language' && typeof languageModel !== 'undefined') {
          payload = { ...languageModel, modelTag: 'RL-4 ShieldedGrammarA2C' };
          fname = 'rl4-shielded-language.json';
        } else {
          const rec = buildWorkspaceRun(t);
          payload = { schema: 'assay-evidence/1', note: `Exported from ${t.notebook} (${t.code})`, runs: [{ id: t.id, savedAt: new Date().toISOString(), ...rec }] };
        }
        downloadBlob(fname, JSON.stringify(payload, null, 2) + '\n', 'application/json;charset=utf-8');
        if (get('save-status')) {
          get('save-status').textContent = `Downloaded ${fname} ready to import into ${t.targetLabel} or Workspace.`;
        }
      };
    }
    if (get('export-md')) {
      get('export-md').onclick = () => {
        const t = activeTrain();
        const md = [
          `# BioAI Training Audit · ${t.code} ${t.name}`,
          ``,
          `- **Notebook:** \`ml/${t.notebook}\``,
          `- **Target Studio Lab:** [${t.targetLabel}](${t.targetLab})`,
          `- **Framework & Budget:** ${t.framework} (${t.params}, ${t.computeBudget})`,
          `- **Primary Result:** ${fmtVal(t.primaryValue)} ${t.primaryUnit} (vs Baseline ${t.baselineName}: ${fmtVal(t.baselineValue)})`,
          `- **Provenance:** ${t.provenanceNote}`,
          `- **Safety / Anti-Leakage:** ${t.archSpec.safetyAudit}`,
        ].join('\n');
        downloadBlob(`${t.id}-audit.md`, md + '\n', 'text/markdown;charset=utf-8');
      };
    }
    if (get('share-link')) {
      get('share-link').onclick = () => {
        const t = activeTrain();
        if (typeof StudioPrefs !== 'undefined' && typeof StudioPrefs.copyPermalink === 'function') {
          StudioPrefs.copyPermalink({ cat: state.category, train: t.id, plot: state.plotMode });
        }
        if (get('save-status')) {
          get('save-status').textContent = `Copied permalink for ${t.code} (${t.shortName}).`;
        }
      };
    }
    if (get('save-evidence')) {
      get('save-evidence').onclick = () => {
        const t = activeTrain();
        const rec = buildWorkspaceRun(t);
        if (typeof evidenceRecords !== 'undefined' && typeof evidenceRecords.save === 'function') {
          evidenceRecords.save(rec);
        }
        if (get('save-status')) {
          get('save-status').textContent = `Saved "${rec.title}" (${fmtVal(rec.value)} ${rec.unit}, self-check ${rec.details.selfCheckScore}/2) to workspace.`;
        }
      };
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    parseQueryInit();
    bindEvents();
    renderAll();
  });
})();
