'use strict';

const evidenceRecords = (() => {
  const key = 'assay-evidence-records-v1';
  const noteKey = 'assay-evidence-note-v1';
  const kinds = ['measured', 'simulated'];
  const fields = ['title', 'dataset', 'metric', 'unit', 'method', 'source'];

  const validRun = run => Boolean(
    run && typeof run.id === 'string' && /^[\w.-]{1,100}$/.test(run.id)
    && kinds.includes(run.kind)
    && fields.every(field => typeof run[field] === 'string' && run[field].length <= 500)
    && Number.isFinite(run.value) && Number.isFinite(Date.parse(run.savedAt))
    && run.details && typeof run.details === 'object' && !Array.isArray(run.details)
  );

  function read() {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const runs = JSON.parse(raw);
    if (!Array.isArray(runs) || !runs.every(validRun)) throw Error('Saved records could not be read.');
    return runs;
  }

  function count() {
    try {
      return read().length;
    } catch {
      return 0;
    }
  }

  function notify(total) {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('assay-evidence-change', { detail: { count: total } }));
    }
  }

  function replace(runs) {
    if (runs.length > 100 || new Set(runs.map(run => run.id)).size !== runs.length || !runs.every(validRun)) {
      throw Error('Expected up to 100 valid and distinct evidence records.');
    }
    const data = JSON.stringify(runs);
    if (data.length > 1_000_000) throw Error('The workspace is full. Export your records before clearing space.');
    localStorage.setItem(key, data);
    notify(runs.length);
  }

  function capture(run) {
    const now = new Date();
    const id = globalThis.crypto?.randomUUID?.() || now.getTime() + '-' + Math.random().toString(36).slice(2);
    const created = { ...run, id, savedAt: now.toISOString() };
    replace([...read(), created]);
    return created;
  }

  function merge(packet) {
    if (
      packet?.schema !== 'assay-evidence/1' || !Array.isArray(packet.runs) || packet.runs.length > 100
      || !packet.runs.every(validRun) || new Set(packet.runs.map(run => run.id)).size !== packet.runs.length
    ) {
      throw Error('Invalid evidence packet.');
    }
    const existing = read();
    const ids = new Set(existing.map(run => run.id));
    const added = packet.runs.filter(run => !ids.has(run.id));
    replace([...existing, ...added]);
    return added.length;
  }

  function remove(id) {
    replace(read().filter(run => run.id !== id));
  }

  function clear() {
    localStorage.removeItem(key);
    notify(0);
  }

  function readNote() {
    return localStorage.getItem(noteKey) || '';
  }

  function saveNote(note) {
    const text = typeof note === 'string' ? note.slice(0, 2000) : '';
    if (text) localStorage.setItem(noteKey, text);
    else localStorage.removeItem(noteKey);
  }

  function compare(a, b) {
    if (!a || !b) return null;
    const checks = [
      ['evidence type', a.kind === b.kind],
      ['dataset', a.dataset === b.dataset],
      ['metric', a.metric === b.metric],
      ['unit', a.unit === b.unit],
      ['comparison condition', Boolean(a.details?.comparisonKey && a.details.comparisonKey === b.details?.comparisonKey)],
    ];
    const mismatches = checks.filter(([, ok]) => !ok).map(([name]) => name);
    const comparable = mismatches.length === 0;
    const delta = comparable ? b.value - a.value : null;
    const percentChange = comparable && a.value !== 0 ? ((b.value - a.value) / Math.abs(a.value)) * 100 : null;
    const allDetailKeys = [...new Set([...Object.keys(a.details || {}), ...Object.keys(b.details || {})])]
      .filter(k => k !== 'comparisonKey');
    const detailDiffs = allDetailKeys.map(k => ({
      key: k,
      a: a.details?.[k],
      b: b.details?.[k],
      same: JSON.stringify(a.details?.[k]) === JSON.stringify(b.details?.[k]),
    }));
    return { comparable, mismatches, delta, percentChange, detailDiffs };
  }

  function compatibleIds(target, runs) {
    if (!target || !Array.isArray(runs)) return [];
    return runs
      .filter(other => other.id !== target.id && compare(target, other)?.comparable)
      .map(other => other.id);
  }

  function bindBadge(element, baseLabel = 'Evidence workspace') {
    if (!element) return;
    const update = () => {
      const n = count();
      element.textContent = n ? `${baseLabel} (${n})` : baseLabel;
    };
    update();
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', update);
      window.addEventListener('pageshow', update);
    }
    return update;
  }

  function csvCell(value) {
    const str = String(value ?? '');
    return /[",\n\r]/.test(str) ? '"' + str.replaceAll('"', '""') + '"' : str;
  }

  function toCsv(runs) {
    const header = ['id', 'saved_at', 'kind', 'title', 'dataset', 'method', 'metric', 'value', 'unit', 'source'];
    const rows = runs.map(r => [r.id, r.savedAt, r.kind, r.title, r.dataset, r.method, r.metric, r.value, r.unit, r.source]);
    return [header, ...rows].map(row => row.map(csvCell).join(',')).join('\n') + '\n';
  }

  function summarizeCheckpoints(runs) {
    let checkedRuns = 0;
    let earned = 0;
    let possible = 0;
    const entries = [];
    for (const r of Array.isArray(runs) ? runs : []) {
      const s = r?.details?.selfCheckScore;
      const t = r?.details?.selfCheckTotal;
      if (Number.isFinite(s) && Number.isFinite(t) && t > 0) {
        checkedRuns++;
        earned += Math.max(0, s);
        possible += t;
        entries.push({
          title: r.title,
          score: s,
          total: t,
          summary: typeof r.details.selfCheck === 'string' ? r.details.selfCheck : `${s}/${t}`,
        });
      }
    }
    return {
      totalRuns: Array.isArray(runs) ? runs.length : 0,
      checkedRuns,
      earned,
      possible,
      pct: possible > 0 ? Math.round((earned / possible) * 1000) / 10 : 0,
      entries,
    };
  }

  function toMarkdown(runs, note = '') {
    const clean = text => String(text ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ');
    const lines = [
      '# Assay Evidence Packet',
      '',
      `Exported: ${new Date().toISOString()}`,
      `Total records: ${runs.length}`,
      '',
    ];
    if (note && note.trim()) {
      lines.push('## Review note', '', note.trim(), '');
    }
    lines.push('## Saved runs', '');
    lines.push('| Type | Title | Dataset | Method | Metric | Value | Unit | Saved |');
    lines.push('| --- | --- | --- | --- | --- | ---: | --- | --- |');
    for (const r of runs) {
      lines.push(`| ${clean(r.kind)} | ${clean(r.title)} | ${clean(r.dataset)} | ${clean(r.method)} | ${clean(r.metric)} | ${r.value} | ${clean(r.unit)} | ${clean(r.savedAt)} |`);
    }
    const rubric = summarizeCheckpoints(runs);
    if (rubric.checkedRuns > 0) {
      lines.push('', '## Self-check rubric summary', '');
      lines.push(`Verified checkpoints across ${rubric.checkedRuns} saved run(s): **${rubric.earned} / ${rubric.possible}** (${rubric.pct}%).`, '');
      for (const entry of rubric.entries) {
        lines.push(`- **${clean(entry.title)}**: ${clean(entry.summary)}`);
      }
    }
    lines.push('');
    return lines.join('\n');
  }

  const SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];

  function sha256Hex(input) {
    const str = String(input ?? '');
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length && str.charCodeAt(i + 1) >= 0xdc00 && str.charCodeAt(i + 1) <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (str.charCodeAt(++i) - 0xdc00);
        bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      } else if (c >= 0xd800 && c <= 0xdfff) bytes.push(0xef, 0xbf, 0xbd);
      else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    const hi = Math.floor(bitLen / 0x100000000);
    const lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff);
    bytes.push((lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff);

    const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const w = new Int32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let i = 0; i < bytes.length; i += 64) {
      for (let t = 0; t < 16; t++) {
        const j = i + t * 4;
        w[t] = (bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3];
      }
      for (let t = 16; t < 64; t++) {
        const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, k] = h;
      for (let t = 0; t < 64; t++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (k + S1 + ch + SHA256_K[t] + w[t]) | 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) | 0;
        k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + k) | 0;
    }
    return h.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
  }

  function sortKeys(value) {
    if (Array.isArray(value)) return value.map(sortKeys);
    if (value && typeof value === 'object') {
      const out = {};
      for (const k of Object.keys(value).sort()) {
        if (value[k] !== undefined) out[k] = sortKeys(value[k]);
      }
      return out;
    }
    return value;
  }

  function canonicalJson(packet) {
    return JSON.stringify(sortKeys({
      exportedAt: packet?.exportedAt,
      note: packet?.note,
      runs: packet?.runs,
      schema: packet?.schema,
    }));
  }

  function signPacket(runs, note = '', exportedAt = new Date().toISOString()) {
    const list = Array.isArray(runs) ? runs : [];
    const packet = {
      schema: 'assay-evidence/1',
      exportedAt,
      note: typeof note === 'string' ? note : String(note ?? ''),
      runs: list,
    };
    return {
      ...packet,
      integrity: {
        algorithm: 'SHA-256',
        sha256: sha256Hex(canonicalJson(packet)),
        recordCount: list.length,
      },
    };
  }

  function verifyPacket(packet) {
    const raw = packet?.integrity?.sha256;
    if (raw === undefined || raw === null || raw === '') {
      return { status: 'unsigned', expected: null, actual: null };
    }
    const expected = String(raw);
    const actual = sha256Hex(canonicalJson(packet));
    return {
      status: actual === expected ? 'verified' : 'tampered',
      expected,
      actual,
    };
  }

  const samplePacket = () => ({
    schema: 'assay-evidence/1',
    note: 'Sample comparison from the Puromycin galactosyltransferase assay: holding out 0.56 ppm, allowing condition-specific Vmax plateaus lowers held-out RMSE from 23.4097 to 9.6115 counts/min/min (-58.9%).',
    runs: [
      {
        id: 'sample-puromycin-shared-056',
        savedAt: '2026-11-25T12:00:00.000Z',
        kind: 'measured',
        title: 'Shared Vmax and Km · 0.56 ppm',
        dataset: 'Puromycin · galactosyltransferase initial rates',
        method: 'Leave one concentration out',
        metric: 'Held-out RMSE',
        unit: 'counts/min/min',
        value: 23.4097,
        source: 'https://stat.ethz.ch/R-manual/R-devel/library/datasets/html/Puromycin.html',
        details: {
          comparisonKey: 'puromycin-holdout-0.56',
          concentrationPpm: 0.56,
          model: 'shared',
          pooledRmse: 19.33,
        },
      },
      {
        id: 'sample-puromycin-vmax-056',
        savedAt: '2026-11-25T12:01:00.000Z',
        kind: 'measured',
        title: 'Condition-specific Vmax · 0.56 ppm',
        dataset: 'Puromycin · galactosyltransferase initial rates',
        method: 'Leave one concentration out',
        metric: 'Held-out RMSE',
        unit: 'counts/min/min',
        value: 9.6115,
        source: 'https://stat.ethz.ch/R-manual/R-devel/library/datasets/html/Puromycin.html',
        details: {
          comparisonKey: 'puromycin-holdout-0.56',
          concentrationPpm: 0.56,
          model: 'split_vmax',
          pooledRmse: 11.92,
        },
      },
    ],
  });

  return {
    read,
    count,
    capture,
    merge,
    remove,
    clear,
    readNote,
    saveNote,
    compare,
    compatibleIds,
    bindBadge,
    toCsv,
    toMarkdown,
    summarizeCheckpoints,
    signPacket,
    verifyPacket,
    samplePacket,
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = evidenceRecords;
}
