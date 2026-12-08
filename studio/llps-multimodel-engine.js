/* Multi-model biophysical amino-acid LLPS, core-shell layering & CellGemma coupling engine (1:1 parity with condensates/llps_multimodel.py). */
(function (root) {
  'use strict';

  var SG = (typeof window !== 'undefined' && window.LlpsGrammarEngine) ||
    (typeof globalThis !== 'undefined' && globalThis.LlpsGrammarEngine) ||
    (typeof require === 'function' ? require('./llps-grammar-engine.js') : null);

  var AA_EXTENDED_SCALES = {
    A: { n_h2o_shell: 3.4, desolv_tdS_kJ: 0.65, urry_Tt_C: 45.0, larks: 0.24, zipper: 0.62, cat_pi_w: 0.00, hocl_logk: 0.8, hsp70_aff: 0.25, acdan: 0.18 },
    C: { n_h2o_shell: 4.0, desolv_tdS_kJ: 1.15, urry_Tt_C: 20.0, larks: 0.28, zipper: 0.56, cat_pi_w: 0.00, hocl_logk: 7.8, hsp70_aff: 0.35, acdan: 0.30 },
    D: { n_h2o_shell: 8.0, desolv_tdS_kJ: -0.62, urry_Tt_C: 120.0, larks: 0.38, zipper: 0.12, cat_pi_w: 0.00, hocl_logk: 0.6, hsp70_aff: -0.68, acdan: 0.82 },
    E: { n_h2o_shell: 8.4, desolv_tdS_kJ: -0.58, urry_Tt_C: 130.0, larks: 0.22, zipper: 0.09, cat_pi_w: 0.00, hocl_logk: 0.6, hsp70_aff: -0.74, acdan: 0.84 },
    F: { n_h2o_shell: 4.2, desolv_tdS_kJ: 1.95, urry_Tt_C: -30.0, larks: 0.60, zipper: 0.82, cat_pi_w: 0.68, hocl_logk: 2.1, hsp70_aff: 0.86, acdan: 0.14 },
    G: { n_h2o_shell: 2.6, desolv_tdS_kJ: -0.05, urry_Tt_C: 55.0, larks: 0.78, zipper: 0.42, cat_pi_w: 0.00, hocl_logk: 0.7, hsp70_aff: 0.05, acdan: 0.35 },
    H: { n_h2o_shell: 6.4, desolv_tdS_kJ: 0.35, urry_Tt_C: 70.0, larks: 0.36, zipper: 0.38, cat_pi_w: 0.22, hocl_logk: 4.5, hsp70_aff: 0.15, acdan: 0.60 },
    I: { n_h2o_shell: 3.8, desolv_tdS_kJ: 1.80, urry_Tt_C: 10.0, larks: 0.18, zipper: 0.96, cat_pi_w: 0.00, hocl_logk: 0.5, hsp70_aff: 0.95, acdan: 0.10 },
    K: { n_h2o_shell: 7.8, desolv_tdS_kJ: -0.30, urry_Tt_C: 120.0, larks: 0.14, zipper: 0.14, cat_pi_w: 0.25, hocl_logk: 3.7, hsp70_aff: 0.30, acdan: 0.80 },
    L: { n_h2o_shell: 3.7, desolv_tdS_kJ: 1.72, urry_Tt_C: 15.0, larks: 0.20, zipper: 0.86, cat_pi_w: 0.00, hocl_logk: 0.5, hsp70_aff: 1.00, acdan: 0.12 },
    M: { n_h2o_shell: 4.1, desolv_tdS_kJ: 1.28, urry_Tt_C: 20.0, larks: 0.34, zipper: 0.64, cat_pi_w: 0.00, hocl_logk: 7.6, hsp70_aff: 0.65, acdan: 0.25 },
    N: { n_h2o_shell: 6.0, desolv_tdS_kJ: -0.15, urry_Tt_C: 65.0, larks: 0.68, zipper: 0.78, cat_pi_w: 0.08, hocl_logk: 0.7, hsp70_aff: -0.10, acdan: 0.68 },
    P: { n_h2o_shell: 4.4, desolv_tdS_kJ: 0.20, urry_Tt_C: -8.0, larks: 0.08, zipper: 0.04, cat_pi_w: 0.00, hocl_logk: 1.0, hsp70_aff: -0.25, acdan: 0.40 },
    Q: { n_h2o_shell: 6.2, desolv_tdS_kJ: -0.12, urry_Tt_C: 60.0, larks: 0.70, zipper: 0.74, cat_pi_w: 0.12, hocl_logk: 0.7, hsp70_aff: -0.08, acdan: 0.70 },
    R: { n_h2o_shell: 9.2, desolv_tdS_kJ: 1.15, urry_Tt_C: 115.0, larks: 0.30, zipper: 0.24, cat_pi_w: 1.00, hocl_logk: 1.9, hsp70_aff: 0.45, acdan: 0.86 },
    S: { n_h2o_shell: 5.4, desolv_tdS_kJ: -0.38, urry_Tt_C: 80.0, larks: 0.74, zipper: 0.48, cat_pi_w: 0.00, hocl_logk: 0.7, hsp70_aff: -0.22, acdan: 0.64 },
    T: { n_h2o_shell: 5.3, desolv_tdS_kJ: -0.18, urry_Tt_C: 60.0, larks: 0.54, zipper: 0.50, cat_pi_w: 0.00, hocl_logk: 0.7, hsp70_aff: -0.05, acdan: 0.58 },
    V: { n_h2o_shell: 3.5, desolv_tdS_kJ: 1.55, urry_Tt_C: 24.0, larks: 0.22, zipper: 0.94, cat_pi_w: 0.00, hocl_logk: 0.5, hsp70_aff: 0.88, acdan: 0.11 },
    W: { n_h2o_shell: 5.8, desolv_tdS_kJ: 2.45, urry_Tt_C: -90.0, larks: 0.72, zipper: 0.74, cat_pi_w: 1.05, hocl_logk: 4.9, hsp70_aff: 0.82, acdan: 0.20 },
    Y: { n_h2o_shell: 5.4, desolv_tdS_kJ: 2.10, urry_Tt_C: -55.0, larks: 0.95, zipper: 0.68, cat_pi_w: 0.92, hocl_logk: 4.3, hsp70_aff: 0.76, acdan: 0.24 }
  };

  var CELLGEMMA_LLPS_COUPLINGS = {
    baseline_untreated: {
      label: 'Baseline Homeostatic (ATP 4.0 mM, Normoxia)',
      chaperone: 'none', delta_atp_mM: 0.0, delta_chi: 0.0, rna_shift: 0.0, ros_load: 0.0, c0_mult: 1.0,
      gene_tokens: ['=HSPA8', '=DNAJB1', '=SOD2', '=ATP5F1A'], pathway: 'Steady-state cytoplasm'
    },
    heatshock_dnajb1_oe: {
      label: 'CellGemma Heat-Shock +DNAJB1 / +HSPA1A (15 pN Ratchet)',
      chaperone: 'hsp70_hsp110', delta_atp_mM: 1.0, delta_chi: -0.006, rna_shift: 0.0, ros_load: 0.0, c0_mult: 1.0,
      gene_tokens: ['+DNAJB1', '+HSPA1A', '+HSPH1', '+HSPB1'], pathway: 'Metazoan Hsp70-DNAJB1-Hsp110 Disaggregase (Mogk/Kityk 2018)'
    },
    hsp104_potentiated_rescue: {
      label: 'CellGemma +Hsp104 A503V Threading Motor (32 pN)',
      chaperone: 'hsp70_hsp104', delta_atp_mM: 1.5, delta_chi: -0.009, rna_shift: 0.0, ros_load: 0.0, c0_mult: 1.0,
      gene_tokens: ['+HSPA8', '+DNAJB1', '+HSP104_A503V', '+HSPA1A'], pathway: 'AAA+ Hexamer Pore-Loop Unwinding (Mogk 2018)'
    },
    kapbeta2_tnpo1_import: {
      label: 'CellGemma +TNPO1 / Kapbeta2 Karyopherin Chaperone (12 pN)',
      chaperone: 'kapbeta2', delta_atp_mM: 0.0, delta_chi: -0.011, rna_shift: 0.02, ros_load: 0.0, c0_mult: 0.95,
      gene_tokens: ['+TNPO1', '+FUS', '-NUP98', '+RAN'], pathway: 'PY-NLS Partition Disruption (Babinchak 2020 / Yoshizawa 2018)'
    },
    lipoamide_sg_rescue: {
      label: 'CellGemma Lipoamide Redox / Stress-Granule Melter (l1000)',
      chaperone: 'none', delta_atp_mM: 0.5, delta_chi: -0.008, rna_shift: -0.05, ros_load: 0.0, c0_mult: 0.92,
      gene_tokens: ['-G3BP1', '+TXNRD1', '+NQO1', '+HSPA8'], pathway: 'Redox Hydrophobic/Aromatic Partition Softener (Wheeler/ChEMBL)'
    },
    hocl_oxidative_polyp: {
      label: 'CellGemma HOCl Stress + ATP->polyP Switch (50% ATP Drop)',
      chaperone: 'polyp', delta_atp_mM: -2.0, delta_chi: 0.014, rna_shift: 0.04, ros_load: 0.75, c0_mult: 1.15,
      gene_tokens: ['+PRDX1', '+HMOX1', '-ATP5F1A', '+PSMB8'], pathway: 'ATP-Independent Holdase + polyP Scaffold + 20S Proteasome (Reichmann 2018)'
    },
    hsp47_serpinh1_upr: {
      label: 'CellGemma +SERPINH1 (Hsp47) Displacing BiP on IRE1a NLD',
      chaperone: 'hsp70_hsp110', delta_atp_mM: -0.4, delta_chi: 0.004, rna_shift: 0.03, ros_load: 0.15, c0_mult: 1.08,
      gene_tokens: ['+SERPINH1', '+ERN1', '+XBP1', '-HSPA5'], pathway: 'Hsp47-BiP Tug-of-War UPRosome Oligomerization (Sepulveda/Lamriben 2018)'
    },
    cdk2_rb_e2f_rpoint: {
      label: 'CellGemma CyclinE-Cdk2 / Rb-E2F G1 Commitment Surge',
      chaperone: 'none', delta_atp_mM: 0.8, delta_chi: -0.004, rna_shift: 0.08, ros_load: 0.0, c0_mult: 1.25,
      gene_tokens: ['+CDK2', '+CCNE1', '+E2F1', '-RB1'], pathway: 'Bistable Rb Hyperphosphorylation & Nucleolar Biogenesis (Schwarz 2018)'
    },
    rtel1_msh2_htrec_crisis: {
      label: 'CellGemma RTEL1-KO / MSH2-Driven Ht-REC Chromatin Stress',
      chaperone: 'none', delta_atp_mM: -0.8, delta_chi: 0.009, rna_shift: -0.04, ros_load: 0.35, c0_mult: 1.12,
      gene_tokens: ['-RTEL1', '+MSH2', '+MSH6', '+RAD51'], pathway: 'Heterologous Recombination & Telomeric HP1a Boundary Arrest (Leon-Ortiz 2018)'
    },
    vatpase_gld1_reset: {
      label: 'CellGemma Germline V-ATPase / ATP-ADP Proteostasis Reset',
      chaperone: 'hsp70_hsp110', delta_atp_mM: 2.2, delta_chi: -0.012, rna_shift: -0.02, ros_load: 0.0, c0_mult: 0.90,
      gene_tokens: ['+ATP6V1A', '+ATP5F1A', '-GLD1', '+CTSL'], pathway: 'Lysosomal V-ATPase Clearance & Mitochondrial Reset (Shemesh 2018)'
    },
    hocl_oxidative_stress: {
      label: 'CellGemma Parse-10M Severe HOCl Redox Stress (-50% ATP, +polyP)',
      chaperone: 'polyp', delta_atp_mM: -2.0, delta_chi: 0.014, rna_shift: 0.04, ros_load: 0.80, c0_mult: 1.15,
      gene_tokens: ['+NFE2L2', '+PRDX1', '+EIF2AK1', '+PSMB8'], pathway: 'HOCl Sulfenylation & ATP-to-polyP Holdase Switch (Reichmann 2018)'
    },
    hsp47_ko_upr: {
      label: 'CellGemma SERPINH1 (HSP47) KO -> BiP Lock on IRE1a-NLD',
      chaperone: 'none', delta_atp_mM: 0.2, delta_chi: -0.005, rna_shift: -0.02, ros_load: 0.05, c0_mult: 0.92,
      gene_tokens: ['-SERPINH1', '+HSPA5', '-ERN1', '-XBP1'], pathway: 'BiP Repression of IRE1alpha NLD Clustering (Sepulveda 2018)'
    },
    rtel1_kd_htrec: {
      label: 'CellGemma RTEL1 Knockdown -> 27x Ht-REC Chromatin Instability',
      chaperone: 'none', delta_atp_mM: -0.8, delta_chi: 0.009, rna_shift: -0.04, ros_load: 0.35, c0_mult: 1.12,
      gene_tokens: ['-RTEL1', '+MSH2', '+BLM', '-CDK2'], pathway: 'Heterologous Recombination & Telomeric HP1a Arrest (Leon-Ortiz 2018)'
    },
    rtel1_msh2_double: {
      label: 'CellGemma RTEL1+MSH2 Dual KO -> 5.3x Ht-REC Rescue',
      chaperone: 'none', delta_atp_mM: -0.2, delta_chi: -0.002, rna_shift: 0.0, ros_load: 0.10, c0_mult: 0.98,
      gene_tokens: ['-RTEL1', '-MSH2', '+BLM', '+NFE2L2'], pathway: 'MSH2-Eliminated Heterologous D-Loop Dissolution (Leon-Ortiz 2018)'
    },
    bortezomib_proteasome: {
      label: 'CellGemma Tahoe-100M Bortezomib 1 uM -> BAG3/p62 Aggrephagy',
      chaperone: 'shsp', delta_atp_mM: -0.6, delta_chi: 0.011, rna_shift: 0.05, ros_load: 0.30, c0_mult: 1.28,
      gene_tokens: ['+BAG3', '+SQSTM1', '+HSPA8', '+DNAJB1'], pathway: '26S Block -> Sequestrosome & HSPB1 Holdase Capture (Mogk 2018)'
    },
    mek_pd0325901_rpoint: {
      label: 'CellGemma sci-Plex3 PD0325901 MEK-i -> G1 R-Point Quiescence',
      chaperone: 'none', delta_atp_mM: 0.4, delta_chi: -0.006, rna_shift: -0.08, ros_load: 0.0, c0_mult: 0.85,
      gene_tokens: ['-CDK2', '+RB1', '-G3BP1', '-HSP90AA1'], pathway: 'Rb-E2F Bistable Quiescence & Reduced rRNA Biogenesis (Schwarz 2018)'
    },
    ifng_parse10m: {
      label: 'CellGemma Parse-10M IFN-gamma -> i20S Immunoproteasome Switch',
      chaperone: 'shsp', delta_atp_mM: -0.3, delta_chi: 0.003, rna_shift: 0.02, ros_load: 0.25, c0_mult: 1.05,
      gene_tokens: ['+PSMB8', '+PSMA5', '+HSP90AA1', '+ERN1'], pathway: 'Oxidative Antigen Processing & i20S Condensate Turnover'
    },
    fus_tardbp_kd_vcc: {
      label: 'CellGemma VCC FUS+TARDBP CRISPRi -> RNP Scaffold Depletion',
      chaperone: 'kapbeta2', delta_atp_mM: 0.3, delta_chi: -0.012, rna_shift: -0.10, ros_load: 0.0, c0_mult: 0.72,
      gene_tokens: ['-FUS', '-TARDBP', '-G3BP1', '+XBP1'], pathway: 'Reduced Prion-Like Sticker Valency & Raised Apparent c_sat'
    },
    actd_nucleolar_shutoff: {
      label: 'CellGemma EmeraldBay Actinomycin D -> Nucleolar Cap Inversion',
      chaperone: 'none', delta_atp_mM: -0.5, delta_chi: 0.006, rna_shift: -0.25, ros_load: 0.20, c0_mult: 1.10,
      gene_tokens: ['+DDIT3', '+ATF4', '-CDK2', '+FUS'], pathway: 'Pol I rRNA Depletion -> FIB1/NPM1 Core-Shell Cap Switching (Feric 2016)'
    },
    tisch_tumor_niche: {
      label: 'CellGemma TISCH Hypoxic Tumor -> HSP90 + BiP + i20S Niche',
      chaperone: 'hsp70_hsp110', delta_atp_mM: -1.1, delta_chi: 0.010, rna_shift: 0.08, ros_load: 0.45, c0_mult: 1.32,
      gene_tokens: ['+HSP90AA1', '+HSPA5', '+PSMB8', '+CDK2'], pathway: 'Hypoxic Tumor Proteostasis Load & Accelerated Gel Aging'
    },
    hsp104_a503v_disagg: {
      label: 'CellGemma +Hsp104 A503V AAA+ Hexamer (32 pN Pore-Loop Motor)',
      chaperone: 'hsp70_hsp104', delta_atp_mM: 1.8, delta_chi: -0.011, rna_shift: 0.0, ros_load: 0.0, c0_mult: 1.0,
      gene_tokens: ['+HSPA8', '+DNAJB1', '+HSPH1', '-MAPT'], pathway: 'Potentiated AAA+ Cross-Beta Filament Extraction (Mogk 2018)'
    },
    kapbeta2_tnpo1_nuclear: {
      label: 'CellGemma +TNPO1 / Kapbeta2 PY-NLS Carrier (12 pN Disassembly)',
      chaperone: 'kapbeta2', delta_atp_mM: 0.0, delta_chi: -0.013, rna_shift: 0.02, ros_load: 0.0, c0_mult: 0.94,
      gene_tokens: ['+TNPO1', '-FUS', '-TARDBP', '-EIF2AK1'], pathway: 'PY-NLS Partition Disruption Blocking Aromatic LSPT (Babinchak 2020)'
    },
    ago2_mir486_stress_granule: {
      label: 'CellGemma Tahoe Ago2 / miR-486 -> RNP mRNA-Condensate Switch',
      chaperone: 'none', delta_atp_mM: -0.2, delta_chi: 0.007, rna_shift: 0.35, ros_load: 0.10, c0_mult: 1.08,
      gene_tokens: ['+AGO2', '+G3BP1', '+FUS', '-DDIT3'], pathway: 'RNA-Driven Reentrant Coacervation Tuning (Ribeiro/Xue 2025)'
    },
    med1_brd4_superenhancer: {
      label: 'CellGemma TISCH +BRD4 / +MED1 Transcriptional Condensate Surge',
      chaperone: 'none', delta_atp_mM: 0.6, delta_chi: 0.012, rna_shift: 0.25, ros_load: 0.05, c0_mult: 1.22,
      gene_tokens: ['+CDK2', '+XBP1', '+FUS', '-RB1'], pathway: 'Super-Enhancer Intrinsically Disordered Co-Condensation (Sabari/Xue 2025)'
    },
    hsp47_serpinh1_oe: {
      label: 'CellGemma +SERPINH1 (Hsp47) OE -> BiP Displacement & IRE1a-NLD Clustering',
      chaperone: 'hsp70_hsp110', delta_atp_mM: -0.4, delta_chi: 0.004, rna_shift: 0.03, ros_load: 0.15, c0_mult: 1.08,
      gene_tokens: ['+SERPINH1', '+ERN1', '+XBP1', '-HSPA5'], pathway: 'Hsp47-BiP Tug-of-War UPRosome Oligomerization (Sepulveda 2018)'
    },
    cdk2_rb_e2f_surge: {
      label: 'CellGemma CDK2+CCNE1 Activation -> Bistable RB1 R-Point Commitment',
      chaperone: 'none', delta_atp_mM: 0.8, delta_chi: -0.004, rna_shift: 0.08, ros_load: 0.0, c0_mult: 1.25,
      gene_tokens: ['+CDK2', '+RTEL1', '+FUS', '-RB1'], pathway: 'Bistable Rb Hyperphosphorylation & Nucleolar Biogenesis (Schwarz 2018)'
    },
    vatpase_germline_reset: {
      label: 'CellGemma Germline V-ATPase (ATP6V1A) -> Mitochondrial & Aggrephagy Reset',
      chaperone: 'hsp70_hsp110', delta_atp_mM: 2.2, delta_chi: -0.012, rna_shift: -0.02, ros_load: 0.0, c0_mult: 0.90,
      gene_tokens: ['+ATP6V1A', '+HSPA8', '+PRDX1', '-MAPT'], pathway: 'Lysosomal V-ATPase Clearance & Mitochondrial Reset (Shemesh 2018)'
    },
    poly_p_hsp33_holdase: {
      label: 'CellGemma Inorganic Polyphosphate (polyP) -> ATP-Independent Holdase',
      chaperone: 'polyp', delta_atp_mM: -1.2, delta_chi: -0.006, rna_shift: 0.02, ros_load: 0.55, c0_mult: 0.96,
      gene_tokens: ['+PRDX1', '+NFE2L2', '+PSMA5', '-MAPT'], pathway: 'Inorganic polyP Amyloid Shielding Without ATP (Reichmann 2018)'
    }
  };

  var AROM = { Y: 1, F: 1, W: 1 };
  var POLAR = { Q: 1, N: 1, S: 1 };

  function zeroClean(v) { return Math.abs(v) < 1e-15 ? 0.0 : Number(v); }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function rFixed(v, d) {
    var f = Math.pow(10, d);
    return zeroClean(Math.round(v * f) / f);
  }
  function tanh(x) { return Math.tanh ? Math.tanh(x) : (Math.exp(x) - Math.exp(-x)) / (Math.exp(x) + Math.exp(-x)); }

  function gaussSmooth(vals, radius) {
    var r = radius == null ? 3 : radius;
    var n = vals.length;
    if (!n) return [];
    var sigma = Math.max(1.0, r * 0.65);
    var w = [];
    for (var k = -r; k <= r; k++) w.push(Math.exp(-0.5 * Math.pow(k / sigma, 2)));
    var out = [];
    for (var i = 0; i < n; i++) {
      var num = 0.0, den = 0.0;
      for (var idx = 0; idx < w.length; idx++) {
        var j = i + (idx - r);
        if (j >= 0 && j < n) {
          num += w[idx] * vals[j];
          den += w[idx];
        }
      }
      out.push(den > 0 ? num / den : vals[i]);
    }
    return out;
  }

  function computeChainSeparationMechanics(rawSeqA, opts) {
    opts = opts || {};
    var rawSeqB = opts.rawSeqB || null;
    var ph = opts.ph != null ? Number(opts.ph) : 7.4;
    var saltMM = opts.saltMM != null ? Number(opts.saltMM) : 150.0;
    var rnaRatio = opts.rnaRatio != null ? Number(opts.rnaRatio) : 0.0;
    var tempC = opts.tempC != null ? Number(opts.tempC) : 22.0;
    var win = opts.window != null ? Number(opts.window) : 5;

    var normA = SG.normalizeSequence(rawSeqA, false);
    var seqA = normA.sequence;
    if (!seqA) throw new Error('Sequence A must contain at least one canonical amino acid.');
    var seqB = rawSeqB ? SG.normalizeSequence(rawSeqB, false).sequence : seqA;
    if (!seqB) seqB = seqA;

    var L = seqA.length;
    var metA = SG.computeSequenceMetrics(seqA, ph);
    var metB = SG.computeSequenceMetrics(seqB, ph);
    var profA = SG.computeResidueLlpsProfile(seqA, { ph: ph, saltMM: saltMM, window: win });

    var tScale = (tempC + 273.15) / 295.15;
    var debyeF = Math.exp(-Math.max(0.0, saltMM) / 220.0);

    var fAromA = metA.f_aromatic;
    var fRA = (metA.counts.R || 0) / L;
    var fKA = (metA.counts.K || 0) / L;

    var rawHyd = [], rawDes = [], rawCat = [], rawPi = [], rawLrk = [], rawZip = [], rawLay = [], rawHsp = [];
    var bArom = metB.f_aromatic, bHyd = metB.mean_kd, bNcpr = metB.ncpr_ph;
    var isHetero = seqB !== seqA;

    for (var i = 0; i < L; i++) {
      var aa = seqA[i];
      var ext = AA_EXTENDED_SCALES[aa];
      var kd = SG.KYTE_DOOLITTLE[aa];
      var q = SG.residueCharge(aa, ph);
      var ar = AROM[aa] ? 1.0 : 0.0;
      var cw = aa === 'R' ? 1.0 : (aa === 'K' ? 0.25 : (aa === 'H' ? 0.15 : 0.0));
      var po = POLAR[aa] ? 1.0 : 0.0;

      var cp = 0.55 * (
        cw * (0.3 + 2.2 * fAromA + 0.9 * rnaRatio) +
        ar * (0.25 + 2.2 * (fRA + 0.25 * fKA))
      ) * (0.35 + 0.65 * debyeF);
      var pp = (0.85 * ar + 0.35 * po * ext.larks) * (0.5 + 1.5 * fAromA);
      var hyd = ext.n_h2o_shell;
      var dS = ext.desolv_tdS_kJ * tScale;
      var lrk = ext.larks * ((ar || aa === 'G' || aa === 'S' || aa === 'Q' || aa === 'N') ? 1.2 : 0.6);
      var zip = ext.zipper * ((Math.abs(q) > 0.5 || aa === 'P') ? 0.25 : 1.0);
      var bias = isHetero
        ? (ar * 0.65 - bArom * 0.65) + (kd - bHyd) * 0.14 - (q * bNcpr) * debyeF * 0.45
        : (0.55 * ar + 0.12 * kd - 0.30 * Math.abs(q) - 0.15 * po);

      rawHyd.push(hyd); rawDes.push(dS); rawCat.push(cp); rawPi.push(pp);
      rawLrk.push(lrk); rawZip.push(zip); rawLay.push(bias); rawHsp.push(ext.hsp70_aff);
    }

    var smHyd = gaussSmooth(rawHyd, 3), smDes = gaussSmooth(rawDes, 3), smCat = gaussSmooth(rawCat, 3),
      smPi = gaussSmooth(rawPi, 3), smLrk = gaussSmooth(rawLrk, 2), smZip = gaussSmooth(rawZip, 2),
      smLay = gaussSmooth(rawLay, 3), smHsp = gaussSmooth(rawHsp, 3);

    var backbone = [];
    for (var k = 0; k < L; k++) {
      if (smZip[k] >= 0.72 && smZip[k] > smLrk[k]) backbone.push('steric_zipper');
      else if (smLrk[k] >= 0.64) backbone.push('larks_kink');
      else if (smCat[k] >= 0.38) backbone.push('cation_pi_hub');
      else if (Math.abs(profA.local_charge[k]) >= 0.35) backbone.push('coacervate_charge');
      else backbone.push('hydrated_spacer');
    }

    var nSeg = L < 8 ? 1 : Math.min(12, Math.max(4, Math.floor(L / 15)));
    var segments = [];
    for (var sIdx = 0; sIdx < nSeg; sIdx++) {
      var i0 = Math.floor(sIdx * L / nSeg);
      var i1 = sIdx < nSeg - 1 ? Math.floor((sIdx + 1) * L / nSeg) : L;
      if (i1 <= i0) i1 = Math.min(L, i0 + 1);
      var span = Math.max(1, i1 - i0);
      var sumArr = function (arr) { var s = 0; for (var j = i0; j < i1; j++) s += arr[j]; return s / span; };
      var mStick = sumArr(profA.local_sticker_density), mCat = sumArr(smCat), mPi = sumArr(smPi),
        mQ = sumArr(profA.local_charge), mHyd = sumArr(smHyd), mDs = sumArr(smDes),
        mZip = sumArr(smZip), mLrk = sumArr(smLrk), mLay = sumArr(smLay);
      var role = 'Flexible Polar Spacer';
      if (mZip >= 0.62) role = 'Steric-Zipper / Core Nucleus';
      else if (mLrk >= 0.56 && mPi >= 0.12) role = 'Aromatic LARKS / Hydrogel Hinge';
      else if (mCat >= 0.28) role = 'Cation-pi Sticker Bridge';
      else if (Math.abs(mQ) >= 0.25) role = 'Electrostatic Coacervation Block';
      else if (mLay < -0.10) role = 'Hydrated Corona / Shell Spacer';
      segments.push({
        segmentIndex: sIdx + 1, start1: i0 + 1, end1: i1, length: span,
        sequencePreview: seqA.slice(i0, i1).slice(0, 24), role: role,
        meanStickerDensity: rFixed(mStick, 4), meanCatPi: rFixed(mCat, 4), meanPiPi: rFixed(mPi, 4),
        meanCharge: rFixed(mQ, 4), meanHydrationWaters: rFixed(mHyd, 3), meanDesolvTdS_kJ: rFixed(mDs, 4),
        meanLarks: rFixed(mLrk, 4), meanZipper: rFixed(mZip, 4), meanLayeringBias: rFixed(mLay, 4)
      });
    }

    var totHyd = rawHyd.reduce(function (a, b) { return a + b; }, 0);
    var totDes = rawDes.reduce(function (a, b) { return a + b; }, 0);
    var sumMean = function (arr) { return arr.reduce(function (a, b) { return a + b; }, 0) / L; };
    return {
      length: L, sequence: seqA, partner_length: seqB.length, is_heterotypic: isHetero,
      sticker_valence: profA.sticker_valence, percolation_pc: profA.percolation_pc,
      local_sticker_density: profA.local_sticker_density.map(function (v) { return rFixed(v, 5); }),
      local_charge: profA.local_charge.map(function (v) { return rFixed(v, 5); }),
      lspt_nucleation_risk: profA.lspt_nucleation_risk.map(function (v) { return rFixed(v, 5); }),
      hydration_cage_waters: smHyd.map(function (v) { return rFixed(v, 4); }),
      desolv_tdS_kJ: smDes.map(function (v) { return rFixed(v, 4); }),
      cat_pi_drive: smCat.map(function (v) { return rFixed(v, 4); }),
      pi_pi_drive: smPi.map(function (v) { return rFixed(v, 4); }),
      larks_profile: smLrk.map(function (v) { return rFixed(v, 4); }),
      zipper_profile: smZip.map(function (v) { return rFixed(v, 4); }),
      layering_partition_bias: smLay.map(function (v) { return rFixed(v, 4); }),
      hsp70_binding_score: smHsp.map(function (v) { return rFixed(v, 4); }),
      backbone_regime: backbone, sticker_patches: profA.sticker_patches, segments: segments,
      summary: {
        total_cage_waters: rFixed(totHyd, 2),
        mean_cage_waters_per_res: rFixed(totHyd / L, 3),
        total_desolv_tdS_kJ: rFixed(totDes, 3),
        mean_cat_pi: rFixed(sumMean(smCat), 4),
        mean_pi_pi: rFixed(sumMean(smPi), 4),
        peak_larks: rFixed(Math.max.apply(null, smLrk), 4),
        peak_zipper: rFixed(Math.max.apply(null, smZip), 4),
        mean_lspt_risk: rFixed(profA.mean_lspt_risk, 4),
        layering_amplitude: rFixed(Math.max.apply(null, smLay) - Math.min.apply(null, smLay), 4)
      }
    };
  }

  function computeContactEnergyMap(rawSeqA, opts) {
    opts = opts || {};
    var rawSeqB = opts.rawSeqB || null;
    var ph = opts.ph != null ? Number(opts.ph) : 7.4;
    var saltMM = opts.saltMM != null ? Number(opts.saltMM) : 150.0;
    var gn = Math.max(8, Math.min(48, Math.floor(opts.gridN != null ? opts.gridN : 32)));
    var seqA = SG.normalizeSequence(rawSeqA, false).sequence;
    if (!seqA) throw new Error('Sequence A must be non-empty.');
    var seqB = rawSeqB ? SG.normalizeSequence(rawSeqB, false).sequence : seqA;
    if (!seqB) seqB = seqA;
    var debyeF = Math.exp(-Math.max(0.0, saltMM) / 220.0);

    function binFeats(seq) {
      var n = seq.length, feats = [];
      for (var b = 0; b < gn; b++) {
        var i0 = Math.floor(b * n / gn);
        var i1 = b < gn - 1 ? Math.floor((b + 1) * n / gn) : n;
        if (i1 <= i0) { i0 = Math.min(n - 1, i0); i1 = Math.min(n, i0 + 1); }
        var sub = seq.slice(i0, i1), m = sub.length;
        var qM = 0, arM = 0, catM = 0, polM = 0, dsM = 0, zipM = 0;
        for (var j = 0; j < m; j++) {
          var c = sub[j];
          qM += SG.residueCharge(c, ph);
          if (AROM[c]) arM += 1;
          if (c === 'R') catM += 1.0; else if (c === 'K') catM += 0.25;
          if (POLAR[c]) polM += 1;
          dsM += AA_EXTENDED_SCALES[c].desolv_tdS_kJ;
          zipM += AA_EXTENDED_SCALES[c].zipper;
        }
        feats.push({ start1: i0 + 1, end1: i1, q: qM / m, arom: arM / m, cat: catM / m, polar: polM / m, desolv: dsM / m, zipper: zipM / m });
      }
      return feats;
    }

    var fa = binFeats(seqA), fb = binFeats(seqB);
    var matrix = [], hotspots = [], minE = 999.0, maxE = -999.0, sumE = 0.0;
    for (var i = 0; i < gn; i++) {
      var row = [], ai = fa[i];
      for (var j = 0; j < gn; j++) {
        var bj = fb[j];
        var eElec = 2.40 * ai.q * bj.q * debyeF;
        var eCatPi = -2.85 * (ai.cat * bj.arom + bj.cat * ai.arom) * (0.4 + 0.6 * debyeF);
        var ePiPi = -2.20 * ai.arom * bj.arom - 0.55 * ai.polar * bj.polar;
        var eHyd = -0.35 * Math.max(0.0, ai.desolv) * Math.max(0.0, bj.desolv) - 0.70 * Math.min(ai.zipper, bj.zipper);
        var eTot = rFixed(eElec + eCatPi + ePiPi + eHyd, 5);
        row.push(eTot);
        sumE += eTot;
        if (eTot < minE) minE = eTot;
        if (eTot > maxE) maxE = eTot;
        if (Math.abs(eTot) > 0.25) {
          var dom = 'cation_pi';
          if (eElec < Math.min(eCatPi, ePiPi) && eElec < -0.15) dom = 'electrostatic_coacervation';
          else if (eElec > 0.25) dom = 'charge_repulsion_shell_segregation';
          else if (ePiPi < Math.min(eCatPi, eHyd)) dom = 'aromatic_pi_pi_larks';
          else if (eHyd < eCatPi) dom = 'hydrophobic_zipper_core';
          hotspots.push({ bi: i, bj: j, aStart: ai.start1, aEnd: ai.end1, bStart: bj.start1, bEnd: bj.end1, energy_kBT: eTot, mechanism: dom });
        }
      }
      matrix.push(row);
    }
    return {
      grid_n: gn, len_a: seqA.length, len_b: seqB.length,
      min_energy_kBT: rFixed(minE < 900 ? minE : 0.0, 5),
      max_energy_kBT: rFixed(maxE > -900 ? maxE : 0.0, 5),
      mean_energy_kBT: rFixed(sumE / (gn * gn), 5),
      matrix: matrix,
      top_attractive_contacts: hotspots.filter(function (h) { return h.energy_kBT < 0; }).sort(function (a, b) { return a.energy_kBT - b.energy_kBT; }).slice(0, 6),
      top_repulsive_interfaces: hotspots.filter(function (h) { return h.energy_kBT > 0; }).sort(function (a, b) { return b.energy_kBT - a.energy_kBT; }).slice(0, 4)
    };
  }

  function phiDensePair(layering) {
    var da = (layering && layering.driving_a) || {};
    var db = (layering && layering.driving_b) || {};
    var ba = SG.solveBinodal(da.n_eff || 60.0, da.chi_eff || 0.5);
    var bb = SG.solveBinodal(db.n_eff || 60.0, db.chi_eff || 0.5);
    var rawA = Number(da.cdense_uM);
    var rawB = Number(db.cdense_uM);
    var ca = ba ? ba.phi_dense : (isFinite(rawA) ? Math.min(0.35, Math.max(0.06, rawA / 1200.0)) : 0.08);
    var cb = bb ? bb.phi_dense : (isFinite(rawB) ? Math.min(0.35, Math.max(0.06, rawB / 1200.0)) : 0.08);
    return [Math.max(0.04, ca), Math.max(0.04, cb)];
  }

  function computeRadialShellProfiles(layering, nPts) {
    var n = nPts != null ? nPts : 48;
    var topo = (layering && layering.topology) || '';
    var pair = phiDensePair(layering);
    var ca = pair[0], cb = pair[1];
    var dilutionFloor = 0.008, w = 0.09, rInner = 0.56, rOuter = 1.00;
    var rVals = [], phiA = [], phiB = [], phiH2O = [], nbVar = [], ricsD = [];

    for (var idx = 0; idx < n; idx++) {
      var r = 1.48 * idx / Math.max(1, n - 1);
      rVals.push(rFixed(r, 4));
      var aR, bR, bPeak;
      if (topo.indexOf('Inverted') >= 0) {
        var cs = 0.5 * (1.0 - tanh((r - rInner) / w));
        var ss = 0.5 * (1.0 + tanh((r - rInner) / w)) * 0.5 * (1.0 - tanh((r - rOuter) / w));
        aR = dilutionFloor + ca * ss + 0.03 * ca * cs;
        bR = dilutionFloor + cb * cs + 0.04 * cb * ss;
        bPeak = Math.exp(-Math.pow(r - rInner, 2) / (2 * w * w)) + 0.85 * Math.exp(-Math.pow(r - rOuter, 2) / (2 * w * w));
      } else if (topo.indexOf('Concentric') >= 0) {
        var cs2 = 0.5 * (1.0 - tanh((r - rInner) / w));
        var ss2 = 0.5 * (1.0 + tanh((r - rInner) / w)) * 0.5 * (1.0 - tanh((r - rOuter) / w));
        aR = dilutionFloor + ca * cs2 + 0.04 * ca * ss2;
        bR = dilutionFloor + cb * ss2 + 0.05 * cb * cs2;
        bPeak = 1.05 * Math.exp(-Math.pow(r - rInner, 2) / (2 * w * w)) + 0.90 * Math.exp(-Math.pow(r - rOuter, 2) / (2 * w * w));
      } else if (topo.indexOf('Janus') >= 0) {
        var ls = 0.5 * (1.0 - tanh((r - rOuter) / w));
        var sp = tanh((r - 0.52) / (1.4 * w));
        aR = dilutionFloor + ca * ls * (0.65 - 0.35 * sp);
        bR = dilutionFloor + cb * ls * (0.35 + 0.55 * sp);
        bPeak = 0.95 * Math.exp(-Math.pow(r - 0.52, 2) / (2 * Math.pow(1.2 * w, 2))) + 0.8 * Math.exp(-Math.pow(r - rOuter, 2) / (2 * w * w));
      } else {
        var ms = 0.5 * (1.0 - tanh((r - rOuter) / w));
        aR = dilutionFloor + 0.88 * ca * ms;
        bR = dilutionFloor + 0.85 * cb * ms;
        bPeak = 0.85 * Math.exp(-Math.pow(r - rOuter, 2) / (2 * w * w));
      }
      var watR = Math.max(0.35, 0.985 - 0.65 * (aR + bR));
      var nbR = 1.05 + 0.22 * (aR + bR) + 1.18 * bPeak;
      var dR = Math.max(0.08, 1.78 - 0.69 * (0.5 * (1.0 - tanh((r - rOuter) / w))) - 1.35 * bPeak);
      phiA.push(rFixed(aR, 5)); phiB.push(rFixed(bR, 5)); phiH2O.push(rFixed(watR, 5));
      nbVar.push(rFixed(nbR, 4)); ricsD.push(rFixed(dR, 4));
    }
    return {
      r_norm: rVals, phi_A: phiA, phi_B: phiB, phi_H2O: phiH2O,
      nb_oligomer_variance: nbVar, rics_diffusion_um2_s: ricsD,
      r_core_shell_interface: rInner, r_outer_boundary: rOuter
    };
  }

  function evaluateSixModelEnsemble(rawSeqA, opts) {
    opts = opts || {};
    var ph = opts.ph != null ? Number(opts.ph) : 7.4;
    var saltMM = opts.saltMM != null ? Number(opts.saltMM) : 150.0;
    var rnaRatio = opts.rnaRatio != null ? Number(opts.rnaRatio) : 0.0;
    var atpMM = opts.atpMM != null ? Number(opts.atpMM) : 0.0;
    var hexPct = opts.hexPct != null ? Number(opts.hexPct) : 0.0;
    var tempC = opts.tempC != null ? Number(opts.tempC) : 22.0;
    var pegPct = opts.pegPct != null ? Number(opts.pegPct) : 5.0;
    var chaperone = opts.chaperone || 'none';
    var modulator = opts.modulator || 'none';
    var c0uM = opts.c0uM != null ? Number(opts.c0uM) : 10.0;
    var rosLoad = opts.rosLoad != null ? Number(opts.rosLoad) : 0.0;
    var mutTag = opts.mutationTag || '';
    var cgId = opts.cellgemmaId || null;
    var includeMaps = opts.includeMaps !== false;

    var effChap = chaperone, effAtp = atpMM, effRna = rnaRatio, effRos = rosLoad, effC0 = c0uM, extraChi = 0.0;
    var cgMeta = cgId ? (CELLGEMMA_LLPS_COUPLINGS[cgId] || null) : null;
    if (cgMeta) {
      if (effChap === 'none' && cgMeta.chaperone !== 'none') effChap = cgMeta.chaperone;
      effAtp = clamp(effAtp + cgMeta.delta_atp_mM, 0.0, 12.0);
      effRna = clamp(effRna + cgMeta.rna_shift, 0.0, 3.0);
      effRos = Math.max(effRos, Number(cgMeta.ros_load));
      effC0 = Math.max(0.1, effC0 * cgMeta.c0_mult);
      extraChi = Number(cgMeta.delta_chi);
    }

    var ev = SG.evaluateConstruct(rawSeqA, {
      ph: ph, saltMM: saltMM, rnaRatio: effRna, atpMm: effAtp, hexPct: hexPct,
      tempC: tempC, pegPct: pegPct, chaperone: effChap, modulator: modulator,
      rosLoad: effRos, mutationTag: mutTag
    });
    var met = ev.metrics, drv = ev.driving, ode = ev.aging;
    var partnerSeq = (opts.rawSeqB && SG.normalizeSequence(opts.rawSeqB, false).length >= 4)
      ? opts.rawSeqB
      : 'MKKDKKKDRDDDEEDDDDDEEEEEEDDEEEEEEEEEEKEEEEEEKKK';

    var lay = SG.solvePhaseLayering(met.sequence, partnerSeq, {
      saltMM: saltMM, rnaRatio: effRna, tempC: tempC, pegPct: pegPct, ph: ph
    });
    var radial = includeMaps ? computeRadialShellProfiles(lay, 48) : {};
    var mech = computeChainSeparationMechanics(met.sequence, { rawSeqB: partnerSeq, ph: ph, saltMM: saltMM, rnaRatio: effRna, tempC: tempC });
    var cmap = includeMaps ? computeContactEnergyMap(met.sequence, { rawSeqB: partnerSeq, ph: ph, saltMM: saltMM, gridN: 32 }) : {};

    var bn = SG.solveBinodal(drv.n_eff, drv.chi_eff);
    var phiDil = bn ? bn.phi_dil : 0.001;
    var phiDense = bn ? bn.phi_dense : 0.025;
    var waterVolPct = clamp(92.0 - 115.0 * phiDense, 45.0, 96.0);
    var pSat = isFinite(drv.csat_uM) ? clamp((effC0 / Math.max(0.05, drv.csat_uM)) / (1.0 + effC0 / Math.max(0.05, drv.csat_uM)), 0.0, 1.0) : 0.0;

    var L = Math.max(1, met.length);
    var val = Number(mech.sticker_valence);
    var pBond = 1.0 - Math.exp(-Math.max(0.05, drv.chi_eff) * (0.6 + 2.4 * pSat));
    var pC = Number(mech.percolation_pc);
    var m1Score = clamp(pBond / Math.max(0.08, pBond + pC) * (drv.phase_separated ? 1.0 : 0.55), 0.0, 1.0);

    var chiMargin = (drv.chi_eff + extraChi) - drv.chi_c;
    var m2Score = clamp(0.5 + 0.5 * tanh(chiMargin * 7.5), 0.0, 1.0);

    var nuBase = 0.588 - 0.14 * Math.min(1.0, met.f_aromatic * 3.8) - 0.085 * met.kappa - 0.05 * met.omega_arom + 0.12 * Math.abs(met.ncpr_ph);
    var nuFlory = clamp(nuBase - 0.035 * Math.max(0.0, chiMargin), 0.32, 0.64);
    var rgNm = 0.24 * Math.pow(L, nuFlory) * (1.0 - 0.12 * Math.min(1.0, met.omega_arom));
    var rgIdeal = 0.24 * Math.pow(L, 0.588);
    var collapseRatio = rgNm / Math.max(0.2, rgIdeal);
    var m3Score = clamp((0.61 - nuFlory) / 0.29, 0.0, 1.0);

    var urrySum = 0;
    for (var idx = 0; idx < met.sequence.length; idx++) urrySum += AA_EXTENDED_SCALES[met.sequence[idx]].urry_Tt_C;
    var urryMean = urrySum / L;
    var m4Score = clamp(0.5 + 0.5 * tanh((-drv.dG_demix_kJ) / 4.2), 0.0, 1.0);

    var sMag = Math.abs(lay.S_A) + Math.abs(lay.S_B);
    var m5Score = clamp(lay.gamma_AB_uN_m / 1.5, 0.0, 1.0);

    var f48 = ode.final_state.F, l48 = ode.final_state.L, g48 = ode.final_state.G;
    var forcePN = Number(ode.chaperone_force_pN);
    var lsptM = mech.summary.mean_lspt_risk;
    var eta1h = 0.45 + 1.8 * pSat + 2.2 * lsptM;
    var eta48h = eta1h * (1.0 + 18.0 * f48 + 4.5 * g48);
    var tauFrap1h = 12.0 + 38.0 * (0.2 + pSat) * (1.0 + 0.8 * met.omega_arom);
    var tauFrap48h = tauFrap1h * (1.0 + 14.0 * f48);
    var m6Score = clamp(f48 + 0.5 * g48, 0.0, 1.0);

    var scores = [m1Score, m2Score, m3Score, m4Score, m5Score];
    var ensMean = scores.reduce(function (a, b) { return a + b; }, 0) / scores.length;
    var ensStd = Math.sqrt(scores.reduce(function (a, x) { return a + Math.pow(x - ensMean, 2); }, 0) / scores.length);

    return {
      metrics: met, driving: drv, aging: ode, layering: lay,
      radial_profiles: radial, chain_mechanics: mech, contact_map: cmap, cellgemma_coupling: cgMeta,
      models: {
        stickers_spacers: {
          name: 'Wang/Pappu Stickers & Spacers Percolation',
          p_bond: rFixed(pBond, 5), p_c: rFixed(pC, 5), percolated: pBond >= pC,
          csat_uM: isFinite(drv.csat_uM) ? rFixed(drv.csat_uM, 4) : 999999.0, sticker_valence: rFixed(val, 3),
          u_catpi: rFixed(drv.u_catpi, 4), u_pipi: rFixed(drv.u_pipi, 4), llps_score: rFixed(m1Score, 4)
        },
        flory_huggins: {
          name: 'Flory-Huggins Common-Tangent Spinodal/Binodal',
          chi_eff: rFixed(drv.chi_eff + extraChi, 5), chi_c: rFixed(drv.chi_c, 5),
          phi_dil: rFixed(phiDil, 6), phi_dense: rFixed(phiDense, 5),
          enrichment: rFixed(drv.enrichment, 2), mu_residual: drv.mu_residual, llps_score: rFixed(m2Score, 4)
        },
        polymer_collapse: {
          name: 'Das-Pappu / Sawle-Ghosh Coil-to-Globule',
          nu_flory: rFixed(nuFlory, 4), rg_nm: rFixed(rgNm, 3), rg_ideal_nm: rFixed(rgIdeal, 3),
          collapse_ratio: rFixed(collapseRatio, 4), das_pappu_region: met.das_pappu_region,
          kappa: rFixed(met.kappa, 5), scd_ph: rFixed(met.scd_ph, 4), llps_score: rFixed(m3Score, 4)
        },
        ribeiro_hydration: {
          name: 'Ribeiro Hydration Cage & Urry LCST/UCST',
          thermo_mode: drv.thermo_mode, water_vol_pct: rFixed(waterVolPct, 2),
          bound_waters_per_chain: mech.summary.total_cage_waters,
          dH_demix_kJ: rFixed(drv.dH_demix_kJ, 4), minus_TdS_H2O_kJ: rFixed(drv.minus_TdS_H2O_kJ, 4),
          dG_demix_kJ: rFixed(drv.dG_demix_kJ, 4), urry_mean_Tt_C: rFixed(urryMean, 2), llps_score: rFixed(m4Score, 4)
        },
        feric_layering: {
          name: 'Feric / Cahn-Hilliard Multiphase Core-Shell',
          topology: lay.topology, gamma_AB_uN_m: rFixed(lay.gamma_AB_uN_m, 4),
          gamma_AC_uN_m: rFixed(lay.gamma_AC_uN_m, 4), gamma_BC_uN_m: rFixed(lay.gamma_BC_uN_m, 4),
          S_A: rFixed(lay.S_A, 4), S_B: rFixed(lay.S_B, 4), S_C: rFixed(lay.S_C, 4),
          segregation_score: rFixed(m5Score, 4), spreading_mag: rFixed(sMag, 4)
        },
        proteostasis_aging: {
          name: 'Babinchak/Mogk LARKS-Zipper & ATP Disaggregase',
          L48: rFixed(l48, 4), G48: rFixed(g48, 4), F48: rFixed(f48, 4),
          force_pN: rFixed(forcePN, 2), eta_1h_Pas: rFixed(eta1h, 3), eta_48h_Pas: rFixed(eta48h, 2),
          tau_frap_1h_s: rFixed(tauFrap1h, 2), tau_frap_48h_s: rFixed(tauFrap48h, 2),
          peak_larks: mech.summary.peak_larks, peak_zipper: mech.summary.peak_zipper, arrest_risk_score: rFixed(m6Score, 4)
        }
      },
      consensus: {
        llps_propensity_mean: rFixed(ensMean, 4),
        epistemic_2sigma: rFixed(2.0 * ensStd, 4),
        effective_c0_uM: rFixed(effC0, 3),
        effective_atp_mM: rFixed(effAtp, 2),
        effective_rna_ratio: rFixed(effRna, 3),
        effective_ros_load: rFixed(effRos, 2),
        effective_chaperone: effChap
      }
    };
  }

  function simulateContinuousLlpsState(ensemble, tau, fieldN) {
    var t = clamp(Number(tau == null ? 0.5 : tau), 0.0, 1.0);
    var fn = Math.max(12, Math.min(48, Math.floor(fieldN == null ? 28 : fieldN)));
    var m1 = ensemble.models.stickers_spacers, m2 = ensemble.models.flory_huggins,
      m3 = ensemble.models.polymer_collapse, m4 = ensemble.models.ribeiro_hydration,
      m5 = ensemble.models.feric_layering, m6 = ensemble.models.proteostasis_aging;

    var stageIdx = Math.min(5, Math.floor(t * 5.0) + 1);
    if (t >= 1.0) stageIdx = 5;
    var stageLocal = clamp((t - (stageIdx - 1) * 0.2) / 0.2, 0.0, 1.0);

    var sCollapse = 0.5 * (1.0 + tanh((t - 0.18) / 0.08));
    var sPercolate = 0.5 * (1.0 + tanh((t - 0.42) / 0.07));
    var sWet = 0.5 * (1.0 + tanh((t - 0.62) / 0.07));
    var sAge = clamp((t - 0.78) / 0.22, 0.0, 1.0);

    var rgTau = m3.rg_ideal_nm - (m3.rg_ideal_nm - m3.rg_nm) * sCollapse + ((m6.force_pN > 0 && sAge > 0.3) ? 0.28 : 0.0) * sAge;
    var waterRelFrac = clamp(0.08 + 0.84 * sPercolate * (1.0 - 0.15 * m4.water_vol_pct / 100.0), 0.0, 0.95);
    var pBondT = m1.p_bond * (0.08 + 0.92 * sPercolate);
    var dropletRum = 0.15 + 1.65 * Math.pow(Math.max(0.0, t - 0.22) / 0.78, 0.36) * (0.4 + 0.6 * m2.llps_score);
    var lTau = 1.0 - (1.0 - m6.L48) * sAge;
    var gTau = m6.G48 * sAge + 0.12 * Math.sin(Math.PI * sAge);
    var fTau = Math.max(0.0, 1.0 - lTau - gTau);

    var topo = m5.topology;
    var phiA2d = [], phiB2d = [], fib2d = [];
    var centersEarly = [[0.34, 0.38], [0.68, 0.35], [0.48, 0.68]];
    var pull = clamp((t - 0.35) / 0.32, 0.0, 1.0);

    for (var iy = 0; iy < fn; iy++) {
      var y = (iy + 0.5) / fn;
      var rowA = [], rowB = [], rowF = [];
      for (var ix = 0; ix < fn; ix++) {
        var x = (ix + 0.5) / fn, dxC = x - 0.5, dyC = y - 0.5, rC = Math.hypot(dxC, dyC);
        var va, vb, vf;
        if (t < 0.35) {
          var wave = 0.5 + 0.5 * Math.sin(x * 18.0 + t * 8.0) * Math.cos(y * 18.0 - t * 6.0);
          va = 0.12 + 0.38 * sCollapse * wave * Math.exp(-Math.pow(rC - 0.12, 2) / 0.18);
          vb = 0.10 + 0.32 * sCollapse * (1.0 - wave * 0.6) * Math.exp(-(rC * rC) / 0.22);
          vf = 0.0;
        } else {
          va = 0.02; vb = 0.02;
          for (var cIdx = 0; cIdx < centersEarly.length; cIdx++) {
            var cx = centersEarly[cIdx][0] + (0.5 - centersEarly[cIdx][0]) * pull;
            var cy = centersEarly[cIdx][1] + (0.5 - centersEarly[cIdx][1]) * pull;
            var rD = Math.hypot(x - cx, y - cy);
            var rad = 0.16 + 0.13 * pull;
            var env = 0.5 * (1.0 - tanh((rD - rad) / 0.045));
            if (topo.indexOf('Concentric') >= 0) {
              var cw = 0.5 * (1.0 - tanh((rD - rad * 0.58) / 0.038));
              var sw = Math.max(0.0, env - cw * 0.85);
              va += m2.phi_dense * (0.25 * (1.0 - sWet) * env + sWet * cw) / 2.2;
              vb += 0.24 * (0.25 * (1.0 - sWet) * env + sWet * sw) / 2.2;
            } else if (topo.indexOf('Inverted') >= 0) {
              var cw2 = 0.5 * (1.0 - tanh((rD - rad * 0.58) / 0.038));
              var sw2 = Math.max(0.0, env - cw2 * 0.85);
              va += m2.phi_dense * (0.25 * (1.0 - sWet) * env + sWet * sw2) / 2.2;
              vb += 0.24 * (0.25 * (1.0 - sWet) * env + sWet * cw2) / 2.2;
            } else if (topo.indexOf('Janus') >= 0) {
              var sep = tanh((x - cx) / 0.05);
              va += m2.phi_dense * env * (0.5 - 0.42 * sWet * sep) / 2.2;
              vb += 0.24 * env * (0.5 + 0.42 * sWet * sep) / 2.2;
            } else {
              va += m2.phi_dense * env * 0.65 / 2.2;
              vb += 0.22 * env * 0.62 / 2.2;
            }
          }
          var ang = Math.atan2(dyC, dxC);
          var aster = 0.5 + 0.5 * Math.cos(8.0 * ang);
          var rim = Math.exp(-Math.pow(rC - 0.22, 2) / 0.005);
          vf = sAge * fTau * (0.4 * Math.exp(-(rC * rC) / 0.025) + 0.6 * rim * aster);
        }
        rowA.push(rFixed(clamp(va, 0.0, 1.0), 4));
        rowB.push(rFixed(clamp(vb, 0.0, 1.0), 4));
        rowF.push(rFixed(clamp(vf, 0.0, 1.0), 4));
      }
      phiA2d.push(rowA); phiB2d.push(rowB); fib2d.push(rowF);
    }
    return {
      tau: rFixed(t, 4), stage: stageIdx, stage_progress: rFixed(stageLocal, 4),
      rg_nm: rFixed(rgTau, 3), water_released_frac: rFixed(waterRelFrac, 4),
      p_bond_t: rFixed(pBondT, 5), percolated: pBondT >= m1.p_c,
      droplet_radius_um: rFixed(dropletRum, 3), L_tau: rFixed(lTau, 4), G_tau: rFixed(gTau, 4), F_tau: rFixed(fTau, 4),
      force_pN: m6.force_pN, field_n: fn, phiA_2d: phiA2d, phiB_2d: phiB2d, fibril_2d: fib2d
    };
  }

  var api = {
    AA_EXTENDED_SCALES: AA_EXTENDED_SCALES,
    CELLGEMMA_LLPS_COUPLINGS: CELLGEMMA_LLPS_COUPLINGS,
    computeChainSeparationMechanics: computeChainSeparationMechanics,
    computeContactEnergyMap: computeContactEnergyMap,
    computeRadialShellProfiles: computeRadialShellProfiles,
    evaluateSixModelEnsemble: evaluateSixModelEnsemble,
    simulateContinuousLlpsState: simulateContinuousLlpsState
  };

  if (root) root.LlpsMultiModelEngine = api;
  if (typeof globalThis !== 'undefined') globalThis.LlpsMultiModelEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
