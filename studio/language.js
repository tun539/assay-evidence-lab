'use strict';

(() => {
  const get = id => document.getElementById(id);
  let activeModel = languageModel;
  let vocab = [];
  let meanings = [];
  let weights = [];
  let bias = [];
  let dictionary = [];
  let index = new Map();
  let aliases = new Map();
  let groups = [];
  let dims = [0, 5, 11];
  let centers = [0, 0, 0];
  let maxEntropy = Math.log2(12);
  let distances = [];
  let graph = [];
  const filler = new Set('please now the a could you one la el una un de color por favor ahora puedes'.split(' '));
  const stages = [
    'Raw input',
    'Action, object and color',
    'Gradient-guided compression',
    'Multilingual output and physics',
  ];

  const PRESETS = {
    en_fillers: { prompt: 'please could you drop the red ball now', target: 'es' },
    es_fillers: { prompt: 'por favor desliza el cubo de color azul', target: 'en' },
    conflict: { prompt: 'please drop slide the red ball', target: 'es' },
    oov: { prompt: 'please launch the purple sphere', target: 'es' },
  };

  const canvas = get('scene');
  const ctx = canvas.getContext('2d');
  const LOGICAL_W = 720;
  const LOGICAL_H = 430;

  function loadLanguageModel(raw) {
    if (
      !raw || !Array.isArray(raw.vocab) || raw.vocab.length < 4
      || !Array.isArray(raw.meanings) || raw.meanings.length < 2
      || !Array.isArray(raw.weights) || raw.weights.length !== raw.vocab.length
      || !Array.isArray(raw.bias) || raw.bias.length !== raw.meanings.length
      || !Array.isArray(raw.dictionary) || raw.dictionary.length < 6
    ) {
      throw Error('Expected Colab weight JSON with { vocab, meanings, weights[V][C], bias[C], dictionary }.');
    }
    const cLen = raw.meanings.length;
    for (const row of raw.weights) {
      if (!Array.isArray(row) || row.length !== cLen || !row.every(Number.isFinite)) {
        throw Error('Every row in weights must contain ' + cLen + ' finite numeric values.');
      }
    }
    if (!raw.bias.every(Number.isFinite)) throw Error('Bias vector must contain finite numbers.');

    activeModel = {
      ...raw,
      accuracy: Number.isFinite(raw.accuracy) ? raw.accuracy : 1,
      train: Number.isFinite(raw.train) ? raw.train : raw.vocab.length,
      test: Number.isFinite(raw.test) ? raw.test : 0,
      loss: Array.isArray(raw.loss) && raw.loss.length >= 2 ? raw.loss : [0, 0],
    };
    vocab = activeModel.vocab;
    meanings = activeModel.meanings;
    weights = activeModel.weights;
    bias = activeModel.bias;
    dictionary = activeModel.dictionary;
    index = new Map(vocab.map((word, i) => [word, i]));
    aliases = new Map(dictionary.flatMap(([en, es]) => [[en, en], [es, en]]));
    groups = [dictionary.slice(0, 2), dictionary.slice(2, 4), dictionary.slice(4)]
      .map(group => new Set(group.map(pair => pair[0])));
    dims = [0, 5, 11].map(d => Math.min(d, meanings.length - 1));
    centers = dims.map(d => weights.reduce((sum, row) => sum + row[d], 0) / vocab.length);
    maxEntropy = Math.log2(meanings.length);
    distances = weights.map(a => weights.map(b => Math.hypot(...a.map((v, i) => v - b[i]))));
    graph = weights.map(() => new Map());
    for (const [i, row] of distances.entries()) {
      const neighbors = row.map((value, j) => ({ value, j }))
        .filter(edge => edge.j !== i)
        .sort((a, b) => a.value - b.value)
        .slice(0, 4);
      for (const { value, j } of neighbors) {
        graph[i].set(j, value);
        graph[j].set(i, value);
      }
    }
  }

  loadLanguageModel(languageModel);

  let yaw = 0.5;
  let drag = null;
  let experiment = null;
  let projected = [];
  let animation = 0;
  let colorblind = typeof StudioPrefs !== 'undefined' ? Boolean(StudioPrefs.get().colorblind) : false;
  let answers = { q1: null, q2: null };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function palette() {
    return colorblind
      ? {
          pos: '#0072b2',
          posSoft: '#56b4e9',
          neg: '#d55e00',
          path: '#009e73',
          sel: '#e69f00',
          warn: '#cc79a7',
          ballRed: '#d55e00',
          ballBlue: '#0072b2',
          ballGreen: '#009e73',
          xAxis: '#e69f00',
          yAxis: '#009e73',
          zAxis: '#56b4e9',
        }
      : {
          pos: '#0b7a5c',
          posSoft: '#4c9984',
          neg: '#b85627',
          path: '#72dfb3',
          sel: '#ffc675',
          warn: '#d97706',
          ballRed: '#f18273',
          ballBlue: '#70b9f4',
          ballGreen: '#75dca5',
          xAxis: '#f18273',
          yAxis: '#75dca5',
          zAxis: '#70b9f4',
        };
  }

  function infer(tokens) {
    const logits = bias.slice();
    for (const word of tokens) {
      const row = weights[index.get(word)];
      if (row) row.forEach((weight, j) => { logits[j] += weight; });
    }
    const max = Math.max(...logits);
    const exp = logits.map(value => Math.exp(value - max));
    const sum = exp.reduce((a, b) => a + b, 0);
    const probs = exp.map(value => value / sum);
    return {
      probs,
      best: logits.indexOf(max),
      entropy: -probs.reduce((s, p) => s + (p ? p * Math.log2(p) : 0), 0),
    };
  }

  function inspectParse(raw, tokens) {
    const validChars = /^[\p{L}\s,.!?¡¿]+$/u.test(raw);
    const oov = [...new Set(tokens.filter(word => !aliases.has(word) && !filler.has(word)))];
    const canonical = tokens.map(word => aliases.get(word));
    const slots = groups.map(group => canonical.filter(word => group.has(word)));
    const firstContent = canonical.find(word => word !== undefined);
    const actionFirst = Boolean(firstContent && groups[0].has(firstContent));
    const meaning = (validChars && oov.length === 0 && slots.every(v => v.length === 1) && actionFirst)
      ? slots.map(v => v[0]).join('|')
      : null;
    return { validChars, oov, slots, actionFirst, meaning };
  }

  function parse(tokens) {
    if (tokens.some(word => !aliases.has(word) && !filler.has(word))) return null;
    const canonical = tokens.map(word => aliases.get(word));
    const slots = groups.map(group => canonical.filter(word => group.has(word)));
    const firstContent = canonical.find(word => word !== undefined);
    return slots.every(values => values.length === 1) && groups[0].has(firstContent)
      ? slots.map(values => values[0]).join('|')
      : null;
  }

  function compress(tokens, meaning, best) {
    let beam = [{ tokens, loss: 0 }];
    let shortest = beam[0];
    const baseline = infer(tokens).probs[best];
    for (let step = 0; step < tokens.length; step++) {
      const candidates = new Map();
      for (const candidate of beam) {
        const probabilities = infer(candidate.tokens).probs;
        const ranked = candidate.tokens.map((word, i) => {
          const row = weights[index.get(word)];
          const gradient = row ? row[best] - row.reduce((s, w, j) => s + w * probabilities[j], 0) : 0;
          return { word, i, gradient };
        }).filter(item => filler.has(item.word)).sort((a, b) => a.gradient - b.gradient).slice(0, 5);
        for (const { i } of ranked) {
          const next = candidate.tokens.filter((_, j) => i !== j);
          const prediction = infer(next);
          const signature = next.join(' ');
          if (parse(next) === meaning && prediction.best === best) {
            candidates.set(signature, { tokens: next, loss: Math.log(baseline / prediction.probs[best]) });
          }
        }
      }
      beam = [...candidates.values()].sort((a, b) => a.loss - b.loss).slice(0, 4);
      if (!beam.length) break;
      shortest = beam[0];
    }
    return shortest;
  }

  function shortestPath(source, target) {
    const remaining = new Set(vocab.map((_, i) => i));
    const costs = weights.map(() => Infinity);
    const previous = [];
    costs[source] = 0;
    while (remaining.size) {
      const current = [...remaining].reduce((a, b) => (costs[a] <= costs[b] ? a : b));
      if (!Number.isFinite(costs[current]) || current === target) break;
      remaining.delete(current);
      for (const [j, weight] of graph[current]) {
        if (costs[current] + weight < costs[j]) {
          costs[j] = costs[current] + weight;
          previous[j] = current;
        }
      }
    }
    const path = Number.isFinite(costs[target]) ? [target] : [];
    while (path.length && path[0] !== source) path.unshift(previous[path[0]]);
    return { cost: costs[target], path };
  }

  function translate(meaning) {
    const slots = meaning.split('|');
    if (get('target').value === 'en') return slots[0] + ' the ' + slots[2] + ' ' + slots[1];
    const [action, object, color] = slots.map(word => dictionary.find(pair => pair[0] === word)[1]);
    return action + (object === 'cubo' ? ' el ' : ' la ') + object + ' de color ' + color;
  }

  function syncPresetChips() {
    const raw = get('prompt').value.trim().toLowerCase();
    document.querySelectorAll('#lang-presets [data-preset]').forEach(btn => {
      const p = PRESETS[btn.dataset.preset];
      const match = Boolean(p && raw === p.prompt);
      btn.classList.toggle('active', match);
      btn.setAttribute('aria-pressed', String(match));
    });
  }

  function run() {
    cancelAnimationFrame(animation);
    const raw = get('prompt').value.trim();
    const tokens = (raw.toLowerCase().match(/\p{L}+/gu) || []).slice(0, 61);
    if (tokens.length > 60) {
      get('status').textContent = 'Use at most 60 words.';
      get('status').classList.add('is-held');
      return;
    }
    const prediction = infer(tokens);
    const parseInfo = inspectParse(raw, tokens);
    const meaning = parseInfo.meaning;
    const accepted = meaning !== null && meanings[prediction.best] === meaning;
    const compression = accepted ? compress(tokens, meaning, prediction.best) : { tokens, loss: 0 };
    const compressedPred = accepted ? infer(compression.tokens) : prediction;

    const gateReason = accepted
      ? 'Exact 1-action, 1-object, 1-color parse matches classifier argmax.'
      : (!parseInfo.validChars
          ? 'Unsupported symbols outside letter/punctuation rules.'
          : (parseInfo.oov.length
              ? 'Out-of-vocabulary token(s): ' + parseInfo.oov.slice(0, 4).join(', ')
              : (meaning === null
                  ? 'Slot conflict or incomplete command (' +
                    ['action', 'object', 'color'].map((k, idx) => k + '=' + parseInfo.slots[idx].length).join(', ') +
                    (parseInfo.slots[0].length === 1 && !parseInfo.actionFirst ? ', action not first' : '') + ')'
                  : 'Parsed "' + meaning + '" disagreed with model argmax "' + meanings[prediction.best] + '".')));

    const prevRaw = experiment ? experiment.raw : null;
    experiment = {
      raw,
      tokens,
      prediction,
      compressedPred,
      meaning,
      parseInfo,
      accepted,
      gateReason,
      compression,
    };
    if (raw !== prevRaw) answers = { q1: null, q2: null };

    get('token').replaceChildren(
      ...[...new Set(tokens.filter(word => index.has(word)))].map(word => new Option(word, word))
    );
    const statusEl = get('status');
    statusEl.textContent = accepted
      ? 'Command matched the scene grammar (' + translate(meaning) + ').'
      : 'Scene withheld. ' + gateReason;
    statusEl.classList.toggle('is-held', !accepted);

    get('uncertainty').textContent = 'Meaning entropy ' + prediction.entropy.toFixed(3) +
      ' bits · maximum ' + maxEntropy.toFixed(3) + ' bits';
    const ranked = prediction.probs.map((p, i) => ({ p, label: meanings[i] }))
      .sort((a, b) => b.p - a.p)
      .slice(0, 3);
    get('classes').replaceChildren(...ranked.map(({ p, label }) => {
      const li = document.createElement('li');
      li.textContent = label.split('|').join(' · ') + ' · ' + (100 * p).toFixed(1) + '%';
      return li;
    }));
    get('time').value = 0;
    syncPresetChips();
    render();
    renderChallenge();
  }

  function activeTelemetry() {
    const stage = Number(get('stage').value);
    const { tokens, prediction, compressedPred, accepted } = experiment;
    const useCompressed = stage === 2 && accepted;
    return {
      stage,
      pred: useCompressed ? compressedPred : prediction,
      activeTokens: useCompressed ? experiment.compression.tokens : tokens,
      useCompressed,
    };
  }

  function updateKpis() {
    const host = get('lang-kpi-strip');
    if (!host || !experiment) return;
    const { tokens, prediction, meaning, accepted, gateReason, compression } = experiment;
    const { stage, pred, useCompressed } = activeTelemetry();

    const sortedProbs = pred.probs.slice().sort((a, b) => b - a);
    const topProb = sortedProbs[0] || 0;
    const secondProb = sortedProbs[1] || 0;
    const topMeaning = meanings[pred.best].split('|').join(' · ');
    const dropped = tokens.length - compression.tokens.length;

    const meaningSub = accepted
      ? (stage === 3 ? 'Output: ' + translate(meaning) : 'Stage ' + stage + ' · ' + stages[stage])
      : 'Parse: ' + (meaning ? meaning.split('|').join(' · ') : 'none (held)');

    const cards = [
      {
        label: 'Predicted Meaning',
        val: topMeaning,
        sub: meaningSub,
      },
      {
        label: 'Top Softmax Confidence',
        val: (100 * topProb).toFixed(1) + '%',
        sub: (useCompressed ? 'Compressed · ' : '') + 'Margin +' + (100 * (topProb - secondProb)).toFixed(1) + ' pp vs #2',
      },
      {
        label: 'Meaning Entropy',
        val: pred.entropy.toFixed(3) + ' bits',
        sub: (useCompressed ? 'Raw ' + prediction.entropy.toFixed(3) + ' · ' : '') + 'Max ' + maxEntropy.toFixed(3) + ' bits',
      },
      {
        label: 'Grammar Safety Gate',
        val: accepted ? 'ACCEPTED' : 'WITHHELD',
        badgeClass: accepted ? 'kw-badge' : 'kw-badge warn',
        sub: gateReason,
      },
      {
        label: 'Gradient Compression',
        val: tokens.length + ' → ' + compression.tokens.length + ' tokens',
        sub: accepted
          ? 'Δ NLL ' + compression.loss.toFixed(4) + ' · -' + dropped + ' filler' + (dropped === 1 ? '' : 's')
          : 'Blocked · 0 tokens pruned',
      },
      {
        label: 'Template Holdout Acc',
        val: (100 * activeModel.accuracy).toFixed(1) + '%',
        sub: activeModel.train + ' train / ' + activeModel.test + ' test · NLL ' + activeModel.loss[1].toFixed(3),
      },
    ];

    host.replaceChildren(...cards.map(c => {
      const card = document.createElement('article');
      card.className = 'kw-kpi';
      const lbl = document.createElement('div');
      lbl.className = 'kw-kpi-label';
      const titleSpan = document.createElement('span');
      titleSpan.textContent = c.label;
      lbl.append(titleSpan);
      if (c.badgeClass) {
        const badge = document.createElement('span');
        badge.className = c.badgeClass;
        badge.textContent = c.val === 'ACCEPTED' ? 'PASS' : 'HOLD';
        lbl.append(badge);
      }
      const val = document.createElement('strong');
      val.className = 'kw-kpi-val';
      val.textContent = c.val;
      const sub = document.createElement('span');
      sub.className = 'kw-kpi-sub';
      sub.textContent = c.sub;
      card.append(lbl, val, sub);
      return card;
    }));
  }

  function renderProbsSvg() {
    const svg = get('lang-probs-svg');
    if (!svg || !experiment) return;
    const pal = palette();
    const { tokens, meaning, accepted, compression } = experiment;
    const { pred, useCompressed } = activeTelemetry();
    const selectedWord = get('token').value;

    const top5 = pred.probs.map((p, i) => ({ p, idx: i, label: meanings[i].split('|').join('·') }))
      .sort((a, b) => b.p - a.p)
      .slice(0, 5);

    const uniqueOrder = [];
    const counts = new Map();
    for (const w of tokens) {
      if (!counts.has(w)) uniqueOrder.push(w);
      counts.set(w, (counts.get(w) || 0) + 1);
    }
    const keptSet = new Set(compression.tokens);
    const tokenRows = uniqueOrder.slice(0, 10).map(word => {
      const idx = index.get(word);
      const w = idx !== undefined ? weights[idx][pred.best] : 0;
      const isFiller = filler.has(word);
      const isOov = !aliases.has(word) && !isFiller;
      const pruned = useCompressed && !keptSet.has(word);
      return { word, count: counts.get(word), w, known: idx !== undefined, isFiller, isOov, pruned };
    });

    const rowsCount = Math.max(5, tokenRows.length);
    const W = 680;
    const H = Math.max(296, 68 + rowsCount * 24);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

    const parts = [`<rect width="${W}" height="${H}" fill="#fbfdfb" rx="8"/>`];
    parts.push(`<text x="14" y="22" font-size="12" font-weight="700" fill="#13312a">Top-5 Predicted Meanings (Softmax %)</text>`);
    parts.push(`<text x="354" y="22" font-size="12" font-weight="700" fill="#13312a">Token Logit Contributions w[token][y*]</text>`);
    parts.push(`<line x1="340" y1="12" x2="340" y2="${H - 12}" stroke="#dbe6de" stroke-width="1"/>`);

    // Left: Top-5 Softmax Horizontal Bars
    const leftBarX = 114;
    const leftMaxW = 162;
    const leftRowH = Math.min(44, (H - 56) / 5);
    top5.forEach((item, rank) => {
      const y = 38 + rank * leftRowH;
      const bw = Math.max(2, item.p * leftMaxW);
      const isTop = rank === 0;
      const isConflictTop = isTop && !accepted;
      const fill = isConflictTop ? pal.warn : (isTop ? pal.pos : pal.posSoft);
      parts.push(`<text x="${leftBarX - 8}" y="${y + 15}" text-anchor="end" font-size="11" font-weight="${isTop ? '700' : '500'}" fill="#183c33">${esc(item.label)}</text>`);
      parts.push(`<rect x="${leftBarX}" y="${y + 3}" width="${leftMaxW}" height="17" rx="4" fill="#eef4f0"/>`);
      parts.push(`<rect x="${leftBarX}" y="${y + 3}" width="${bw.toFixed(1)}" height="17" rx="4" fill="${fill}"><title>${esc(item.label)}: ${(100 * item.p).toFixed(2)}%</title></rect>`);
      parts.push(`<text x="${leftBarX + leftMaxW + 7}" y="${y + 15}" font-size="11" font-weight="700" fill="#13312a">${(100 * item.p).toFixed(1)}%</text>`);
    });
    const gateTxt = accepted
      ? 'Gate: ACCEPTED (' + meanings[pred.best].split('|').join('·') + ')'
      : 'Gate: WITHHELD (physics blocked)';
    parts.push(`<text x="14" y="${H - 12}" font-size="10.8" font-weight="700" fill="${accepted ? pal.pos : pal.neg}">${esc(gateTxt)}</text>`);

    // Right: Per-Token Signed Logit Contributions
    const axisLabelX = 432;
    const zeroX = 532;
    const halfSpan = 88;
    const maxAbsW = Math.max(2.5, ...tokenRows.map(r => Math.abs(r.w)));
    parts.push(`<line x1="${zeroX}" y1="34" x2="${zeroX}" y2="${H - 28}" stroke="#95afa1" stroke-dasharray="3 3"/>`);
    parts.push(`<text x="${zeroX}" y="${H - 12}" text-anchor="middle" font-size="10.5" fill="#496359">0.0</text>`);
    parts.push(`<text x="${zeroX - halfSpan}" y="${H - 12}" text-anchor="start" font-size="10.5" font-weight="600" fill="${pal.neg}">−${maxAbsW.toFixed(1)} oppose</text>`);
    parts.push(`<text x="${zeroX + halfSpan}" y="${H - 12}" text-anchor="end" font-size="10.5" font-weight="600" fill="${pal.pos}">+${maxAbsW.toFixed(1)} support</text>`);

    if (!tokenRows.length) {
      parts.push(`<text x="${zeroX}" y="110" text-anchor="middle" font-size="12" fill="#496359">Enter an English or Spanish command to inspect token logits.</text>`);
    } else {
      const rightRowH = Math.min(28, (H - 64) / tokenRows.length);
      tokenRows.forEach((row, idx) => {
        const y = 38 + idx * rightRowH;
        const opacity = row.pruned ? '0.38' : '1';
        const isSel = row.word === selectedWord;
        const labelTxt = row.word + (row.count > 1 ? ' ×' + row.count : '') + (row.isOov ? ' [OOV]' : '');
        const barLen = (Math.abs(row.w) / maxAbsW) * halfSpan;
        const barX = row.w >= 0 ? zeroX : zeroX - barLen;
        const barFill = row.isOov
          ? pal.warn
          : (Math.abs(row.w) < 0.01 ? '#94a3b8' : (row.w >= 0 ? pal.pos : pal.neg));
        const valText = row.isOov
          ? 'OOV'
          : (row.pruned ? 'pruned' : (row.w >= 0 ? '+' : '') + row.w.toFixed(2));
        const clickable = row.known ? `data-tok="${esc(row.word)}" style="cursor:pointer"` : '';

        parts.push(`<g ${clickable} opacity="${opacity}">`);
        if (isSel) {
          parts.push(`<rect x="348" y="${y}" width="322" height="${Math.max(18, rightRowH - 3)}" rx="4" fill="#fff7e6" stroke="${pal.sel}" stroke-width="1.2"/>`);
        }
        parts.push(`<text x="${axisLabelX - 6}" y="${y + 13}" text-anchor="end" font-size="11" font-weight="${isSel || !row.isFiller ? '700' : '500'}" fill="${row.isOov ? pal.neg : '#183c33'}">${esc(labelTxt)}</text>`);
        parts.push(`<rect x="${barX.toFixed(1)}" y="${y + 3}" width="${Math.max(2.5, barLen).toFixed(1)}" height="13" rx="3" fill="${barFill}"><title>${esc(row.word)}: w=${row.w.toFixed(3)}</title></rect>`);
        parts.push(`<text x="${(row.w >= 0 ? zeroX + Math.max(4, barLen) + 5 : zeroX - Math.max(4, barLen) - 5).toFixed(1)}" y="${y + 13}" text-anchor="${row.w >= 0 ? 'start' : 'end'}" font-size="10.2" font-weight="650" fill="#23433a">${esc(valText)}</text>`);
        parts.push(`</g>`);
      });
    }

    svg.innerHTML = parts.join('');
    svg.onclick = e => {
      const g = e.target.closest('[data-tok]');
      if (!g) return;
      const w = g.getAttribute('data-tok');
      if (Array.from(get('token').options).some(opt => opt.value === w)) {
        get('token').value = w;
        render();
      }
    };

    const leg = get('lang-probs-legend');
    if (leg) {
      leg.innerHTML =
        `<span><i class="kw-swatch" style="background:${pal.pos}"></i>Supporting (+w) / Top meaning</span>` +
        `<span><i class="kw-swatch" style="background:${pal.neg}"></i>Opposing (−w)</span>` +
        `<span><i class="kw-swatch" style="background:${pal.warn}"></i>OOV / Gate hold</span>` +
        (colorblind ? '<span>Mode: Okabe–Ito safe</span>' : '');
    }
  }

  function project(x, y, z) {
    const u = x * Math.cos(yaw) + z * Math.sin(yaw);
    const depth = z * Math.cos(yaw) - x * Math.sin(yaw);
    return [360 + u, 220 - y + 0.34 * depth, depth];
  }

  function line(a, b, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function roundRectPath(x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawStageBackground() {
    const bg = ctx.createRadialGradient(360, 210, 24, 360, 215, 430);
    bg.addColorStop(0, '#164549');
    bg.addColorStop(0.58, '#103134');
    bg.addColorStop(1, '#091d20');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
  }

  function drawAxisTriadHud(isPhysics) {
    const pal = palette();
    const ox = 56;
    const oy = 376;
    const len = 26;

    roundRectPath(12, 330, 134, 88, 9);
    ctx.fillStyle = 'rgba(8, 23, 26, 0.80)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(128, 203, 186, 0.30)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const axes = [
      { v: [1, 0, 0], label: 'X', col: pal.xAxis },
      { v: [0, 1, 0], label: 'Y', col: pal.yAxis },
      { v: [0, 0, 1], label: 'Z', col: pal.zAxis },
    ];
    for (const ax of axes) {
      const [vx, vy, vz] = ax.v;
      const u = vx * Math.cos(yaw) + vz * Math.sin(yaw);
      const depth = vz * Math.cos(yaw) - vx * Math.sin(yaw);
      const ex = ox + u * len;
      const ey = oy + (-vy + 0.34 * depth) * len;
      line([ox, oy], [ex, ey], ax.col, 2.2);
      ctx.beginPath();
      ctx.arc(ex, ey, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = ax.col;
      ctx.fill();
      ctx.font = '700 10.5px system-ui, sans-serif';
      ctx.fillStyle = ax.col;
      ctx.fillText(ax.label, ex + (ex >= ox ? 4 : -10), ey + (ey >= oy ? 9 : -4));
    }
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillStyle = '#a7dcd0';
    ctx.fillText((isPhysics ? 'Scene Axes' : 'Weight Axes') + ' · yaw ' + yaw.toFixed(1), 20, 410);
  }

  function drawTopLeftHud(text, isHeld) {
    ctx.font = '650 11.5px system-ui, sans-serif';
    const w = Math.min(430, ctx.measureText(text).width + 20);
    roundRectPath(12, 12, w, 26, 8);
    ctx.fillStyle = isHeld ? 'rgba(120, 46, 18, 0.88)' : 'rgba(8, 24, 27, 0.82)';
    ctx.fill();
    ctx.strokeStyle = isHeld ? 'rgba(245, 158, 11, 0.7)' : 'rgba(128, 203, 186, 0.32)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = isHeld ? '#fef3c7' : '#d7f7ee';
    ctx.fillText(text, 22, 29);
  }

  function scene() {
    const pal = palette();
    const [action, shape, color] = experiment.meaning.split('|');
    const t = Number(get('time').value);
    const fall = Math.sqrt((2 * 85) / 120);
    let y = 25;
    let x = -145;
    let vx = 0;
    let vy = 0;
    let phase = 'Sliding';

    if (action === 'drop') {
      if (t <= fall) {
        y += 85 - 60 * t * t;
        vy = -120 * t;
        phase = 'Freefall';
      } else {
        const d = t - fall;
        const hBounce = 0.38 * 120 * fall * d - 60 * d * d;
        if (hBounce > 0) {
          y += hBounce;
          vy = 0.38 * 120 * fall - 120 * d;
          phase = 'Bounce';
        } else {
          phase = 'Bounce (Settled)';
        }
      }
    } else {
      x += Math.min(t, 2.7) * 100;
      vx = t < 2.7 ? 100 : 0;
      phase = t < 2.7 ? 'Sliding' : 'Sliding (Settled)';
    }

    const altitude = Math.max(0, y - 25);
    const vel = action === 'drop' ? vy : vx;

    // Ground grid with subtle depth glow
    for (let i = -200; i <= 200; i += 40) {
      const major = i === 0;
      const col = major ? 'rgba(120, 224, 198, 0.42)' : 'rgba(65, 138, 130, 0.55)';
      line(project(i, 0, -200), project(i, 0, 200), col, major ? 1.4 : 1);
      line(project(-200, 0, i), project(200, 0, i), col, major ? 1.4 : 1);
    }

    // Motion guide path on stage
    ctx.save();
    ctx.setLineDash([4, 4]);
    if (action === 'drop') {
      line(project(-145, 110, 0), project(-145, 0, 0), 'rgba(215, 249, 238, 0.35)', 1.4);
    } else {
      line(project(-145, 2, 0), project(125, 2, 0), 'rgba(215, 249, 238, 0.35)', 1.6);
    }
    ctx.restore();

    // Soft contact shadow on floor
    const [shX, shY] = project(x, 0, 0);
    const shScale = Math.max(0.52, 1 - altitude / 150);
    ctx.beginPath();
    ctx.ellipse(shX, shY, 27 * shScale, 10 * shScale, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(3, 12, 14, ${(0.55 * shScale).toFixed(2)})`;
    ctx.fill();

    const tint = {
      red: pal.ballRed,
      blue: pal.ballBlue,
      green: pal.ballGreen,
    }[color];

    if (shape === 'ball') {
      const [sx, sy] = project(x, y, 0);
      const shading = ctx.createRadialGradient(sx - 8, sy - 9, 2, sx, sy, 26);
      shading.addColorStop(0, '#ffffff');
      shading.addColorStop(0.45, tint);
      shading.addColorStop(1, '#133331');
      ctx.beginPath();
      ctx.arc(sx, sy, 25, 0, Math.PI * 2);
      ctx.fillStyle = shading;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      const vertices = Array.from({ length: 8 }, (_, i) =>
        project(x + (i & 1 ? 25 : -25), y + (i & 2 ? 25 : -25), i & 4 ? 25 : -25)
      );
      const faces = [
        { idx: [0, 1, 3, 2], alpha: 0.92 },
        { idx: [4, 5, 7, 6], alpha: 0.82 },
        { idx: [0, 2, 6, 4], alpha: 0.78 },
        { idx: [1, 3, 7, 5], alpha: 0.88 },
        { idx: [2, 3, 7, 6], alpha: 1.0 },
        { idx: [0, 1, 5, 4], alpha: 0.68 },
      ];
      const depth = f => f.idx.reduce((sum, i) => sum + vertices[i][2], 0);
      for (const face of faces.sort((a, b) => depth(a) - depth(b))) {
        ctx.beginPath();
        face.idx.forEach((i, j) => ctx[j ? 'lineTo' : 'moveTo'](...vertices[i].slice(0, 2)));
        ctx.closePath();
        ctx.save();
        ctx.globalAlpha = face.alpha;
        ctx.fillStyle = tint;
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#123632';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    drawTopLeftHud('Stage 4/4 · ' + translate(experiment.meaning), false);
    drawAxisTriadHud(true);

    // Live Kinematic Telemetry HUD (top-right)
    roundRectPath(462, 12, 246, 94, 10);
    ctx.fillStyle = 'rgba(8, 24, 27, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(114, 223, 179, 0.36)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#8be8ca';
    ctx.fillText('KINEMATIC TELEMETRY HUD', 474, 30);
    ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#eefcf8';
    ctx.fillText('t = ' + t.toFixed(2) + ' s  ·  ' + phase, 474, 50);
    ctx.fillText('y(t) = ' + altitude.toFixed(1) + ' u   x(t) = ' + x.toFixed(1) + ' u', 474, 70);
    ctx.fillText('v(t) = ' + (vel >= 0 ? '+' : '') + vel.toFixed(1) + ' u/s (' + (action === 'drop' ? 'vert' : 'horiz') + ')', 474, 90);
  }

  function renderStageExplain(stage) {
    const host = get('lang-stage-explain');
    if (!host || !experiment) return;
    const { tokens, prediction, meaning, accepted, compression, gateReason } = experiment;
    const topLabel = meanings[prediction.best].split('|').join(' · ');
    const pill = accepted ? 'Gate ACCEPTED' : 'Gate WITHHELD';
    const body = [
      'Stage 0 tokenizes the raw prompt into normalized word units (' + tokens.length + ' tokens) and embeds each known word along learned class-weight vectors.',
      accepted
        ? 'Stage 1 extracts a unique 3-slot semantic tuple (' + meaning.split('|').join(' · ') + ') matching the linear classifier argmax (' + topLabel + ').'
        : 'Stage 1 symbolic parser withheld execution: ' + gateReason,
      accepted
        ? 'Stage 2 applies gradient-guided beam pruning: ' + tokens.length + ' → ' + compression.tokens.length + ' tokens with Δ NLL = ' + compression.loss.toFixed(4) + ', preserving argmax (' + topLabel + ').'
        : 'Stage 2 compression is skipped whenever the symbolic safety gate blocks execution.',
      accepted
        ? 'Stage 3 maps the validated tuple to "' + translate(meaning) + '" and launches rigid-body ' + (meaning.startsWith('drop') ? 'freefall + damped bounce.' : 'constant-velocity floor sliding.')
        : 'Stage 3 withholds rigid-body simulation and surfaces the 3D weight-space conflict instead.',
    ][stage];

    host.innerHTML =
      `<div class="kw-explain-top"><span class="kw-explain-title">Stage ${stage} · ${esc(stages[stage])}</span><span class="kw-eq-pill">${esc(pill)}</span></div>` +
      `<p>${esc(body)}</p>`;
  }

  function drawWeightSpace(stage, selected, path, other) {
    const pal = palette();
    const { tokens, prediction, accepted, compression } = experiment;
    const active = new Set(stage === 2 ? compression.tokens : tokens);
    const coords = weights.map(row => project(...dims.map((d, i) => (row[d] - centers[i]) * 52)));

    // Subtle concentric depth rings in XZ plane
    for (const r of [60, 120]) {
      ctx.beginPath();
      for (let a = 0; a <= 48; a++) {
        const ang = (a / 48) * Math.PI * 2;
        const [px, py] = project(Math.cos(ang) * r, 0, Math.sin(ang) * r);
        ctx[a ? 'lineTo' : 'moveTo'](px, py);
      }
      ctx.strokeStyle = 'rgba(84, 178, 162, 0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    line(project(-160, 0, 0), project(160, 0, 0), 'rgba(94, 194, 176, 0.22)', 1);
    line(project(0, 0, -160), project(0, 0, 160), 'rgba(94, 194, 176, 0.22)', 1);

    if (path) {
      for (let i = 1; i < path.path.length; i++) {
        line(coords[path.path[i - 1]], coords[path.path[i]], 'rgba(114, 223, 179, 0.28)', 6);
        line(coords[path.path[i - 1]], coords[path.path[i]], pal.path, 2.2);
      }
    }

    for (const [i, word] of vocab.entries()) {
      if (!active.has(word)) continue;
      const value = weights[i][prediction.best];
      line(coords[i], [360, 220], value >= 0 ? pal.pos : pal.neg, 1.2 + Math.min(4, Math.abs(value) * 2.5));
    }

    // Center origin reticle
    ctx.beginPath();
    ctx.arc(360, 220, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Collect visible nodes sorted back-to-front by depth
    const nodes = [];
    for (const [i, word] of vocab.entries()) {
      const inActive = active.has(word);
      const onPath = Boolean(path?.path.includes(i));
      if (!inActive && word !== other && !onPath) continue;
      const [nx, ny, depth] = coords[i];
      const wVal = weights[i][prediction.best];
      nodes.push({ i, word, nx, ny, depth, inActive, onPath, selected: word === selected, wVal });
    }
    nodes.sort((a, b) => a.depth - b.depth);

    // Prepare collision-avoidant pill boxes
    ctx.font = '600 12px system-ui, sans-serif';
    const minX = 12;
    const maxX = LOGICAL_W - 12;
    const minY = 44;
    const maxY = LOGICAL_H - 64;
    const pills = nodes.map(n => {
      const pw = Math.ceil(ctx.measureText(n.word).width + 14);
      const ph = 20;
      const px = Math.max(minX, Math.min(maxX - pw, n.nx + 10));
      const py = Math.max(minY, Math.min(maxY - ph, n.ny - 10));
      return { ...n, x: px, y: py, w: pw, h: ph };
    });

    for (let iter = 0; iter < 18; iter++) {
      for (let a = 0; a < pills.length; a++) {
        for (let b = a + 1; b < pills.length; b++) {
          const A = pills[a];
          const B = pills[b];
          const overlapX = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x) + 4;
          const overlapY = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y) + 4;
          if (overlapX > 0 && overlapY > 0) {
            if (overlapY <= overlapX) {
              const push = overlapY * 0.52;
              if (A.y <= B.y) { A.y -= push; B.y += push; }
              else { A.y += push; B.y -= push; }
            } else {
              const push = overlapX * 0.52;
              if (A.x <= B.x) { A.x -= push; B.x += push; }
              else { A.x += push; B.x -= push; }
            }
            A.x = Math.max(minX, Math.min(maxX - A.w, A.x));
            A.y = Math.max(minY, Math.min(maxY - A.h, A.y));
            B.x = Math.max(minX, Math.min(maxX - B.w, B.x));
            B.y = Math.max(minY, Math.min(maxY - B.h, B.y));
          }
        }
      }
    }

    for (const p of pills) {
      projected.push({ word: p.word, x: p.nx, y: p.ny, box: { x: p.x, y: p.y, w: p.w, h: p.h } });
      if (p.selected) {
        ctx.beginPath();
        ctx.arc(p.nx, p.ny, 11, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 198, 117, 0.26)';
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(p.nx, p.ny, p.selected ? 6.5 : 4.3, 0, Math.PI * 2);
      ctx.fillStyle = p.selected ? pal.sel : (p.inActive ? '#aff1d9' : '#9ed4c3');
      ctx.fill();

      const cx = Math.max(p.x, Math.min(p.x + p.w, p.nx));
      const cy = Math.max(p.y, Math.min(p.y + p.h, p.ny));
      if (Math.hypot(cx - p.nx, cy - p.ny) > 8) {
        line([p.nx, p.ny], [cx, cy], 'rgba(175, 241, 217, 0.42)', 1);
      }

      roundRectPath(p.x, p.y, p.w, p.h, 6);
      ctx.fillStyle = p.selected ? 'rgba(34, 42, 18, 0.92)' : 'rgba(9, 26, 30, 0.88)';
      ctx.fill();
      ctx.strokeStyle = p.selected
        ? pal.sel
        : (p.inActive ? (p.wVal >= 0 ? pal.posSoft : pal.neg) : pal.path);
      ctx.lineWidth = p.selected ? 1.6 : 1;
      ctx.stroke();

      ctx.font = (p.selected ? '700 ' : '600 ') + '12px system-ui, sans-serif';
      ctx.fillStyle = p.selected ? '#ffe6a8' : '#e4fbf3';
      ctx.fillText(p.word, p.x + 7, p.y + 14);
    }

    const hudMsg = stage === 3 && !accepted
      ? 'Physics Withheld · Grammar Gate Blocked'
      : 'Stage ' + (stage + 1) + '/4 · 3D Weight Space (dims 0, 5, 11)';
    drawTopLeftHud(hudMsg, stage === 3 && !accepted);
    drawAxisTriadHud(false);
  }

  function render() {
    if (!experiment) return;
    const { raw, tokens, prediction, meaning, accepted, compression } = experiment;
    const stage = Number(get('stage').value);
    const selected = get('token').value;
    const source = index.get(selected);
    const other = dictionary.find(pair => pair.includes(selected))?.find(word => word !== selected);
    const target = index.get(other);
    const path = source !== undefined && target !== undefined ? shortestPath(source, target) : null;

    get('tokenInfo').textContent = source === undefined
      ? 'No known token to inspect.'
      : selected + ' · signed logit contribution ' + weights[source][prediction.best].toFixed(3) +
        (path
          ? ' · ' + other + ' · direct ' + distances[source][target].toFixed(3) +
            ' · graph ' + (Number.isFinite(path.cost) ? path.cost.toFixed(3) + ' via ' + path.path.map(i => vocab[i]).join(' → ') : 'disconnected')
          : '');

    get('stageName').textContent = stages[stage];
    get('stageData').textContent = [
      raw || '(empty prompt)',
      meaning
        ? JSON.stringify(Object.fromEntries(['action', 'object', 'color'].map((key, i) => [key, meaning.split('|')[i]])), null, 2)
        : 'No valid action/object/color record.',
      compression.tokens.join(' ') +
        (accepted ? '\n' + tokens.length + ' → ' + compression.tokens.length + ' tokens · Δ negative log probability ' + compression.loss.toFixed(3) : '\nGate withheld compression.'),
      accepted
        ? translate(meaning) + '\nRigid-body demo · ground contact · ' + (meaning.startsWith('drop') ? 'gravity and one damped bounce' : 'constant-speed slide')
        : 'Scene unavailable (safety gate withheld execution)',
    ][stage];

    get('play').disabled = get('time').disabled = stage !== 3 || !accepted;
    const tr = get('timeReadout');
    if (tr) tr.textContent = Number(get('time').value).toFixed(2) + ' s';

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== LOGICAL_W * dpr || canvas.height !== LOGICAL_H * dpr) {
      canvas.width = LOGICAL_W * dpr;
      canvas.height = LOGICAL_H * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawStageBackground();
    projected = [];

    if (stage === 3 && accepted) {
      scene();
    } else {
      drawWeightSpace(stage, selected, path, other);
    }

    updateKpis();
    renderProbsSvg();
    renderStageExplain(stage);
  }

  function buildChallengeQuestions() {
    if (!experiment) return [];
    const { tokens, prediction, meaning, parseInfo, accepted, compression } = experiment;
    const topLabel = meanings[prediction.best].split('|').join(' · ');
    const topPct = (100 * prediction.probs[prediction.best]).toFixed(1) + '%';
    const dropped = tokens.filter(w => !compression.tokens.includes(w));

    const q1Answer = accepted
      ? 'accepted'
      : (meaning !== null ? 'mismatch' : 'oov_or_syntax');

    const q1Options = [
      {
        value: 'accepted',
        label: 'Symbolic 3-slot parse and classifier argmax (' + topLabel + ', ' + topPct + ') agreed.',
      },
      {
        value: 'oov_or_syntax',
        label: parseInfo.oov.length
          ? 'Out-of-vocabulary word(s) [' + parseInfo.oov.slice(0, 3).join(', ') + '] violated the grammar vocabulary.'
          : (meaning === null && !accepted
              ? 'Grammar rejected the slot structure (' +
                ['action', 'object', 'color'].map((k, idx) => k + '=' + parseInfo.slots[idx].length).join(', ') + ').'
              : 'An out-of-vocabulary token or duplicate action slot triggered a safety hold.'),
      },
      {
        value: 'mismatch',
        label: 'Grammar parse succeeded, but linear argmax (' + topLabel + ') disagreed with the parsed tuple.',
      },
    ];

    const q1Explain = ok => {
      const prefix = ok ? 'Q1: Correct! ' : 'Q1: Not quite — ';
      if (accepted) {
        return prefix + 'The prompt parsed cleanly to "' + meaning.split('|').join(' · ') + '" and matched argmax (' + topLabel + ' at ' + topPct + ').';
      }
      if (q1Answer === 'mismatch') {
        return prefix + 'The parser extracted "' + meaning + '", but the classifier predicted "' + topLabel + '" so physics stayed locked.';
      }
      return prefix + experiment.gateReason;
    };

    const q2Options = [
      {
        value: 'gradient_beam',
        label: 'Scores filler tokens by logit sensitivity w[t][y*] − E_p[w[t]] and drops low-impact fillers only while parse and argmax (' + topLabel + ') hold.',
      },
      {
        value: 'blind_trim',
        label: 'Truncates the sentence to its first three words without checking softmax probabilities or the grammar parser.',
      },
      {
        value: 'retrain_uniform',
        label: 'Re-optimizes weights on the single prompt until every class reaches uniform 8.3% probability.',
      },
    ];

    const q2Explain = ok => {
      const prefix = ok ? 'Q2: Correct! ' : 'Q2: Not quite — ';
      if (accepted) {
        return prefix + 'Beam search pruned ' + (tokens.length - compression.tokens.length) +
          ' filler(s)' + (dropped.length ? ' (' + [...new Set(dropped)].join(', ') + ')' : '') +
          ' leaving "' + compression.tokens.join(' ') + '" with Δ NLL = ' + compression.loss.toFixed(4) + '.';
      }
      return prefix + 'When accepted, beam search scores filler words by logit gradient and verifies parse + argmax preservation at every removal step.';
    };

    return [
      {
        key: 'q1',
        prompt: 'Q1. Why did the symbolic grammar gate ' + (accepted ? 'accept' : 'withhold') + ' 3D physics for this command?',
        options: q1Options,
        answer: q1Answer,
        explain: q1Explain,
      },
      {
        key: 'q2',
        prompt: 'Q2. How does gradient-guided compression (' + tokens.length + ' → ' + compression.tokens.length + ' tokens, Δ NLL ' + compression.loss.toFixed(4) + ') preserve argmax meaning?',
        options: q2Options,
        answer: 'gradient_beam',
        explain: q2Explain,
      },
    ];
  }

  function renderChallenge() {
    const box = get('lang-challenge');
    if (!box || !experiment) return;
    const qs = buildChallengeQuestions();

    box.replaceChildren();
    const head = document.createElement('div');
    head.className = 'kw-section-head';
    const h2 = document.createElement('h2');
    h2.textContent = 'Verification checkpoint';
    const scoreEl = document.createElement('span');
    scoreEl.id = 'lang-challenge-score';
    scoreEl.className = 'kw-eq-pill';
    head.append(h2, scoreEl);

    const grid = document.createElement('div');
    grid.className = 'lang-challenge-q-grid';

    let score = 0;
    const notes = [];
    for (const q of qs) {
      const card = document.createElement('div');
      card.className = 'lang-challenge-q';
      const p = document.createElement('p');
      p.textContent = q.prompt;
      card.append(p);
      const picked = answers[q.key];
      if (picked !== null) {
        const ok = picked === q.answer;
        if (ok) score++;
        notes.push(q.explain(ok));
      }
      for (const opt of q.options) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lang-opt-btn';
        btn.setAttribute('aria-pressed', String(picked === opt.value));
        btn.textContent = opt.label;
        btn.onclick = () => {
          answers[q.key] = opt.value;
          renderChallenge();
        };
        card.append(btn);
      }
      grid.append(card);
    }

    scoreEl.textContent = 'Score: ' + score + ' / 2';
    const fb = document.createElement('p');
    fb.id = 'lang-challenge-feedback';
    fb.className = 'lang-challenge-fb';
    fb.setAttribute('role', 'status');
    fb.textContent = notes.length
      ? notes.join(' ')
      : 'Answer both questions grounded in the current command to verify your understanding.';
    box.append(head, grid, fb);
  }

  function downloadBlob(filename, content, mime) {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Event wiring
  get('run').onclick = run;
  get('example').onclick = () => {
    get('prompt').value = 'por favor desliza el cubo de color azul';
    get('target').value = 'en';
    run();
  };

  document.querySelectorAll('#lang-presets [data-preset]').forEach(btn => {
    btn.onclick = () => {
      const p = PRESETS[btn.dataset.preset];
      if (!p) return;
      get('prompt').value = p.prompt;
      get('target').value = p.target;
      run();
    };
  });

  get('lang-cb').onclick = () => {
    colorblind = !colorblind;
    document.body.classList.toggle('cb-mode', colorblind);
    get('lang-cb').setAttribute('aria-pressed', String(colorblind));
    if (typeof StudioPrefs !== 'undefined') StudioPrefs.save({ colorblind });
    render();
  };

  get('share-link').onclick = () => {
    const params = {
      cmd: get('prompt').value.trim(),
      out: get('target').value,
      stage: get('stage').value,
    };
    const shared = typeof StudioPrefs !== 'undefined' && typeof StudioPrefs.copyPermalink === 'function'
      ? StudioPrefs.copyPermalink(params)
      : '';
    if (shared) get('save-status').textContent = 'Copied stateful command permalink to clipboard.';
  };

  get('lang-colab-import').onchange = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 5_000_000) throw Error('Weight JSON exceeds 5 MB limit.');
      loadLanguageModel(JSON.parse(await file.text()));
      answers = { q1: null, q2: null };
      updateTrainingSummary();
      run();
      get('save-status').textContent = `Loaded Colab weight matrix (${vocab.length} tokens × ${meanings.length} meanings, acc ${(100 * activeModel.accuracy).toFixed(1)}%).`;
    } catch (err) {
      get('save-status').textContent = 'Colab import failed: ' + err.message;
    } finally {
      e.target.value = '';
    }
  };

  get('save-evidence').onclick = () => {
    if (!experiment || typeof evidenceRecords === 'undefined') return;
    const { raw, tokens, prediction, meaning, accepted, gateReason, compression } = experiment;
    const topPct = Number((100 * prediction.probs[prediction.best]).toFixed(2));
    const qs = buildChallengeQuestions();
    let score = 0;
    let answered = 0;
    for (const q of qs) {
      if (answers[q.key] !== null) {
        answered++;
        if (answers[q.key] === q.answer) score++;
      }
    }
    const title = accepted
      ? meaning.split('|').join(' · ') + ' (' + tokens.length + '→' + compression.tokens.length + ' tok)'
      : 'Safety Hold · "' + raw.slice(0, 36) + (raw.length > 36 ? '…' : '') + '"';
    try {
      evidenceRecords.capture({
        kind: 'simulated',
        title,
        dataset: 'Bilingual command inventory (EN/ES · 12 meanings)',
        method: 'Multinomial linear BOW + symbolic grammar gate + gradient beam compression',
        metric: 'Top softmax confidence',
        unit: '%',
        value: topPct,
        source: 'studio/language.html',
        details: {
          comparisonKey: 'language-' + (accepted ? meaning : 'withheld') + '-' + get('target').value,
          prompt: raw.slice(0, 240),
          targetLanguage: get('target').value,
          predictedMeaning: meanings[prediction.best],
          parsedMeaning: meaning || 'withheld',
          grammarGate: accepted ? 'ACCEPTED' : 'WITHHELD',
          gateNote: gateReason,
          entropyBits: Number(prediction.entropy.toFixed(4)),
          rawTokens: tokens.length,
          compressedTokens: compression.tokens.length,
          compressedPrompt: compression.tokens.join(' '),
          deltaNll: Number(compression.loss.toFixed(4)),
          translation: accepted ? translate(meaning) : 'Scene withheld',
          templateHoldoutAccuracy: activeModel.accuracy,
          selfCheckScore: score,
          selfCheckTotal: qs.length,
          selfCheck: `${score}/${qs.length} correct (${answered}/${qs.length} answered)`,
        },
      });
      get('save-status').textContent = 'Saved "' + title + '" (' + topPct.toFixed(1) + '%, self-check ' + score + '/' + qs.length + ') to the Evidence Workspace.';
    } catch (error) {
      get('save-status').textContent = 'Could not save the command audit. ' + error.message;
    }
  };

  get('export-md').onclick = () => {
    if (!experiment) return;
    const { raw, tokens, prediction, meaning, accepted, gateReason, compression } = experiment;
    const top5 = prediction.probs.map((p, i) => ({ p, label: meanings[i].split('|').join(' · ') }))
      .sort((a, b) => b.p - a.p)
      .slice(0, 5);
    const md = [
      '# Language and Physics Lab Audit',
      '',
      '- **Prompt:** `' + raw.replaceAll('`', "'") + '`',
      '- **Target Language:** ' + (get('target').value === 'es' ? 'Spanish' : 'English'),
      '- **Predicted Meaning (argmax):** ' + meanings[prediction.best].split('|').join(' · ') + ' (' + (100 * prediction.probs[prediction.best]).toFixed(2) + '%)',
      '- **Meaning Entropy:** ' + prediction.entropy.toFixed(4) + ' bits (max ' + maxEntropy.toFixed(4) + ' bits)',
      '- **Grammar Safety Gate:** ' + (accepted ? 'ACCEPTED' : 'WITHHELD') + ' — ' + gateReason,
      '- **Gradient Compression:** ' + tokens.length + ' → ' + compression.tokens.length + ' tokens (`' + compression.tokens.join(' ') + '`, Δ NLL = ' + compression.loss.toFixed(4) + ')',
      '- **Multilingual Output:** ' + (accepted ? translate(meaning) : 'Scene withheld'),
      '- **Template Holdout Accuracy:** ' + (100 * activeModel.accuracy).toFixed(1) + '% (' + activeModel.train + ' train / ' + activeModel.test + ' held-out)',
      '',
      '## Top-5 Predicted Meanings',
      '| Rank | Meaning | Softmax % |',
      '| ---: | --- | ---: |',
      ...top5.map((row, idx) => `| ${idx + 1} | ${row.label} | ${(100 * row.p).toFixed(2)}% |`),
      '',
      '## Per-Token Signed Logit Contributions (`w[token][best]`)',
      '| Token | Status | Logit Weight |',
      '| --- | --- | ---: |',
      ...[...new Set(tokens)].map(word => {
        const idx = index.get(word);
        const status = idx !== undefined ? (filler.has(word) ? 'filler' : 'content') : (filler.has(word) ? 'filler (unweighted)' : 'OOV');
        const val = idx !== undefined ? weights[idx][prediction.best].toFixed(4) : '0.0000';
        return `| ${word} | ${status} | ${val} |`;
      }),
      '',
    ];
    downloadBlob('language-physics-audit.md', md.join('\n'), 'text/markdown;charset=utf-8');
  };

  get('export-probs-svg').onclick = () => {
    const svg = get('lang-probs-svg');
    if (!svg) return;
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    downloadBlob('language-logit-attribution.svg', '<?xml version="1.0" encoding="UTF-8"?>\n' + clone.outerHTML, 'image/svg+xml;charset=utf-8');
  };

  for (const id of ['stage', 'target', 'token']) get(id).oninput = render;
  get('time').oninput = () => {
    cancelAnimationFrame(animation);
    render();
  };
  get('play').onclick = () => {
    cancelAnimationFrame(animation);
    const start = performance.now();
    function step(now) {
      get('time').value = Math.min(4, (now - start) / 1000);
      render();
      if (now - start < 4000) animation = requestAnimationFrame(step);
    }
    animation = requestAnimationFrame(step);
  };

  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, moved: 0 };
  };
  canvas.onpointermove = e => {
    if (drag) {
      const dx = e.clientX - drag.x;
      yaw += dx * 0.012;
      drag.x = e.clientX;
      drag.moved += Math.abs(dx);
      render();
    }
  };
  canvas.onpointerup = e => {
    if (drag && drag.moved < 4) {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * 720 / rect.width;
      const y = (e.clientY - rect.top) * 430 / rect.height;
      const hit = projected.find(p =>
        Math.hypot(p.x - x, p.y - y) < 12 ||
        (p.box && x >= p.box.x && x <= p.box.x + p.box.w && y >= p.box.y && y <= p.box.y + p.box.h)
      );
      if (hit && Array.from(get('token').options).some(option => option.value === hit.word)) {
        get('token').value = hit.word;
        render();
      }
    }
    drag = null;
  };
  canvas.onpointercancel = () => { drag = null; };
  canvas.onkeydown = e => {
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      yaw += e.key === 'ArrowLeft' ? -0.12 : 0.12;
      render();
    }
  };

  window.addEventListener('studio-prefs-change', e => {
    const nextCb = Boolean(e.detail?.colorblind);
    if (nextCb !== colorblind) {
      colorblind = nextCb;
      document.body.classList.toggle('cb-mode', colorblind);
      get('lang-cb').setAttribute('aria-pressed', String(colorblind));
      render();
    }
  });

  if (colorblind) {
    document.body.classList.add('cb-mode');
    get('lang-cb').setAttribute('aria-pressed', 'true');
  }

  function updateTrainingSummary() {
    get('training').textContent =
      activeModel.train + ' training prompts · ' + activeModel.test + ' held-out prompts · ' +
      (100 * activeModel.accuracy).toFixed(1) + '% template-holdout accuracy.';
  }

  if (typeof location !== 'undefined' && location.search) {
    const q = new URLSearchParams(location.search);
    if (q.get('cmd')) get('prompt').value = q.get('cmd').slice(0, 300);
    if (['en', 'es'].includes(q.get('out'))) get('target').value = q.get('out');
    const stg = Number(q.get('stage'));
    if (q.has('stage') && Number.isInteger(stg) && stg >= 0 && stg <= 3) get('stage').value = String(stg);
  }

  updateTrainingSummary();
  run();
})();
