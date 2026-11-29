'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');

// Minimal in-memory localStorage mock for Node testing
const store = new Map();
globalThis.localStorage = {
  getItem(k) { return store.has(k) ? store.get(k) : null; },
  setItem(k, v) { store.set(k, String(v)); },
  removeItem(k) { store.delete(k); },
  clear() { store.clear(); },
};

const evidenceRecords = require('./evidence-records.js');

// 1. Empty workspace defaults
assert.deepEqual(evidenceRecords.read(), []);
assert.equal(evidenceRecords.count(), 0);
assert.equal(evidenceRecords.readNote(), '');

// 2. Capture and read back
const first = evidenceRecords.capture({
  kind: 'measured',
  title: 'Condition-specific Vmax and Km · 0.56 ppm',
  dataset: 'Puromycin · galactosyltransferase initial rates',
  method: 'Leave one concentration out',
  metric: 'Held-out RMSE',
  unit: 'counts/min/min',
  value: 7.21,
  source: 'https://stat.ethz.ch/R-manual/R-devel/library/datasets/html/Puromycin.html',
  details: { comparisonKey: 'puromycin-holdout-0.56', concentrationPpm: 0.56, model: 'split_both' },
});
assert.ok(first.id);
assert.equal(evidenceRecords.read().length, 1);
assert.equal(evidenceRecords.count(), 1);

// 3. Merge sample packet + verify direct compatibility with kinetics workbench capture
const sample = evidenceRecords.samplePacket();
assert.equal(evidenceRecords.merge(sample), 2);
assert.equal(evidenceRecords.merge(sample), 0); // idempotent deduplication
assert.equal(evidenceRecords.count(), 3);

const runs3 = evidenceRecords.read();
const peers = evidenceRecords.compatibleIds(first, runs3);
assert.equal(peers.length, 2);
assert.ok(peers.includes('sample-puromycin-shared-056'));
assert.ok(peers.includes('sample-puromycin-vmax-056'));

// 4. Compatible comparison math & detail diffs
const sharedRun = runs3.find(r => r.id === 'sample-puromycin-shared-056');
const vmaxRun = runs3.find(r => r.id === 'sample-puromycin-vmax-056');
const comp = evidenceRecords.compare(sharedRun, vmaxRun);
assert.equal(comp.comparable, true);
assert.deepEqual(comp.mismatches, []);
assert.ok(Math.abs(comp.delta - (9.6115 - 23.4097)) < 1e-9);
assert.ok(Math.abs(comp.percentChange - ((9.6115 - 23.4097) / 23.4097) * 100) < 1e-9);
assert.equal(comp.detailDiffs.find(d => d.key === 'model').same, false);
assert.equal(comp.detailDiffs.find(d => d.key === 'concentrationPpm').same, true);

// 5. Incompatible comparison (different kind / dataset / comparisonKey)
const sim = evidenceRecords.capture({
  kind: 'simulated',
  title: 'Assay 1 · 0.56 ppm',
  dataset: 'Synthetic Michaelis–Menten task',
  method: 'Gaussian decoder',
  metric: 'Observed second rate',
  unit: 'counts/min/min',
  value: 142.5,
  source: 'ml/molecular.py',
  details: { comparisonKey: 'episode-1-dose-0.56', episode: 1 },
});
const incomp = evidenceRecords.compare(sharedRun, sim);
assert.equal(incomp.comparable, false);
assert.ok(incomp.mismatches.includes('evidence type'));
assert.ok(incomp.mismatches.includes('dataset'));
assert.equal(incomp.delta, null);
assert.deepEqual(evidenceRecords.compatibleIds(sim, evidenceRecords.read()), []);

// 6. Badge binding helper
const fakeBadge = { textContent: '' };
const refreshBadge = evidenceRecords.bindBadge(fakeBadge, 'Evidence workspace');
assert.equal(fakeBadge.textContent, 'Evidence workspace (4)');

// 7. Invalid packets and invalid runs rejected
assert.throws(() => evidenceRecords.merge({ schema: 'wrong/1', runs: [] }), /Invalid evidence packet/);
assert.throws(() => evidenceRecords.capture({
  kind: 'unknown', title: 'Bad', dataset: 'X', method: 'Y', metric: 'Z', unit: 'u', value: 1, source: 's', details: {},
}), /Expected up to 100 valid/);
assert.throws(() => evidenceRecords.capture({
  kind: 'measured', title: 'NaN', dataset: 'X', method: 'Y', metric: 'Z', unit: 'u', value: Number.NaN, source: 's', details: {},
}), /Expected up to 100 valid/);

// 8. Persisted review note
evidenceRecords.saveNote('Condition-specific Vmax reduces held-out RMSE at 0.56 ppm.');
assert.equal(evidenceRecords.readNote(), 'Condition-specific Vmax reduces held-out RMSE at 0.56 ppm.');

// 9. CSV and Markdown exports
const allRuns = evidenceRecords.read();
const csv = evidenceRecords.toCsv(allRuns);
assert.ok(csv.startsWith('id,saved_at,kind,title,dataset,method,metric,value,unit,source\n'));
assert.equal(csv.trim().split('\n').length, allRuns.length + 1);

const md = evidenceRecords.toMarkdown(allRuns, evidenceRecords.readNote());
assert.ok(md.includes('# Assay Evidence Packet'));
assert.ok(md.includes('## Review note'));
assert.ok(md.includes('Condition-specific Vmax reduces held-out RMSE at 0.56 ppm.'));
assert.ok(md.includes('| Type | Title | Dataset | Method | Metric | Value | Unit | Saved |'));

// 10. Signed evidence packet verification, tamper detection & legacy compatibility
const fixedTs = '2026-11-29T00:00:00.000Z';
const signed = evidenceRecords.signPacket(allRuns, evidenceRecords.readNote(), fixedTs);
assert.equal(signed.schema, 'assay-evidence/1');
assert.equal(signed.exportedAt, fixedTs);
assert.equal(signed.integrity.algorithm, 'SHA-256');
assert.equal(signed.integrity.recordCount, allRuns.length);
assert.match(signed.integrity.sha256, /^[0-9a-f]{64}$/);

// Verify FIPS 180-4 SHA-256 matches Node crypto across canonical sorted JSON and key reordering
const sortObj = v => Array.isArray(v) ? v.map(sortObj) : (v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => [k, sortObj(v[k])]))
  : v);
const expectedHash = crypto.createHash('sha256')
  .update(JSON.stringify(sortObj({ schema: signed.schema, exportedAt: signed.exportedAt, note: signed.note, runs: signed.runs })), 'utf8')
  .digest('hex');
assert.equal(signed.integrity.sha256, expectedHash);
assert.deepEqual(evidenceRecords.verifyPacket(signed), {
  status: 'verified',
  expected: signed.integrity.sha256,
  actual: signed.integrity.sha256,
});

// Key-reordered copy still verifies deterministically
const reordered = {
  integrity: signed.integrity,
  runs: signed.runs.map(r => ({
    value: r.value,
    details: Object.fromEntries(Object.keys(r.details).reverse().map(k => [k, r.details[k]])),
    id: r.id,
    kind: r.kind,
    title: r.title,
    dataset: r.dataset,
    method: r.method,
    metric: r.metric,
    unit: r.unit,
    source: r.source,
    savedAt: r.savedAt,
  })),
  note: signed.note,
  schema: signed.schema,
  exportedAt: signed.exportedAt,
};
assert.equal(evidenceRecords.verifyPacket(reordered).status, 'verified');

// Tampering a run value is detected
const tampered = JSON.parse(JSON.stringify(signed));
tampered.runs[0].value += 0.01;
const tamperedCheck = evidenceRecords.verifyPacket(tampered);
assert.equal(tamperedCheck.status, 'tampered');
assert.equal(tamperedCheck.expected, signed.integrity.sha256);
assert.notEqual(tamperedCheck.actual, tamperedCheck.expected);
assert.match(tamperedCheck.actual, /^[0-9a-f]{64}$/);

// Legacy packet without integrity reports unsigned and merges cleanly
const legacy = evidenceRecords.samplePacket();
assert.deepEqual(evidenceRecords.verifyPacket(legacy), {
  status: 'unsigned',
  expected: null,
  actual: null,
});

// 11. Remove, clear, legacy & signed packet merge, and badge update
evidenceRecords.remove(sim.id);
assert.equal(evidenceRecords.count(), 3);
refreshBadge();
assert.equal(fakeBadge.textContent, 'Evidence workspace (3)');

evidenceRecords.clear();
assert.deepEqual(evidenceRecords.read(), []);
assert.equal(evidenceRecords.merge(legacy), 2);
evidenceRecords.clear();
assert.equal(evidenceRecords.merge(signed), allRuns.length);
evidenceRecords.clear();
assert.deepEqual(evidenceRecords.read(), []);
refreshBadge();
assert.equal(fakeBadge.textContent, 'Evidence workspace');

// 12. Checkpoint rubric aggregation and Markdown export summary
const checkedA = evidenceRecords.capture({
  kind: 'measured',
  title: 'Research rubric run',
  dataset: 'WDBC 569',
  method: '5x4 CV',
  metric: 'Brier',
  unit: 'err',
  value: 0.0254,
  source: 'studio/research.html',
  details: { comparisonKey: 'rubric-a', selfCheckScore: 2, selfCheckTotal: 2, selfCheck: '2/2 verified' },
});
const checkedB = evidenceRecords.capture({
  kind: 'simulated',
  title: 'Language rubric run',
  dataset: 'EN/ES 12',
  method: 'BOW',
  metric: 'Confidence',
  unit: '%',
  value: 89.5,
  source: 'studio/language.html',
  details: { comparisonKey: 'rubric-b', selfCheckScore: 1, selfCheckTotal: 2, selfCheck: '1/2 verified' },
});
const rubricSummary = evidenceRecords.summarizeCheckpoints([checkedA, checkedB]);
assert.equal(rubricSummary.checkedRuns, 2);
assert.equal(rubricSummary.earned, 3);
assert.equal(rubricSummary.possible, 4);
assert.equal(rubricSummary.pct, 75);
const rubricMd = evidenceRecords.toMarkdown([checkedA, checkedB], '');
assert.ok(rubricMd.includes('## Self-check rubric summary'));
assert.ok(rubricMd.includes('**3 / 4** (75%)'));
evidenceRecords.clear();

console.log('All evidence-records tests passed (capture, count, compatibleIds, compare, merge, signed/verified/tampered/unsigned packets, rubric, badge, validation, note, CSV/Markdown export, remove/clear).');
