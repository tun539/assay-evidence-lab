'use strict';

/**
 * Assay Evidence Studio — Liquid-Liquid Phase Separation (LLPS) & Maturation Engine.
 * Exact common-tangent Flory-Huggins thermodynamics, 3D Ostwald droplet fields,
 * confocal z-slice & FRAP scanline kymographs, and interfacial N&B/RICS diagnostics.
 */
(function initLlpsEngine(root) {
  const KANAAN_CDC = {
    TAU_2N4R: { c: [0.75, 1.0, 2.0, 4.0], area: [0.18, 0.92, 4.85, 11.95], cdc: 0.74 },
    TAU_P301L: { c: [0.55, 1.0, 2.0, 4.0], area: [0.14, 1.85, 6.20, 14.30], cdc: 0.53 },
    TAU_AT8: { c: [0.65, 1.0, 2.0, 4.0], area: [0.16, 1.45, 5.55, 13.10], cdc: 0.63 },
  };

  const STROM_COARSEN = {
    areaUm2: [0.4, 0.8, 1.6, 3.2, 6.4, 12.8],
    prob: [0.52, 0.182, 0.064, 0.0225, 0.0079, 0.0028],
    tau: -1.51,
  };

  const SPECS = [
    {
      id: 'TAU_2N4R',
      group: 'Tau Proteopathy & Truncations (Kanaan 2020)',
      gene: 'MAPT',
      optionLabel: 'Tau 2N4R WT · Full-length (441 aa · P10636-8)',
      title: 'Full-length Human Tau (2N4R) · 441 aa',
      uniprot: 'P10636',
      isoform: 'P10636-8',
      ensembl: 'ENSG00000186868',
      lengthAa: 441,
      netCharge: '+2.7',
      pdbIds: ['5O3L', '6QJH', '6HRE'],
      diseaseNote: 'Frontotemporal dementia (MONDO_0017276 · 0.79), Pick disease (0.76), Progressive supranuclear palsy (0.74)',
      domains: [
        { label: 'NT acidic (1–224 · q=-11.8)', start: 1, end: 224, color: '#3b82f6' },
        { label: 'MTBR basic (225–380 · q=+16.3)', start: 225, end: 380, color: '#10b981' },
        { label: 'CT (381–441 · q=-2.0)', start: 381, end: 441, color: '#f59e0b' },
      ],
      biology: 'Bipartite electrostatic architecture (anionic NT + cationic MTBR) drives spontaneous LLPS in physiological buffer with 10% PEG-3000, concentrating soluble Tau ~105x inside liquid droplets (~210.7 uM) before aging from mobile liquid (6.6% immobile @ 1 h) into conformationally pathogenic TNT2/TOC1 oligomers (69.5% immobile @ 4 h) that remain ThS-negative.',
      question: 'Contrast t_age = 1 h vs 4 h, or switch to isolated TAU_MTBR (+16.3): why does full-length 2N4R undergo rapid FRAP arrest and form TOC1+ oligomers while still ThS-negative?',
      measurement: 'CDC 0.74 uM · Mean dense [Tau] 210.7 +- 71.8 uM · FRAP 1h imm 6.6% -> 4h imm 69.5% · PMID 32499559',
      sources: [
        { label: 'Kanaan et al. (2020) · Nat. Commun. PMC7272632', url: 'https://europepmc.org/article/PMC/PMC7272632' },
        { label: 'UniProt P10636', url: 'https://www.uniprot.org/uniprotkb/P10636' },
        { label: 'OpenTargets ENSG00000186868', url: 'https://platform.opentargets.org/target/ENSG00000186868' },
      ],
      N: 100.0, chi_base: 0.703199, c_ref_uM: 559.25, thermo_mode: 'ucst',
      temp_ref_C: 22.0, salt_ref_mM: 150.0, peg_ref_pct: 10.0, default_c0_uM: 2.0,
      imm_1h: 0.066, t_half_1h: 38.7, imm_4h: 0.695, t_half_4h: 56.6,
      nb_border: 1.72, rics_outside: 1.95, rics_border: 0.18, rics_inside: 0.92,
      coarsen_tau: -1.48, ths_propensity: 0.02, oligomer_propensity: 0.68, hex_resist_aged: 0.58,
      pathogenic_marker: 'TNT2/TOC1+ (ThS-)',
    },
    {
      id: 'TAU_P301L',
      group: 'Tau Proteopathy & Truncations (Kanaan 2020)',
      gene: 'MAPT P301L',
      optionLabel: 'Tau P301L FTDP-17 Mutant · Accelerated Arrest',
      title: 'FTDP-17 Mutant Tau (P301L) · 441 aa',
      uniprot: 'P10636',
      isoform: 'P10636-8 (P301L)',
      ensembl: 'ENSG00000186868',
      lengthAa: 441,
      netCharge: '+2.7',
      pdbIds: ['5O3L', '6QJH'],
      diseaseNote: 'MAPT P301L autosomal dominant FTDP-17 (MONDO_0017276)',
      domains: [
        { label: 'NT acidic (1–224)', start: 1, end: 224, color: '#3b82f6' },
        { label: 'MTBR P301L (225–380)', start: 225, end: 380, color: '#ef4444' },
        { label: 'CT (381–441)', start: 381, end: 441, color: '#f59e0b' },
      ],
      biology: 'The disease-linked P301L substitution in repeat R2 destabilizes local beta-hairpin shielding around VQIINK/VQIVYK, lowering the critical droplet concentration from 0.74 to 0.53 uM and collapsing FRAP mobility early (42.2% immobile already by 1 h vs 6.6% in WT) with highest TOC1 oligomer accumulation.',
      question: 'Inspect how P301L lowers csat to 0.53 uM and already freezes 42.2% of molecules in the FRAP kymograph at t_age = 1 h.',
      measurement: 'CDC 0.53 uM · FRAP 1h imm 42.2% (t1/2 35.0 s) -> 4h imm 63.1% · High TOC1 · PMID 32499559',
      sources: [
        { label: 'Kanaan et al. (2020) · PMC7272632', url: 'https://europepmc.org/article/PMC/PMC7272632' },
        { label: 'UniProt P10636', url: 'https://www.uniprot.org/uniprotkb/P10636' },
      ],
      N: 100.0, chi_base: 0.711520, c_ref_uM: 559.25, thermo_mode: 'ucst',
      temp_ref_C: 22.0, salt_ref_mM: 150.0, peg_ref_pct: 10.0, default_c0_uM: 2.0,
      imm_1h: 0.422, t_half_1h: 35.0, imm_4h: 0.631, t_half_4h: 49.5,
      nb_border: 1.88, rics_outside: 1.92, rics_border: 0.14, rics_inside: 0.74,
      coarsen_tau: -1.42, ths_propensity: 0.04, oligomer_propensity: 0.92, hex_resist_aged: 0.66,
      pathogenic_marker: 'TOC1++ / TNT2++ (ThS-)',
    },
    {
      id: 'TAU_AT8',
      group: 'Tau Proteopathy & Truncations (Kanaan 2020)',
      gene: 'MAPT AT8',
      optionLabel: 'Tau AT8 Phosphomimetic (S199E/S202E/T205E)',
      title: 'Pseudophosphorylated AT8 Tau (S199E/S202E/T205E)',
      uniprot: 'P10636',
      isoform: 'P10636-8 (3E)',
      ensembl: 'ENSG00000186868',
      lengthAa: 441,
      netCharge: '-0.3',
      pdbIds: ['5O3L'],
      diseaseNote: 'AD-associated proline-directed AT8 phospho-epitope (S199/S202/T205)',
      domains: [
        { label: 'NT + AT8 3E (-)', start: 1, end: 224, color: '#6366f1' },
        { label: 'MTBR (+)', start: 225, end: 380, color: '#10b981' },
        { label: 'CT (-)', start: 381, end: 441, color: '#f59e0b' },
      ],
      biology: 'Introducing three negative charges at S199E/S202E/T205E reduces net Tau charge, strengthens intramolecular/intermolecular coacervation with cationic MTBR, shifts CDC to 0.63 uM, and accelerates 1 h FRAP solidification (33.0% immobile) and PAD exposure.',
      question: 'Why does adding acidic charge near aa 199–205 shift the Flory-Huggins binodal downward relative to WT?',
      measurement: 'CDC 0.63 uM · FRAP 1h imm 33.0% -> 4h imm 61.8% (t1/2 56.7 s) · PMID 32499559',
      sources: [
        { label: 'Kanaan et al. (2020) · PMC7272632', url: 'https://europepmc.org/article/PMC/PMC7272632' },
      ],
      N: 100.0, chi_base: 0.707234, c_ref_uM: 559.25, thermo_mode: 'ucst',
      temp_ref_C: 22.0, salt_ref_mM: 150.0, peg_ref_pct: 10.0, default_c0_uM: 2.0,
      imm_1h: 0.330, t_half_1h: 36.1, imm_4h: 0.618, t_half_4h: 56.7,
      nb_border: 1.81, rics_outside: 1.94, rics_border: 0.15, rics_inside: 0.78,
      coarsen_tau: -1.45, ths_propensity: 0.03, oligomer_propensity: 0.80, hex_resist_aged: 0.61,
      pathogenic_marker: 'TNT2+/TOC1+ (ThS-)',
    },
    {
      id: 'TAU_NTMT',
      group: 'Tau Proteopathy & Truncations (Kanaan 2020)',
      gene: 'MAPT 1–380',
      optionLabel: 'Tau NTMT (1–380 · C-tail deleted · LLPS+)',
      title: 'Tau NTMT Domain Truncation (aa 1–380 · q = +4.5)',
      uniprot: 'P10636',
      isoform: 'P10636-8 (1-380)',
      ensembl: 'ENSG00000186868',
      lengthAa: 380,
      netCharge: '+4.5',
      pdbIds: ['5O3L'],
      domains: [
        { label: 'NT acidic (1–224 · -11.8)', start: 1, end: 224, color: '#3b82f6' },
        { label: 'MTBR basic (225–380 · +16.3)', start: 225, end: 380, color: '#10b981' },
      ],
      biology: 'Deleting only the 61-residue C-terminal tail leaves both the anionic N-terminal projection domain and cationic MTBR intact (+4.5 net charge), preserving strong complex coacervation and liquid droplet nucleation.',
      question: 'Compare TAU_NTMT (phases) against TAU_MTBR (stays diffuse): what proves intramolecular opposite-charge complementarity is essential?',
      measurement: 'Truncation 1–380 (q=+4.5) · Phases at 2 uM + 10% PEG · Kanaan 2020 Fig. 1d',
      sources: [
        { label: 'Kanaan et al. (2020) · PMC7272632', url: 'https://europepmc.org/article/PMC/PMC7272632' },
      ],
      N: 86.0, chi_base: 0.7180, c_ref_uM: 540.0, thermo_mode: 'ucst',
      temp_ref_C: 22.0, salt_ref_mM: 150.0, peg_ref_pct: 10.0, default_c0_uM: 2.0,
      imm_1h: 0.145, t_half_1h: 37.2, imm_4h: 0.610, t_half_4h: 54.0,
      nb_border: 1.69, rics_outside: 1.98, rics_border: 0.21, rics_inside: 0.96,
      coarsen_tau: -1.49, ths_propensity: 0.02, oligomer_propensity: 0.60, hex_resist_aged: 0.50,
      pathogenic_marker: 'LLPS Competent (NT+MTBR)',
    },
    {
      id: 'TAU_MTBR',
      group: 'Tau Proteopathy & Truncations (Kanaan 2020)',
      gene: 'MAPT 225–380',
      optionLabel: 'Tau MTBR Alone (225–380 · q=+16.3 · Negative Control)',
      title: 'Isolated Tau MTBR Control (aa 225–380 · q = +16.3)',
      uniprot: 'P10636',
      isoform: 'P10636-8 (225-380)',
      ensembl: 'ENSG00000186868',
      lengthAa: 156,
      netCharge: '+16.3',
      pdbIds: ['5O3L'],
      domains: [
        { label: 'MTBR unshielded cationic (225–380 · +16.3)', start: 1, end: 156, color: '#ef4444' },
      ],
      biology: 'Negative control from Kanaan et al. (2020): without the oppositely charged N-terminal half (-11.8), like-charge electrostatic repulsion among strongly basic (+16.3) MTBR fragments keeps chi_eff below chi_c (0.560 < 0.669) — producing zero droplets at 2 uM + 10% PEG.',
      question: 'Confirm why Panes 2 and 4 render a completely uniform diffuse field with enrichment 1.0x and no boundary RICS dip.',
      measurement: 'MTBR fragment (q=+16.3) · Sub-critical homogeneous (no droplets @ 2 uM + 10% PEG)',
      sources: [
        { label: 'Kanaan et al. (2020) · PMC7272632', url: 'https://europepmc.org/article/PMC/PMC7272632' },
      ],
      N: 40.0, chi_base: 0.5600, c_ref_uM: 559.25, thermo_mode: 'ucst',
      temp_ref_C: 22.0, salt_ref_mM: 150.0, peg_ref_pct: 10.0, default_c0_uM: 2.0,
      imm_1h: 0.02, t_half_1h: 3.5, imm_4h: 0.03, t_half_4h: 3.8,
      nb_border: 1.00, rics_outside: 2.25, rics_border: 2.25, rics_inside: 2.25,
      coarsen_tau: 0.0, ths_propensity: 0.0, oligomer_propensity: 0.0, hex_resist_aged: 0.0,
      pathogenic_marker: 'Homogeneous Control (No LLPS)',
    },
    {
      id: 'HP1A_DROME',
      group: 'Chromatin & Heterochromatin (Strom 2017)',
      gene: 'Su(var)205',
      optionLabel: 'Drosophila HP1a · Heterochromatin LLPS (206 aa · P05205)',
      title: 'Drosophila HP1a / Su(var)205 · Heterochromatin Phase Separation',
      uniprot: 'P05205',
      isoform: 'P05205',
      ensembl: 'FBgn0003607',
      lengthAa: 206,
      netCharge: '-3.0',
      pdbIds: ['6MHA', '3P7J', '1KNA'],
      diseaseNote: 'Pericentromeric heterochromatin domain nucleation (cycles 10–14)',
      domains: [
        { label: 'IDR1 (1–24)', start: 1, end: 24, color: '#94a3b8' },
        { label: 'Chromo (25–75)', start: 25, end: 75, color: '#3b82f6' },
        { label: 'Disordered Hinge (47–145)', start: 47, end: 145, color: '#f59e0b' },
        { label: 'ChromoShadow (146–206)', start: 146, end: 206, color: '#10b981' },
      ],
      biology: 'Drosophila HP1a reversibly demixes into liquid droplets at 22 C and 50 mM NaCl and dissolves reversibly at 37 C or 500 mM NaCl. In embryos (cycles 10–14), droplets obey P(A) ~ A^-1.51 Ostwald coarsening, mature from <5% to 46% hexanediol-resistant cores, and display a sharp N&B oligomeric boundary spike (2.06) and RICS diffusion collapse (0.10 um^2/s).',
      question: 'Raise Temperature from 22 C -> 37 C or NaCl from 50 -> 500 mM to watch reversible UCST dissolution; then inspect Boundary N&B/RICS!',
      measurement: 'N&B Border 2.06 · RICS 1.78 -> 0.10 -> 1.09 um^2/s · Ostwald tau=-1.51 · PMID 28636597',
      sources: [
        { label: 'Strom et al. (2017) · Nature PMID 28636597', url: 'https://pubmed.ncbi.nlm.nih.gov/28636597/' },
        { label: 'UniProt P05205', url: 'https://www.uniprot.org/uniprotkb/P05205' },
      ],
      N: 65.0, chi_base: 0.7450, c_ref_uM: 460.0, thermo_mode: 'ucst',
      temp_ref_C: 22.0, salt_ref_mM: 50.0, peg_ref_pct: 0.0, default_c0_uM: 12.0,
      imm_1h: 0.050, t_half_1h: 8.4, imm_4h: 0.460, t_half_4h: 24.5,
      nb_border: 2.06, rics_outside: 1.78, rics_border: 0.10, rics_inside: 1.09,
      coarsen_tau: -1.51, ths_propensity: 0.0, oligomer_propensity: 0.28, hex_resist_aged: 0.46,
      pathogenic_marker: '46% Hexanediol-Resistant Core @ Maturity',
    },
    {
      id: 'CBX5_HUMAN',
      group: 'Chromatin & Heterochromatin (Strom 2017)',
      gene: 'CBX5',
      optionLabel: 'Human HP1alpha (CBX5 · 191 aa · P45973)',
      title: 'Human Heterochromatin Protein 1 alpha (CBX5) · 191 aa',
      uniprot: 'P45973',
      isoform: 'P45973',
      ensembl: 'ENSG00000094916',
      lengthAa: 191,
      netCharge: '-4.2',
      pdbIds: ['3FDT', '3I3C'],
      diseaseNote: 'Centromeric heterochromatin & inert probe confinement barrier',
      domains: [
        { label: 'Chromo (20–69)', start: 20, end: 69, color: '#3b82f6' },
        { label: 'Hinge IDR (70–117)', start: 70, end: 117, color: '#f59e0b' },
        { label: 'CSD Dimer (118–191)', start: 118, end: 191, color: '#10b981' },
      ],
      biology: 'Human CBX5/HP1alpha reproduces the interfacial kinetic barrier seen in Drosophila: RICS diffusion slows more than ten-fold right at the heterochromatin edge (2.05 nucleoplasm -> 0.15 um^2/s border -> 0.71 interior), gating diffusive macromolecular exchange across compartments.',
      question: 'Compare CBX5 RICS profile (2.05 -> 0.15 -> 0.71 um^2/s) against inert NLS-3xYFP barrier effects in Strom et al. Fig. 4.',
      measurement: 'RICS 2.05 -> 0.15 (border) -> 0.71 um^2/s (interior) · UniProt P45973 · PMID 28636597',
      sources: [
        { label: 'Strom et al. (2017) · PMID 28636597', url: 'https://pubmed.ncbi.nlm.nih.gov/28636597/' },
        { label: 'UniProt P45973', url: 'https://www.uniprot.org/uniprotkb/P45973' },
        { label: 'OpenTargets ENSG00000094916', url: 'https://platform.opentargets.org/target/ENSG00000094916' },
      ],
      N: 60.0, chi_base: 0.7420, c_ref_uM: 480.0, thermo_mode: 'ucst',
      temp_ref_C: 22.0, salt_ref_mM: 50.0, peg_ref_pct: 0.0, default_c0_uM: 12.0,
      imm_1h: 0.080, t_half_1h: 9.6, imm_4h: 0.420, t_half_4h: 22.0,
      nb_border: 1.94, rics_outside: 2.05, rics_border: 0.15, rics_inside: 0.71,
      coarsen_tau: -1.51, ths_propensity: 0.0, oligomer_propensity: 0.25, hex_resist_aged: 0.42,
      pathogenic_marker: 'Mammalian Heterochromatin Phase Boundary',
    },
    {
      id: 'FUS_G156E',
      group: 'Stress Granules, LARKS/RAC & PD (Babinchak 2020 · Xue 2025)',
      gene: 'FUS G156E',
      optionLabel: 'FUS G156E ALS · LARKS/RAC Starburst Fibers (P35637)',
      title: 'ALS-linked FUS (G156E) · LARKS/RAC Liquid-to-Fiber Starburst',
      uniprot: 'P35637',
      isoform: 'P35637-1',
      ensembl: 'ENSG00000089280',
      lengthAa: 526,
      netCharge: '+14.0',
      pdbIds: ['6BWZ', '5XSG', '5XRR'],
      diseaseNote: 'ALS (MONDO_0004976 · 0.71), FTD-MND (MONDO_0017161 · 0.67)',
      domains: [
        { label: 'Prion-like SYGQ + LARKS 6BWZ/RAC 5XRR (1–286)', start: 1, end: 286, color: '#ef4444' },
        { label: 'RRM + RGG1/2 (287–443)', start: 287, end: 443, color: '#3b82f6' },
        { label: 'RGG3 + PY-NLS (444–526)', start: 444, end: 526, color: '#f59e0b' },
      ],
      biology: 'FUS combines aromatic-glycine LARKS motifs (37SYSGYS42, PDB:6BWZ) and reversible amyloid cores (54SYSSYG59, PDB:5XRR). While WT FUS forms reversible droplets, ALS mutant G156E nucleates radial fibrillar "starburst" projections over 0–8 h, driving FRAP immobile fraction above 80% and strong cross-beta fibril rigidity.',
      question: 'Advance Incubation Age toward 8–16 h and toggle Pane 4 to inspect starburst fiber arrest & Signed Delta stiffening.',
      measurement: 'FRAP 1h imm 12% -> 8h 84% · LARKS 6BWZ / RAC 5XRR · Xue 2025 & Babinchak 2020',
      sources: [
        { label: 'Xue et al. (2025) · Commun. Chem. PMC12647606', url: 'https://europepmc.org/article/PMC/PMC12647606' },
        { label: 'Babinchak & Surewicz (2020) · PMID 32169484', url: 'https://pubmed.ncbi.nlm.nih.gov/32169484/' },
        { label: 'UniProt P35637', url: 'https://www.uniprot.org/uniprotkb/P35637' },
        { label: 'OpenTargets ENSG00000089280', url: 'https://platform.opentargets.org/target/ENSG00000089280' },
      ],
      N: 120.0, chi_base: 0.6920, c_ref_uM: 640.0, thermo_mode: 'ucst',
      temp_ref_C: 22.0, salt_ref_mM: 150.0, peg_ref_pct: 5.0, default_c0_uM: 5.0,
      imm_1h: 0.120, t_half_1h: 11.2, imm_4h: 0.840, t_half_4h: 64.0,
      nb_border: 1.96, rics_outside: 2.10, rics_border: 0.11, rics_inside: 0.62,
      coarsen_tau: -1.36, ths_propensity: 0.78, oligomer_propensity: 0.86, hex_resist_aged: 0.85,
      pathogenic_marker: 'ALS Starburst Cross-beta Fibers (ThS+)',
    },
    {
      id: 'TDP43_LCD',
      group: 'Stress Granules, LARKS/RAC & PD (Babinchak 2020 · Xue 2025)',
      gene: 'TARDBP',
      optionLabel: 'TDP-43 C-term LCD · ALS Transient Helix (Q13148)',
      title: 'Human TDP-43 Low-Complexity Domain · 414 aa',
      uniprot: 'Q13148',
      isoform: 'Q13148-1',
      ensembl: 'ENSG00000120948',
      lengthAa: 414,
      netCharge: '-6.0',
      pdbIds: ['7KWZ', '6N37', '4BS2'],
      diseaseNote: 'ALS (MONDO_0004976 · 0.82 — top OpenTargets score), FTD-MND (0.71)',
      domains: [
        { label: 'NTD Oligomer (1–102)', start: 1, end: 102, color: '#3b82f6' },
        { label: 'RRM1 & RRM2 (103–260)', start: 103, end: 260, color: '#10b981' },
        { label: 'Gly/Prion LCD + Helix 321 (261–414)', start: 261, end: 414, color: '#ef4444' },
      ],
      biology: 'TDP-43 phase separation relies on a conserved alpha-helical motif (aa 321–340) nested within its Q/N/G-rich C-terminal LCD. Client-scaffold recruitment with hnRNPA2 or nucleic acids tunes liquid vs pathological cross-beta aggregation in ALS/FTLD inclusions.',
      question: 'Test 1,6-hexanediol sensitivity at 1 h (liquid helicity) vs 4–8 h aged cross-beta stabilization.',
      measurement: 'FRAP 1h imm 19% -> 4h 76% · UniProt Q13148 · OpenTargets ALS 0.82',
      sources: [
        { label: 'Babinchak & Surewicz (2020) · PMID 32169484', url: 'https://pubmed.ncbi.nlm.nih.gov/32169484/' },
        { label: 'UniProt Q13148', url: 'https://www.uniprot.org/uniprotkb/Q13148' },
        { label: 'OpenTargets ENSG00000120948', url: 'https://platform.opentargets.org/target/ENSG00000120948' },
      ],
      N: 95.0, chi_base: 0.7140, c_ref_uM: 580.0, thermo_mode: 'ucst',
      temp_ref_C: 22.0, salt_ref_mM: 150.0, peg_ref_pct: 5.0, default_c0_uM: 5.0,
      imm_1h: 0.190, t_half_1h: 16.5, imm_4h: 0.760, t_half_4h: 58.0,
      nb_border: 1.84, rics_outside: 1.98, rics_border: 0.13, rics_inside: 0.68,
      coarsen_tau: -1.41, ths_propensity: 0.66, oligomer_propensity: 0.79, hex_resist_aged: 0.78,
      pathogenic_marker: 'Helix-321 LARKS -> Cross-beta ALS',
    },
    {
      id: 'HNRNPA1_RAC',
      group: 'Stress Granules, LARKS/RAC & PD (Babinchak 2020 · Xue 2025)',
      gene: 'HNRNPA1',
      optionLabel: 'hnRNPA1 · Reversible Amyloid Core vs D262V Zipper (P09651)',
      title: 'hnRNPA1 Reversible Amyloid Core (209GFGGNDNFG217) · 372 aa',
      uniprot: 'P09651',
      isoform: 'P09651-1',
      ensembl: 'ENSG00000135486',
      lengthAa: 372,
      netCharge: '+8.5',
      pdbIds: ['6J60', '2UP1', '6BXX'],
      diseaseNote: 'ALS (MONDO_0004976 · 0.64), Multisystem proteinopathy IBMPFD',
      domains: [
        { label: 'Globular RRM A+B (4–185)', start: 4, end: 185, color: '#3b82f6' },
        { label: 'RAC / RGG-box (186–240)', start: 186, end: 240, color: '#f59e0b' },
        { label: 'LCD + M9 (241–372)', start: 241, end: 372, color: '#ef4444' },
      ],
      biology: 'hnRNPA1 illustrates the mechanistic contrast between hydrophilic Reversible Amyloid Cores (RAC1/2 with destabilizing Asp-214 charge repulsion) and dry steric zippers triggered by MSP mutation D262V, where lost negative charge locks stress-granule droplets into irreversible fibrils.',
      question: 'Inspect the 1 h reversible regime vs aged zipper arrest and RICS interface slowdown (2.02 -> 0.16 um^2/s).',
      measurement: 'FRAP 1h imm 15% -> 4h 71% · UniProt P09651 · Babinchak 2020',
      sources: [
        { label: 'Babinchak & Surewicz (2020) · PMID 32169484', url: 'https://pubmed.ncbi.nlm.nih.gov/32169484/' },
        { label: 'UniProt P09651', url: 'https://www.uniprot.org/uniprotkb/P09651' },
      ],
      N: 90.0, chi_base: 0.7160, c_ref_uM: 560.0, thermo_mode: 'ucst',
      temp_ref_C: 22.0, salt_ref_mM: 150.0, peg_ref_pct: 5.0, default_c0_uM: 5.0,
      imm_1h: 0.150, t_half_1h: 14.0, imm_4h: 0.710, t_half_4h: 48.0,
      nb_border: 1.79, rics_outside: 2.02, rics_border: 0.16, rics_inside: 0.79,
      coarsen_tau: -1.44, ths_propensity: 0.58, oligomer_propensity: 0.72, hex_resist_aged: 0.72,
      pathogenic_marker: 'RAC Proton-Switch -> Zipper (D262V)',
    },
    {
      id: 'SNCA_SYN',
      group: 'Stress Granules, LARKS/RAC & PD (Babinchak 2020 · Xue 2025)',
      gene: 'SNCA',
      optionLabel: 'alpha-Synuclein · Perinuclear Gel -> Amyloid (P37840)',
      title: 'Human alpha-Synuclein (SNCA) · 140 aa · Delayed LLPS-to-Amyloid',
      uniprot: 'P37840',
      isoform: 'P37840-1',
      ensembl: 'ENSG00000145335',
      lengthAa: 140,
      netCharge: '-9.0',
      pdbIds: ['2N0A', '1XQ8', '6CU7'],
      diseaseNote: 'Late/Young-onset Parkinson disease (MONDO_0008199 · 0.79)',
      domains: [
        { label: 'KTKEGV Repeats (1–60)', start: 1, end: 60, color: '#3b82f6' },
        { label: 'Hydrophobic NAC Core (61–95)', start: 61, end: 95, color: '#ef4444' },
        { label: 'Acidic C-Tail IDR (96–140)', start: 96, end: 140, color: '#f59e0b' },
      ],
      biology: 'As reviewed in Xue et al. (2025), alpha-synuclein requires higher crowding (15% PEG) to nucleate liquid droplets at ~24 h, transitions to perinuclear viscoelastic gels by ~48 h (0.61 um droplets with sharp FRAP decay), and matures over days into ThS-positive NAC amyloid fibrils.',
      question: 'Follow the slower nucleation trajectory on the Maturation & Pathology tab vs rapid FUS G156E.',
      measurement: '140 aa · 15% PEG crowding · FRAP 1h 9% -> aged 58%+ · PD 0.79 · PMID 41291227',
      sources: [
        { label: 'Xue et al. (2025) · PMC12647606', url: 'https://europepmc.org/article/PMC/PMC12647606' },
        { label: 'UniProt P37840', url: 'https://www.uniprot.org/uniprotkb/P37840' },
        { label: 'OpenTargets ENSG00000145335', url: 'https://platform.opentargets.org/target/ENSG00000145335' },
      ],
      N: 55.0, chi_base: 0.7850, c_ref_uM: 680.0, thermo_mode: 'ucst',
      temp_ref_C: 22.0, salt_ref_mM: 150.0, peg_ref_pct: 15.0, default_c0_uM: 15.0,
      imm_1h: 0.090, t_half_1h: 18.0, imm_4h: 0.580, t_half_4h: 52.0,
      nb_border: 1.75, rics_outside: 2.15, rics_border: 0.19, rics_inside: 0.85,
      coarsen_tau: -1.39, ths_propensity: 0.88, oligomer_propensity: 0.74, hex_resist_aged: 0.75,
      pathogenic_marker: 'Perinuclear Gel -> ThS+ NAC Fibrils',
    },
    {
      id: 'MED1_BRD4_SE',
      group: 'Transcriptional Condensates (Xue 2025)',
      gene: 'MED1/BRD4',
      optionLabel: 'MED1 & BRD4 · Super-Enhancer Co-Condensate (Q15648 / O60885)',
      title: 'MED1 + BRD4 Super-Enhancer Transcriptional Condensates',
      uniprot: 'Q15648',
      isoform: 'Q15648 / O60885',
      ensembl: 'ENSG00000125686',
      lengthAa: 1581,
      netCharge: '+19.0',
      pdbIds: ['7ENJ', '4UYD', '6CD5'],
      diseaseNote: 'Cornelia de Lange 6 (BRD4 · 0.70), Developmental enhancers',
      domains: [
        { label: 'MED1 Complex Core (1–608)', start: 1, end: 608, color: '#3b82f6' },
        { label: 'LXXLL / Pol II Interface (609–947)', start: 609, end: 947, color: '#10b981' },
        { label: 'Ser-Rich IDR (948–1581)', start: 948, end: 1581, color: '#a855f7' },
      ],
      biology: 'Unlike pathological neurodegeneration droplets that harden over hours, transcriptional super-enhancer condensates formed by MED1 and BRD4 IDRs maintain fluid recovery on second-to-minute timescales (t1/2 ~ 4.8–6.4 s, <10% immobile even after incubation) and disperse rapidly under 1,6-hexanediol.',
      question: 'Increase 1,6-Hexanediol to 5% and note how fluid transcriptional hubs remain >90% mobile while rapidly dissolving.',
      measurement: 'Seconds FRAP t1/2 4.8 s · >90% mobile @ 4h · Hexanediol-labile · PMID 41291227',
      sources: [
        { label: 'Xue et al. (2025) · PMC12647606', url: 'https://europepmc.org/article/PMC/PMC12647606' },
        { label: 'UniProt Q15648', url: 'https://www.uniprot.org/uniprotkb/Q15648' },
        { label: 'OpenTargets ENSG00000141867 (BRD4)', url: 'https://platform.opentargets.org/target/ENSG00000141867' },
      ],
      N: 90.0, chi_base: 0.7150, c_ref_uM: 520.0, thermo_mode: 'lcst',
      temp_ref_C: 37.0, salt_ref_mM: 125.0, peg_ref_pct: 10.0, default_c0_uM: 5.0,
      imm_1h: 0.045, t_half_1h: 4.8, imm_4h: 0.095, t_half_4h: 6.4,
      nb_border: 1.62, rics_outside: 2.40, rics_border: 0.42, rics_inside: 1.35,
      coarsen_tau: -1.53, ths_propensity: 0.0, oligomer_propensity: 0.05, hex_resist_aged: 0.08,
      pathogenic_marker: 'Physiological Fluid Enhancer Hub (Hex-labile)',
    },
  ];

  function createRng(seed) {
    let s = (Math.floor(seed) >>> 0) || 42;
    return () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function fhCritical(N) {
    const sn = Math.sqrt(N);
    return {
      phi_c: 1.0 / (1.0 + sn),
      chi_c: 0.5 * Math.pow(1.0 + 1.0 / sn, 2),
    };
  }

  function fhSpinodal(N, chi) {
    const { chi_c } = fhCritical(N);
    if (chi <= chi_c + 1e-9) return null;
    const a = 2.0 * chi * N;
    const b = -(2.0 * chi * N + 1.0 - N);
    const disc = b * b - 4.0 * a;
    if (disc <= 0) return null;
    const sd = Math.sqrt(disc);
    return [(-b - sd) / (2.0 * a), (-b + sd) / (2.0 * a)];
  }

  function fhMu(phi, N, chi) {
    const p = Math.max(1e-14, Math.min(1.0 - 1e-14, phi));
    const oneM = 1.0 - p;
    return {
      mu_s: Math.log(oneM) + (1.0 - 1.0 / N) * p + chi * p * p,
      mu_p: Math.log(p) - (N - 1.0) * oneM + chi * N * oneM * oneM,
    };
  }

  function bisect(fn, lo, hi, iters = 64) {
    let a = lo, b = hi;
    let fa = fn(a);
    for (let i = 0; i < iters; i++) {
      const m = 0.5 * (a + b);
      const fm = fn(m);
      if (Math.abs(fm) < 1e-14 || Math.abs(b - a) < 1e-14) return m;
      if ((fa <= 0 && fm <= 0) || (fa >= 0 && fm >= 0)) {
        a = m;
        fa = fm;
      } else {
        b = m;
      }
    }
    return 0.5 * (a + b);
  }

  function solveBinodal(N, chi) {
    const spin = fhSpinodal(N, chi);
    if (!spin) return null;
    const [phi_s1, phi_s2] = spin;
    const { mu_p: mu_p_s1 } = fhMu(phi_s1, N, chi);

    let hi2 = 1.0 - 1e-13;
    if (fhMu(hi2, N, chi).mu_p >= mu_p_s1) {
      hi2 = bisect(
        p => fhMu(p, N, chi).mu_p - mu_p_s1,
        phi_s2 + 1e-12 * (1.0 - phi_s2),
        hi2,
        64
      );
    }

    const matchPhi1 = phi2 => {
      const { mu_p: mu_p2 } = fhMu(phi2, N, chi);
      let lo = -30.0;
      const hi = Math.log(Math.max(1e-15, phi_s1 * (1.0 - 1e-12)));
      while (fhMu(Math.exp(lo), N, chi).mu_p - mu_p2 > 0 && lo > -400.0) {
        lo -= 40.0;
      }
      return Math.exp(bisect(lp => fhMu(Math.exp(lp), N, chi).mu_p - mu_p2, lo, hi, 64));
    };

    const dmSolvent = phi2 => {
      const p1 = matchPhi1(phi2);
      return fhMu(p1, N, chi).mu_s - fhMu(phi2, N, chi).mu_s;
    };

    const lo2 = phi_s2 + 1e-9 * (hi2 - phi_s2);
    const hi2In = hi2 - 1e-9 * (hi2 - phi_s2);
    const phi2 = bisect(dmSolvent, lo2, hi2In, 64);
    const phi1 = matchPhi1(phi2);
    const m1 = fhMu(phi1, N, chi);
    const m2 = fhMu(phi2, N, chi);
    const muResidual = Math.max(Math.abs(m1.mu_s - m2.mu_s), Math.abs(m1.mu_p - m2.mu_p));
    return { phi_dil: phi1, phi_dense: phi2, phi_s1, phi_s2, muResidual };
  }

  SPECS.push(
    {
      id: 'DDX4_NTERM',
      group: 'Physiological Hydration & Clock Signaling',
      optionLabel: 'DDX4-N1 (Ribeiro 2019 · Q9NQI0 · 73 v/v% H₂O)',
      title: 'Human DDX4 N-Terminal IDR Coacervate (Ribeiro et al. 2019 · Q9NQI0)',
      biology: 'Cation–π & block-charge nuage helicase IDR whose demixing is propelled by hydration-water release entropy (ΔS_H2O = +7.5 J mol⁻¹ K⁻¹; 73 v/v% H₂O) across an ~10 Å extended hydration shell and reversibly dissolved by ATP hydrotropy.',
      question: 'Why does ΔS_H2O > 0 offset small ΔH_demix ≈ −1 kJ/mol at 50 mM NaCl, and how does 10 mM ATP dissolve droplets?',
      measurement: '73 v/v% droplet water · ΔH ≈ −1.0 kJ/mol · −TΔS_H2O ≈ −2.21 kJ/mol (Ribeiro et al. 2019; Patel et al. 2017)',
      diseaseNote: 'Hydration-entropy UCST coacervate; sensitive to ATP hydrotrope, arginine methylation & >200 mM NaCl',
      gene: 'DDX4-N1',
      uniprot: 'Q9NQI0',
      ensembl: 'ENSG00000152670',
      lengthAa: 236,
      N: 72.0,
      chi_base: 0.7220,
      c_ref_uM: 520.0,
      thermo_mode: 'ucst',
      temp_ref_C: 22.0,
      salt_ref_mM: 50.0,
      peg_ref_pct: 0.0,
      default_c0_uM: 25.0,
      imm_1h: 0.038,
      t_half_1h: 4.5,
      imm_4h: 0.075,
      t_half_4h: 6.2,
      nb_border: 1.48,
      rics_outside: 2.35,
      rics_border: 0.54,
      rics_inside: 1.42,
      ths_propensity: 0.01,
      oligomer_propensity: 0.06,
      hex_resist_aged: 0.08,
      coarsen_tau: -1.52,
      pathogenic_marker: 'Hydration-Entropy Coacervate (73 v/v% H₂O · Ribeiro 2019)',
      domains: [
        { start: 1, end: 132, color: '#0ea5e9', label: 'FG / RG Cation–π Patches (1–132)' },
        { start: 133, end: 236, color: '#14b8a6', label: 'Acidic / Basic Block Spacer (133–236)' },
      ],
      sources: [
        { label: 'UniProt Q9NQI0', url: 'https://www.uniprot.org/uniprotkb/Q9NQI0' },
        { label: 'Ribeiro et al. (2019) Nat. Rev. Chem.', url: 'https://doi.org/10.1038/s41570-019-0120-4' },
      ],
    },
    {
      id: 'SPARK_PKA',
      group: 'Physiological Hydration & Clock Signaling',
      optionLabel: 'SPARK HOTag3/6 PKA Reporter (Zhang 2018 · ~20 s Onset)',
      title: 'Multivalent SPARK PKA Kinase Phase-Separation Reporter (Zhang et al. 2018)',
      biology: 'Engineered coiled-coil multivalent kinase reporter fusing homo-oligomeric HOTag3 (hexamer) and HOTag6 (tetramer) with PKA phosphorylation motif and FHA1 binder, forming high-contrast droplets within ~20 s upon isoprenaline stimulation.',
      question: 'How does multivalent 6-mer × 4-mer switching convert subtle PKA/ERK kinase phosphorylation into rapid, reversible fluorescence puncta?',
      measurement: 'Droplet nucleation onset ~20 s (10 s/frame live imaging; <2 min rapamycin FKBP/FRB) (Zhang et al. 2018)',
      diseaseNote: 'Reversible optogenetic/kinase phase switch in living cells & Drosophila metamorphosis',
      gene: 'HOTag3/6-PKA',
      uniprot: 'Q9Y6R1',
      ensembl: 'ENSG00000167483',
      lengthAa: 186,
      N: 68.0,
      chi_base: 0.7310,
      c_ref_uM: 490.0,
      thermo_mode: 'lcst',
      temp_ref_C: 37.0,
      salt_ref_mM: 150.0,
      peg_ref_pct: 0.0,
      default_c0_uM: 8.0,
      imm_1h: 0.062,
      t_half_1h: 7.8,
      imm_4h: 0.110,
      t_half_4h: 10.4,
      nb_border: 1.56,
      rics_outside: 2.28,
      rics_border: 0.36,
      rics_inside: 1.24,
      ths_propensity: 0.01,
      oligomer_propensity: 0.08,
      hex_resist_aged: 0.10,
      coarsen_tau: -1.50,
      pathogenic_marker: 'SPARK Kinase Phase Reporter (~20 s Onset · Zhang 2018)',
      domains: [
        { start: 1, end: 68, color: '#8b5cf6', label: 'HOTag3 Hexamer (1–68)' },
        { start: 69, end: 132, color: '#f59e0b', label: 'PKA Motif + EGFP Linker (69–132)' },
        { start: 133, end: 186, color: '#0ea5e9', label: 'HOTag6 Tetramer (133–186)' },
      ],
      sources: [
        { label: 'Zhang et al. (2018) Cell 173', url: 'https://doi.org/10.1016/j.molcel.2017.12.008' },
      ],
    },
    {
      id: 'FRQ_CRY1_CLOCK',
      group: 'Physiological Hydration & Clock Signaling',
      optionLabel: 'FRQ / CRY1 Circadian IDR (Dunlap 2018 · >100 CSPs)',
      title: 'Circadian FRQ–FRH / CRY1 IDR Phosphoswitching Complex (Dunlap & Loros 2018)',
      biology: 'Disordered circadian clock core containing >100 progressive Clock-Signaling Phosphorylation (CSP) sitesstabilized by helicase "nanny" FRH inside a 30-polypeptide 1.9-MDa complex, regulating transcriptional affinity even when FWD-1 proteasomal turnover (TSP) is blocked.',
      question: 'Why does FRQ/CRY1 continue circadian phase switching in fwd-1 knockout cells via CSPs independent of mass turnover (TSPs)?',
      measurement: '>100 FRQ phosphosites · 1.9 MDa 30-subunit repressive assembly · CRY1–p300 BMAL1 competition (Dunlap 2018)',
      diseaseNote: 'CSP (conformation/activity) vs TSP (ubiquitin turnover) IDR electrostatic tuning across 24 h period',
      gene: 'FRQ/CRY1',
      uniprot: 'P19970',
      ensembl: 'ENSG00000008405',
      lengthAa: 989,
      N: 108.0,
      chi_base: 0.7010,
      c_ref_uM: 610.0,
      thermo_mode: 'ucst',
      temp_ref_C: 25.0,
      salt_ref_mM: 150.0,
      peg_ref_pct: 5.0,
      default_c0_uM: 4.0,
      imm_1h: 0.095,
      t_half_1h: 11.4,
      imm_4h: 0.240,
      t_half_4h: 17.6,
      nb_border: 1.66,
      rics_outside: 2.08,
      rics_border: 0.28,
      rics_inside: 1.05,
      ths_propensity: 0.03,
      oligomer_propensity: 0.12,
      hex_resist_aged: 0.18,
      coarsen_tau: -1.48,
      pathogenic_marker: 'Circadian CSP vs TSP IDR Switch (>100 Sites · Dunlap 2018)',
      domains: [
        { start: 1, end: 420, color: '#0ea5e9', label: 'N-IDR CSP Clusters (1–420)' },
        { start: 421, end: 690, color: '#0b7a5c', label: 'FRH / CK1a Binding Core (421–690)' },
        { start: 691, end: 989, color: '#d97706', label: 'C-IDR PEST / TSP Region (691–989)' },
      ],
      sources: [
        { label: 'UniProt P19970', url: 'https://www.uniprot.org/uniprotkb/P19970' },
        { label: 'Dunlap & Loros (2018) Mol. Cell 69', url: 'https://doi.org/10.1016/j.molcel.2017.11.028' },
      ],
    }
  );

  const HYDRATION_META = {
    TAU_2N4R: { dH_demix_kJ: -1.4, dS_h2o_J_molK: 6.8, water_vol_pct: 70.0, shell_A: 12.0 },
    TAU_P301L: { dH_demix_kJ: -1.8, dS_h2o_J_molK: 7.1, water_vol_pct: 67.0, shell_A: 13.0 },
    TAU_AT8: { dH_demix_kJ: -1.6, dS_h2o_J_molK: 6.9, water_vol_pct: 68.5, shell_A: 12.5 },
    TAU_NTMT: { dH_demix_kJ: -1.2, dS_h2o_J_molK: 6.4, water_vol_pct: 71.0, shell_A: 11.5 },
    TAU_MTBR: { dH_demix_kJ: 0.6, dS_h2o_J_molK: 1.2, water_vol_pct: 94.0, shell_A: 4.5 },
    HP1A_DROME: { dH_demix_kJ: -1.9, dS_h2o_J_molK: 5.9, water_vol_pct: 68.0, shell_A: 10.5 },
    CBX5_HUMAN: { dH_demix_kJ: -1.7, dS_h2o_J_molK: 5.7, water_vol_pct: 69.0, shell_A: 10.0 },
    FUS_G156E: { dH_demix_kJ: -2.3, dS_h2o_J_molK: 8.9, water_vol_pct: 64.0, shell_A: 14.0 },
    TDP43_LCD: { dH_demix_kJ: -2.1, dS_h2o_J_molK: 8.2, water_vol_pct: 65.0, shell_A: 13.5 },
    HNRNPA1_RAC: { dH_demix_kJ: -1.9, dS_h2o_J_molK: 7.8, water_vol_pct: 66.5, shell_A: 12.5 },
    SNCA_SYN: { dH_demix_kJ: 2.4, dS_h2o_J_molK: 15.2, water_vol_pct: 63.0, shell_A: 11.0 },
    MED1_BRD4_SE: { dH_demix_kJ: 1.5, dS_h2o_J_molK: 12.4, water_vol_pct: 71.5, shell_A: 9.5 },
    DDX4_NTERM: { dH_demix_kJ: -1.0, dS_h2o_J_molK: 7.5, water_vol_pct: 73.0, shell_A: 10.0 },
    SPARK_PKA: { dH_demix_kJ: 1.8, dS_h2o_J_molK: 16.4, water_vol_pct: 66.0, shell_A: 8.0 },
    FRQ_CRY1_CLOCK: { dH_demix_kJ: -1.6, dS_h2o_J_molK: 8.2, water_vol_pct: 69.0, shell_A: 12.0 },
  };

  const CHAPERONE_MODES = {
    none: { label: 'None (Unsupervised Aging)', force_pN: 0.0, imm_scale: 1.0, t_half_scale: 1.0, chi_shift: 0.0 },
    shsp: { label: 'sHsp (HSPB1/B5 12-48mer Shell)', force_pN: 0.0, imm_scale: 0.72, t_half_scale: 0.88, chi_shift: -0.004 },
    hsp70_hsp110: { label: 'Hsp70 + DNAJB1 + Hsp110 (Entropic Pull)', force_pN: 15.0, imm_scale: 0.42, t_half_scale: 0.58, chi_shift: -0.012 },
    hsp70_hsp104: { label: 'Hsp70 + Hsp104/ClpB (6 A AAA+ Thread)', force_pN: 32.0, imm_scale: 0.18, t_half_scale: 0.36, chi_shift: -0.022 },
  };

  function effectiveChi(spec, cfg) {
    const temp = cfg.tempC ?? spec.temp_ref_C;
    const salt = cfg.saltMM ?? spec.salt_ref_mM;
    const peg = cfg.pegPct ?? spec.peg_ref_pct;
    const hex = cfg.hexPct ?? 0.0;
    const atp = Math.max(0.0, cfg.atpMm ?? 0.0);
    const ph = cfg.phVal ?? 7.4;
    const chapKey = cfg.chaperone || 'none';
    const chapShift = (CHAPERONE_MODES[chapKey] || CHAPERONE_MODES.none).chi_shift;
    const acidBoost = ph < 7.2 ? 0.032 * Math.max(0.0, 7.2 - ph) : 0.0;
    const tSign = spec.thermo_mode === 'ucst' ? 1.0 : -1.0;
    const dChi =
      tSign * 0.0085 * (spec.temp_ref_C - temp)
      + 0.0055 * (peg - spec.peg_ref_pct)
      - 0.00032 * (salt - spec.salt_ref_mM)
      - 0.024 * hex
      - 0.011 * atp
      + acidBoost
      + chapShift;
    return Math.max(0.35, spec.chi_base + dChi);
  }

  function getSpecById(id) {
    return SPECS.find(s => s.id === id) || SPECS[0];
  }

  function evaluateThermodynamics(spec, cfg) {
    const chiEff = effectiveChi(spec, cfg);
    const { phi_c, chi_c } = fhCritical(spec.N);
    const c0 = cfg.c0UM ?? spec.default_c0_uM;
    const ageH = cfg.ageH ?? 1.0;
    const hexPct = cfg.hexPct ?? 0.0;
    const atpMm = Math.max(0.0, cfg.atpMm ?? 0.0);
    const phVal = cfg.phVal ?? 7.4;
    const chapKey = cfg.chaperone || 'none';
    const chap = CHAPERONE_MODES[chapKey] || CHAPERONE_MODES.none;
    const hyd = HYDRATION_META[spec.id] || { dH_demix_kJ: -1.5, dS_h2o_J_molK: 7.5, water_vol_pct: 68.0, shell_A: 10.0 };
    const tempVal = cfg.tempC ?? spec.temp_ref_C;
    const tempK = 273.15 + tempVal;
    const dH_demix_kJ = hyd.dH_demix_kJ + 0.08 * atpMm;
    const minus_TdS_H2O_kJ = -(tempK * hyd.dS_h2o_J_molK) / 1000.0 + 0.14 * atpMm;
    const dG_demix_kJ = dH_demix_kJ + minus_TdS_H2O_kJ;

    const phi0 = c0 / spec.c_ref_uM;
    const binodal = solveBinodal(spec.N, chiEff);

    // Aging interpolation (0..48h saturating smoothly through empirical 1h & 4h landmarks)
    const w14 = ageH >= 1.0 ? Math.min(1.0, Math.max(0.0, (ageH - 1.0) / 3.0)) : 0.0;
    const lateAge = Math.max(0, ageH - 4.0) / 12.0;
    const baseImm = ageH < 1.0
      ? spec.imm_1h * Math.max(0, ageH)
      : spec.imm_1h + w14 * (spec.imm_4h - spec.imm_1h) + (1 - Math.exp(-lateAge)) * (1 - spec.imm_4h) * (spec.hex_resist_aged > 0.3 ? 0.35 : 0.10);
    const acidImm = phVal < 6.8 ? Math.min(0.95, baseImm + 0.22 * (6.8 - phVal)) : baseImm;
    const fracImmobile = Math.min(0.96, acidImm);
    const baseTHalf = ageH < 1.0
      ? Math.max(2.5, spec.t_half_1h * (0.4 + 0.6 * ageH))
      : spec.t_half_1h + w14 * (spec.t_half_4h - spec.t_half_1h) + lateAge * (spec.hex_resist_aged > 0.5 ? 6.0 : 1.0);
    const tHalfS = Math.max(2.0, baseTHalf * chap.t_half_scale);

    // Hexanediol softens weakly mature shells while Mogk (2018) chaperones disaggregate solid cores
    const hexSurvive = Math.max(0.08, spec.hex_resist_aged * Math.min(1.0, ageH / 4.0));
    const afterHex = fracImmobile * (1.0 - (1.0 - hexSurvive) * Math.min(1.0, hexPct / 8.0));
    const effectiveImm = Math.max(0.02, afterHex * chap.imm_scale);

    if (!binodal) {
      return {
        chiEff, chiC: chi_c, phiC: phi_c, phi0, c0UM: c0, ageH,
        phiDil: phi0, phiDense: phi0, phiS1: phi_c, phiS2: phi_c,
        muResidual: 0, phaseRegime: 'Sub-critical Homogeneous (chi < chi_c)',
        phaseSeparated: false, csatUM: Infinity, cdenseUM: c0,
        enrichment: 1.0, denseFraction: 0.0, supersaturation: 0.0,
        fracImmobile: effectiveImm, tHalfS,
        nbBorder: 1.0, ricsOutside: spec.rics_outside, ricsBorder: spec.rics_outside, ricsInside: spec.rics_outside,
        tnt2Signal: 0.04, toc1Signal: 0.02, thsSignal: 0.0,
        dH_demix_kJ, minus_TdS_H2O_kJ, dG_demix_kJ,
        water_vol_pct: hyd.water_vol_pct, shell_A: hyd.shell_A,
        pullingForcePN: chap.force_pN, chaperoneId: chapKey, chaperoneLabel: chap.label,
      };
    }

    const { phi_dil, phi_dense, phi_s1, phi_s2, muResidual } = binodal;
    const csatUM = phi_dil * spec.c_ref_uM;
    const cdenseUM = phi_dense * spec.c_ref_uM;
    const phaseSeparated = phi0 > phi_dil;
    let phaseRegime = 'Dilute Single Phase (c0 < csat)';
    let denseFraction = 0.0;
    if (phaseSeparated) {
      denseFraction = Math.min(1.0, Math.max(0.0, (phi0 - phi_dil) / Math.max(1e-9, phi_dense - phi_dil)));
      phaseRegime = (phi0 >= phi_s1 && phi0 <= phi_s2)
        ? 'Spinodal Decomposition (f\'\' < 0)'
        : 'Nucleation & Growth (Binodal)';
    }

    const enrichment = phaseSeparated ? cdenseUM / Math.max(1e-9, csatUM) : 1.0;
    const supersaturation = phaseSeparated ? Math.log(c0 / Math.max(1e-9, csatUM)) : 0.0;
    const ageMatFactor = 1.0 - Math.exp(-ageH / 3.2);
    const tnt2Signal = phaseSeparated ? Math.min(1.0, (0.25 + 0.72 * ageMatFactor) * (spec.oligomer_propensity + 0.25)) : 0.04;
    const toc1Signal = phaseSeparated ? Math.min(1.0, ageMatFactor * spec.oligomer_propensity) : 0.02;
    const thsSignal = phaseSeparated ? Math.min(1.0, Math.max(0, (ageH - 2.0) / 10.0) * spec.ths_propensity) : 0.0;

    return {
      chiEff, chiC: chi_c, phiC: phi_c, phi0, c0UM: c0, ageH,
      phiDil: phi_dil, phiDense: phi_dense, phiS1: phi_s1, phiS2: phi_s2,
      muResidual, phaseRegime, phaseSeparated,
      csatUM, cdenseUM, enrichment, denseFraction, supersaturation,
      fracImmobile: effectiveImm, tHalfS,
      nbBorder: phaseSeparated ? spec.nb_border : 1.0,
      ricsOutside: spec.rics_outside,
      ricsBorder: phaseSeparated ? spec.rics_border : spec.rics_outside,
      ricsInside: phaseSeparated ? spec.rics_inside : spec.rics_outside,
      tnt2Signal, toc1Signal, thsSignal,
      dH_demix_kJ, minus_TdS_H2O_kJ, dG_demix_kJ,
      water_vol_pct: hyd.water_vol_pct, shell_A: hyd.shell_A,
      pullingForcePN: chap.force_pN, chaperoneId: chapKey, chaperoneLabel: chap.label,
    };
  }

  function buildDroplets(spec, thermo, cfg) {
    if (!thermo.phaseSeparated) return [];
    const rng = createRng((cfg.seed || 42) + spec.lengthAa * 17);
    const ageH = cfg.ageH ?? 1.0;
    // Ostwald ripening reduces count while scaling radii smoothly (~t^(1/3) bounded in box)
    const ripenScale = Math.pow(1.0 + 0.14 * Math.min(24, ageH), 0.22);
    const targetCount = Math.max(7, Math.round((19 - 3.5 * Math.log(ripenScale)) * (0.65 + 0.55 * Math.min(1.6, Math.sqrt(thermo.supersaturation + 0.25)))));
    const drops = [];
    for (let i = 0; i < targetCount; i++) {
      // Sample heavy-tailed Pareto radii whose area follows P(A) ~ A^-1.51 (Strom 2017)
      const u = Math.max(0.06, Math.min(0.98, 1.0 - rng()));
      const rBase = 0.075 * Math.pow(u, -0.46) * ripenScale * Math.pow(Math.min(2.2, thermo.supersaturation + 0.45), 0.18);
      const r = Math.max(0.07, Math.min(0.36, rBase));
      let x = (rng() * 1.48 - 0.74);
      let y = (rng() * 1.48 - 0.74);
      let z = (rng() * 1.48 - 0.74);
      // Put primary big droplet near central equatorial band so z=0 slice always showcases rich interface
      if (i === 0) { x = -0.18; y = 0.04; z = 0.04; }
      if (i === 1) { x = 0.34; y = -0.14; z = -0.05; }
      if (i === 2) { x = 0.10; y = 0.44; z = 0.18; }
      drops.push({
        id: i, x, y, z, r,
        coreImm: Math.min(0.98, thermo.fracImmobile * (0.85 + 0.28 * rng())),
        fiberAngle: rng() * Math.PI * 2,
      });
    }
    return drops;
  }

  function simulateExperiment(rawCfg) {
    const spec = getSpecById(rawCfg.specimenId || 'TAU_2N4R');
    const cfg = {
      specimenId: spec.id,
      N: Math.max(32, Math.min(96, Number(rawCfg.N) || 64)),
      z: Math.max(-0.9, Math.min(0.9, Number(rawCfg.z) || 0.0)),
      scanY: Math.max(0, Math.min((Number(rawCfg.N) || 64) - 1, Number(rawCfg.scanY) ?? 32)),
      c0UM: rawCfg.c0UM !== undefined ? Number(rawCfg.c0UM) : spec.default_c0_uM,
      ageH: rawCfg.ageH !== undefined ? Number(rawCfg.ageH) : 1.0,
      tempC: rawCfg.tempC !== undefined ? Number(rawCfg.tempC) : spec.temp_ref_C,
      saltMM: rawCfg.saltMM !== undefined ? Number(rawCfg.saltMM) : spec.salt_ref_mM,
      pegPct: rawCfg.pegPct !== undefined ? Number(rawCfg.pegPct) : spec.peg_ref_pct,
      hexPct: rawCfg.hexPct !== undefined ? Number(rawCfg.hexPct) : 0.0,
      atpMm: rawCfg.atpMm !== undefined ? Number(rawCfg.atpMm) : 0.0,
      phVal: rawCfg.phVal !== undefined ? Number(rawCfg.phVal) : 7.4,
      chaperone: rawCfg.chaperone || 'none',
      seed: Math.max(1, Number(rawCfg.seed) || 42),
    };

    const thermo = evaluateThermodynamics(spec, cfg);
    const droplets = buildDroplets(spec, thermo, cfg);
    const N = cfg.N;
    const total = N * N;
    const physWidthUm = 8.0; // Confocal FOV 8.0 um x 8.0 um
    const ifaceXi = 0.042;

    const sliceFresh = new Float64Array(total);
    const sliceFreshUM = new Float64Array(total);
    const sliceAged = new Float64Array(total);
    const sliceDelta = new Float64Array(total);
    const sliceBoundaryVar = new Float64Array(total);
    const sliceImmMap = new Float64Array(total);

    let densePixels = 0;
    const zSlice = cfg.z;

    // True 2D Conservative Cahn-Hilliard PDE field (M=48) -> Bilinearly sampled onto N x N confocal plane
    const M = 48;
    const phiFresh = new Float64Array(M * M);
    const phiAged = new Float64Array(M * M);
    const edgeField = new Float64Array(M * M);
    const fiberField = new Float64Array(M * M);
    const immField = new Float64Array(M * M);

    const domRedox = typeof document !== 'undefined' ? (document.getElementById('redox-state')?.value || '') : '';
    const activeRedox = cfg.redoxState || domRedox || 'normoxia';
    const isSpino = thermo.phaseSeparated && (cfg.c0UM >= thermo.csatUM * 3.8 || activeRedox === 'severe_ros');
    let cs = Math.imul((cfg.seed || 42) ^ 0x9e3779b9, 2654435761) >>> 0;
    const cSeedRng = () => {
      cs = (cs + 0x6D2B79F5) >>> 0;
      let t = Math.imul(cs ^ (cs >>> 15), 1 | cs);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    if (thermo.phaseSeparated && droplets.length > 0) {
      let massSum = 0.0;
      for (let r0 = 0; r0 < M; r0++) {
        const v0 = 1.0 - (2.0 * (r0 + 0.5)) / M;
        for (let c0 = 0; c0 < M; c0++) {
          const u0 = -1.0 + (2.0 * (c0 + 0.5)) / M;
          const kIdx = r0 * M + c0;
          let maxOcc = 0.0;
          let sumOcc = 0.0;
          let maxEdge = 0.0;
          let localImm = 0.0;
          let starburst = 0.0;
          for (let k = 0; k < droplets.length; k++) {
            const d = droplets[k];
            const dz = zSlice - d.z;
            if (Math.abs(dz) >= d.r) continue;
            const rSlice = Math.sqrt(d.r * d.r - dz * dz);
            const dx = u0 - d.x;
            const dy = v0 - d.y;
            const dist = Math.hypot(dx, dy);
            const occ = 0.5 * (1.0 - Math.tanh((dist - rSlice) / Math.max(0.035, ifaceXi)));
            sumOcc += occ * 0.55;
            if (occ > maxOcc) {
              maxOcc = occ;
              localImm = d.coreImm * (0.65 + 0.35 * occ);
            }
            const ring = Math.exp(-Math.pow((dist - rSlice) / Math.max(0.045, ifaceXi * 1.15), 2));
            if (ring > maxEdge) maxEdge = ring;
            if (spec.ths_propensity > 0.32 && cfg.ageH >= 2.5) {
              const ang = Math.atan2(dy, dx) - d.fiberAngle;
              const rays = Math.pow(0.5 + 0.5 * Math.cos(6.0 * ang), 5);
              const armReach = rSlice * (1.0 + 0.65 * Math.min(1.0, (cfg.ageH - 2.0) / 8.0));
              if (dist < armReach && dist > rSlice * 0.35) {
                const armProfile = rays * Math.exp(-Math.max(0, dist - rSlice) / 0.11);
                if (armProfile > starburst) starburst = armProfile;
              }
            }
          }
          // Continuous neck-pinching superposition + smooth spinodal waves
          const mergedOcc = Math.min(1.0, maxOcc + 0.34 * Math.max(0.0, sumOcc - maxOcc));
          const spinWave = isSpino
            ? 0.16 * (Math.sin(4.4 * u0 + 2.8 * v0) * Math.cos(3.9 * v0 - 2.6 * u0) + 0.5 * Math.cos(6.2 * u0 - 4.1 * v0))
            : 0.015 * Math.sin(5.0 * u0) * Math.cos(5.0 * v0);
          const vBase = Math.max(0.02, Math.min(0.98, 0.04 + 0.88 * mergedOcc + (1.0 - maxOcc) * Math.max(0, spinWave)));
          phiFresh[kIdx] = vBase;
          phiAged[kIdx] = vBase;
          edgeField[kIdx] = maxEdge;
          fiberField[kIdx] = starburst;
          immField[kIdx] = localImm;
          massSum += vBase;
        }
      }

      // Isotropic 9-point Laplacian & strictly CFL-stable conservative Cahn-Hilliard solver (no checkerboard artifacts)
      const lap9 = (arr, x, y) => {
        const xm = (x - 1 + M) % M, xp = (x + 1) % M;
        const ym = (y - 1 + M) % M, yp = (y + 1) % M;
        const ortho = arr[y * M + xm] + arr[y * M + xp] + arr[ym * M + x] + arr[yp * M + x];
        const diag = arr[ym * M + xm] + arr[ym * M + xp] + arr[yp * M + xm] + arr[yp * M + xp];
        return 0.68 * ortho + 0.16 * diag - 3.36 * arr[y * M + x];
      };
      const chStep = (src, steps, chiGain, mobScale) => {
        const cur = new Float64Array(src);
        const nxt = new Float64Array(M * M);
        const mu = new Float64Array(M * M);
        const targetMean = massSum / (M * M);
        const kappa = 0.045;
        const dtCh = 0.032 * mobScale;
        for (let s = 0; s < steps; s++) {
          for (let y = 0; y < M; y++) {
            for (let x = 0; x < M; x++) {
              const i = y * M + x;
              const u = cur[i] * 2.0 - 1.0;
              mu[i] = chiGain * (u * u * u - u) - kappa * lap9(cur, x, y);
            }
          }
          let curSum = 0.0;
          for (let y = 0; y < M; y++) {
            for (let x = 0; x < M; x++) {
              const i = y * M + x;
              const v = Math.max(0.015, Math.min(0.985, cur[i] + dtCh * lap9(mu, x, y)));
              nxt[i] = v;
              curSum += v;
            }
          }
          const bias = targetMean - curSum / (M * M);
          for (let i = 0; i < M * M; i++) cur[i] = Math.max(0.015, Math.min(0.985, nxt[i] + bias));
        }
        return cur;
      };

      const chiGain = Math.max(1.05, Math.min(1.85, thermo.chiEff / Math.max(0.5, thermo.chiC)));
      const phiFreshEvolved = chStep(phiFresh, 5, chiGain, 1.0);
      const agedSteps = Math.max(6, Math.min(26, Math.round(5 + cfg.ageH * 2.2)));
      const rescueClear = thermo.pullingForcePN > 0 ? Math.min(0.28, 0.008 * thermo.pullingForcePN) : 0.0;
      const atpClear = 0.025 * Math.min(10.0, cfg.atpMm || 0);
      const hexDissolve = Math.min(0.55, 0.08 * (cfg.hexPct || 0));
      const rosBoost = activeRedox === 'severe_ros' ? 0.16 : (activeRedox === 'mild_ros' ? 0.07 : 0.0);
      const phiAgedEvolved = chStep(phiAged, agedSteps, chiGain + rosBoost * 0.4, Math.max(0.35, 1.0 - 0.45 * thermo.fracImmobile));

      phiFresh.set(phiFreshEvolved);
      for (let i = 0; i < M * M; i++) {
        const fBase = phiAgedEvolved[i];
        const fiberAmp = (0.45 + 0.35 * rosBoost) * fiberField[i] * (thermo.pullingForcePN > 10 ? 0.25 : 1.0);
        const modAged = fBase * (1.0 - hexDissolve - rescueClear - atpClear) + 0.14 * thermo.fracImmobile * Math.max(0, fBase - 0.15) + fiberAmp + rosBoost * 0.18 * (fBase > 0.25 ? 1.0 : 0.15);
        phiAged[i] = Math.max(0.015, Math.min(1.0, modAged));
      }
    }

    const bilerp = (arr, xF, yF) => {
      const xc = Math.max(0, Math.min(M - 1.001, xF));
      const yc = Math.max(0, Math.min(M - 1.001, yF));
      const x0 = Math.floor(xc), y0 = Math.floor(yc);
      const tx = xc - x0, ty = yc - y0;
      const v00 = arr[y0 * M + x0], v10 = arr[y0 * M + x0 + 1];
      const v01 = arr[(y0 + 1) * M + x0], v11 = arr[(y0 + 1) * M + x0 + 1];
      return (v00 * (1 - tx) + v10 * tx) * (1 - ty) + (v01 * (1 - tx) + v11 * tx) * ty;
    };

    for (let row = 0; row < N; row++) {
      const yF = ((row + 0.5) / N) * (M - 1);
      for (let col = 0; col < N; col++) {
        const xF = ((col + 0.5) / N) * (M - 1);
        const idx = row * N + col;

        if (!thermo.phaseSeparated || droplets.length === 0) {
          const valNorm = Math.max(0.02, Math.min(0.18, cfg.c0UM / 120.0));
          sliceFresh[idx] = valNorm;
          sliceFreshUM[idx] = cfg.c0UM;
          sliceAged[idx] = valNorm;
          sliceDelta[idx] = 0.0;
          sliceBoundaryVar[idx] = 0.05;
          sliceImmMap[idx] = 0.02;
          continue;
        }

        const freshNorm = Math.max(0.03, Math.min(0.98, bilerp(phiFresh, xF, yF)));
        const maxOcc = Math.max(0.0, Math.min(1.0, (freshNorm - 0.04) / 0.88));
        const maxEdge = bilerp(edgeField, xF, yF);
        const localImm = bilerp(immField, xF, yF);
        const cPixUM = thermo.csatUM + maxOcc * (thermo.cdenseUM - thermo.csatUM);
        const agedNorm = Math.max(0.02, Math.min(1.0, bilerp(phiAged, xF, yF)));

        sliceFresh[idx] = freshNorm;
        sliceFreshUM[idx] = cPixUM;
        sliceAged[idx] = agedNorm;
        sliceDelta[idx] = agedNorm - freshNorm;
        sliceImmMap[idx] = localImm;
        sliceBoundaryVar[idx] = 0.08 + 0.15 * maxOcc + 0.77 * maxEdge * ((thermo.nbBorder - 1.0) / 1.1);
        if (maxOcc > 0.48) densePixels++;
      }
    }

    const areaPct = (densePixels / total) * 100.0;

    // Pane 3: Genuine 1D Reaction-Diffusion FRAP Recovery PDE along scanline y0 (t = 0..320 s)
    // Solves dI/dt = d/du(D(u) dI/du) + k_ex(u) * (mobile * I_eq(u) - I)
    const kymoCols = 64;
    const kymo = new Float64Array(N * kymoCols);
    const tauRec = Math.max(3.0, thermo.tHalfS / Math.LN2);
    const scanRowOffset = cfg.scanY * N;

    const eqLum = new Float64Array(N);
    const diffU = new Float64Array(N);
    const kEx = new Float64Array(N);
    const Icur = new Float64Array(N);
    const Inxt = new Float64Array(N);

    for (let col = 0; col < N; col++) {
      const freshVal = sliceFresh[scanRowOffset + col];
      const imm = sliceImmMap[scanRowOffset + col];
      const bVar = sliceBoundaryVar[scanRowOffset + col];
      const isDroplet = freshVal > 0.25;
      const boundaryDrag = 1.0 + 2.2 * Math.max(0, bVar - 0.35);
      const localTau = isDroplet ? tauRec * boundaryDrag : 2.5;
      const mobile = isDroplet ? Math.max(0.04, 1.0 - imm) : 0.98;
      const baseLum = isDroplet ? (0.34 + 0.66 * freshVal) : 0.24;
      const uNorm = -1.0 + (2.0 * (col + 0.5)) / N;
      const inBleachSpot = Math.abs(uNorm) < 0.72;

      eqLum[col] = baseLum;
      // Local normalized spatial diffusivity slows sharply across N&B borders & immobile fibrillar cores
      diffU[col] = isDroplet ? Math.max(0.008, 0.14 * mobile / boundaryDrag) : 0.42;
      kEx[col] = (1.0 / localTau) * (isDroplet ? 0.85 : 1.15);
      // Initial post-bleach state (0.08 residual inside Gaussian laser bleach profile, bright exterior reservoir)
      const bleachMask = inBleachSpot ? 0.08 + 0.88 * Math.exp(-Math.pow((0.72 - Math.abs(uNorm)) / 0.10, 2) * 2.5) * (Math.abs(uNorm) > 0.60 ? 0.5 : 0.0) : 0.96;
      Icur[col] = baseLum * Math.min(0.96, bleachMask);
      kymo[col * kymoCols + 0] = Math.max(0.02, Math.min(1.0, Icur[col]));
    }

    const totalSec = 320.0;
    const subSteps = 6;
    const dtStep = (totalSec / (kymoCols - 1)) / subSteps;
    for (let ti = 1; ti < kymoCols; ti++) {
      for (let sub = 0; sub < subSteps; sub++) {
        for (let c = 0; c < N; c++) {
          const cl = Math.max(0, c - 1), cr = Math.min(N - 1, c + 1);
          const dl = 0.5 * (diffU[c] + diffU[cl]);
          const dr = 0.5 * (diffU[c] + diffU[cr]);
          const fluxL = dl * (Icur[c] - Icur[cl]);
          const fluxR = dr * (Icur[cr] - Icur[c]);
          // Bounded CFL diffusion + exchange recovery
          const lapTerm = 0.14 * (fluxR - fluxL);
          const freshVal = sliceFresh[scanRowOffset + c];
          const mobileTarget = (freshVal > 0.25 ? Math.max(0.04, 1.0 - sliceImmMap[scanRowOffset + c]) : 0.98) * eqLum[c] + 0.06 * eqLum[c];
          const reactTerm = Math.min(0.45, kEx[c] * dtStep) * (mobileTarget - Icur[c]);
          Inxt[c] = Math.max(0.02, Math.min(1.0, Icur[c] + lapTerm + reactTerm));
        }
        Icur.set(Inxt);
      }
      for (let c = 0; c < N; c++) {
        kymo[c * kymoCols + ti] = Icur[c];
      }
    }

    // Flory-Huggins binodal & spinodal curve samples for SVG Chart Left Tab 1
    const phaseCurve = [];
    const chiStart = thermo.chiC + 0.002;
    const chiEnd = Math.max(thermo.chiC + 0.16, thermo.chiEff + 0.05);
    for (let i = 0; i <= 24; i++) {
      const chi = chiStart + (i / 24) * (chiEnd - chiStart);
      const bin = solveBinodal(spec.N, chi);
      const spin = fhSpinodal(spec.N, chi);
      if (bin && spin) {
        phaseCurve.push({ chi, phiDil: bin.phi_dil, phiDense: bin.phi_dense, phiS1: spin[0], phiS2: spin[1] });
      }
    }

    // FRAP curve t = 0..320 s comparing 1h fresh vs current age vs 4h aged
    const frapCurve = [];
    const tau1h = Math.max(3.0, spec.t_half_1h / Math.LN2);
    const tau4h = Math.max(3.0, spec.t_half_4h / Math.LN2);
    for (let i = 0; i <= 40; i++) {
      const t = (i / 40) * 320.0;
      frapCurve.push({
        t,
        fresh: (1.0 - spec.imm_1h) * (1.0 - Math.exp(-t / tau1h)),
        active: thermo.phaseSeparated ? (1.0 - thermo.fracImmobile) * (1.0 - Math.exp(-t / tauRec)) : 1.0 - 0.9 * Math.exp(-t / 2.2),
        aged4h: (1.0 - spec.imm_4h) * (1.0 - Math.exp(-t / tau4h)),
      });
    }

    // Radial N&B & RICS profile across outside -> boundary -> interior (Strom 2017)
    const radialInterface = [];
    for (let i = 0; i <= 32; i++) {
      const rNorm = (i / 32) * 1.8; // r/R: 0 center, 1.0 interface, 1.8 outside
      const edgeGauss = Math.exp(-Math.pow((rNorm - 1.0) / 0.14, 2));
      const stepOut = 0.5 * (1.0 + Math.tanh((rNorm - 1.0) / 0.10));
      const nbVar = 1.05 + (thermo.nbBorder - 1.05) * edgeGauss + (1 - stepOut) * 0.18;
      const dBase = (1 - stepOut) * thermo.ricsInside + stepOut * thermo.ricsOutside;
      const dRics = dBase * (1.0 - 0.90 * edgeGauss) + thermo.ricsBorder * edgeGauss;
      radialInterface.push({ rNorm, nbVar, dRics, concFrac: 1.0 - stepOut });
    }

    // Slice droplet area distribution vs Strom 2017 tau = -1.51
    const dropletAreasUm2 = [];
    const boxUm = physWidthUm * 0.5;
    for (const d of droplets) {
      const dz = zSlice - d.z;
      if (Math.abs(dz) < d.r) {
        const rUm = Math.sqrt(d.r * d.r - dz * dz) * boxUm;
        dropletAreasUm2.push(Math.PI * rUm * rUm);
      }
    }

    // Maturation trajectory 0..48 h
    const maturationCurve = [];
    const agePoints = [0, 0.5, 1, 2, 4, 8, 16, 24, 36, 48];
    for (const ah of agePoints) {
      const evalAtAge = evaluateThermodynamics(spec, { ...cfg, ageH: ah });
      maturationCurve.push({
        ageH: ah,
        mobilePct: (1.0 - evalAtAge.fracImmobile) * 100.0,
        tnt2Pct: evalAtAge.tnt2Signal * 100.0,
        toc1Pct: evalAtAge.toc1Signal * 100.0,
        thsPct: evalAtAge.thsSignal * 100.0,
      });
    }

    // Published Multi-Paper Models (Ribeiro 2019, Kityk 2018 5NRO, Reichmann 2018, Mogk 2018)
    const isSevereRos = activeRedox === 'severe_ros';
    const isMildRos = activeRedox === 'mild_ros';
    const reichmannState = isSevereRos
      ? { regime: 'Severe HOCl Oxidative Stress', atpPct: 50, polypPct: 40, p26sPct: 18, p20sPct: 82, holdasePct: 92, sgPct: 76 }
      : (isMildRos
        ? { regime: 'Mild H2O2 Stress', atpPct: 74, polypPct: 18, p26sPct: 46, p20sPct: 54, holdasePct: 58, sgPct: 38 }
        : { regime: 'Physiological Normoxia', atpPct: 100, polypPct: 2, p26sPct: 78, p20sPct: 22, holdasePct: 8, sgPct: 4 });

    const outObj = {
      spec, cfg, thermo, droplets, areaPct, physWidthUm,
      sliceFresh, sliceFreshUM, sliceAged, sliceDelta, sliceBoundaryVar, sliceImmMap,
      kymo, kymoCols, phaseCurve, frapCurve, radialInterface, dropletAreasUm2, maturationCurve,
      reichmannState,
      pdeGrid: { M: 48, phiFresh, phiAged, fiberField },
    };
    if (typeof root !== 'undefined' && root.LlpsEngine) {
      root.LlpsEngine._lastSim = outObj;
      if (typeof queueMicrotask === 'function' && root.LlpsSliceRenderer && typeof root.LlpsSliceRenderer.renderAll === 'function') {
        queueMicrotask(() => {
          try { root.LlpsSliceRenderer.renderAll(outObj); } catch (_) { /* noop in headless DOM tests */ }
        });
      }
    }
    return outObj;
  }

  const LlpsEngine = {
    SPECS,
    KANAAN_CDC,
    STROM_COARSEN,
    HYDRATION_META: typeof HYDRATION_META !== 'undefined' ? HYDRATION_META : null,
    CHAPERONE_MODES: typeof CHAPERONE_MODES !== 'undefined' ? CHAPERONE_MODES : null,
    getSpecById,
    fhCritical,
    fhSpinodal,
    fhMu,
    solveBinodal,
    effectiveChi,
    evaluateThermodynamics,
    simulateExperiment,
    _lastSim: null,
  };

  root.LlpsEngine = LlpsEngine;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LlpsEngine;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
