'use strict';

/**
 * CellGemmaEngine: Pure Isomorphic Client Engine for Google DeepMind CellGemma (Gemma 4 E4B)
 * Two-stage residual scRNA-seq perturbation simulator:
 *   - 19,881-gene HGNC discrete vocabulary & rank-ordered Cell2Sentence tokenization
 *   - Stage 1 signed +/-GENE residual tokens over dataset mean-shift baseline
 *   - Stage 2 assay-locked ExpressionDecoder calibration & cross-assay lock audit
 */
const CellGemmaEngine = (() => {
  const SPEC = {
    modelId: 'google/cellgemma-e4b',
    backbone: 'Gemma 4 E4B (~4.5B effective)',
    vocabSize: 19881,
    pretrainCells: '564M+ (scBaseCount · HCA · CELLxGENE)',
    publishedPearsonDelta: 0.489,
    meanshiftPearsonDelta: 0.327,
  };

  const DECODERS = [
    { id: 'tahoe', name: 'Tahoe-100M', category: 'Small Molecules', norm: 'log1p_CP10K_residual', v: 0.524, nPert: 379 },
    { id: 'l1000', name: 'LINCS L1000', category: 'Small Molecules', norm: 'zscore_modz', v: 0.471, nPert: 4200 },
    { id: 'sciplex', name: 'sci-Plex3', category: 'Small Molecules', norm: 'sizefactor_log', v: 0.506, nPert: 188 },
    { id: 'emeraldbay', name: 'EmeraldBay', category: 'Small Molecules', norm: 'log1p_UMI_scaled', v: 0.493, nPert: 240 },
    { id: 'replogle', name: 'Replogle K562/RPE1', category: 'CRISPRi', norm: 'gem_zscore_norm', v: 0.538, nPert: 2057 },
    { id: 'nadig', name: 'Nadig HepG2/Jurkat', category: 'CRISPRi', norm: 'sctransform_pearson', v: 0.482, nPert: 1120 },
    { id: 'norman', name: 'Norman Dual-Guide', category: 'CRISPR Combo', norm: 'log1p_TPM', v: 0.545, nPert: 284 },
    { id: 'vcc', name: 'Virtual Cell Challenge', category: 'CRISPRi', norm: 'log1p_CP10K', v: 0.468, nPert: 310 },
    { id: 'parse', name: 'Parse-10M PBMC', category: 'Cytokines', norm: 'counts_lognorm', v: 0.511, nPert: 90 },
    { id: 'tisch', name: 'TISCH / Dong Tumor', category: 'Clinical Tumors', norm: 'scRNA_clinical', v: 0.352, nPert: 65 },
  ];

  const GENE_META = {
    HSPA8: { ensembl: 'ENSG00000109971', role: 'Hsc70 ATPase foldase/disaggregase (Kityk 5NRO)' },
    DNAJB1: { ensembl: 'ENSG00000132002', role: 'Hdj1 class B J-domain co-chaperone' },
    HSPH1: { ensembl: 'ENSG00000120694', role: 'Hsp110 NEF / 15 pN entropic pulling motor' },
    HSP90AA1: { ensembl: 'ENSG00000080824', role: 'Hsp90 cytosolic stress chaperone' },
    BAG3: { ensembl: 'ENSG00000151929', role: 'Chaperone-assisted selective autophagy NEF' },
    SQSTM1: { ensembl: 'ENSG00000161011', role: 'p62 sequestrosome phase separation receptor' },
    MAPT: { ensembl: 'ENSG00000186868', role: 'Tau IDR condensate & neurofibrillary tangle' },
    FUS: { ensembl: 'ENSG00000089280', role: 'Prion-like IDR stress-granule condensates' },
    TARDBP: { ensembl: 'ENSG00000120948', role: 'TDP-43 RNA-binding C-term LCD aggregate' },
    ERN1: { ensembl: 'ENSG00000178607', role: 'IRE1a UPRosome endoribonuclease (Sepulveda)' },
    XBP1: { ensembl: 'ENSG00000100219', role: 'IRE1a-spliced UPR transcription factor' },
    HSPA5: { ensembl: 'ENSG00000044574', role: 'ER luminal BiP repressor (282->863 nM shift)' },
    SERPINH1: { ensembl: 'ENSG00000149257', role: 'HSP47 IRE1a-NLD high-affinity activator (74.9 nM)' },
    DDIT3: { ensembl: 'ENSG00000175197', role: 'CHOP ER-stress apoptotic effector' },
    ATF4: { ensembl: 'ENSG00000128272', role: 'Integrated stress response eIF2a factor' },
    NFE2L2: { ensembl: 'ENSG00000116044', role: 'NRF2 oxidative redox transcription master' },
    PRDX1: { ensembl: 'ENSG00000117450', role: '2-Cys peroxiredoxin H2O2 switch (Reichmann)' },
    EIF2AK1: { ensembl: 'ENSG00000086232', role: 'HRI heme/oxidative stress eIF2a kinase -> SG' },
    G3BP1: { ensembl: 'ENSG00000145907', role: 'Stress granule LLPS nucleation hub' },
    PSMA5: { ensembl: 'ENSG00000143106', role: '20S proteasome alpha-5 S-glutathionylation gate' },
    PSMB8: { ensembl: 'ENSG00000204264', role: 'i20S immunoproteasome catalytic beta-5i' },
    RTEL1: { ensembl: 'ENSG00000258366', role: 'Telomere/D-loop anti-recombinase (Leon-Ortiz)' },
    BLM: { ensembl: 'ENSG00000197299', role: 'him-6 RecQ helicase suppressing Ht-REC' },
    MSH2: { ensembl: 'ENSG00000095002', role: 'MMR driver of homeologous recombination' },
    CDK2: { ensembl: 'ENSG00000123374', role: 'Restriction point bistable switch kinase (Schwarz)' },
    TNPO1: { ensembl: 'ENSG00000083312', role: 'Karyopherin-beta2 PY-NLS FUS disaggregase (12 pN)' },
    AGO2: { ensembl: 'ENSG00000123908', role: 'RISC RNA-binding scaffold in RNP stress granules' },
    ATP6V1A: { ensembl: 'ENSG00000114573', role: 'Germline V-ATPase subunit resetting proteostasis' },
    RB1: { ensembl: 'ENSG00000139687', role: 'Retinoblastoma pocket repressor gated at R-point' },
  };

  const PERTURBATIONS = [
    {
      id: 'heatshock_dnajb1_oe', shortName: 'HSPA8+DNAJB1 5NRO', name: 'HSPA8 + DNAJB1 (PDB 5NRO) Disaggregase Rescue',
      decoderId: 'replogle', modality: 'CRISPR / OE', bridgeHref: 'llps.html', paper: 'Kityk (2018) & Mogk (2018)',
      deltas: { HSPA8: 2.15, DNAJB1: 2.48, HSPH1: 1.65, SQSTM1: 0.62, DDIT3: -1.18, ATF4: -0.94, MAPT: -0.45, FUS: -0.32 },
    },
    {
      id: 'hocl_oxidative_stress', shortName: 'HOCl ROS / polyP', name: 'Severe HOCl Oxidative Stress (-50% ATP · +40% polyP)',
      decoderId: 'parse', modality: 'Redox Stress', bridgeHref: 'llps.html', paper: 'Reichmann et al. (2018) Mol. Cell 69',
      deltas: { NFE2L2: 2.34, PRDX1: 2.12, EIF2AK1: 1.78, G3BP1: 1.45, PSMA5: 1.56, PSMB8: 1.88, CDK2: -1.32, HSP90AA1: -0.58 },
    },
    {
      id: 'hsp47_ko_upr', shortName: 'SERPINH1 / HSP47 KO', name: 'SERPINH1 (HSP47) KO -> BiP Lock on IRE1α-NLD',
      decoderId: 'nadig', modality: 'CRISPRi', bridgeHref: 'llps.html#switches-deck', paper: 'Sepulveda (2018) & Karagoz (2018)',
      deltas: { SERPINH1: -2.65, HSPA5: 1.54, ERN1: -1.12, XBP1: -1.35, DDIT3: 0.85, ATF4: 0.72, DNAJB1: 0.44 },
    },
    {
      id: 'rtel1_kd_htrec', shortName: 'RTEL1 KD (Ht-REC)', name: 'RTEL1 Helicase Knockdown -> 27× Ht-REC Activation',
      decoderId: 'norman', modality: 'CRISPR Combo', bridgeHref: 'llps.html#switches-deck', paper: 'Leon-Ortiz (2018) Fig 1/2/5',
      deltas: { RTEL1: -2.42, BLM: 0.92, MSH2: 1.38, CDK2: -0.84, DDIT3: 0.68, SQSTM1: 0.45, PRDX1: 0.52 },
    },
    {
      id: 'rtel1_msh2_double', shortName: 'RTEL1+MSH2 Rescue', name: 'RTEL1 + MSH2 Dual KO (5.3× Ht-REC Rescue, p=3.2e-5)',
      decoderId: 'norman', modality: 'CRISPR Combo', bridgeHref: 'llps.html#switches-deck', paper: 'Leon-Ortiz (2018) Fig 3/4',
      deltas: { RTEL1: -2.38, MSH2: -2.45, BLM: 0.41, CDK2: -0.22, DDIT3: 0.18, NFE2L2: 0.31 },
    },
    {
      id: 'bortezomib_proteasome', shortName: 'Bortezomib 1 uM', name: 'Bortezomib 1 μM -> 26S Block to Autophagy/Exopher',
      decoderId: 'tahoe', modality: 'Small Molecule', bridgeHref: 'llps.html', paper: 'Mogk (2018) & Tahoe-100M',
      deltas: { BAG3: 2.42, SQSTM1: 2.18, HSPA8: 1.84, DNAJB1: 1.92, PSMA5: 1.44, DDIT3: 1.65, ATF4: 1.52, CDK2: -1.45 },
    },
    {
      id: 'mek_pd0325901_rpoint', shortName: 'PD0325901 MEK-i', name: 'PD0325901 500 nM -> Restriction Point Threshold 0.68',
      decoderId: 'sciplex', modality: 'Small Molecule', bridgeHref: 'llps.html#switches-deck', paper: 'Schwarz (2018) 7-ODE Rb-E2F',
      deltas: { CDK2: -2.28, EIF2AK1: 0.55, BAG3: 0.42, MAPT: -0.36, G3BP1: -0.48, HSP90AA1: -0.62 },
    },
    {
      id: 'ifng_parse10m', shortName: 'IFN-gamma (i20S)', name: 'IFN-γ 10 ng/mL -> i20S Immunoproteasome Switch',
      decoderId: 'parse', modality: 'Cytokine', bridgeHref: 'expression.html', paper: 'Parse-10M & Reichmann i20S',
      deltas: { PSMB8: 2.55, PSMA5: 1.12, HSP90AA1: 0.78, ERN1: 0.64, CDK2: -0.42, MSH2: 0.38 },
    },
    {
      id: 'lipoamide_sg_rescue', shortName: 'Lipoamide SG Rescue', name: 'Lipoamide 12.5 μM -> FUS/G3BP1 Stress Granule Fluidity Rescue',
      decoderId: 'l1000', modality: 'Small Molecule', bridgeHref: 'llps-grammar.html?construct=FUS_G156E&proteostasis=lipoamide&step=5', paper: 'LINCS L1000 & Xue (2025) DOC-02',
      deltas: { PRDX1: 1.95, NFE2L2: 1.78, HSPA8: 1.25, EIF2AK1: -2.05, G3BP1: -1.68, DDIT3: -1.62, ATF4: -1.38, FUS: -0.92, MAPT: -0.95, TARDBP: -0.84, SQSTM1: -0.76 },
    },
    {
      id: 'fus_tardbp_kd_vcc', shortName: 'FUS+TARDBP CRISPRi', name: 'FUS + TARDBP Dual Knockdown -> RNP Scaffold Depletion',
      decoderId: 'vcc', modality: 'CRISPRi', bridgeHref: 'llps.html?construct=FUS_WT', paper: 'Virtual Cell Challenge & Wang (2018) DOC-04',
      deltas: { FUS: -2.52, TARDBP: -2.42, G3BP1: -1.18, SQSTM1: -0.78, SERPINH1: -0.65, DNAJB1: -0.72, XBP1: 0.92, ERN1: 1.15, EIF2AK1: -0.88, CDK2: -0.94 },
    },
    {
      id: 'actd_nucleolar_shutoff', shortName: 'Actinomycin D (Pol I)', name: 'Actinomycin D 50 nM -> Nucleolar FIB1/NPM1 Cap Collapse',
      decoderId: 'emeraldbay', modality: 'Small Molecule', bridgeHref: 'llps-grammar.html?construct=NPM1_WT&step=4', paper: 'EmeraldBay & Feric (2016) DOC-05',
      deltas: { DDIT3: 2.05, ATF4: 1.74, HSPA8: 1.48, ERN1: 1.25, FUS: 1.55, CDK2: -2.28, BAG3: 1.38, SQSTM1: 1.28, EIF2AK1: 1.42, NFE2L2: 1.18 },
    },
    {
      id: 'tisch_tumor_niche', shortName: 'TISCH Tumor Hypoxia', name: 'Clinical Tumor Microenvironment -> HSP90 + BiP + i20S Niche',
      decoderId: 'tisch', modality: 'Clinical ScRNA', bridgeHref: 'expression.html', paper: 'TISCH / Dong Tumor Atlas & Sepulveda UPR',
      deltas: { HSP90AA1: 2.35, HSPA5: 2.15, PSMB8: 2.02, ERN1: 1.76, CDK2: 1.48, RTEL1: -1.35, BAG3: 1.42, XBP1: 1.65, NFE2L2: 1.45, SQSTM1: 1.24, MAPT: -1.05 },
    },
    {
      id: 'hsp104_a503v_disagg', shortName: 'Hsp104 A503V 32 pN', name: 'Hsp104 A503V AAA+ Hexamer -> Cross-Beta Threading (32 pN)',
      decoderId: 'replogle', modality: 'CRISPR / OE', bridgeHref: 'llps-grammar.html?construct=TAU_P301L&cg=hsp104_a503v_disagg', paper: 'Mogk et al. (2018) DOC-09',
      deltas: { HSPA8: 2.30, DNAJB1: 2.55, HSPH1: 2.10, MAPT: -1.85, FUS: -1.60, TARDBP: -1.50, DDIT3: -1.42 },
    },
    {
      id: 'kapbeta2_tnpo1_nuclear', shortName: 'TNPO1 / Kapbeta2 12 pN', name: 'TNPO1 / Karyopherin-beta2 OE -> PY-NLS FUS Fluidization',
      decoderId: 'vcc', modality: 'CRISPR / OE', bridgeHref: 'llps-grammar.html?construct=FUS_FULL_WT&cg=kapbeta2_tnpo1_nuclear', paper: 'Wang (2018) & Babinchak (2020) DOC-04',
      deltas: { TNPO1: 2.85, FUS: -1.75, TARDBP: -1.10, EIF2AK1: -1.25, G3BP1: -0.95, XBP1: -0.60 },
    },
    {
      id: 'hsp47_serpinh1_oe', shortName: 'SERPINH1 / HSP47 OE', name: 'SERPINH1 (HSP47) OE -> BiP Displacement & IRE1a-NLD Clustering',
      decoderId: 'nadig', modality: 'CRISPR / OE', bridgeHref: 'llps-grammar.html?construct=ERN1_IRE1_NLD&cg=hsp47_serpinh1_oe', paper: 'Sepulveda et al. (2018) DOC-12',
      deltas: { SERPINH1: 2.72, HSPA5: -1.68, ERN1: 1.95, XBP1: 2.24, DDIT3: 0.65, ATP6V1A: 0.45 },
    },
    {
      id: 'cdk2_rb_e2f_surge', shortName: 'CDK2 / Rb R-Point', name: 'CDK2 + CCNE1 Activation -> Bistable RB1 Hyperphosphorylation',
      decoderId: 'sciplex', modality: 'Cell Cycle', bridgeHref: 'llps-grammar.html?construct=NPM1_WT&cg=cdk2_rb_e2f_surge', paper: 'Schwarz et al. (2018) DOC-08',
      deltas: { CDK2: 2.48, RB1: -1.85, RTEL1: 1.20, FUS: 0.45, DDIT3: -0.80 },
    },
    {
      id: 'vatpase_germline_reset', shortName: 'Germline V-ATPase Reset', name: 'Germline V-ATPase (ATP6V1A) -> Mitochondrial & Aggrephagy Reset',
      decoderId: 'emeraldbay', modality: 'Longevity Reset', bridgeHref: 'llps-grammar.html?construct=TAU_2N4R&cg=vatpase_germline_reset', paper: 'Shemesh/Bohnert (2018) DOC-15',
      deltas: { ATP6V1A: 2.65, HSPA8: 1.75, PRDX1: 1.45, MAPT: -1.35, BAG3: 1.15, SQSTM1: 0.92 },
    },
    {
      id: 'ago2_mir486_stress_granule', shortName: 'AGO2 / miR-486 SG', name: 'AGO2 / miR-486 Expression -> RNA Reentrant Coacervation Switch',
      decoderId: 'tahoe', modality: 'miRNA / RNP', bridgeHref: 'llps-grammar.html?construct=G3BP1_WT&cg=ago2_mir486_stress_granule', paper: 'Xue (2025) & Ribeiro (2019) DOC-02/05',
      deltas: { AGO2: 2.55, G3BP1: 1.82, FUS: 1.40, TARDBP: 0.95, DDIT3: -1.10, CDK2: -0.75 },
    },
    {
      id: 'poly_p_hsp33_holdase', shortName: 'polyP + Hsp33 Holdase', name: 'Inorganic Polyphosphate (polyP) -> ATP-Independent Amyloid Holdase',
      decoderId: 'l1000', modality: 'Small Molecule', bridgeHref: 'llps-grammar.html?construct=FUS_G156E&cg=poly_p_hsp33_holdase', paper: 'Reichmann (2018) & Xue (2025) DOC-02/14',
      deltas: { PRDX1: 1.88, NFE2L2: 1.72, PSMA5: 1.45, MAPT: -1.65, EIF2AK1: -1.45, FUS: -0.82 },
    },
    {
      id: 'med1_brd4_superenhancer', shortName: 'MED1 / BRD4 SE Locus', name: 'Super-Enhancer BRD4/MED1 Burst -> Transcriptional Puncta LLPS',
      decoderId: 'tisch', modality: 'Clinical ScRNA', bridgeHref: 'llps-grammar.html?construct=MED1_BRD4_SE&cg=med1_brd4_superenhancer', paper: 'Sabari (2018) & Xue (2025) Fig.3 DOC-02',
      deltas: { CDK2: 1.95, RB1: -1.30, FUS: 1.68, XBP1: 1.42, SERPINH1: 0.92, DDIT3: -0.75 },
    },
  ];

  function seededRng(seed) {
    let s = (seed >>> 0) || 42;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function simulatePerturbation({ perturbationId = 'heatshock_dnajb1_oe', decoderId = null, matchAssay = true, modelMode = 'cellgemma', seed = 42 } = {}) {
    const pert = PERTURBATIONS.find(p => p.id === perturbationId) || PERTURBATIONS[0];
    const targetDec = DECODERS.find(d => d.id === (decoderId || pert.decoderId)) || DECODERS[0];
    const usedDecoder = matchAssay ? DECODERS.find(d => d.id === pert.decoderId) || targetDec : DECODERS.find(d => d.id !== pert.decoderId) || targetDec;
    const isMatched = usedDecoder.id === pert.decoderId;

    const allGenes = Object.keys(GENE_META);
    const baseline = allGenes.map((g, i) => Number((4.8 - i * 0.08).toFixed(2)));
    const meanShift = allGenes.map((_, i) => Number((0.18 * Math.sin(i * 0.4) + 0.08).toFixed(3)));

    const geneRows = allGenes.map((g, idx) => {
      const obsLfc = (pert.deltas[g] || 0) + meanShift[idx] * 0.5;
      const scalePenalty = isMatched ? 1.0 : 1.48;
      const biasPenalty = isMatched ? 0.0 : -0.32;
      const predLfc = modelMode === 'meanshift'
        ? meanShift[idx]
        : (obsLfc * 0.94 + meanShift[idx] * 0.06) * scalePenalty + biasPenalty;
      const residual = obsLfc - meanShift[idx];
      return {
        gene: g,
        ensembl: GENE_META[g].ensembl,
        role: GENE_META[g].role,
        baselineExpr: baseline[idx],
        obsLfc: Number(obsLfc.toFixed(3)),
        predLfc: Number(predLfc.toFixed(3)),
        residualToken: (residual >= 0 ? '+' : '-') + g,
        absResidual: Math.abs(residual),
      };
    });

    const sortedResidual = [...geneRows].sort((a, b) => b.absResidual - a.absResidual);
    const baselineSentence = [...geneRows].sort((a, b) => b.baselineExpr - a.baselineExpr).slice(0, 10).map(r => r.gene);
    const pertSentence = [...geneRows].sort((a, b) => (b.baselineExpr + b.predLfc) - (a.baselineExpr + a.predLfc)).slice(0, 10).map(r => r.gene);
    const residualTokens = sortedResidual.slice(0, 6).map(r => r.residualToken);

    const n = geneRows.length;
    const meanP = geneRows.reduce((s, r) => s + r.predLfc, 0) / n;
    const meanO = geneRows.reduce((s, r) => s + r.obsLfc, 0) / n;
    let num = 0, dp = 0, dObs = 0, sqErr = 0;
    geneRows.forEach(r => {
      const ap = r.predLfc - meanP, ao = r.obsLfc - meanO;
      num += ap * ao; dp += ap * ap; dObs += ao * ao;
      sqErr += (r.predLfc - r.obsLfc) ** 2;
    });
    const pearsonDelta = Number((num / Math.sqrt(Math.max(1e-12, dp * dObs))).toFixed(4));
    const rmse = Number(Math.sqrt(sqErr / n).toFixed(4));

    // Generate 160 single-cell latent trajectory manifold coordinates (Control vs Perturbed)
    const rng = seededRng(seed + allGenes.indexOf(sortedResidual[0].gene));
    const dxShift = Math.cos(PERTURBATIONS.indexOf(pert) * 0.78) * 1.45 * (modelMode === 'meanshift' ? 0.35 : 1.0);
    const dyShift = Math.sin(PERTURBATIONS.indexOf(pert) * 0.78) * 1.25 * (modelMode === 'meanshift' ? 0.35 : 1.0);
    const cells = [];
    for (let i = 0; i < 80; i++) {
      const cx = (rng() - 0.5) * 1.15 - 0.65;
      const cy = (rng() - 0.5) * 1.05 - 0.35;
      cells.push({ type: 'ctrl', x: cx, y: cy, label: baselineSentence[0] });
      cells.push({
        type: 'pert',
        x: cx + dxShift + (rng() - 0.5) * (isMatched ? 0.28 : 0.65),
        y: cy + dyShift + (rng() - 0.5) * (isMatched ? 0.28 : 0.65),
        label: residualTokens[0],
      });
    }

    const predMap = Object.fromEntries(geneRows.map(r => [r.gene, r.predLfc]));
    const chapDrive = ((predMap.HSPA8 || 0) + (predMap.DNAJB1 || 0) + (predMap.HSPH1 || 0)) / 3.0;
    const rosDrive = ((predMap.NFE2L2 || 0) + (predMap.PRDX1 || 0) + (predMap.EIF2AK1 || 0) + (predMap.PSMA5 || 0)) / 4.0;
    const uprDrive = ((predMap.ERN1 || 0) + (predMap.XBP1 || 0) + (predMap.SERPINH1 || 0) - (predMap.HSPA5 || 0)) / 4.0;
    const htrecDrive = (predMap.MSH2 || 0) - (predMap.RTEL1 || 0);

    let llpsRegime = 'Basal Proteostasis Homeostasis';
    let targetConstruct = 'TAU_2N4R';
    let targetProteostasis = 'none';
    if (pert.id === 'lipoamide_sg_rescue') {
      llpsRegime = 'Stress Granule Fluidization (Lipoamide -> Low L/G/F Arrest)';
      targetConstruct = 'FUS_G156E';
      targetProteostasis = 'lipoamide';
    } else if (pert.id === 'hsp104_a503v_disagg') {
      llpsRegime = 'AAA+ Hsp104 A503V Cross-Beta Unwinding (32 pN Extraction)';
      targetConstruct = 'TAU_P301L';
      targetProteostasis = 'hsp70_hsp104';
    } else if (pert.id === 'kapbeta2_tnpo1_nuclear') {
      llpsRegime = 'TNPO1 / Karyopherin-beta2 PY-NLS Chaperoning (12 pN)';
      targetConstruct = 'FUS_FULL_WT';
      targetProteostasis = 'kapbeta2';
    } else if (pert.id === 'hsp47_serpinh1_oe') {
      llpsRegime = 'Hsp47 Displaces BiP -> IRE1alpha-NLD UPRosome Clustering';
      targetConstruct = 'ERN1_IRE1_NLD';
      targetProteostasis = 'hsp70_hsp110';
    } else if (pert.id === 'cdk2_rb_e2f_surge') {
      llpsRegime = 'CyclinE-Cdk2 / RB1 R-Point -> Nucleolar Co-Condensation Surge';
      targetConstruct = 'NPM1_WT';
      targetProteostasis = 'none';
    } else if (pert.id === 'vatpase_germline_reset') {
      llpsRegime = 'Germline V-ATPase + ATP Burst -> Aged Condensate Clearance';
      targetConstruct = 'TAU_2N4R';
      targetProteostasis = 'hsp70_hsp110';
    } else if (pert.id === 'ago2_mir486_stress_granule') {
      llpsRegime = 'AGO2 / miR-486 RNA Shift -> Reentrant SG Coacervation';
      targetConstruct = 'G3BP1_WT';
      targetProteostasis = 'none';
    } else if (pert.id === 'poly_p_hsp33_holdase') {
      llpsRegime = 'Inorganic polyP Amyloid Holdase Shielding';
      targetConstruct = 'FUS_G156E';
      targetProteostasis = 'polyp';
    } else if (pert.id === 'med1_brd4_superenhancer') {
      llpsRegime = 'MED1 / BRD4 Super-Enhancer Puncta Co-Condensation';
      targetConstruct = 'MED1_BRD4_SE';
      targetProteostasis = 'none';
    } else if (chapDrive >= 0.9) {
      llpsRegime = 'Active Hsp70+DNAJB1+Hsp110 Disaggregation (15 pN Pulling)';
      targetConstruct = 'TAU_2N4R';
      targetProteostasis = 'hsp70_hsp110';
    } else if (rosDrive >= 0.8) {
      llpsRegime = 'HOCl Oxidative Stress: -50% ATP, +40% polyP & 20S Proteasome';
      targetConstruct = 'FUS_G156E';
      targetProteostasis = 'polyp';
    } else if (pert.id === 'actd_nucleolar_shutoff') {
      llpsRegime = 'Nucleolar rRNA Depletion -> FIB1/NPM1 Cap Layering Inversion';
      targetConstruct = 'NPM1_WT';
      targetProteostasis = 'none';
    } else if (pert.id === 'fus_tardbp_kd_vcc') {
      llpsRegime = 'RNP Scaffold Depletion -> Raised Apparent c_sat';
      targetConstruct = 'FUS_WT';
      targetProteostasis = 'kapbeta2';
    } else if (uprDrive <= -0.6) {
      llpsRegime = 'BiP Lock on IRE1alpha-NLD -> Blunted ER UPRosome Clustering';
      targetConstruct = 'ERN1_IRE1_NLD';
      targetProteostasis = 'none';
    } else if (htrecDrive >= 1.5) {
      llpsRegime = 'RTEL1 Loss -> 27x Ht-REC Homeologous Recombination Surge';
      targetConstruct = 'FUS_LCD_WT';
      targetProteostasis = 'none';
    } else if ((predMap.BAG3 || 0) > 1.2) {
      llpsRegime = '26S Proteasome Block -> Compensatory BAG3/p62 Aggrephagy';
      targetConstruct = 'SNCA_SYN';
      targetProteostasis = 'shsp';
    }

    const llpsImpact = {
      regime: llpsRegime,
      chapDrive: Number(chapDrive.toFixed(3)),
      rosDrive: Number(rosDrive.toFixed(3)),
      uprDrive: Number(uprDrive.toFixed(3)),
      htrecDrive: Number(htrecDrive.toFixed(3)),
      targetConstruct,
      targetProteostasis,
      llpsHref: `llps.html?construct=${encodeURIComponent(targetConstruct === 'NPM1_WT' || targetConstruct === 'FUS_WT' ? 'FUS_G156E' : targetConstruct)}&pert=${encodeURIComponent(pert.id)}`,
      grammarHref: `llps-grammar.html?construct=${encodeURIComponent(targetConstruct)}&proteostasis=${encodeURIComponent(targetProteostasis)}&cg=${encodeURIComponent(pert.id)}&step=4`,
    };

    return {
      spec: SPEC,
      perturbation: pert,
      decoder: usedDecoder,
      nativeDecoder: DECODERS.find(d => d.id === pert.decoderId),
      isMatched,
      modelMode,
      pearsonDelta,
      rmse,
      baselineSentence,
      pertSentence,
      residualTokens,
      topGenes: sortedResidual,
      decoders: DECODERS,
      llpsImpact,
      cells,
    };
  }

  return { SPEC, DECODERS, GENE_META, PERTURBATIONS, simulatePerturbation };
})();

if (typeof globalThis !== 'undefined') globalThis.CellGemmaEngine = CellGemmaEngine;
if (typeof module !== 'undefined' && module.exports) module.exports = CellGemmaEngine;
