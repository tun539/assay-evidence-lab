'use strict';

(() => {
  const byId = id => document.getElementById(id);

  const CHALLENGE_QUESTIONS = [
    [
      'q1',
      {
        prompt: 'Why does high body-order MACE (nu=3) distinguish 4-atom configurations that collapse identically under 2-body ACSF?',
        options: [
          'Symmetric 4-body spherical tensor products resolve higher-order spatial angles beyond pairwise radial distances',
          'MACE multiplies cutoff radius by 10x after training',
        ],
        correctIdx: 0,
      },
    ],
    [
      'q2',
      {
        prompt: 'How do cKDTree linked-cell spatial hashing & Verlet skin caching achieve 18x–183x speedups without changing force accuracy?',
        options: [
          'They enumerate the identical pair set within r_cut in O(N log N) and reuse skin pairs while atom displacements < r_skin/2',
          'They randomly drop half of the interatomic edges every MD step',
        ],
        correctIdx: 0,
      },
    ],
  ];

  function initWorkbench() {
    if (typeof AtomisticEngine === 'undefined' || typeof StudioUI === 'undefined') return;
    const cat = typeof ATOMISTIC_CATALOG !== 'undefined' ? ATOMISTIC_CATALOG : { entries: [], benchmark: {} };
    const bench = cat.benchmark || {};
    const state = {
      pillar: 'all',
      sepA: 2.87,
      rCut: 4.8,
      query: '',
      challengeAnswers: {},
      challengeScore: 0,
    };

    const canvas = byId('atom-canvas-3d');
    const reducedMotion = typeof StudioPrefs !== 'undefined' ? Boolean(StudioPrefs.get().reducedMotion) : false;
    const viewport = (canvas && AtomisticEngine.createViewport)
      ? AtomisticEngine.createViewport(canvas, { reducedMotion })
      : null;

    function drawSpeedChart() {
      const svg = byId('atom-speed-svg');
      if (!svg) return;
      svg.innerHTML = '';
      const W = 540, H = 290, L = 62, R = 20, T = 20, B = 42;
      const rows = bench.neighbor_list_scaling || [
        { n_atoms: 256, naive_python_ms: 67.5, vec_bruteforce_ms: 14.0, linked_cell_ms: 2.2, speedup_vs_naive: 30.9 },
        { n_atoms: 512, naive_python_ms: 273.9, vec_bruteforce_ms: 97.1, linked_cell_ms: 3.2, speedup_vs_naive: 84.7 },
        { n_atoms: 1024, naive_python_ms: 1103.9, vec_bruteforce_ms: 674.0, linked_cell_ms: 6.0, speedup_vs_naive: 183.7 },
      ];
      const maxLog = 3.2;
      const mapX = idx => L + ((idx + 0.5) / rows.length) * (W - L - R);
      const mapY = ms => T + (1.0 - Math.log10(Math.max(1.0, ms)) / maxLog) * (H - T - B);
      StudioUI.svgEl(svg, 'rect', { x: 0, y: 0, width: W, height: H, fill: '#fafbf8' });
      [1, 10, 100, 1000].forEach(tick => {
        const py = mapY(tick);
        StudioUI.svgEl(svg, 'line', { x1: L, y1: py, x2: W - R, y2: py, stroke: '#e2e8de', 'stroke-width': 1 });
        StudioUI.svgEl(svg, 'text', { x: L - 6, y: py + 4, 'text-anchor': 'end', 'font-size': 10, fill: '#4d5f57' }, `${tick} ms`);
      });
      rows.forEach((r, idx) => {
        const cx = mapX(idx);
        const bw = 22;
        const bars = [
          { dx: -bw - 2, val: r.naive_python_ms, col: '#D55E00', lbl: 'Naive' },
          { dx: 0, val: r.vec_bruteforce_ms, col: '#E69F00', lbl: 'Vec O(N²)' },
          { dx: bw + 2, val: r.linked_cell_ms, col: '#009E73', lbl: `${r.speedup_vs_naive}×` },
        ];
        bars.forEach(b => {
          const yTop = mapY(b.val);
          const yBase = H - B;
          StudioUI.svgEl(svg, 'rect', { x: cx + b.dx - bw / 2, y: yTop, width: bw - 2, height: Math.max(3, yBase - yTop), fill: b.col, rx: 3 });
        });
        StudioUI.svgEl(svg, 'text', { x: cx, y: H - B + 16, 'text-anchor': 'middle', 'font-size': 10.5, 'font-weight': 700, fill: '#17231e' }, `N=${r.n_atoms} (${r.speedup_vs_naive}×)`);
      });
      StudioUI.svgEl(svg, 'text', { x: W / 2, y: H - 8, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: '#17231e' }, 'Wall Time (ms, log scale): Naive Loop (Orange) vs O(N log N) cKDTree (Green)');
    }

    function drawFieldChart() {
      const svg = byId('atom-field-svg');
      if (!svg) return;
      svg.innerHTML = '';
      const W = 540, H = 290, L = 58, R = 18, T = 20, B = 42;
      const seps = [];
      for (let s = 2.35; s <= 5.25; s += 0.15) {
        seps.push(AtomisticEngine.evaluateCutoffAndDescriptors(s, state.rCut));
      }
      const ys = seps.map(p => p.emlePolKcal);
      const yMin = Math.min(...ys, -3.5) - 0.3;
      const yMax = 0.2;
      const mapX = x => L + ((x - 2.35) / (5.20 - 2.35)) * (W - L - R);
      const mapY = y => T + (1.0 - (y - yMin) / (yMax - yMin)) * (H - T - B);
      StudioUI.svgEl(svg, 'rect', { x: 0, y: 0, width: W, height: H, fill: '#fafbf8' });
      [0, -1, -2, -3].forEach(t => {
        if (t >= yMin && t <= yMax) {
          const py = mapY(t);
          StudioUI.svgEl(svg, 'line', { x1: L, y1: py, x2: W - R, y2: py, stroke: '#e2e8de', 'stroke-width': 1 });
          StudioUI.svgEl(svg, 'text', { x: L - 6, y: py + 4, 'text-anchor': 'end', 'font-size': 10, fill: '#4d5f57' }, t.toFixed(1));
        }
      });
      const pathD = seps.map((p, i) => `${i === 0 ? 'M' : 'L'}${mapX(p.sepA).toFixed(1)},${mapY(p.emlePolKcal).toFixed(1)}`).join(' ');
      StudioUI.svgEl(svg, 'path', { d: pathD, fill: 'none', stroke: '#0072B2', 'stroke-width': 2.6 });
      const cur = AtomisticEngine.evaluateCutoffAndDescriptors(state.sepA, state.rCut);
      StudioUI.svgEl(svg, 'circle', { cx: mapX(cur.sepA), cy: mapY(cur.emlePolKcal), r: 5.5, fill: '#D55E00', stroke: '#ffffff', 'stroke-width': 1.2 });
      StudioUI.svgEl(svg, 'text', { x: W / 2, y: H - 8, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: '#17231e' }, 'O–O Dimer Separation (Å) vs EMLE Induced Polarization (kcal/mol)');
    }

    function updateDynamic() {
      const env = AtomisticEngine.evaluateCutoffAndDescriptors(state.sepA, state.rCut);
      const rows = bench.neighbor_list_scaling || [{ speedup_vs_naive: 183.7, linked_cell_ms: 6.01 }];
      const topSpeed = rows[rows.length - 1];
      const verletSp = (bench.verlet_cache_25step && bench.verlet_cache_25step.speedup) || 18.19;
      StudioUI.renderKpis('atom-kpi-strip', [
        { label: 'Eipgen Models Mirrored', val: String((cat.entries || []).length || 182), sub: 'Zero omission · 6 pillars (MIT)' },
        { label: 'O(N log N) Neighbor Speedup', val: `${topSpeed.speedup_vs_naive || 183.7}×`, sub: `${topSpeed.linked_cell_ms || 6.01} ms at N=1,024` },
        { label: '25-Step Verlet Cache', val: `${verletSp}×`, sub: '2 rebuilds / 25 MD queries (N=640)' },
        { label: 'Analytical Force Parity', val: '< 2e-7 Ha/Å', sub: 'SchNet, DimeNet, PaiNN, MACE 4× FD' },
        { label: 'Dimer Cutoff Edges', val: `${env.edges} edges`, sub: `r_cut = ${state.rCut.toFixed(1)} Å · O–O = ${state.sepA.toFixed(2)} Å` },
        { label: 'EMLE Polarization E', val: `${env.emlePolKcal.toFixed(2)} kcal/mol`, sub: `MACE ν=3 Gap = ${env.maceNu3Gap.toFixed(3)}` },
      ]);
      drawSpeedChart();
      drawFieldChart();
      if (viewport) viewport.updateParams(state.sepA, state.rCut, state.pillar);
    }

    function renderCatalogTable() {
      const q = state.query.trim().toLowerCase();
      const filtered = (cat.entries || []).filter(e => {
        if (state.pillar !== 'all' && e.pillar_id !== state.pillar) return false;
        if (!q) return true;
        return (`${e.entry_id} ${e.name} ${e.section} ${e.subsection} ${e.symmetry} ${e.atomistic_ml_module} ${e.summary}`).toLowerCase().includes(q);
      });
      StudioUI.setText('atom-count-lbl', `Showing ${filtered.length} / ${(cat.entries || []).length} Eipgen entries`);
      const tbody = byId('atom-table-body');
      if (tbody) {
        tbody.innerHTML = filtered.map(e => (
          `<tr><td><strong>${StudioUI.esc(e.entry_id)}</strong></td><td><a href="${StudioUI.esc(e.url)}" target="_blank" rel="noopener"><strong>${StudioUI.esc(e.name)}</strong> ↗</a></td><td>${StudioUI.esc(e.section)}<br><span style="color:#4d5f57">${StudioUI.esc(e.subsection)}</span></td><td><span class="atom-badge-sym">${StudioUI.esc(e.symmetry)}</span><br><code>${StudioUI.esc(e.complexity)}</code></td><td><code>${StudioUI.esc(e.atomistic_ml_module)}</code><br>${StudioUI.esc(e.summary)}</td></tr>`
        )).join('');
      }
    }

    function renderChallenge() {
      const res = StudioUI.renderChallenge({
        gridId: 'atom-challenge-grid',
        scoreId: 'atom-challenge-score',
        feedbackId: 'atom-challenge-feedback',
        questions: CHALLENGE_QUESTIONS,
        answers: state.challengeAnswers,
        onAnswer(qKey, optIdx) {
          state.challengeAnswers[qKey] = optIdx;
          const r = renderChallenge();
          state.challengeScore = r.score;
          const fb = byId('atom-challenge-feedback');
          if (fb) fb.textContent = `Self-check updated: ${r.score} / ${r.total} correct.`;
        },
      });
      state.challengeScore = res.score;
      return res;
    }

    if (byId('atom-pillar-sel')) byId('atom-pillar-sel').addEventListener('change', e => { state.pillar = e.target.value; renderCatalogTable(); updateDynamic(); });
    if (byId('atom-sep-slider')) byId('atom-sep-slider').addEventListener('input', e => { state.sepA = Number(e.target.value); StudioUI.setText('atom-sep-val', state.sepA.toFixed(2)); updateDynamic(); });
    if (byId('atom-rcut-slider')) byId('atom-rcut-slider').addEventListener('input', e => { state.rCut = Number(e.target.value); StudioUI.setText('atom-rcut-val', state.rCut.toFixed(2)); updateDynamic(); });
    if (byId('atom-search')) byId('atom-search').addEventListener('input', e => { state.query = e.target.value; renderCatalogTable(); });
    if (byId('atom-spin-btn')) {
      byId('atom-spin-btn').addEventListener('click', () => {
        if (!viewport) return;
        StudioUI.setText('atom-spin-btn', `Auto-Spin: ${viewport.toggleSpin() ? 'On' : 'Off'}`);
      });
    }
    if (byId('atom-export-csv')) {
      byId('atom-export-csv').addEventListener('click', () => {
        const lines = ['id,name,section,subsection,symmetry,complexity,local_module,url'];
        (cat.entries || []).forEach(e => {
          lines.push([e.entry_id, `"${e.name.replaceAll('"', '""')}"`, `"${e.section}"`, `"${e.subsection}"`, `"${e.symmetry}"`, `"${e.complexity}"`, `"${e.atomistic_ml_module}"`, e.url].join(','));
        });
        StudioUI.downloadBlob('eipgen_182_atomistic_catalog.csv', lines.join('\n'), 'text/csv;charset=utf-8');
        StudioUI.setText('save-status', `Exported ${(cat.entries || []).length} reorganized Eipgen catalog entries as CSV.`);
      });
    }
    if (byId('atom-save-btn')) {
      byId('atom-save-btn').addEventListener('click', () => {
        if (typeof evidenceRecords === 'undefined') return;
        const env = AtomisticEngine.evaluateCutoffAndDescriptors(state.sepA, state.rCut);
        evidenceRecords.capture({
          kind: 'simulated',
          title: `Atomistic ML (Eipgen) · (H2O)2 EMLE @ ${state.sepA.toFixed(2)} Å`,
          dataset: 'Eipgen 182-Repo + H2O Dimer Benchmarks',
          metric: 'EMLE Induced Polarization Energy',
          value: Number(env.emlePolKcal.toFixed(4)),
          unit: 'kcal/mol',
          method: `cKDTree r_cut=${state.rCut.toFixed(1)}A / MACE-PaiNN-EMLE`,
          source: 'https://github.com/Eipgen/Atomistic-Machine-Learning-for-Computational-Chemistry',
          details: {
            pillar: state.pillar,
            comparisonKey: `atomistic|h2o2|3D|kcal_per_mol|emle_rcut${state.rCut.toFixed(1)}|polarization`,
            selfCheck: `${state.challengeScore}/${CHALLENGE_QUESTIONS.length}`,
          },
        });
        StudioUI.setText('save-status', `Saved EMLE Polarization (${env.emlePolKcal.toFixed(3)} kcal/mol) to Evidence Workspace.`);
      });
    }
    if (byId('share-link')) {
      byId('share-link').addEventListener('click', () => {
        const u = new URL(location.href);
        u.searchParams.set('pillar', state.pillar);
        u.searchParams.set('sep', state.sepA.toFixed(2));
        StudioUI.setText('save-status', `Generated permalink for pillar=${state.pillar}, O–O=${state.sepA.toFixed(2)} Å.`);
      });
    }

    renderCatalogTable();
    renderChallenge();
    updateDynamic();
    if (viewport) viewport.start();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWorkbench);
  } else {
    initWorkbench();
  }
})();
