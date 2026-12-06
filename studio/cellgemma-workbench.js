'use strict';

(() => {
  const E = window.CellGemmaEngine;
  const F = window.LlpsFigures;
  const get = id => document.getElementById(id);

  const state = {
    pertId: 'heatshock_dnajb1_oe',
    matchAssay: true,
    mode: 'cellgemma',
    lastRun: null,
  };

  function renderManifoldCanvas(run) {
    const cvs = get('cg-manifold');
    if (!cvs) return;
    const W = cvs.width, H = cvs.height;
    const ctx = cvs.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#071b22'); bg.addColorStop(1, '#0d2934');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // Subtle coordinate grid
    ctx.strokeStyle = 'rgba(138, 216, 228, 0.10)'; ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo((i / 6) * W, 24); ctx.lineTo((i / 6) * W, H - 36); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(28, (i / 6) * (H - 20)); ctx.lineTo(W - 18, (i / 6) * (H - 20)); ctx.stroke();
    }

    const toPx = (x, y) => [((x + 2.3) / 4.6) * (W - 64) + 32, ((1.9 - y) / 3.8) * (H - 72) + 28];
    const ctrls = run.cells.filter(c => c.type === 'ctrl');
    const perts = run.cells.filter(c => c.type === 'pert');

    // Trajectory vectors connecting matched single cells from Control -> Perturbed latent state
    ctx.strokeStyle = run.modelMode === 'meanshift' ? 'rgba(148, 163, 184, 0.25)' : 'rgba(92, 225, 230, 0.22)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < Math.min(28, ctrls.length); i++) {
      const [x1, y1] = toPx(ctrls[i].x, ctrls[i].y);
      const [x2, y2] = toPx(perts[i].x, perts[i].y);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }

    ctrls.forEach(c => {
      const [px, py] = toPx(c.x, c.y);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
      ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill();
    });
    perts.forEach(c => {
      const [px, py] = toPx(c.x, c.y);
      ctx.fillStyle = run.isMatched ? '#34d399' : '#fb7185';
      ctx.beginPath(); ctx.arc(px, py, 4.2, 0, Math.PI * 2); ctx.fill();
    });

    ctx.fillStyle = 'rgba(5, 16, 21, 0.84)';
    ctx.fillRect(14, H - 34, W - 28, 24);
    ctx.fillStyle = '#e2f4f0';
    ctx.font = '700 11px monospace';
    ctx.fillText(`UMAP State Shift: Control (gray) -> ${run.perturbation.shortName} (${run.isMatched ? 'Matched Decoder' : 'Cross-Assay Drift'})`, 22, H - 18, W - 44);
  }

  function render() {
    state.pertId = get('cg-pert')?.value || state.pertId;
    state.matchAssay = (get('cg-lock')?.value || 'matched') === 'matched';
    state.mode = get('cg-mode')?.value || 'cellgemma';

    const run = E.simulatePerturbation({
      perturbationId: state.pertId,
      matchAssay: state.matchAssay,
      modelMode: state.mode,
    });
    state.lastRun = run;

    get('cg-kpi-r').textContent = run.pearsonDelta.toFixed(3);
    get('cg-kpi-r-sub').textContent = `Ref 0.489 vs MS 0.327`;
    get('cg-kpi-rmse').textContent = run.rmse.toFixed(3);
    get('cg-kpi-rmse-sub').textContent = run.isMatched ? `Matched (${run.decoder.id})` : `Locked Mismatch (${run.decoder.id})`;
    get('cg-kpi-vocab').textContent = '19,881 HGNC';
    get('cg-kpi-vocab-sub').textContent = `Zero subword gene split`;
    get('cg-kpi-dec').textContent = run.decoder.name;
    get('cg-kpi-dec-sub').textContent = `${run.decoder.category} · ${run.decoder.norm}`;

    // Render tokenized Cell2Sentence & Stage-1 Residual tokens
    const sentBox = get('cg-sentence-box');
    if (sentBox) {
      sentBox.innerHTML = `
        <div><strong>Control Rank Sentence (Top 10):</strong> <code>${run.baselineSentence.join(' ')}</code></div>
        <div style="margin-top:6px"><strong>Stage 1 Residual Tokens (+/-GENE):</strong> ${run.residualTokens.map(t => `<span class="cg-tok ${t.startsWith('+') ? 'up' : 'dn'}">${t}</span>`).join(' ')}</div>
        <div style="margin-top:6px"><strong>Stage 2 Post-Perturb Sentence:</strong> <code>${run.pertSentence.join(' ')}</code></div>
      `;
    }

    renderManifoldCanvas(run);
    const svgWrap = get('cg-svg-wrap');
    if (svgWrap && F) svgWrap.innerHTML = F.renderCellGemmaPanel(run);

    const tbody = get('cg-gene-body');
    if (tbody) {
      tbody.innerHTML = run.topGenes.slice(0, 10).map(g => `
        <tr>
          <td><strong>${g.gene}</strong><br><small style="color:#475569">${g.ensembl}</small></td>
          <td>${g.role}</td>
          <td style="font-family:monospace">${g.residualToken}</td>
          <td style="font-family:monospace;color:${g.obsLfc >= 0 ? '#065f46' : '#991b1b'}">${g.obsLfc >= 0 ? '+' : ''}${g.obsLfc.toFixed(2)}</td>
          <td style="font-family:monospace;color:${g.predLfc >= 0 ? '#065f46' : '#991b1b'}">${g.predLfc >= 0 ? '+' : ''}${g.predLfc.toFixed(2)}</td>
        </tr>
      `).join('');
    }
    const bridgeLink = get('cg-bridge-link');
    if (bridgeLink) bridgeLink.href = run.perturbation.bridgeHref || 'llps.html';
  }

  function init() {
    const sel = get('cg-pert');
    if (sel) {
      sel.innerHTML = E.PERTURBATIONS.map(p => `<option value="${p.id}">${p.name} (${p.modality})</option>`).join('');
      sel.value = state.pertId;
    }
    ['cg-pert', 'cg-lock', 'cg-mode'].forEach(id => get(id)?.addEventListener('change', render));
    get('cg-export-svg')?.addEventListener('click', () => {
      const svg = document.querySelector('#cg-svg-wrap svg');
      if (svg && typeof StudioUI !== 'undefined') StudioUI.downloadSvg(svg, `cellgemma-${state.pertId}.svg`);
    });
    get('cg-save')?.addEventListener('click', () => {
      if (!state.lastRun || typeof evidenceRecords === 'undefined') return;
      const r = state.lastRun;
      evidenceRecords.capture({
        kind: 'simulated',
        title: `CellGemma E4B · ${r.perturbation.shortName}`,
        dataset: `${r.decoder.name} (${r.decoder.norm})`,
        method: `Stage-1 Residual Cell-Sentence + Stage-2 MLP ExpressionDecoder`,
        metric: 'Pearson Delta (ΔLFC)',
        unit: 'r',
        value: r.pearsonDelta,
        source: 'CellGemma (Gemma 4 E4B · scBaseCount/HCA/CELLxGENE)',
        details: {
          decoder: r.decoder.id,
          assayMatched: r.isMatched,
          rmse: r.rmse,
          residualTokens: r.residualTokens.join(' '),
        },
      });
      const st = get('save-status');
      if (st) st.textContent = `Saved CellGemma E4B ${r.perturbation.shortName} (r=${r.pearsonDelta}, RMSE=${r.rmse}) to Workspace.`;
    });
    render();
  }

  init();
})();
