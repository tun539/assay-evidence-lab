'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const E = require('./llps-engine.js');
const pyBenchmarkPath = path.resolve(__dirname, '..', 'evidence', 'reports', 'llps_benchmark.json');
const pyReport = JSON.parse(fs.readFileSync(pyBenchmarkPath, 'utf8'));

assert.equal(E.SPECS.length, pyReport.construct_count, 'JS and Python must expose the exact same 15 LLPS constructs');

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

// 2b. Ribeiro (2019) Hydration-water ATP hydrotrope & Mogk (2018) 10-20 pN chaperone rescue + SwitchesDeck
const ddx4 = E.getSpecById('DDX4_NTERM');
assert.equal(E.evaluateThermodynamics(ddx4, { ageH: 1.0 }).water_vol_pct, 73.0);
assert.equal(E.evaluateThermodynamics(ddx4, { ageH: 1.0, atpMm: 10.0 }).phaseSeparated, false);
const tau = E.getSpecById('TAU_2N4R');
const tauAged4h = E.evaluateThermodynamics(tau, { ageH: 4.0, chaperone: 'none' });
const tauPull15 = E.evaluateThermodynamics(tau, { ageH: 4.0, chaperone: 'hsp70_hsp110' });
assert.equal(tauPull15.pullingForcePN, 15.0);
assert.ok(tauPull15.fracImmobile < tauAged4h.fracImmobile * 0.5, 'Hsp70+Hsp110 must reduce 4h immobile fraction by >50%');

const deck = require('./switches-deck.js');
assert.equal(deck.computeSchwarzTraj(16.0, 0.0).committed, false, 'Pre-R drop at 16.0h must stay quiesced');
assert.equal(deck.computeSchwarzTraj(17.5, 0.0).committed, true, 'Post-R drop at 17.5h must commit to S-phase');
assert.ok(deck.solveUprPoint(200).activePct > deck.solveUprPoint(0).activePct, 'HSP47 must boost active IRE1a signaling');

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

// 4. Synchronized 512px renderer + Pane 3 hover crosshair + Pane 4 Proteostasis/Sequence-Layering parity
const llpsHtml = fs.readFileSync(path.join(__dirname, 'llps.html'), 'utf8');
for (const layerMode of ['confocal', 'sequence', 'hydration', 'proteostasis']) {
  assert.ok(llpsHtml.includes(`value="${layerMode}"`), `llps.html missing #slice-visual-mode option ${layerMode}`);
}
const wbSrc = fs.readFileSync(path.join(__dirname, 'llps-workbench.js'), 'utf8');
assert.ok(wbSrc.includes('LlpsSliceRenderer.renderAll('), 'llps-workbench.js must delegate renderFourPanes to LlpsSliceRenderer.renderAll');
assert.ok(wbSrc.includes('LlpsSliceRenderer.renderCrispKymograph('), 'llps-workbench.js must delegate kymograph hover to LlpsSliceRenderer.renderCrispKymograph');

const renderer = require('./llps-slice-renderer.js');
assert.equal(typeof renderer.renderCrispKymograph, 'function');
const makeStubCanvas = () => {
  let draws = 0;
  const ctx = {
    canvas: null,
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '12px monospace', textBaseline: 'alphabetic', textAlign: 'left', globalAlpha: 1,
    save() {}, restore() {}, setLineDash() {}, translate() {}, rotate() {},
    measureText: s => ({ width: String(s || '').length * 8 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)) }),
    putImageData() { draws++; },
    clearRect() {},
    drawImage() { draws++; },
    fillRect() { draws++; },
    fillText() { draws++; },
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, quadraticCurveTo() {}, roundRect() {},
    fill() { draws++; }, stroke() { draws++; },
  };
  const c = { width: 512, height: 512, dataset: {}, getContext: () => { ctx.canvas = c; return ctx; }, getDraws: () => draws };
  return c;
};
globalThis.document = { createElement: makeStubCanvas };
const kStub = makeStubCanvas();
renderer.renderCrispKymograph(simWT, { kymo: kStub }, { cmap: 'viridis', hoverTimeSec: 120.5 });
assert.ok(kStub.getDraws() > 5, 'renderCrispKymograph with hoverTimeSec must draw hi-res kymograph + cyan time crosshair');

console.log(
  `All LLPS Workbench unit tests passed: ${E.SPECS.length} constructs, <1e-11 kBT FH binodal equilibrium, ` +
  'SciPy Python parity, HP1a 37C/500mM dissolution, 3D droplet slice, FRAP kymograph & N&B boundary variance.'
);
