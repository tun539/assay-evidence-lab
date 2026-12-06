'use strict';

const assert = require('node:assert/strict');
const E = require('./cellgemma-engine.js');

assert.equal(E.SPEC.vocabSize, 19881);
assert.equal(E.DECODERS.length, 10);
assert.equal(E.PERTURBATIONS.length, 8);

const matched = E.simulatePerturbation({ perturbationId: 'heatshock_dnajb1_oe', matchAssay: true, modelMode: 'cellgemma' });
const mismatched = E.simulatePerturbation({ perturbationId: 'heatshock_dnajb1_oe', matchAssay: false, modelMode: 'cellgemma' });
const meanshift = E.simulatePerturbation({ perturbationId: 'heatshock_dnajb1_oe', matchAssay: true, modelMode: 'meanshift' });

assert.ok(matched.pearsonDelta > 0.90, `Expected high Pearson Delta on matched decoder, got ${matched.pearsonDelta}`);
assert.ok(matched.rmse < mismatched.rmse, 'Assay-locked decoder must achieve lower RMSE than cross-assay mismatch');
assert.ok(matched.pearsonDelta > meanshift.pearsonDelta + 0.5, 'CellGemma must decisively outperform population mean-shift floor');
assert.equal(matched.residualTokens[0], '+DNAJB1');

console.log(`CellGemma JS Engine PASSED | 19,881 HGNC vocab | Matched r=${matched.pearsonDelta} (RMSE=${matched.rmse}) vs Mismatched RMSE=${mismatched.rmse} | MeanShift r=${meanshift.pearsonDelta}`);
