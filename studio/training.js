'use strict';

(() => {
  const get = id => document.getElementById(id);
  const esc = s => String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

  const suite = typeof aiTrainingSuite !== 'undefined' ? aiTrainingSuite : { trains: [] };
  const allTrains = [...(suite.trains || [])];
  if (!allTrains.length) return;

  const PURO_RAW = [
    [0.02, 76, 1], [0.02, 47, 1], [0.06, 97, 1], [0.06, 107, 1], [0.11, 123, 1], [0.11, 139, 1],
    [0.22, 159, 1], [0.22, 152, 1], [0.56, 191, 1], [0.56, 201, 1], [1.10, 207, 1], [1.10, 200, 1],
    [0.02, 67, 0], [0.02, 51, 0], [0.06, 84, 0], [0.06, 86, 0], [0.11, 98, 0], [0.11, 115, 0],
    [0.22, 131, 0], [0.22, 124, 0], [0.56, 144, 0], [0.56, 158, 0], [1.10, 160, 0],
  ];

  const state = {
    category: 'ALL',
    trainId: allTrains[0].id,
    checkpointIdx: Math.max(0, (allTrains[0].trainSeries || []).length - 1),
    plotMode: 'curve',
    audience: 'student',
    answers: {},
    sandbox: {
      svmBlend: 0.7,
      tempCalib: 1.0,
      langCmd: 'please drop the red ball now',
      shieldOn: true,
      vmaxShiftPct: 0,
      noiseStd: 0,
    },
  };

  function currentLang() {
    if (typeof StudioPrefs !== 'undefined' && typeof StudioPrefs.get === 'function') {
      return StudioPrefs.get().lang === 'vi' ? 'vi' : 'en';
    }
    return 'en';
  }

  function txt(en, vi) {
    return currentLang() === 'vi' ? vi : en;
  }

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

  function applyLocaleStatic() {
    const map = [
      ['#tr-chart-title', 'Training & Evaluation Dynamics', 'Động lực Huấn luyện & Kiểm định'],
      ['#tr-chart-sub', 'Compare train vs held-out generalization against canonical baseline performance.', 'Đối chiếu đường cong huấn luyện và kiểm định OOD trước baseline chuẩn.'],
      ['#tr-leaderboard-title', `All ${allTrains.length} BioAI Training Runs & Baselines`, `Toàn bộ ${allTrains.length} Quy trình Huấn luyện BioAI & Baseline`],
      ['#tr-challenge-title', 'Model & Leakage Defense Checkpoint', 'Kiểm tra Mô hình & Phòng chống Rò rỉ Dữ liệu'],
      ['#tr-colab-link', 'Open Notebook in Colab ↗', 'Mở Notebook trên Colab ↗'],
      ['#save-evidence', 'Save to workspace', 'Lưu vào kho bằng chứng'],
      ['#share-link', 'Share Link', 'Chia sẻ Link'],
      ['#export-md', 'Export Audit (.md)', 'Xuất Báo cáo (.md)'],
    ];
    for (const [sel, en, vi] of map) {
      const el = document.querySelector(sel);
      if (el) el.textContent = txt(en, vi);
    }
    const catLabels = {
      ALL: [`All ${allTrains.length} Trains`, `Tất cả ${allTrains.length} Mô hình`],
      DL: ['Deep Learning (4)', 'Học Sâu DL (4)'],
      RL: ['Reinforcement Learning (4)', 'Học Tăng Cường RL (4)'],
      ML: ['Classical ML (4)', 'Học Máy ML (4)'],
    };
    for (const btn of document.querySelectorAll('#tr-cat-filters [data-cat]')) {
      const pair = catLabels[btn.dataset.cat];
      if (pair) btn.textContent = txt(pair[0], pair[1]);
    }
    for (const btn of document.querySelectorAll('.tr-tab[data-plot]')) {
      btn.textContent = btn.dataset.plot === 'curve' ? txt('Trajectory', 'Đường cong') : txt('Baseline Ablation', 'So sánh Baseline');
    }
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
    const series = t.trainSeries || [{ x: 1, train: t.primaryValue, eval: t.primaryValue }];
    const slider = get('tr-checkpoint');
    const maxIdx = Math.max(0, series.length - 1);
    if (state.checkpointIdx > maxIdx) state.checkpointIdx = maxIdx;
    if (slider) {
      slider.max = String(maxIdx);
      slider.value = String(state.checkpointIdx);
    }
    const pt = series[state.checkpointIdx] || series[0];
    if (get('tr-checkpoint-label')) {
      const fin = state.checkpointIdx === maxIdx ? txt(' (Final)', ' (Cuối)') : '';
      get('tr-checkpoint-label').textContent = `${txt('Step', 'Bước')} ${pt.x}${fin}`;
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
    const cbBtn = get('tr-cb');
    if (cbBtn && typeof document !== 'undefined' && document.body) {
      cbBtn.setAttribute('aria-pressed', String(document.body.classList.contains('cb-mode')));
    }
  }

  function renderKpis(t) {
    const strip = get('tr-kpi-strip');
    if (!strip) return;
    const provText = t.provenanceKind === 'empirical-studio'
      ? txt('Repo Empirical', 'Thực nghiệm Repo')
      : t.provenanceKind === 'custom-import'
        ? txt('User Upload JSON', 'Dữ liệu Nạp ngoài')
        : txt('Colab PyTorch Ref', 'Tham chiếu Colab GPU');
    const cards = [
      { label: txt('Active Pipeline', 'Mô hình Đang chọn'), val: `${t.code} (${t.category})`, sub: t.framework },
      { label: t.primaryMetric, val: fmtVal(t.primaryValue), sub: t.primaryUnit },
      { label: `${txt('vs', 'so với')} ${t.baselineName}`, val: fmtVal(t.baselineValue), sub: t.gainSummary },
      { label: txt('Model Scale & Budget', 'Quy mô & Ngân sách'), val: t.params, sub: `${t.computeBudget} · ${t.convergencePoint}` },
      { label: txt('Target Studio Lab', 'Phòng Lab Đích'), val: t.targetLabel, sub: t.targetLab },
      { label: txt('Provenance Tier', 'Nguồn gốc Số liệu'), val: provText, sub: (t.notebook || '').replace('.ipynb', '') },
    ];
    strip.innerHTML = cards.map(c => (
      `<div class="kw-kpi"><div class="kw-kpi-label">${esc(c.label)}</div><div class="kw-kpi-val">${esc(c.val)}</div><div class="kw-kpi-sub">${esc(c.sub)}</div></div>`
    )).join('');
  }

  // --- Interactive Live Sandboxes computed on real Studio data where available ---
  function evalWdbcLiveMetrics(wSvm, temp) {
    if (typeof benchmark === 'undefined' || !Array.isArray(benchmark.rows)) return null;
    const bRows = benchmark.rows;
    const probs = new Array(bRows.length);
    let brier = 0;
    let ll = 0;
    const pairs = [];
    for (let i = 0; i < bRows.length; i++) {
      const y = bRows[i][1];
      const pBlend = wSvm * bRows[i][6] + (1 - wSvm) * bRows[i][4];
      const pClip = Math.min(1 - 1e-6, Math.max(1e-6, pBlend));
      const logit = Math.log(pClip / (1 - pClip)) / Math.max(0.25, temp);
      const p = 1 / (1 + Math.exp(-logit));
      probs[i] = p;
      brier += (p - y) ** 2;
      const pc = Math.min(1 - 1e-12, Math.max(1e-12, p));
      ll -= y * Math.log(pc) + (1 - y) * Math.log(1 - pc);
      pairs.push({ y, score: p });
    }
    brier /= bRows.length;
    ll /= bRows.length;

    let ece = 0;
    for (let b = 0; b < 10; b++) {
      const lo = b / 10;
      const hi = (b + 1) / 10;
      let sumP = 0;
      let sumY = 0;
      let cnt = 0;
      for (let i = 0; i < probs.length; i++) {
        if (probs[i] >= lo && (b === 9 ? probs[i] <= hi : probs[i] < hi)) {
          sumP += probs[i];
          sumY += bRows[i][1];
          cnt++;
        }
      }
      if (cnt) ece += (cnt / probs.length) * Math.abs(sumY / cnt - sumP / cnt);
    }

    pairs.sort((a, b) => b.score - a.score);
    const pos = pairs.filter(x => x.y === 1).length;
    const neg = pairs.length - pos;
    let tp = 0;
    let fp = 0;
    let prevF = 0;
    let prevT = 0;
    let auc = 0;
    let idx = 0;
    while (idx < pairs.length) {
      const sc = pairs[idx].score;
      let gp = 0;
      let gn = 0;
      while (idx < pairs.length && pairs[idx].score === sc) {
        if (pairs[idx].y === 1) gp++; else gn++;
        idx++;
      }
      tp += gp;
      fp += gn;
      const f = neg ? fp / neg : 0;
      const tr = pos ? tp / pos : 0;
      auc += 0.5 * (f - prevF) * (tr + prevT);
      prevF = f;
      prevT = tr;
    }
    return { auc, brier, ll, ece };
  }

  function evalLanguageLiveCmd(rawCmd, shieldOn) {
    if (typeof languageModel === 'undefined') return null;
    const words = String(rawCmd || '').toLowerCase().trim().split(/[^a-záéíóúñ]+/i).filter(Boolean);
    const vSet = new Set(languageModel.vocab);
    const oovWords = words.filter(w => !vSet.has(w));
    const actSet = new Set(['drop', 'slide', 'suelta', 'desliza']);
    const objSet = new Set(['ball', 'cube', 'esfera', 'cubo']);
    const colSet = new Set(['red', 'blue', 'green', 'rojo', 'azul', 'verde']);
    const acts = words.filter(w => actSet.has(w)).length;
    const objs = words.filter(w => objSet.has(w)).length;
    const cols = words.filter(w => colSet.has(w)).length;
    const shieldValid = oovWords.length === 0 && acts === 1 && objs === 1 && cols === 1;

    const scores = languageModel.bias.map(b => b);
    for (const w of words) {
      const wi = languageModel.vocab.indexOf(w);
      if (wi >= 0) {
        const wRow = languageModel.weights[wi];
        for (let c = 0; c < scores.length; c++) scores[c] += wRow[c];
      }
    }
    const maxS = Math.max(...scores);
    const exps = scores.map(s => Math.exp(s - maxS));
    const sumE = exps.reduce((a, b) => a + b, 0);
    const probs = exps.map(e => e / sumE);
    const bestIdx = probs.indexOf(Math.max(...probs));
    const blocked = shieldOn && !shieldValid;
    return {
      meaning: languageModel.meanings[bestIdx],
      conf: probs[bestIdx],
      oovWords,
      shieldValid,
      blocked,
    };
  }

  function evalPuromycinShift(deltaPct, noiseStd) {
    const trVm = 212.684 * (1 + deltaPct / 100);
    const trKm = 0.06412;
    const unVm = 160.28;
    const unKm = 0.04771;
    const shVm = (trVm + unVm) * 0.5;
    const shKm = 0.06039;
    let sseSep = 0;
    let sseSh = 0;
    PURO_RAW.forEach(([c, r, tr], i) => {
      const n = noiseStd > 0 ? Math.sin(i * 2.13) * noiseStd : 0;
      const obs = r + n;
      const predSep = tr ? (trVm * c) / (trKm + c) : (unVm * c) / (unKm + c);
      const predSh = (shVm * c) / (shKm + c);
      sseSep += (obs - predSep) ** 2;
      sseSh += (obs - predSh) ** 2;
    });
    const rmseSep = Math.sqrt(sseSep / PURO_RAW.length);
    const rmseSh = Math.sqrt(sseSh / PURO_RAW.length);
    const aiccSep = PURO_RAW.length * Math.log(sseSep / PURO_RAW.length) + 8 + (2 * 4 * 5) / (PURO_RAW.length - 5);
    const aiccSh = PURO_RAW.length * Math.log(sseSh / PURO_RAW.length) + 4 + (2 * 2 * 3) / (PURO_RAW.length - 3);
    return { trVm, rmseSep, rmseSh, dAicc: aiccSh - aiccSep };
  }

  function renderSandbox(t) {
    const title = get('tr-sandbox-title');
    const sub = get('tr-sandbox-sub');
    const presetsEl = get('tr-sandbox-presets');
    const ctrlEl = get('tr-sandbox-controls');
    const metricsEl = get('tr-sandbox-metrics');
    const readEl = get('tr-sandbox-readout');
    if (!ctrlEl || !metricsEl) return;

    if (t.id === 'ml1-wdbc-stacking-cal') {
      title.textContent = txt('Live 569-Specimen Stacking & Temperature Calibration Lab', 'Phòng thử Hiệu chuẩn & Phối trộn 569 Mẫu Cytology Trực tiếp');
      sub.textContent = txt('Evaluated in real time across all 569 UCI WDBC rows from research-data.js.', 'Tính toán trực tiếp trên toàn bộ 569 mẫu WDBC thật từ research-data.js.');
      presetsEl.innerHTML = [
        ['Sharp T=0.55', 0.8, 0.55],
        ['Optimal Stack', 0.7, 1.0],
        ['Pure Logistic', 0.0, 1.0],
      ].map(([lbl, w, tmp], i) => `<button type="button" class="kw-chip" data-sb-wdbc="${i}">${esc(lbl)}</button>`).join('');
      ctrlEl.innerHTML = `
        <div class="tr-slider-wrap" style="flex:1 1 auto">
          <label for="sb-svm-blend"><span>${txt('SVM Blend Weight (w_SVM)', 'Tỷ trọng SVM (w_SVM)')}</span><strong id="sb-svm-val">${state.sandbox.svmBlend.toFixed(2)}</strong></label>
          <input id="sb-svm-blend" type="range" min="0" max="1" step="0.05" value="${state.sandbox.svmBlend}">
        </div>
        <div class="tr-slider-wrap" style="flex:1 1 auto">
          <label for="sb-temp"><span>${txt('Calibration Temperature T', 'Nhiệt độ Hiệu chuẩn T')}</span><strong id="sb-temp-val">${state.sandbox.tempCalib.toFixed(2)}</strong></label>
          <input id="sb-temp" type="range" min="0.45" max="2.0" step="0.05" value="${state.sandbox.tempCalib}">
        </div>
      `;
      const paintWdbc = () => {
        const res = evalWdbcLiveMetrics(state.sandbox.svmBlend, state.sandbox.tempCalib);
        if (!res) return;
        metricsEl.innerHTML = [
          ['Pooled AUROC', res.auc.toFixed(4)],
          ['Pooled Brier', res.brier.toFixed(4)],
          ['Log Loss', res.ll.toFixed(4)],
          ['ECE (10-bin)', res.ece.toFixed(4)],
        ].map(([k, v]) => `<div class="tr-sb-tile"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('');
        readEl.textContent = state.sandbox.tempCalib < 0.75
          ? txt('Note: Low temperature T < 0.75 preserves AUROC ranking but sharply degrades ECE and Log Loss via overconfidence.', 'Lưu ý: T < 0.75 giữ nguyên AUROC nhưng làm xấu ECE & Log Loss do quá tự tin.')
          : txt('Balanced stacking + T ≈ 1.00 achieves low Brier (<0.020) and tight calibration across all 5 folds.', 'Phối trộn cân bằng với T ≈ 1.00 giữ sai số Brier (<0.020) và hiệu chuẩn rất tốt.');
      };
      get('sb-svm-blend').oninput = e => { state.sandbox.svmBlend = Number(e.target.value); get('sb-svm-val').textContent = state.sandbox.svmBlend.toFixed(2); paintWdbc(); };
      get('sb-temp').oninput = e => { state.sandbox.tempCalib = Number(e.target.value); get('sb-temp-val').textContent = state.sandbox.tempCalib.toFixed(2); paintWdbc(); };
      const pVals = [[0.8, 0.55], [0.7, 1.0], [0.0, 1.0]];
      presetsEl.querySelectorAll('[data-sb-wdbc]').forEach(btn => {
        btn.onclick = () => {
          const [nw, nt] = pVals[Number(btn.dataset.sbWdbc)];
          state.sandbox.svmBlend = nw;
          state.sandbox.tempCalib = nt;
          get('sb-svm-blend').value = String(nw);
          get('sb-temp').value = String(nt);
          get('sb-svm-val').textContent = nw.toFixed(2);
          get('sb-temp-val').textContent = nt.toFixed(2);
          paintWdbc();
        };
      });
      paintWdbc();
      return;
    }

    if (t.id === 'rl4-shielded-grammar-a2c') {
      title.textContent = txt('Live Shielded EN/ES Command Sandbox (languageModel weights)', 'Thử nghiệm Khiên Văn phạm Song ngữ EN/ES Trực tiếp');
      sub.textContent = txt('Evaluates softmax predictions & OOV symbolic gating live on the 27-token × 12-meaning matrix.', 'Chấm xác suất softmax và cổng chặn từ ngoài từ điển ngay trên ma trận 27×12.');
      const cmdPresets = ['please drop the red ball now', 'por favor desliza el cubo azul', 'drop purple ball'];
      presetsEl.innerHTML = cmdPresets.map((c, i) => `<button type="button" class="kw-chip" data-sb-cmd="${i}">${esc(i === 2 ? 'OOV Trap (purple)' : c.slice(0, 18))}</button>`).join('');
      ctrlEl.innerHTML = `
        <label style="display:grid;gap:4px"><span style="font-size:12px;font-weight:700;color:var(--kw-muted)">${txt('Bilingual EN/ES command', 'Câu lệnh EN/ES')}</span>
          <input id="sb-lang-input" class="tr-cmd-input" type="text" value="${esc(state.sandbox.langCmd)}">
        </label>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <button type="button" class="kw-chip" id="sb-shield-toggle" aria-pressed="${state.sandbox.shieldOn}">${state.sandbox.shieldOn ? txt('Symbolic Shield: ON', 'Khiên Văn phạm: BẬT') : txt('Symbolic Shield: OFF', 'Khiên Văn phạm: TẮT')}</button>
        </div>
      `;
      const paintLang = () => {
        const res = evalLanguageLiveCmd(state.sandbox.langCmd, state.sandbox.shieldOn);
        if (!res) return;
        const gateText = res.blocked ? txt('BLOCKED (Safe)', 'ĐÃ CHẶN AN TOÀN') : (res.shieldValid ? txt('ALLOWED', 'CHO PHÉP') : txt('UNSAFE BYPASS!', 'LỌT LỖI!'));
        metricsEl.innerHTML = [
          [txt('Top Class', 'Nhãn Dự đoán'), res.blocked ? '—' : res.meaning],
          ['Softmax p*', `${(res.conf * 100).toFixed(1)}%`],
          [txt('Grammar Gate', 'Cổng An toàn'), gateText],
          [txt('OOV Tokens', 'Từ ngoài từ điển'), String(res.oovWords.length)],
        ].map(([k, v]) => `<div class="tr-sb-tile"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('');
        readEl.textContent = res.oovWords.length
          ? `${txt('Out-of-vocabulary word detected:', 'Phát hiện từ ngoài phạm vi:')} "${res.oovWords.join(', ')}". ${state.sandbox.shieldOn ? txt('Symbolic shield withholds 3D motion cleanly.', 'Khiên biểu tượng chặn thực thi vật lý an toàn.') : txt('Warning: neural Argmax forces a guess when Shield is OFF!', 'Cảnh báo: khi tắt Khiên, mạng neural vẫn ép đoán bừa!')}`
          : txt('Valid EN/ES slots confirmed: action, object, and color uniquely identified.', 'Đủ cả 3 khe ngữ nghĩa (hành động, vật thể, màu sắc) hợp lệ.');
      };
      get('sb-lang-input').oninput = e => { state.sandbox.langCmd = e.target.value; paintLang(); };
      get('sb-shield-toggle').onclick = () => {
        state.sandbox.shieldOn = !state.sandbox.shieldOn;
        get('sb-shield-toggle').setAttribute('aria-pressed', String(state.sandbox.shieldOn));
        get('sb-shield-toggle').textContent = state.sandbox.shieldOn ? txt('Symbolic Shield: ON', 'Khiên Văn phạm: BẬT') : txt('Symbolic Shield: OFF', 'Khiên Văn phạm: TẮT');
        paintLang();
      };
      presetsEl.querySelectorAll('[data-sb-cmd]').forEach(btn => {
        btn.onclick = () => {
          state.sandbox.langCmd = cmdPresets[Number(btn.dataset.sbCmd)];
          get('sb-lang-input').value = state.sandbox.langCmd;
          paintLang();
        };
      });
      paintLang();
      return;
    }

    if (t.id === 'ml4-kinetics-laplace-bic') {
      title.textContent = txt('Live Treloar Puromycin Vmax Shift & Noise Audit', 'Kiểm định Biến thiên Vmax & Nhiễu trên Dữ liệu Puromycin Thật');
      sub.textContent = txt('Adjust treated Vmax plateau shift or deterministic assay noise across the 23 real measurements.', 'Điều chỉnh mức tăng tốc tối đa Vmax hoặc nhiễu đo trên 23 điểm đo Puromycin thật.');
      presetsEl.innerHTML = [
        ['Treloar Empirical (0%)', 0, 0],
        ['Suppressed (−20%)', -20, 4],
        ['High Activation (+15%)', 15, 6],
      ].map(([lbl], i) => `<button type="button" class="kw-chip" data-sb-puro="${i}">${esc(lbl)}</button>`).join('');
      ctrlEl.innerHTML = `
        <div class="tr-slider-wrap" style="flex:1 1 auto">
          <label for="sb-puro-vmax"><span>${txt('Treated Vmax Shift (%)', 'Thay đổi Vmax nhóm xử lý (%)')}</span><strong id="sb-puro-vval">${state.sandbox.vmaxShiftPct}%</strong></label>
          <input id="sb-puro-vmax" type="range" min="-25" max="20" step="1" value="${state.sandbox.vmaxShiftPct}">
        </div>
        <div class="tr-slider-wrap" style="flex:1 1 auto">
          <label for="sb-puro-noise"><span>${txt('Assay Noise Ripple σ', 'Biên độ nhiễu đo σ')}</span><strong id="sb-puro-nval">${state.sandbox.noiseStd}</strong></label>
          <input id="sb-puro-noise" type="range" min="0" max="15" step="1" value="${state.sandbox.noiseStd}">
        </div>
      `;
      const paintPuro = () => {
        const res = evalPuromycinShift(state.sandbox.vmaxShiftPct, state.sandbox.noiseStd);
        metricsEl.innerHTML = [
          ['Treated Vmax', res.trVm.toFixed(1)],
          ['Separate RMSE', res.rmseSep.toFixed(2)],
          ['Shared Null RMSE', res.rmseSh.toFixed(2)],
          ['ΔAICc (Shared − Sep)', (res.dAicc >= 0 ? '+' : '') + res.dAicc.toFixed(1)],
        ].map(([k, v]) => `<div class="tr-sb-tile"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('');
        readEl.textContent = res.dAicc > 10
          ? txt('Strong Laplace/AICc evidence (>10) favoring condition-specific enzyme saturation plateaus.', 'Bằng chứng AICc/Laplace rất mạnh (>10) ủng hộ việc tách Vmax theo điều kiện.')
          : txt('Smaller divergence lowers ΔAICc, weakening separation evidence between conditions.', 'Chênh lệch nhỏ làm ΔAICc giảm mạnh, khó phân biệt hai điều kiện dưới nhiễu.');
      };
      get('sb-puro-vmax').oninput = e => { state.sandbox.vmaxShiftPct = Number(e.target.value); get('sb-puro-vval').textContent = `${state.sandbox.vmaxShiftPct}%`; paintPuro(); };
      get('sb-puro-noise').oninput = e => { state.sandbox.noiseStd = Number(e.target.value); get('sb-puro-nval').textContent = String(state.sandbox.noiseStd); paintPuro(); };
      const pSet = [[0, 0], [-20, 4], [15, 6]];
      presetsEl.querySelectorAll('[data-sb-puro]').forEach(btn => {
        btn.onclick = () => {
          const [dv, ns] = pSet[Number(btn.dataset.sbPuro)];
          state.sandbox.vmaxShiftPct = dv; state.sandbox.noiseStd = ns;
          get('sb-puro-vmax').value = String(dv); get('sb-puro-noise').value = String(ns);
          get('sb-puro-vval').textContent = `${dv}%`; get('sb-puro-nval').textContent = String(ns);
          paintPuro();
        };
      });
      paintPuro();
      return;
    }

    // Default analytical sandbox for DL-1..4, RL-1..3, ML-2..3, and custom Colab runs: Convergence & Generalization Auditor
    title.textContent = txt(`${t.code} Convergence & Generalization Auditor`, `Kiểm định Hội tụ & Chênh lệch Tổng quát (${t.code})`);
    sub.textContent = txt('Inspect Train vs Eval generalization gap across training steps and jump directly to the optimal checkpoint.', 'Theo dõi độ chênh Train − Eval qua từng bước và nhảy thẳng tới checkpoint tối ưu.');
    const pts = t.trainSeries || [{ x: 1, train: t.primaryValue, eval: t.primaryValue }];
    let bestIdx = 0;
    for (let i = 1; i < pts.length; i++) {
      const better = t.higherIsBetter !== false ? pts[i].eval > pts[bestIdx].eval : pts[i].eval < pts[bestIdx].eval;
      if (better) bestIdx = i;
    }
    const curPt = pts[Math.min(state.checkpointIdx, pts.length - 1)] || pts[0];
    const gap = Math.abs(curPt.train - curPt.eval);
    const relGain = t.baselineValue ? ((t.higherIsBetter !== false ? (curPt.eval - t.baselineValue) : (t.baselineValue - curPt.eval)) / Math.abs(t.baselineValue)) * 100 : 0;

    presetsEl.innerHTML = `<button type="button" class="kw-chip" id="sb-jump-best">${txt(`Jump to Best Eval (Step ${pts[bestIdx].x})`, `Nhảy tới Đỉnh Eval (Bước ${pts[bestIdx].x})`)}</button>`;
    ctrlEl.innerHTML = `<p style="margin:0;font-size:13.5px;color:var(--kw-ink)">${txt('Active scrubber position:', 'Bước đang xem:')} <strong>${txt('Step', 'Bước')} ${curPt.x}</strong> · ${txt('Train', 'Huấn luyện')} = <strong>${fmtVal(curPt.train)}</strong> vs Eval = <strong>${fmtVal(curPt.eval)}</strong></p>`;
    metricsEl.innerHTML = [
      [txt('Best Eval Step', 'Bước Eval Tốt nhất'), `${pts[bestIdx].x}`],
      [txt('Best Eval Value', 'Giá trị Eval Đỉnh'), fmtVal(pts[bestIdx].eval)],
      [txt('Train–Eval Gap', 'Độ chênh Train–Eval'), fmtVal(gap)],
      [txt('vs Baseline (%)', 'Vượt Baseline (%)'), `${relGain >= 0 ? '+' : ''}${relGain.toFixed(1)}%`],
    ].map(([k, v]) => `<div class="tr-sb-tile"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('');
    readEl.textContent = `${t.archSpec.safetyAudit}`;
    get('sb-jump-best').onclick = () => {
      state.checkpointIdx = bestIdx;
      state.plotMode = 'curve';
      renderAll();
    };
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
      const bars = t.ablationBars || [{ label: t.name, score: t.primaryValue, primary: true }];
      const maxS = Math.max(1e-6, ...bars.map(b => b.score)) * 1.15;
      const rowH = ph / Math.max(1, bars.length);
      const parts = [
        `<rect x="0" y="0" width="${W}" height="${H}" fill="#fbfdfb" rx="8"/>`,
        `<text x="${pad.l}" y="19" font-size="12" font-weight="700" fill="${pal.ink}">${esc(t.code)} ${txt('Ablation', 'So sánh')} · ${esc(t.primaryUnit)} (${t.higherIsBetter !== false ? txt('higher better', 'càng cao càng tốt') : txt('lower better', 'càng thấp càng tốt')})</text>`,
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
        get('tr-checkpoint-readout').textContent = `${txt('Gain summary:', 'Tóm tắt cải thiện:')} ${t.gainSummary}`;
      }
      return;
    }

    const pts = t.trainSeries || [{ x: 1, train: t.primaryValue, eval: t.primaryValue }];
    const baseVal = Number.isFinite(t.baselinePlotVal) ? t.baselinePlotVal : t.baselineValue;
    const ys = pts.flatMap(p => [p.train, p.eval]).concat(Number.isFinite(baseVal) ? [baseVal] : []);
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
    if (Number.isFinite(baseVal)) {
      const baseY = py(baseVal);
      parts.push(`<line x1="${pad.l}" y1="${baseY.toFixed(1)}" x2="${W - pad.r}" y2="${baseY.toFixed(1)}" stroke="${pal.base}" stroke-width="1.8" stroke-dasharray="6 4"/>`);
      parts.push(`<text x="${W - pad.r - 4}" y="${(baseY - 5).toFixed(1)}" text-anchor="end" font-size="11" font-weight="600" fill="${pal.base}">Baseline: ${esc(fmtVal(baseVal))}</text>`);
    }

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
    parts.push(`<text x="${pad.l + pw / 2}" y="${H - 12}" text-anchor="middle" font-size="11.5" font-weight="600" fill="${pal.axis}">${txt('Training Progression · Active Step', 'Tiến trình Huấn luyện · Bước')} ${selPt.x}</text>`);
    parts.push(`<g font-size="11" font-weight="650"><rect x="${pad.l + 6}" y="8" width="10" height="10" rx="2" fill="${pal.train}"/><text x="${pad.l + 20}" y="17" fill="${pal.ink}">${txt('Train', 'Huấn luyện')}</text><rect x="${pad.l + 86}" y="8" width="10" height="10" rx="2" fill="${pal.eval}"/><text x="${pad.l + 100}" y="17" fill="${pal.ink}">${txt('Held-Out Eval', 'Kiểm định Eval')}</text></g>`);

    svg.innerHTML = parts.join('');
    if (get('tr-checkpoint-readout')) {
      get('tr-checkpoint-readout').textContent = `${txt('Step', 'Bước')} ${selPt.x}: Train = ${fmtVal(selPt.train)} · Eval = ${fmtVal(selPt.eval)} · Baseline = ${fmtVal(baseVal)} (${t.primaryUnit})`;
    }
  }

  function renderArchCard(t) {
    if (get('tr-arch-name')) get('tr-arch-name').textContent = `${t.code} ${txt('Architecture & Bridge', 'Kiến trúc & Cầu nối')}`;
    if (get('tr-train-subtitle')) get('tr-train-subtitle').textContent = t.subtitle;
    const badge = get('tr-prov-badge');
    if (badge) {
      const isEmp = t.provenanceKind === 'empirical-studio';
      const isCustom = t.provenanceKind === 'custom-import';
      badge.className = `tr-badge ${isEmp ? 'prov-real' : 'prov-colab'}`;
      badge.textContent = isEmp
        ? txt('Verified on Studio Dataset', 'Kiểm định trên Dữ liệu Repo')
        : isCustom
          ? txt('Custom Uploaded Run', 'Mô hình Nạp từ JSON')
          : txt('Colab PyTorch Reference', 'Tham chiếu Colab GPU');
    }
    if (get('tr-audience-note')) {
      get('tr-audience-note').textContent = (t.audience && (t.audience[state.audience] || t.audience.student)) || t.subtitle;
    }
    const specList = get('tr-spec-list');
    if (specList) {
      specList.innerHTML = [
        [txt('Loss & Objective', 'Hàm Mất mát & Mục tiêu'), t.archSpec.lossFn],
        [txt('Optimizer & Schedule', 'Tối ưu hóa & Lịch học'), `${t.archSpec.optimizer} · ${t.archSpec.lrSchedule}`],
        [txt('Safety & Anti-Leakage Audit', 'Kiểm định An toàn & Chống rò rỉ'), t.archSpec.safetyAudit],
        [txt('Notebook Source', 'Sổ tay Nguồn'), `ml/${t.notebook}`],
      ].map(([k, v]) => `<div class="tr-spec-item"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
    }
    if (get('tr-prov-note')) get('tr-prov-note').textContent = t.provenanceNote;
    if (get('tr-colab-link')) get('tr-colab-link').href = suite.colabBase + t.notebook;
    if (get('tr-target-link')) {
      get('tr-target-link').href = t.targetLab;
      get('tr-target-link').textContent = `${txt('Open', 'Mở')} ${t.targetLabel} →`;
    }
    const exportBtn = get('tr-export-json');
    if (exportBtn) {
      const labels = {
        research: txt('Download research.html JSON', 'Tải JSON cho research.html'),
        practical: txt('Download practical.html JSON', 'Tải JSON cho practical.html'),
        language: txt('Download language.html JSON', 'Tải JSON cho language.html'),
        workspace: txt('Download workspace JSON', 'Tải JSON cho Workspace'),
      };
      exportBtn.textContent = labels[t.bridgeType] || txt('Download Studio JSON', 'Tải JSON Studio');
    }
  }

  function renderLeaderboard() {
    const tbody = get('tr-table-body');
    if (!tbody) return;
    const rows = filteredTrains();
    tbody.innerHTML = rows.map(t => {
      const isCur = t.id === state.trainId;
      const clsBadge = t.category.toLowerCase();
      const prov = t.provenanceKind === 'empirical-studio'
        ? txt('Studio Empirical', 'Thực nghiệm Repo')
        : t.provenanceKind === 'custom-import'
          ? txt('Custom JSON', 'JSON Tải lên')
          : txt('Colab Ref', 'Colab GPU');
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
        state.checkpointIdx = Math.max(0, (activeTrain().trainSeries || [1]).length - 1);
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
    if (scoreEl) scoreEl.textContent = `${txt('Score', 'Điểm')}: ${correct} / 2`;
    if (fb) {
      if (answered === 0) {
        fb.textContent = txt(`Select answers above to test your understanding of ${t.code}.`, `Chọn đáp án bên trên để kiểm tra hiểu biết về ${t.code}.`);
      } else {
        const lastKey = ans.q2 !== null ? 'q2' : 'q1';
        const qObj = t.challenge[lastKey];
        const ok = ans[lastKey] === qObj.correctIdx;
        fb.textContent = `${ok ? txt('Correct: ', 'Chính xác: ') : txt('Check reasoning: ', 'Kiểm tra lại lý luận: ')}${qObj.explain}`;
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

  function normalizeImportedRun(parsed) {
    if (!parsed || typeof parsed !== 'object') throw Error('Expected JSON object.');
    if (parsed.schema === 'assay-evidence/1' && Array.isArray(parsed.runs) && parsed.runs.length) {
      const r = parsed.runs[0];
      const base = allTrains[0];
      return {
        ...base,
        id: `custom-${Date.now()}`,
        code: 'COLAB',
        category: 'ML',
        name: r.title || 'Imported Workspace Run',
        shortName: r.title || 'Imported Run',
        subtitle: `Imported from ${r.dataset || 'Colab packet'} via ${r.method || 'JSON export'}.`,
        provenanceKind: 'custom-import',
        provenanceNote: 'User-imported assay-evidence/1 run packet loaded in BioAI Training Foundry.',
        primaryMetric: r.metric || 'Metric',
        primaryUnit: r.unit || 'unit',
        primaryValue: Number(r.value) || 0,
        baselineName: (r.details && r.details.baselineName) || 'Reference',
        baselineValue: Number((r.details && r.details.baselineValue) ?? r.value ?? 0),
        baselinePlotVal: Number((r.details && r.details.baselineValue) ?? r.value ?? 0),
        gainSummary: 'Custom uploaded notebook run',
        trainSeries: [
          { x: 1, train: Number((r.details && r.details.baselineValue) ?? r.value ?? 0), eval: Number((r.details && r.details.baselineValue) ?? r.value ?? 0) },
          { x: 2, train: Number(r.value) || 0, eval: Number(r.value) || 0 },
        ],
        ablationBars: [
          { label: r.title || 'Uploaded Model', score: Number(r.value) || 0, primary: true },
          { label: (r.details && r.details.baselineName) || 'Baseline', score: Number((r.details && r.details.baselineValue) ?? r.value ?? 0), primary: false },
        ],
      };
    }
    if (!Number.isFinite(parsed.primaryValue) && !Array.isArray(parsed.trainSeries)) {
      throw Error('Expected { name, primaryValue, trainSeries: [{x, train, eval}] } or assay-evidence/1 packet.');
    }
    const base = allTrains[0];
    const cat = ['DL', 'RL', 'ML'].includes(String(parsed.category || '').toUpperCase()) ? String(parsed.category).toUpperCase() : 'DL';
    const series = Array.isArray(parsed.trainSeries) && parsed.trainSeries.length
      ? parsed.trainSeries.map(p => ({ x: Number(p.x) || 1, train: Number(p.train) || 0, eval: Number(p.eval) || 0 }))
      : [{ x: 1, train: Number(parsed.primaryValue) || 0, eval: Number(parsed.primaryValue) || 0 }];
    const pVal = Number.isFinite(parsed.primaryValue) ? Number(parsed.primaryValue) : series[series.length - 1].eval;
    return {
      ...base,
      id: String(parsed.id || `custom-${Date.now()}`),
      code: String(parsed.code || 'CUSTOM'),
      category: cat,
      name: String(parsed.name || 'Custom Colab Training Run'),
      shortName: String(parsed.shortName || parsed.name || 'Custom Run'),
      subtitle: String(parsed.subtitle || 'Imported custom training JSON trajectory and benchmark summary.'),
      notebook: String(parsed.notebook || base.notebook),
      targetLab: String(parsed.targetLab || base.targetLab),
      targetLabel: String(parsed.targetLabel || base.targetLabel),
      framework: String(parsed.framework || 'Custom PyTorch / Colab'),
      provenanceKind: 'custom-import',
      provenanceNote: 'Imported user Colab JSON trajectory directly in browser.',
      primaryMetric: String(parsed.primaryMetric || 'Held-out Metric'),
      primaryUnit: String(parsed.primaryUnit || 'score'),
      primaryValue: pVal,
      baselineName: String(parsed.baselineName || 'Baseline'),
      baselineValue: Number.isFinite(parsed.baselineValue) ? Number(parsed.baselineValue) : series[0].eval,
      baselinePlotVal: Number.isFinite(parsed.baselineValue) ? Number(parsed.baselineValue) : series[0].eval,
      higherIsBetter: parsed.higherIsBetter !== false,
      gainSummary: String(parsed.gainSummary || 'Uploaded Colab run'),
      trainSeries: series,
      ablationBars: Array.isArray(parsed.ablationBars) && parsed.ablationBars.length
        ? parsed.ablationBars
        : [{ label: String(parsed.name || 'Custom'), score: pVal, primary: true }],
    };
  }

  function renderAll() {
    applyLocaleStatic();
    syncControls();
    const t = activeTrain();
    renderKpis(t);
    renderSandbox(t);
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
        state.checkpointIdx = Math.max(0, (activeTrain().trainSeries || [1]).length - 1);
        renderAll();
      };
    }
    const sel = get('tr-select');
    if (sel) {
      sel.onchange = () => {
        state.trainId = sel.value;
        state.checkpointIdx = Math.max(0, (activeTrain().trainSeries || [1]).length - 1);
        renderAll();
      };
    }
    const slider = get('tr-checkpoint');
    if (slider) {
      slider.oninput = () => {
        state.checkpointIdx = Number(slider.value);
        syncControls();
        const t = activeTrain();
        renderTrajectorySvg(t);
        renderSandbox(t);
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
        if (typeof StudioPrefs !== 'undefined' && typeof StudioPrefs.save === 'function') {
          StudioPrefs.save({ colorblind: next });
        } else {
          document.body.classList.toggle('cb-mode', next);
        }
        cb.setAttribute('aria-pressed', String(next));
        renderTrajectorySvg(activeTrain());
      };
    }
    if (get('tr-import-colab')) {
      get('tr-import-colab').onchange = async e => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          if (file.size > 5_000_000) throw Error('Colab JSON file exceeds 5 MB limit.');
          const parsed = JSON.parse(await file.text());
          const imp = normalizeImportedRun(parsed);
          allTrains.unshift(imp);
          state.category = 'ALL';
          state.trainId = imp.id;
          state.checkpointIdx = Math.max(0, imp.trainSeries.length - 1);
          renderAll();
          if (get('save-status')) get('save-status').textContent = `Imported Colab run "${imp.name}" cleanly.`;
        } catch (err) {
          if (get('save-status')) get('save-status').textContent = `Import failed: ${err.message}`;
        } finally {
          e.target.value = '';
        }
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

  if (typeof globalThis.addEventListener === 'function') {
    globalThis.addEventListener('studio-prefs-change', () => {
      renderAll();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    parseQueryInit();
    bindEvents();
    renderAll();
  });
})();
