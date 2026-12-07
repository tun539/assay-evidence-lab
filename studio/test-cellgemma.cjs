'use strict';

const assert = require('node:assert/strict');
const E = require('./cellgemma-engine.js');

assert.equal(E.SPEC.vocabSize, 19881);
assert.equal(E.DECODERS.length, 10);
assert.ok(E.PERTURBATIONS.length >= 12, `Expected >= 12 CellGemma perturbations, got ${E.PERTURBATIONS.length}`);
const coveredDecoders = new Set(E.PERTURBATIONS.map(p => p.decoderId));
for (const dec of E.DECODERS) {
  assert.ok(coveredDecoders.has(dec.id), `Missing perturbation example for ExpressionDecoder ${dec.id}`);
}

const matched = E.simulatePerturbation({ perturbationId: 'heatshock_dnajb1_oe', matchAssay: true, modelMode: 'cellgemma' });
const mismatched = E.simulatePerturbation({ perturbationId: 'heatshock_dnajb1_oe', matchAssay: false, modelMode: 'cellgemma' });
const meanshift = E.simulatePerturbation({ perturbationId: 'heatshock_dnajb1_oe', matchAssay: true, modelMode: 'meanshift' });

assert.ok(matched.pearsonDelta > 0.90, `Expected high Pearson Delta on matched decoder, got ${matched.pearsonDelta}`);
assert.ok(matched.rmse < mismatched.rmse, 'Assay-locked decoder must achieve lower RMSE than cross-assay mismatch');
assert.ok(matched.pearsonDelta > meanshift.pearsonDelta + 0.5, 'CellGemma must decisively outperform population mean-shift floor');
assert.equal(matched.residualTokens[0], '+DNAJB1');
assert.ok(matched.llpsImpact && matched.llpsImpact.grammarHref.includes('llps-grammar.html'), 'Missing CellGemma->LLPS grammar bridge');

const lipo = E.simulatePerturbation({ perturbationId: 'lipoamide_sg_rescue', matchAssay: true, modelMode: 'cellgemma' });
assert.equal(lipo.decoder.id, 'l1000');
assert.equal(lipo.llpsImpact.targetProteostasis, 'lipoamide');
assert.ok(lipo.pearsonDelta > 0.90, `Lipoamide Pearson Delta regression: ${lipo.pearsonDelta}`);

console.log(`CellGemma JS Engine PASSED | 19,881 HGNC vocab | ${E.PERTURBATIONS.length} perturbations covering 10/10 decoders | Matched r=${matched.pearsonDelta} (RMSE=${matched.rmse}) vs Mismatched RMSE=${mismatched.rmse} | MeanShift r=${meanshift.pearsonDelta}`);
