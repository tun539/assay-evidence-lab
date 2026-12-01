'use strict';

/**
 * Shared Assay Evidence Studio UI Primitives (`StudioUI`).
 * Eliminates duplicated DOM, download, palette, KPI, and self-check boilerplate across workbenches.
 */
const StudioUI = (() => {
  const byId = id => (typeof document !== 'undefined' ? document.getElementById(id) : null);

  const esc = s => String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

  const setText = (id, val) => {
    const el = byId(id);
    if (el) el.textContent = String(val ?? '');
  };

  function downloadBlob(filename, content, mime = 'text/plain;charset=utf-8') {
    if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof document === 'undefined') return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type: mime }));
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
  }

  function palette(cb) {
    return cb
      ? { primary: '#0072b2', secondary: '#d55e00', accent: '#cc79a7', muted: '#8aa3b8', grid: '#e3ebe6', axis: '#3f5a69', ink: '#13312a' }
      : { primary: '#0b7a5c', secondary: '#b85627', accent: '#7c3aed', muted: '#98b4a6', grid: '#e3ebe6', axis: '#496b5b', ink: '#13312a' };
  }

  function renderKpis(containerId, cards) {
    const el = typeof containerId === 'string' ? byId(containerId) : containerId;
    if (!el || !Array.isArray(cards)) return;
    el.innerHTML = cards.map(c => (
      `<div class="kw-kpi"><div class="kw-kpi-label">${esc(c.label)}</div>` +
      `<div class="kw-kpi-val">${esc(c.val)}</div>` +
      `<div class="kw-kpi-sub">${esc(c.sub)}</div></div>`
    )).join('');
  }

  function renderChallenge({ gridId, scoreId, feedbackId, questions, answers, onAnswer, emptyMsg = 'Select answers above.', prefix = 'Score' }) {
    const grid = byId(gridId);
    const scoreEl = byId(scoreId);
    const fb = byId(feedbackId);
    if (!grid) return { score: 0, total: questions.length };
    let correct = 0;
    let answered = 0;
    grid.innerHTML = questions.map(([key, q], qi) => {
      const chosen = answers[key] ?? null;
      if (chosen !== null) {
        answered++;
        if (chosen === q.correctIdx) correct++;
      }
      const optsHtml = q.options.map((opt, oi) => {
        const pressed = chosen === oi;
        const cls = pressed ? (oi === q.correctIdx ? 'is-right' : 'is-wrong') : '';
        return `<button type="button" data-q="${esc(key)}" data-oi="${oi}" aria-pressed="${pressed}" class="${cls}">${esc(opt)}</button>`;
      }).join('');
      return `<div class="tr-q-card"><p>Q${qi + 1}. ${esc(q.prompt)}</p><div class="tr-q-opts">${optsHtml}</div></div>`;
    }).join('');
    grid.querySelectorAll('button[data-q]').forEach(btn => {
      btn.onclick = () => onAnswer(btn.dataset.q, Number(btn.dataset.oi));
    });
    if (scoreEl) scoreEl.textContent = `${prefix}: ${correct} / ${questions.length}`;
    if (fb && answered === 0) fb.textContent = emptyMsg;
    return { score: correct, total: questions.length, answered };
  }

  return { byId, esc, setText, downloadBlob, palette, renderKpis, renderChallenge };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = StudioUI;
}
