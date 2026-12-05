'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const E = require('./llps-engine.js');
const pyBenchmarkPath = path.resolve(__dirname, '..', 'evidence', 'reports', 'llps_benchmark.json');
const pyReport = JSON.parse(fs.readFileSync(pyBenchmarkPath, 'utf8'));

assert.equal(E.SPECS.length, pyReport.construct_count, 'JS and Python must expose the exact same 12 LLPS constructs');

// 1. Cross-language Flory-Huggins parity against SciPy brentq report
for (const pyRow of pyReport.constructs_1h) {
  const spec = E.getSpecById(pyRow.id);
  const jsRes = E.evaluateThermodynamics(spec, { ageH: 1.0 });
  if (pyRow.phase_regime === 'Sub-critical Homogeneous') {
    assert.equal(jsRes.phaseSeparated, false, `${pyRow.id}: expected homogeneous control`);
  } else {
    assert.ok(jsRes.muResidual < 1e-11, `${pyRow.id}: chemical potential residual too high (${jsRes.muResidual})`);
    assert.ok(Math.abs(jsRes.csatUM - pyRow.csat_uM) < 0.002, `${pyRow.id}: JS/Python csat parity failed (${jsRes.csatUM} vs ${pyRow.csat_uM})`);
    assert.ok(Math.abs(jsRes.cdenseUM - pyRow.cdense_uM) < 0.02, `${pyRow.id}: JS/Python cdense parity failed`);
    assert.ok(Math.abs(jsRes.fracImmobile - pyRow.frap_immobile_frac) < 1e-4, `${pyRow.id}: immobile fraction mismatch`);
  }
}

// 2. Empirical Strom 2017 HP1a reversible thermal & salt dissolution
const hp1a = E.getSpecById('HP1A_DROME');
assert.ok(E.evaluateThermodynamics(hp1a, { tempC: 22, saltMM: 50 }).enrichment > 100);
assert.equal(E.evaluateThermodynamics(hp1a, { tempC: 37, saltMM: 50 }).enrichment, 1.0);
assert.equal(E.evaluateThermodynamics(hp1a, { tempC: 22, saltMM: 500 }).enrichment, 1.0);

// 3. Confocal 3D + 2D slice + FRAP kymograph sanity
const simWT = E.simulateExperiment({ specimenId: 'TAU_2N4R', N: 64, z: 0, scanY: 32, ageH: 1.0, seed: 42 });
assert.equal(simWT.sliceFresh.length, 64 * 64);
assert.equal(simWT.kymo.length, 64 * 64);
assert.ok(simWT.droplets.length >= 5);
assert.ok(simWT.areaPct > 1.0);
assert.ok(Math.max(...simWT.sliceBoundaryVar) > 0.5, 'Expected N&B boundary variance ring in droplet slice');

const simMtbr = E.simulateExperiment({ specimenId: 'TAU_MTBR', N: 64, z: 0, scanY: 32 });
assert.equal(simMtbr.droplets.length, 0);
assert.equal(simMtbr.areaPct, 0);

console.log(
  `All LLPS Workbench unit tests passed: ${E.SPECS.length} constructs, <1e-11 kBT FH binodal equilibrium, ` +
  'SciPy Python parity, HP1a 37C/500mM dissolution, 3D droplet slice, FRAP kymograph & N&B boundary variance.'
);
