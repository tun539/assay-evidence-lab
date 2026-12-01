'use strict';

/**
 * Shared Assay Evidence Studio UI Primitives (`StudioUI`).
 * Eliminates duplicated DOM, SVG, tooltip, formatting, download, palette, KPI, and self-check boilerplate across workbenches.
 */
const StudioUI = (() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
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

  function fmtNum(v, digits = 2, inf = '—') {
    if (!Number.isFinite(v)) return inf;
    const abs = Math.abs(v);
    if (abs > 0 && abs < Math.pow(10, -digits)) return v.toExponential(1);
    return v.toFixed(digits);
  }

  function svgEl(parent, tag, attrs = {}, text) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (text !== undefined) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }

  function bindTooltip(svgElNode, tooltipEl) {
    if (!svgElNode || !tooltipEl) return;
    svgElNode.onpointermove = e => {
      const target = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
      if (!target) {
        tooltipEl.hidden = true;
        return;
      }
      tooltipEl.innerHTML = target.getAttribute('data-tip');
      tooltipEl.hidden = false;
      const w = typeof window !== 'undefined' ? window.innerWidth : 1024;
      tooltipEl.style.left = Math.min(w - 300, e.clientX + 14) + 'px';
      tooltipEl.style.top = Math.max(12, e.clientY - 18) + 'px';
    };
    svgElNode.onpointerleave = () => { tooltipEl.hidden = true; };
  }

  function downloadBlob(filename, content, mime = 'text/plain;charset=utf-8') {
    if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function' || typeof document === 'undefined') return;
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadSvg(svgElNode, filename) {
    if (!svgElNode) return;
    const clone = svgElNode.cloneNode(true);
    clone.setAttribute('xmlns', SVG_NS);
    downloadBlob(filename, '<?xml version="1.0" encoding="UTF-8"?>\n' + clone.outerHTML, 'image/svg+xml;charset=utf-8');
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

  return { SVG_NS, byId, esc, setText, fmtNum, svgEl, bindTooltip, downloadBlob, downloadSvg, palette, renderKpis, renderChallenge };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = StudioUI;
}
