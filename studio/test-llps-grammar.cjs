'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const studioDir = __dirname;
const rootDir = path.resolve(studioDir, '..');

// Load optional pre-bundled 10x data if present
const dataPath = path.join(studioDir, 'llps-grammar-data.js');
if (fs.existsSync(dataPath)) {
  globalThis.LLPS_GRAMMAR_DATA = require(dataPath);
}

const E = require('./llps-grammar-engine.js');

// 1. Sequence normalization & classification
{
  const norm = E.normalizeSequence('>test_header\n  masnd ytq 123\n', false);
  assert.equal(norm.sequence, 'MASNDYTQ');
  assert.equal(norm.length, 8);
  assert.equal(norm.valid, false);
  assert.deepEqual(norm.invalid_chars, ['1', '2', '3']);
  assert.throws(() => E.normalizeSequence('MASND123', true));

  assert.equal(E.classifyResidue('Y'), 'aromatic_sticker');
  assert.equal(E.classifyResidue('R'), 'cationic_sticker');
  assert.equal(E.classifyResidue('H'), 'cationic_sticker');
  assert.equal(E.classifyResidue('D'), 'anionic_residue');
  assert.equal(E.classifyResidue('Q'), 'polar_sticker');
  assert.equal(E.classifyResidue('G'), 'flexible_spacer');
  assert.equal(E.classifyResidue('V'), 'hydrophobic_spacer');
  assert.equal(E.AA_META.A.urry, 0.12, 'AA_META.A.urry must match Python/bundle 0.12');
}

// 2. Discrete vs pH-continuous charges
{
  const mLow = E.computeSequenceMetrics('HHHHGGGG', 5.0);
  const mPhys = E.computeSequenceMetrics('HHHHGGGG', 7.4);
  assert.ok(mLow.f_plus > 0.49, 'Histidine discrete charge at pH 5.0 must be +1');
  assert.equal(mPhys.f_plus, 0.0, 'Histidine discrete charge at pH 7.4 must be 0');
  assert.ok(mLow.ncpr_ph > 0.45 && mPhys.ncpr_ph < 0.03, 'Continuous Henderson-Hasselbalch charge must respond to pH');
}

// 3. Das & Pappu sv1 vs sv30 kappa & SCD
{
  const sv1 = 'EKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEK';
  const sv15 = 'EKEKEKEEKKKKEEEKKKEEEKKKEEEKKKEEEKKKEEEKKKEKEKEKEK';
  const sv30 = 'EEEEEEEEEEEEEEEEEEEEEEEEEKKKKKKKKKKKKKKKKKKKKKKKKK';

  const m1 = E.computeSequenceMetrics(sv1, 7.4);
  const m15 = E.computeSequenceMetrics(sv15, 7.4);
  const m30 = E.computeSequenceMetrics(sv30, 7.4);

  assert.ok(m1.kappa < 0.002, `sv1 kappa expected ~0.0009, got ${m1.kappa}`);
  assert.ok(Math.abs(m30.kappa - 1.0) < 1e-12, `sv30 kappa expected 1.0, got ${m30.kappa}`);
  assert.ok(m15.kappa > m1.kappa && m15.kappa < m30.kappa, 'Intermediate sv15 must lie between sv1 and sv30');
  assert.equal(m1.das_pappu_region, 'R3');
  assert.equal(m30.das_pappu_region, 'R3');
  assert.ok(m30.scd_ph < -20.0 && Math.abs(m1.scd_ph) < 1.0 && m30.scd_ph < m1.scd_ph * 10, 'Blocky sv30 must have strongly negative SCD vs sv1');
}

// 4. Wang 2018 c_sat ranking (Y->S and R->K) + aromatic clustering
{
  const fus = E.getConstructById('FUS_LCD_WT').sequence;
  const fusY2S = E.mutateSequence(fus, 'Y_TO_S');
  const fusClus = E.mutateSequence(fus, 'CLUSTER_AROM');

  const resWT = E.evaluateConstruct(fus, { tempC: 22, saltMM: 150 });
  const resY2S = E.evaluateConstruct(fusY2S, { tempC: 22, saltMM: 150 });
  const resClus = E.evaluateConstruct(fusClus, { tempC: 22, saltMM: 150 });

  assert.ok(resWT.driving.phase_separated, 'FUS LCD WT should phase separate under baseline conditions');
  assert.ok(!resY2S.driving.phase_separated || resY2S.driving.csat_uM > resWT.driving.csat_uM * 3, 'Y->S must strongly suppress LLPS');
  assert.ok(resClus.metrics.omega_arom > resWT.metrics.omega_arom + 0.25, 'Cluster Aromatics must increase Omega_arom');

  const ddx4 = E.getConstructById('DDX4_NTERM').sequence;
  const ddx4R2K = E.mutateSequence(ddx4, 'R_TO_K');
  const resDdxWT = E.evaluateConstruct(ddx4, { saltMM: 100 });
  const resDdxRK = E.evaluateConstruct(ddx4R2K, { saltMM: 100 });
  assert.ok(resDdxWT.driving.u_catpi > resDdxRK.driving.u_catpi * 2.0, 'R->K must reduce cation-pi driving potential >2x');
  assert.ok(resDdxRK.driving.csat_uM > resDdxWT.driving.csat_uM, 'R->K must raise saturation concentration c_sat');

  const tau2n4r = E.getConstructById('TAU_2N4R').sequence;
  const tauMtbr = E.getConstructById('TAU_MTBR').sequence;
  const resTau2n4r = E.evaluateConstruct(tau2n4r, { saltMM: 150, tempC: 22 });
  const resTauMtbr = E.evaluateConstruct(tauMtbr, { saltMM: 150, tempC: 22 });
  assert.ok(resTau2n4r.driving.phase_separated, 'TAU_2N4R must phase separate at baseline');
  assert.equal(resTau2n4r.driving.thermo_mode, 'UCST', 'TAU_2N4R must classify as UCST');
  assert.ok(Number.isFinite(resTau2n4r.driving.csat_uM), 'TAU_2N4R c_sat must be finite');
  assert.equal(resTauMtbr.driving.phase_separated, false, 'TAU_MTBR must be sub-critical without N-terminal complement');
  assert.equal(resTauMtbr.driving.csat_uM, Infinity, 'TAU_MTBR c_sat must be Infinity (sub-critical)');

  // Near-critical and deep-quench solveBinodal regressions (mu_residual < 1e-9)
  const nearCrit60 = E.solveBinodal(60.0, E.fhCritical(60.0).chi_c + 1e-6);
  assert.ok(nearCrit60 && nearCrit60.mu_residual < 1e-9, 'solveBinodal near chi_c+1e-6 (n_eff=60) mu_residual must be < 1e-9');
  const fusNearCrit = E.evaluateConstruct(fus, { tempC: 45.50776389683919 });
  assert.ok(fusNearCrit.driving.phase_separated && fusNearCrit.driving.mu_residual < 1e-9, 'FUS_LCD_WT at T=45.50776389683919 must solve binodal with mu_residual < 1e-9');
  const deep140 = E.solveBinodal(140.0, E.fhCritical(140.0).chi_c + 0.5);
  assert.ok(deep140 && deep140.phi_dil > 0 && deep140.phi_dil < 1e-14 && deep140.mu_residual < 1e-9, 'Deep quench n_eff=140 chi_c+0.5 must solve sub-1e-14 dilute arm with mu_residual < 1e-9');
  const deep60 = E.solveBinodal(60.0, E.fhCritical(60.0).chi_c + 1.5);
  assert.ok(deep60 && deep60.phi_dil > 0 && deep60.phi_dil < 1e-25 && deep60.mu_residual < 1e-9, 'Deep quench n_eff=60 chi_c+1.5 must solve sub-1e-25 dilute arm with mu_residual < 1e-9');

  // Cyclic Omega_arom biophysical separation regressions
  const mTau = E.computeSequenceMetrics(tau2n4r, 7.4);
  const mFus = E.computeSequenceMetrics(fus, 7.4);
  assert.ok(mTau.omega_arom < 0.35, `TAU_2N4R Omega_arom expected < 0.35, got ${mTau.omega_arom}`);
  assert.ok(mFus.omega_arom < 0.25, `FUS_LCD_WT Omega_arom expected < 0.25, got ${mFus.omega_arom}`);
  if (E.getBundle()) {
    const mTdp6fw = E.computeSequenceMetrics(E.getConstructById('TDP43_6FW_A').sequence, 7.4);
    const mA1Perf = E.computeSequenceMetrics(E.getConstructById('A1LCD_ARO_PERFECT').sequence, 7.4);
    const mA1Wt = E.computeSequenceMetrics(E.getConstructById('HNRNPA1_A1LCD_WT').sequence, 7.4);
    const mA1Patch = E.computeSequenceMetrics(E.getConstructById('A1LCD_ARO_PATCH').sequence, 7.4);
    const mFusPatch = E.computeSequenceMetrics(E.getConstructById('FUS_LCD_ARO_PATCH').sequence, 7.4);
    assert.equal(mTdp6fw.omega_arom, 0.0, 'TDP43_6FW_A (no aromatics) must have Omega_arom = 0');
    assert.ok(mA1Perf.omega_arom < mA1Wt.omega_arom && mA1Wt.omega_arom < 0.25, `Expected A1LCD_ARO_PERFECT (${mA1Perf.omega_arom}) < HNRNPA1_A1LCD_WT (${mA1Wt.omega_arom}) < 0.25`);
    assert.ok(mA1Patch.omega_arom > 0.80, `A1LCD_ARO_PATCH Omega_arom expected > 0.80, got ${mA1Patch.omega_arom}`);
    assert.ok(mFusPatch.omega_arom > 0.80, `FUS_LCD_ARO_PATCH Omega_arom expected > 0.80, got ${mFusPatch.omega_arom}`);
  }
}

// 5. Hydration UCST/LCST & Reentrant RNA coacervation
{
  const ddx4 = E.getConstructById('DDX4_NTERM').sequence;
  const mDdx = E.computeSequenceMetrics(ddx4, 7.4);
  const dLowRna = E.computeDrivingForces(mDdx, { rnaRatio: mDdx.length ? E.computeDrivingForces(mDdx).r_star_rna : 1.0 });
  const dExcessRna = E.computeDrivingForces(mDdx, { rnaRatio: dLowRna.r_star_rna * 5.0 });
  assert.ok(dLowRna.dchi_rna > 0.0, 'Stoichiometric RNA must promote coacervation');
  assert.ok(dExcessRna.dchi_rna < dLowRna.dchi_rna, 'Excess RNA must drive reentrant dissolution');
  assert.equal(dExcessRna.rna_regime, 'Charge-Inversion Dissolution (RNA Excess)');

  const elastinLike = 'VPGVGVPGVGVPGVGVPGVGVPGVGVPGVGVPGVGVPGVGVPGVGVPGVG';
  const dLcst = E.computeDrivingForces(E.computeSequenceMetrics(elastinLike, 7.4), { tempC: 42 });
  assert.equal(dLcst.thermo_mode, 'LCST', 'Pro/Val/Gly hydrophobic repeat must classify as LCST');
  assert.ok(dLcst.dH_demix_kJ > 0 && dLcst.minus_TdS_H2O_kJ < 0, 'LCST must show endothermic dH > 0 offset by -TdS_H2O < 0');
}

// 6. Feric et al. (2016) multiphase core-shell layering
{
  const fib1 = E.getConstructById('FIB1_WT').sequence;
  const npm1 = E.getConstructById('NPM1_WT').sequence;
  const lay = E.solvePhaseLayering(fib1, npm1, { saltMM: 150, tempC: 22 });
  assert.ok(lay.gamma_AC_uN_m > 0 && lay.gamma_BC_uN_m > 0 && lay.gamma_AB_uN_m > 0);
  assert.ok(Math.abs((lay.S_A + lay.S_B + lay.S_C) + (lay.gamma_AB_uN_m + lay.gamma_AC_uN_m + lay.gamma_BC_uN_m)) < 1e-12);
  assert.equal(lay.topology, 'Concentric Core-Shell (A core inside B shell)', 'FIB1_WT + NPM1_WT must form Concentric Core-Shell');
  assert.ok(lay.S_B > 0, `FIB1_WT + NPM1_WT must yield S_B > 0, got ${lay.S_B}`);
}

// 7. 3-state [L, G, F] aging & disaggregase rescue ODE
{
  const fus = E.getConstructById('FUS_LCD_WT').sequence;
  const mFus = E.computeSequenceMetrics(fus, 7.4);
  const dFus = E.computeDrivingForces(mFus, { saltMM: 150 });
  const odeNone = E.simulateAgingODE(mFus, dFus, { chaperone: 'none', mutationTag: 'G156E' });
  const ode104 = E.simulateAgingODE(mFus, dFus, { chaperone: 'hsp70_hsp104', atpMm: 4.0, mutationTag: 'G156E' });
  const odeKap = E.simulateAgingODE(mFus, dFus, { chaperone: 'kapbeta2', mutationTag: 'G156E' });

  for (const pt of [...odeNone.trajectory, ...ode104.trajectory]) {
    assert.ok(Math.abs(pt.L + pt.G + pt.F - 1.0) < 1e-11, 'ODE mass conservation failed');
  }
  assert.ok(ode104.final_state.L > odeNone.final_state.L + 0.3, 'Hsp104 32 pN must strongly rescue liquid fraction');
  assert.ok(ode104.final_state.F < odeNone.final_state.F * 0.4, 'Hsp104 32 pN must suppress fibrillar arrest');
  assert.ok(odeKap.final_state.L > odeNone.final_state.L + 0.15, 'Kapbeta2 must rescue FUS aging');
  assert.ok(odeKap.final_state.F < odeNone.final_state.F - 0.35, 'Kapbeta2 must reduce FUS fibrillar fraction');

  const fusNls = fus + 'RGEHRQDRRERPY';
  const mFusNls = E.computeSequenceMetrics(fusNls, 7.4);
  assert.ok(mFusNls.motifs.py_nls_count >= 1, 'PY-NLS motif must be detected');
  const odeKapNls = E.simulateAgingODE(mFusNls, E.computeDrivingForces(mFusNls, { saltMM: 150 }), { chaperone: 'kapbeta2', mutationTag: 'G156E' });
  assert.ok(odeKapNls.final_state.L > odeKap.final_state.L, 'PY-NLS motif must boost Kapbeta2 rescue');

  const odeRosNone = E.simulateAgingODE(mFus, dFus, { chaperone: 'none', atpMm: 0.2, rosLoad: 0.9 });
  const odeRosPolyp = E.simulateAgingODE(mFus, dFus, { chaperone: 'polyp', atpMm: 0.2, rosLoad: 0.9 });
  assert.ok(odeRosPolyp.final_state.F < odeRosNone.final_state.F, 'ATP-independent polyP must protect under oxidative stress');
}

// 7b. Edge-case sequences, extreme conditions, self-layering, and modulator chi_shift regressions
{
  // Homopolymers
  const mGly = E.computeSequenceMetrics('GGGGGGGGGG', 7.4);
  const mTyr = E.computeSequenceMetrics('YYYYYYYYYY', 7.4);
  const mArg = E.computeSequenceMetrics('RRRRRRRRRR', 7.4);
  for (const m of [mGly, mTyr, mArg]) {
    assert.ok(!Object.is(m.ncpr_ph, -0) && !Object.is(m.scd_ph, -0) && !Object.is(m.kappa, -0) && !Object.is(m.omega_arom, -0), 'Must normalize -0.0 to +0.0');
  }
  assert.equal(mGly.kappa, 0.0);
  assert.equal(mGly.omega_arom, 0.0);
  assert.equal(mGly.das_pappu_region, 'R1');
  assert.equal(mTyr.omega_arom, 0.0, 'All-aromatic homopolymer must have Omega_arom = 0');
  assert.equal(mArg.das_pappu_region, 'R5');
  assert.equal(mArg.kappa, 0.0, 'Purely cationic homopolymer must have kappa = 0');
  for (const seq of ['GGGGGGGGGG', 'YYYYYYYYYY', 'RRRRRRRRRR']) {
    const r = E.evaluateConstruct(seq, { tempC: 22, saltMM: 150 });
    assert.ok(Number.isFinite(r.driving.chi_eff) && Number.isFinite(r.driving.dG_demix_kJ));
    assert.ok(Math.abs(r.aging.final_state.mass_sum - 1.0) < 1e-11);
  }

  // Short < 6 aa peptides
  for (const pep of ['Y', 'YR', 'EKEK']) {
    const mp = E.computeSequenceMetrics(pep, 7.4);
    assert.equal(mp.length, pep.length);
    assert.equal(mp.kappa, 0.0, 'Peptide < 5 aa must have kappa = 0');
    assert.equal(mp.omega_arom, 0.0, 'Peptide < 5 aa must have omega_arom = 0');
    assert.ok(!Object.is(mp.ncpr_ph, -0) && !Object.is(mp.scd_ph, -0));
    const rp = E.evaluateConstruct(pep, { tempC: 22, saltMM: 150 });
    assert.ok(Number.isFinite(rp.driving.chi_eff) && Number.isFinite(rp.driving.dG_demix_kJ));
    assert.ok(Math.abs(rp.aging.final_state.mass_sum - 1.0) < 1e-11);
  }

  // Extreme pH (2.0 vs 11.5) & extreme salt (0 vs 1000 mM)
  const testSeq = 'DDKKEERHYYGG';
  const mPh2 = E.computeSequenceMetrics(testSeq, 2.0);
  const mPh115 = E.computeSequenceMetrics(testSeq, 11.5);
  assert.ok(mPh2.ncpr_ph > 0.25 && mPh115.ncpr_ph < -0.15, 'Extreme pH must flip continuous net charge');
  const rSalt0 = E.evaluateConstruct(testSeq, { ph: 2.0, saltMM: 0 });
  const rSalt1000 = E.evaluateConstruct(testSeq, { ph: 11.5, saltMM: 1000 });
  assert.ok(rSalt0.driving.f_scr === 1.0 && rSalt1000.driving.f_scr < 0.02);
  assert.ok(Number.isFinite(rSalt0.driving.chi_eff) && Number.isFinite(rSalt1000.driving.chi_eff));

  // Self-vs-self solvePhaseLayering
  const fus = E.getConstructById('FUS_LCD_WT').sequence;
  const selfLay = E.solvePhaseLayering(fus, fus, { saltMM: 150, tempC: 22 });
  assert.equal(selfLay.gamma_AB_uN_m, 0.0, 'Self-vs-self gamma_AB must be exactly 0');
  assert.equal(selfLay.topology, 'Homogeneous Co-Mixed Condensate', 'Self-vs-self must classify as Homogeneous Co-Mixed Condensate');

  // Modulator chi_shift wiring (lipoamide)
  const resBase = E.evaluateConstruct(fus, { tempC: 22, saltMM: 150, modulator: 'none' });
  const resLip = E.evaluateConstruct(fus, { tempC: 22, saltMM: 150, modulator: 'lipoamide' });
  const resProtLip = E.evaluateConstruct(fus, { tempC: 22, saltMM: 150, proteostasis: 'lipoamide' });
  assert.ok(resLip.driving.chi_eff < resBase.driving.chi_eff - 0.007, 'lipoamide must lower chi_eff by chi_shift (-0.008)');
  assert.ok(resLip.driving.csat_uM > resBase.driving.csat_uM, 'lipoamide chi_shift must raise c_sat');
  assert.ok(Math.abs(resLip.driving.chi_eff - resProtLip.driving.chi_eff) < 1e-12, 'proteostasis:lipoamide must match modulator:lipoamide');
  assert.ok(resLip.aging.final_state.F < resBase.aging.final_state.F, 'lipoamide must reduce fibrillar aging');
}

// 8. Cross-language JS <-> Python parity check (condensates/sequence_grammar.py)
{
  const pySpec = path.join(rootDir, 'condensates', 'sequence_grammar.py');
  if (fs.existsSync(pySpec)) {
    const pyCandidates = [
      path.resolve(rootDir, '..', 'bio-ase-venv', 'Scripts', 'python.exe'),
      'python3',
      'python',
    ];
    let pyExe = null;
    for (const c of pyCandidates) {
      const probe = spawnSync(c, ['-c', 'import scipy; print(1)'], { encoding: 'utf8' });
      if (probe.status === 0 && probe.stdout.trim() === '1') {
        pyExe = c;
        break;
      }
    }
    if (pyExe) {
      const sFus = E.getConstructById('FUS_LCD_WT').sequence;
      const sTau = E.getConstructById('TAU_2N4R').sequence;
      const sMtbr = E.getConstructById('TAU_MTBR').sequence;
      const sFib1 = E.getConstructById('FIB1_WT').sequence;
      const sNpm1 = E.getConstructById('NPM1_WT').sequence;
      const pyScript = [
        'import json, math, sys',
        `sys.path.insert(0, ${JSON.stringify(rootDir)})`,
        'from condensates import sequence_grammar as sg',
        `s1 = ${JSON.stringify(sFus)}`,
        `s2 = ${JSON.stringify(sTau)}`,
        `s3 = ${JSON.stringify(sMtbr)}`,
        `sf = ${JSON.stringify(sFib1)}`,
        `sn = ${JSON.stringify(sNpm1)}`,
        'def clean(o):',
        '  if isinstance(o, float) and math.isinf(o): return "INF"',
        '  if isinstance(o, dict): return {k: clean(v) for k, v in o.items()}',
        '  if isinstance(o, list): return [clean(v) for v in o]',
        '  return o',
        'print(json.dumps(clean({',
        '  "fus": sg.evaluate_construct(s1, rna_ratio=0.2, temp_C=22.0, salt_mM=150.0, chaperone="hsp70_hsp110", atp_mM=2.0),',
        '  "tau": sg.evaluate_construct(s2, ph=6.5, salt_mM=120.0, mutation_tag="P301L"),',
        '  "mtbr": sg.evaluate_construct(s3, salt_mM=150.0, temp_C=22.0),',
        '  "layer": sg.solve_phase_layering(s1, s2, salt_mM=150.0, rna_ratio=0.2, temp_C=22.0),',
        '  "nuc": sg.solve_phase_layering(sf, sn, salt_mM=150.0, temp_C=22.0),',
        '  "prof_fus": sg.compute_residue_llps_profile(s1, ph=7.4, salt_mM=150.0, window=5),',
        '  "mech_fus": sg.simulate_llps_mechanism(s1, sn, salt_mM=150.0, rna_ratio=0.2, temp_C=22.0, c0_uM=10.0),',
        '})))',
      ].join('\n');
      const pyRun = spawnSync(pyExe, ['-c', pyScript], { encoding: 'utf8' });
      assert.equal(pyRun.status, 0, `Python parity probe failed: ${pyRun.stderr}`);
      const py = JSON.parse(pyRun.stdout);

      const jsFus = E.evaluateConstruct(sFus, { rnaRatio: 0.2, tempC: 22.0, saltMM: 150.0, chaperone: 'hsp70_hsp110', atpMm: 2.0 });
      const jsTau = E.evaluateConstruct(sTau, { ph: 6.5, saltMM: 120.0, mutationTag: 'P301L' });
      const jsMtbr = E.evaluateConstruct(sMtbr, { saltMM: 150.0, tempC: 22.0 });
      const jsLay = E.solvePhaseLayering(sFus, sTau, { saltMM: 150.0, rnaRatio: 0.2, tempC: 22.0 });
      const jsNuc = E.solvePhaseLayering(sFib1, sNpm1, { saltMM: 150.0, tempC: 22.0 });

      for (const key of ['kappa', 'omega_arom', 'scd_ph', 'ncpr_ph', 'fcr', 'd_uversky']) {
        assert.ok(Math.abs(jsFus.metrics[key] - py.fus.metrics[key]) < 1e-9, `FUS metrics.${key} parity drift`);
        assert.ok(Math.abs(jsTau.metrics[key] - py.tau.metrics[key]) < 1e-9, `TAU metrics.${key} parity drift`);
        assert.ok(Math.abs(jsMtbr.metrics[key] - py.mtbr.metrics[key]) < 1e-9, `TAU_MTBR metrics.${key} parity drift`);
      }
      assert.equal(jsFus.driving.thermo_mode, py.fus.driving.thermo_mode, 'FUS thermo_mode parity drift');
      assert.equal(jsTau.driving.thermo_mode, py.tau.driving.thermo_mode, 'TAU thermo_mode parity drift');
      assert.equal(jsMtbr.driving.thermo_mode, py.mtbr.driving.thermo_mode, 'TAU_MTBR thermo_mode parity drift');
      assert.equal(jsMtbr.driving.phase_separated, py.mtbr.driving.phase_separated, 'TAU_MTBR phase_separated parity drift');
      assert.equal(py.mtbr.driving.csat_uM, 'INF', 'Python TAU_MTBR csat_uM must be INF');

      assert.ok(Math.abs(jsFus.driving.csat_uM - py.fus.driving.csat_uM) < 1e-4, 'FUS csat_uM parity drift');
      assert.ok(Math.abs(jsTau.driving.csat_uM - py.tau.driving.csat_uM) < 1e-4, 'TAU csat_uM parity drift');
      assert.ok(Math.abs(jsFus.driving.dG_demix_kJ - py.fus.driving.dG_demix_kJ) < 1e-4, 'FUS dG_demix_kJ parity drift');
      assert.ok(Math.abs(jsTau.driving.dG_demix_kJ - py.tau.driving.dG_demix_kJ) < 1e-4, 'TAU dG_demix_kJ parity drift');
      assert.ok(Math.abs(jsMtbr.driving.dG_demix_kJ - py.mtbr.driving.dG_demix_kJ) < 1e-4, 'TAU_MTBR dG_demix_kJ parity drift');

      for (const comp of ['L', 'G', 'F']) {
        assert.ok(Math.abs(jsFus.aging.final_state[comp] - py.fus.aging.final_state[comp]) < 1e-4, `FUS ODE ${comp}(48h) parity drift`);
      }
      const jsProfFus = E.computeResidueLlpsProfile(sFus, { ph: 7.4, saltMM: 150.0, window: 5 });
      const jsMechFus = E.simulateLlpsMechanism(sFus, { rawSeqB: sNpm1, saltMM: 150.0, rnaRatio: 0.2, tempC: 22.0, c0UM: 10.0 });
      assert.equal(jsProfFus.length, py.prof_fus.length);
      assert.ok(Math.abs(jsProfFus.sticker_valence - py.prof_fus.sticker_valence) < 1e-4, 'FUS sticker_valence parity drift');
      assert.ok(Math.abs(jsProfFus.percolation_pc - py.prof_fus.percolation_pc) < 1e-5, 'FUS percolation_pc parity drift');
      assert.ok(Math.abs(jsProfFus.mean_sticker_density - py.prof_fus.mean_sticker_density) < 1e-4, 'FUS mean_sticker_density parity drift');
      for (let i = 0; i < jsProfFus.length; i += 17) {
        assert.ok(Math.abs(jsProfFus.local_sticker_density[i] - py.prof_fus.local_sticker_density[i]) < 1e-4, `Sticker density parity drift at ${i}`);
        assert.ok(Math.abs(jsProfFus.lspt_nucleation_risk[i] - py.prof_fus.lspt_nucleation_risk[i]) < 1e-4, `LSPT risk parity drift at ${i}`);
      }
      assert.equal(jsMechFus.stages.length, 5);
      assert.equal(jsMechFus.percolated, py.mech_fus.percolated);
      assert.ok(Math.abs(jsMechFus.p_bond - py.mech_fus.p_bond) < 1e-4, 'p_bond parity drift');
      assert.ok(Math.abs(jsMechFus.water_shell_pct - py.mech_fus.water_shell_pct) < 1e-4, 'water_shell_pct parity drift');

      for (const [label, jsL, pyL] of [['FUS+TAU', jsLay, py.layer], ['FIB1+NPM1', jsNuc, py.nuc]]) {
        assert.equal(jsL.topology, pyL.topology, `${label} topology parity drift`);
        for (const k of ['gamma_AC_uN_m', 'gamma_BC_uN_m', 'gamma_AB_uN_m', 'S_A', 'S_B', 'S_C', 'client_kp']) {
          assert.ok(Math.abs(jsL[k] - pyL[k]) < 1e-4, `${label} ${k} parity drift`);
        }
      }
    }
  }
}

// 9. Static HTML compliance + DOM boot + offline fetch fallback test
{
  const html = fs.readFileSync(path.join(studioDir, 'llps-grammar.html'), 'utf8');
  assert.ok(!html.includes('Assay Evidence Lab'), 'llps-grammar.html must not contain legacy Assay Evidence Lab string');
  assert.ok(!/<img\b/i.test(html), 'llps-grammar.html must use programmatic SVG/Canvas plates, not <img> tags');

  const elementsById = new Map();
  const makeEl = tag => {
    const attrs = new Map();
    const listeners = new Map();
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      id: '',
      className: '',
      textContent: '',
      value: '',
      hidden: false,
      style: {},
      dataset: {},
      children: [],
      options: [],
      width: 540,
      height: 330,
      _draws: 0,
      classList: {
        _set: new Set(),
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); },
        toggle(c, f) { if (f === undefined) { if (this._set.has(c)) this._set.delete(c); else this._set.add(c); } else if (f) this._set.add(c); else this._set.delete(c); },
        contains(c) { return this._set.has(c); },
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === 'id') { this.id = String(v); elementsById.set(this.id, this); }
        if (k === 'hidden') this.hidden = true;
      },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      removeAttribute(k) { attrs.delete(k); if (k === 'hidden') this.hidden = false; },
      appendChild(c) {
        if (c && c._fragChildren) {
          c._fragChildren.forEach(fc => this.appendChild(fc));
          return c;
        }
        this.children.push(c);
        if (this.tagName === 'SELECT' && c && (c.tagName === 'OPTION' || c.tagName === 'OPTGROUP')) {
          if (c.tagName === 'OPTGROUP') c.children.forEach(o => this.options.push(o));
          else this.options.push(c);
        }
        return c;
      },
      append(...nodes) { nodes.forEach(n => { if (typeof n !== 'string') this.appendChild(n); }); },
      replaceChildren(...nodes) { this.children = []; this.options = []; nodes.forEach(n => this.appendChild(n)); },
      addEventListener(ev, fn) { if (!listeners.has(ev)) listeners.set(ev, []); listeners.get(ev).push(fn); },
      dispatchEvent(ev) {
        const list = listeners.get(ev.type) || [];
        list.forEach(fn => fn({ target: this, ...ev }));
        if (ev.type === 'click' && typeof this.onclick === 'function') this.onclick({ target: this });
      },
      click() { this.dispatchEvent({ type: 'click' }); if (this !== bodyEl && audienceBtns.includes(this)) bodyEl.dispatchEvent({ type: 'click' }); },
      querySelectorAll() { return []; },
      _drawColors: new Set(),
      getContext() {
        let curFill = '#000000';
        let curStroke = '#000000';
        return {
          clearRect() {},
          fillRect() { el._draws++; if (typeof curFill === 'string') el._drawColors.add(curFill); },
          beginPath() {}, arc() {},
          fill() { el._draws++; if (typeof curFill === 'string') el._drawColors.add(curFill); },
          stroke() { el._draws++; if (typeof curStroke === 'string') el._drawColors.add(curStroke); },
          moveTo() {}, lineTo() {}, fillText() {},
          createRadialGradient() { return { addColorStop() {} }; },
          set fillStyle(v) { curFill = v; }, set strokeStyle(v) { curStroke = v; },
          set lineWidth(_) {}, set globalAlpha(_) {}, set font(_) {}, set textAlign(_) {},
        };
      },
    };
    return el;
  };

  const audienceBtns = [];
  for (const m of html.matchAll(/<([a-z0-9]+)\b([^>]*)>/gi)) {
    const tag = m[1];
    const attrStr = m[2];
    const el = makeEl(tag);
    const idMatch = attrStr.match(/\bid="([^"]+)"/);
    if (idMatch) el.setAttribute('id', idMatch[1]);
    if (/\bhidden\b/.test(attrStr)) el.hidden = true;
    const valMatch = attrStr.match(/\bvalue="([^"]*)"/);
    if (valMatch) el.value = valMatch[1];
    const audMatch = attrStr.match(/\bdata-audience="([^"]+)"/);
    if (audMatch) {
      el.dataset.audience = audMatch[1];
      audienceBtns.push(el);
    }
  }

  const bodyEl = makeEl('body');
  bodyEl.dataset.audience = 'student';
  let consoleErrors = 0;
  const ctx = {
    console: { log() {}, warn() {}, error() { consoleErrors++; } },
    Math, Number, String, Array, Object, Set, Map, JSON, RegExp, URLSearchParams,
    setTimeout, clearTimeout,
    AbortController: class { abort() {} },
    fetch: async () => { throw new Error('Simulated offline environment'); },
    localStorage: { _m: new Map(), getItem(k) { return this._m.get(k) || null; }, setItem(k, v) { this._m.set(k, String(v)); }, removeItem(k) { this._m.delete(k); } },
    document: {
      readyState: 'complete',
      body: bodyEl,
      createElement: tag => makeEl(tag),
      createElementNS: (_ns, tag) => makeEl(tag),
      createDocumentFragment: () => ({ _fragChildren: [], appendChild(c) { this._fragChildren.push(c); } }),
      getElementById: id => elementsById.get(id) || null,
      querySelectorAll: sel => (sel === 'button[data-audience]' ? audienceBtns : (sel === '[data-audience]' ? [bodyEl, ...audienceBtns] : [])),
      querySelector: () => null,
      addEventListener() {},
    },
    window: null,
    globalThis: null,
    LLPS_GRAMMAR_DATA: globalThis.LLPS_GRAMMAR_DATA || undefined,
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(studioDir, 'evidence-records.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(studioDir, 'studio-ui.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(studioDir, 'llps-grammar-engine.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(studioDir, 'llps-grammar-workbench.js'), 'utf8'), ctx);

  // Verify synchronous hydration
  assert.ok(!elementsById.get('kpi-csat').textContent.includes('—'), 'KPI c_sat must hydrate synchronously');
  assert.ok(elementsById.get('left-svg').children.length >= 4, '#left-svg must render crisp SVG elements');
  assert.equal(elementsById.get('layering-canvas').hidden, false, '#layering-canvas must be visible on boot');
  assert.equal(elementsById.get('ode-canvas').hidden, true, '#ode-canvas must be hidden when inactive');
  assert.ok(elementsById.get('layering-canvas')._draws > 0, '#layering-canvas must draw synchronously on boot');
  assert.ok(elementsById.get('layering-canvas')._drawColors.size >= 3, '#layering-canvas must draw >= 3 distinct colors');
  assert.ok(elementsById.get('mechanism-canvas')._draws > 0, '#mechanism-canvas must draw synchronously on boot');
  assert.ok(elementsById.get('mechanism-canvas')._drawColors.size >= 3, '#mechanism-canvas must draw >= 3 distinct colors');
  assert.ok(elementsById.get('residue-profile-svg').children.length >= 4, '#residue-profile-svg must render sticker & charge tracks');
  assert.ok(elementsById.get('sticker-patches-row').children.length >= 1, '#sticker-patches-row must render detected sticker blocks');
  assert.ok(elementsById.get('construct-links').children.some(a => String(a.href || '').includes('alphagenome/atlas')), 'FUS_LCD_WT must include clickable AlphaGenome Atlas link');

  // Verify audience depth toggle (Explorer / Student / Researcher) updates callouts cleanly
  assert.equal(audienceBtns.length, 3, 'Expected 3 audience toggle buttons');
  const audSnapshots = {};
  for (const btn of audienceBtns) {
    btn.click();
    assert.equal(btn.getAttribute('aria-pressed'), 'true', `Clicked audience button ${btn.dataset.audience} must remain aria-pressed=true after bubbling`);
    for (const sib of audienceBtns) {
      if (sib !== btn) assert.equal(sib.getAttribute('aria-pressed'), 'false', `Sibling audience button ${sib.dataset.audience} must be aria-pressed=false`);
    }
    assert.equal(bodyEl.getAttribute('aria-pressed'), null, 'document.body must never receive aria-pressed from audience click');
    const leftTxt = elementsById.get('left-explain').textContent;
    const rightTxt = elementsById.get('right-stage-metrics').textContent;
    const provTxt = elementsById.get('construct-question').textContent;
    assert.ok(leftTxt.length > 20 && rightTxt.length > 20 && provTxt.length > 20, 'Audience callouts must be non-empty');
    for (const txt of [leftTxt, rightTxt, provTxt]) {
      assert.ok(!txt.includes('—') && !txt.includes('Initializing'), 'Audience callouts must not contain placeholders');
    }
    audSnapshots[btn.dataset.audience] = { leftTxt, rightTxt, provTxt };
  }
  assert.notEqual(audSnapshots.explorer.leftTxt, audSnapshots.student.leftTxt, 'Explorer and Student #left-explain must differ');
  assert.notEqual(audSnapshots.student.leftTxt, audSnapshots.researcher.leftTxt, 'Student and Researcher #left-explain must differ');
  assert.notEqual(audSnapshots.explorer.rightTxt, audSnapshots.researcher.rightTxt, 'Explorer and Researcher #right-stage-metrics must differ');
  assert.notEqual(audSnapshots.explorer.provTxt, audSnapshots.researcher.provTxt, 'Explorer and Researcher #construct-question must differ');

  // Verify corpus explorer handles all 5 kinds gracefully and renders SVG plates with zero <img>
  const corpusKind = elementsById.get('corpus-kind');
  const corpusList = elementsById.get('corpus-list');
  for (const k of ['docs', 'figures', 'motifs', 'modulators', 'measurements']) {
    corpusKind.value = k;
    corpusKind.dispatchEvent({ type: 'change' });
    assert.ok(corpusList.children.length > 0, `Corpus explorer '${k}' must render non-empty cards`);
    if (k === 'figures') {
      const platesHtml = corpusList.children.map(c => c.innerHTML || '').join('\n');
      assert.ok(platesHtml.includes('<svg') && !/<img\b/i.test(platesHtml), 'Corpus figures must render SVG plates with zero <img>');
    }
  }

  // Verify offline fetch fallback triggers cleanly with 0 console.error
  Promise.all([
    elementsById.get('btn-fetch-uniprot').click(),
    elementsById.get('btn-fetch-pdb').click(),
    elementsById.get('btn-fetch-chembl').click(),
  ]).then(() => {
    setTimeout(() => {
      assert.equal(consoleErrors, 0, 'Offline fallback must never call console.error');
      assert.ok(elementsById.get('live-lookup-status').textContent.includes('Offline'), 'Offline status fallback text missing');
      console.log('All LLPS Grammar JS engine, Python parity, DOM hydration & offline fallback tests PASSED.');
    }, 30);
  });
}
