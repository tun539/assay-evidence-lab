'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const studioDir = __dirname;
const engine = require('./condensates-engine.js');

// 1. Mobile fraction boundary identity check: Fpre=1, F0=0.2, Finf=0.8 => M=0.75
const mId = engine.computeMobileFraction(1.0, 0.2, 0.8);
assert.equal(mId.valid, true);
assert.ok(Math.abs(mId.M - 0.75) < 1e-12, 'Expected exact M = 0.75');

// Unphysical plateau check (>1.05 or <0 flagged)
assert.equal(engine.computeMobileFraction(1.0, 0.2, 1.15).valid, false);

// 2. Kanaan 2020 primary data & catalog schema checks
const ctx = vm.createContext({ window: {}, globalThis: {} });
vm.runInContext(fs.readFileSync(path.join(studioDir, 'condensates-catalog.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(studioDir, 'condensates-primary-data.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(studioDir, 'condensates-dft-data.js'), 'utf8'), ctx);

const cat = ctx.CONDENSATES_CATALOG;
assert.equal(cat.total_review_references, 155, 'Must catalog all 155 Xue et al. 2025 references');
assert.equal(cat.unique_id_check, true);
assert.equal(cat.extended_primary_references_count, 28, 'Must include 28 extended anchors');
assert.equal(cat.figure_audits.length, 7);
assert.equal(cat.techniques_matrix.length, 16);

const prim = ctx.CONDENSATES_PRIMARY_DATA;
assert.equal(prim.kanaan_2020.cell_traceability.row_10_t_s, 93.367);
assert.ok(Math.abs(prim.kanaan_2020.cell_traceability.row_10_frap_norm - 0.640708205) < 1e-9);
assert.equal(prim.kanaan_2020.droplet_concentration_fig2c.n_droplets, 50);
assert.ok(Math.abs(prim.kanaan_2020.droplet_concentration_fig2c.mean_conc_uM - 210.7322) < 1e-3);
assert.equal(prim.pdb_8awt.pdb_id, '8AWT');
assert.equal(prim.pdb_8awt.total_ca_atoms, 260);

const dft = ctx.CONDENSATES_DFT_DATA;
assert.ok(Math.abs(dft.monomer_h2o.grid_level_4.becke_quadrature_electrons - 10.0) < 1e-4);
assert.ok(dft.iso_voxels_angstrom_and_n.length > 50);

// 3. CSV export / re-import lossless round-trip parity
const rawSeries = prim.kanaan_2020.raw_fig2b_series;
const csvOut = engine.formatFrapCsv(rawSeries);
const parsed = engine.parseFrapCsvText(csvOut);
assert.equal(parsed.length, rawSeries.length);
for (let i = 0; i < rawSeries.length; i++) {
  assert.ok(Math.abs(parsed[i].t - rawSeries[i].time_s) < 1e-3);
  assert.ok(Math.abs(parsed[i].f - rawSeries[i].normalized_frap) < 1e-6);
}

// 4. Brownian 4,096-walker 4*SE gate & Cahn-Hilliard Lyapunov conservation
for (const d of [1, 2, 3]) {
  const b = engine.simulateBrownian3D({ nWalkers: 4096, d, diffCoeff: 0.5, dt: 0.02, nSteps: 50, seed: 202511 });
  assert.equal(b.within4Se, true, `Browser Brownian 4096 d=${d} failed 4*SE gate`);
}
const fh = engine.floryHugginsCurve(1.25, 20.0, 0.24);
assert.equal(fh.twoPhase, true);
assert.ok(fh.binodal && fh.binodal[0] < 0.24 && fh.binodal[1] > 0.24);
const ch = engine.simulateCahnHilliard2D({ nx: 28, chi: 1.25, phiBar: 0.24, nSteps: 42 });
assert.equal(ch.energyDecayed, true);
assert.ok(ch.massDrift < 1e-5);

// 5. Phasor chord & Maxwell omega*tau_M=1 crossover
const ph = engine.evaluatePhasorMix(0.45);
assert.ok(Math.abs(ph.gMix - (0.45 * ph.gA + 0.55 * ph.gB)) < 1e-12);
const mw = engine.evaluateMaxwellRheology(180.0, 2.4);
assert.ok(Math.abs(mw.omegaCross - 1.0 / 2.4) < 1e-12);

console.log('Verified CondensatesEngine (Kanaan 2020, 155+28 refs, Brownian 4096 4*SE, Cahn-Hilliard, PDB 8AWT, PySCF DFT, Phasor/Maxwell).');
