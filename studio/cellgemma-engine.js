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
      cells,
    };
  }

  return { SPEC, DECODERS, GENE_META, PERTURBATIONS, simulatePerturbation };
})();

if (typeof globalThis !== 'undefined') globalThis.CellGemmaEngine = CellGemmaEngine;
if (typeof module !== 'undefined' && module.exports) module.exports = CellGemmaEngine;
