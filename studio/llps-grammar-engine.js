'use strict';

/**
 * Assay Evidence Studio — Sequence-Level LLPS Grammar, Phase Layering & Disaggregase ODE Engine.
 * Exact 1:1 parity with condensates/sequence_grammar.py (sequence metrics < 1e-9, thermo/ODE < 1e-4).
 */
(function initLlpsGrammarEngine(root) {
  const STANDARD_AAS = 'ACDEFGHIKLMNPQRSTVWY';
  const STANDARD_SET = new Set(STANDARD_AAS.split(''));

  const AROMATIC_STICKERS = new Set(['Y', 'F', 'W']);
  const CATIONIC_STICKERS = new Set(['R', 'K']);
  const ANIONIC_RESIDUES = new Set(['D', 'E']);
  const POLAR_STICKERS = new Set(['Q', 'N', 'S']);
  const FLEXIBLE_SPACERS = new Set(['G', 'P', 'A', 'T']);
  const HYDROPHOBIC_SPACERS = new Set(['V', 'I', 'L', 'M', 'C']);

  const KYTE_DOOLITTLE = {
    A: 1.8, R: -4.5, N: -3.5, D: -3.5, C: 2.5,
    Q: -3.5, E: -3.5, G: -0.4, H: -3.2, I: 4.5,
    L: 3.8, K: -3.9, M: 1.9, F: 2.8, P: -1.6,
    S: -0.8, T: -0.7, W: -0.9, Y: -1.3, V: 4.2,
  };

  const AA_META = {
    A: { three: 'Ala', name: 'Alanine',       cls: 'spc',  clsLabel: 'Flexible Spacer',   role: 'flexible_spacer',    kd:  1.8, urry:  0.12, pka: null, vol:  88.6 },
    C: { three: 'Cys', name: 'Cysteine',      cls: 'hyd',  clsLabel: 'Hydrophobic/Redox', role: 'hydrophobic_spacer', kd:  2.5, urry:  0.35, pka:  8.3, vol: 108.5 },
    D: { three: 'Asp', name: 'Aspartate',     cls: 'ani',  clsLabel: 'Anionic (-)',       role: 'anionic_residue',    kd: -3.5, urry: -0.95, pka:  3.9, vol: 111.1 },
    E: { three: 'Glu', name: 'Glutamate',     cls: 'ani',  clsLabel: 'Anionic (-)',       role: 'anionic_residue',    kd: -3.5, urry: -0.90, pka:  4.3, vol: 138.4 },
    F: { three: 'Phe', name: 'Phenylalanine', cls: 'arom', clsLabel: 'Aromatic Sticker',  role: 'aromatic_sticker',   kd:  2.8, urry:  0.92, pka: null, vol: 189.9 },
    G: { three: 'Gly', name: 'Glycine',       cls: 'spc',  clsLabel: 'Flexible Spacer',   role: 'flexible_spacer',    kd: -0.4, urry: -0.10, pka: null, vol:  60.1 },
    H: { three: 'His', name: 'Histidine',     cls: 'cat',  clsLabel: 'pH-Titratable (+)', role: 'pH_switch_cation',   kd: -3.2, urry: -0.15, pka:  6.0, vol: 153.2 },
    I: { three: 'Ile', name: 'Isoleucine',    cls: 'hyd',  clsLabel: 'Aliphatic Core',    role: 'hydrophobic_spacer', kd:  4.5, urry:  0.72, pka: null, vol: 166.7 },
    K: { three: 'Lys', name: 'Lysine',        cls: 'cat',  clsLabel: 'Cationic (+)',      role: 'cationic_sticker',   kd: -3.9, urry: -0.75, pka: 10.5, vol: 168.6 },
    L: { three: 'Leu', name: 'Leucine',       cls: 'hyd',  clsLabel: 'Aliphatic Core',    role: 'hydrophobic_spacer', kd:  3.8, urry:  0.68, pka: null, vol: 166.7 },
    M: { three: 'Met', name: 'Methionine',    cls: 'hyd',  clsLabel: 'Aliphatic/Redox',   role: 'hydrophobic_spacer', kd:  1.9, urry:  0.45, pka: null, vol: 162.9 },
    N: { three: 'Asn', name: 'Asparagine',    cls: 'pol',  clsLabel: 'Polar H-Bond',      role: 'polar_sticker',      kd: -3.5, urry: -0.30, pka: null, vol: 114.1 },
    P: { three: 'Pro', name: 'Proline',       cls: 'spc',  clsLabel: 'Turn / Spacer',     role: 'flexible_spacer',    kd: -1.6, urry:  0.15, pka: null, vol: 112.7 },
    Q: { three: 'Gln', name: 'Glutamine',     cls: 'pol',  clsLabel: 'Polar H-Bond',      role: 'polar_sticker',      kd: -3.5, urry: -0.25, pka: null, vol: 143.8 },
    R: { three: 'Arg', name: 'Arginine',      cls: 'cat',  clsLabel: 'Cationic Sticker',  role: 'cationic_sticker',   kd: -4.5, urry: -0.60, pka: 12.5, vol: 173.4 },
    S: { three: 'Ser', name: 'Serine',        cls: 'pol',  clsLabel: 'Polar / PTM',       role: 'polar_sticker',      kd: -0.8, urry: -0.20, pka: null, vol:  89.0 },
    T: { three: 'Thr', name: 'Threonine',     cls: 'spc',  clsLabel: 'Polar Spacer',      role: 'flexible_spacer',    kd: -0.7, urry: -0.05, pka: null, vol: 116.1 },
    V: { three: 'Val', name: 'Valine',        cls: 'hyd',  clsLabel: 'Aliphatic Core',    role: 'hydrophobic_spacer', kd:  4.2, urry:  0.58, pka: null, vol: 140.0 },
    W: { three: 'Trp', name: 'Tryptophan',    cls: 'arom', clsLabel: 'Aromatic Sticker',  role: 'aromatic_sticker',   kd: -0.9, urry:  1.00, pka: null, vol: 227.8 },
    Y: { three: 'Tyr', name: 'Tyrosine',      cls: 'arom', clsLabel: 'Aromatic Sticker',  role: 'aromatic_sticker',   kd: -1.3, urry:  0.85, pka: 10.1, vol: 193.6 },
  };

  const CHAPERONE_SPECS = {
    none: { id: 'none', label: 'None (Unsupervised Aging)', force_pN: 0.0, chi_shift: 0.0, k_rescue_boost: 0.0, k_disagg_boost: 0.0, requires_atp: false, doc: 'DOC-09', mechanism: 'Spontaneous droplet aging along liquid -> LARKS gel -> cross-beta steric-zipper fibril.' },
    shsp: { id: 'shsp', label: 'sHsp (HSPB1/B5 Holdase Shell)', force_pN: 0.0, chi_shift: -0.004, k_rescue_boost: 0.06, k_disagg_boost: 0.005, requires_atp: false, doc: 'DOC-09', mechanism: 'Forms dynamic 12-48mer holdase shell around early oligomers, suppressing cross-beta nucleation.' },
    hsp70_hsp110: { id: 'hsp70_hsp110', label: 'Hsp70 + DNAJB1 + Hsp110 (Entropic Pulling, 15 pN)', force_pN: 15.0, chi_shift: -0.012, k_rescue_boost: 0.14, k_disagg_boost: 0.045, requires_atp: true, doc: 'DOC-09 / DOC-16', mechanism: 'J-domain HPD-triggered Hsp70 ATPase (PDB 5NRO) + Hsp110 NEF generates 10-20 pN entropic pulling.' },
    hsp70_hsp104: { id: 'hsp70_hsp104', label: 'Hsp70 + Hsp104/ClpB (6 A Pore-Loop Threading, 32 pN)', force_pN: 32.0, chi_shift: -0.022, k_rescue_boost: 0.22, k_disagg_boost: 0.110, requires_atp: true, doc: 'DOC-09', mechanism: 'Conserved spiral Tyr pore-loops (6 A pitch) ratchet and extract cross-beta strands at ~32 pN.' },
    kapbeta2: { id: 'kapbeta2', label: 'Kapbeta2 / TNPO1 (PY-NLS Karyopherin Disaggregase)', force_pN: 12.0, chi_shift: -0.018, k_rescue_boost: 0.18, k_disagg_boost: 0.065, requires_atp: false, doc: 'DOC-04', mechanism: 'Engages PY-NLS and RGG/Tyr stickers of FUS/hnRNPA1/2 to dissolve droplets and reverse gelation.' },
    vcp_p97: { id: 'vcp_p97', label: 'VCP / p97 (Cdc48 AAA+ Segregase, 24 pN)', force_pN: 24.0, chi_shift: -0.014, k_rescue_boost: 0.12, k_disagg_boost: 0.060, requires_atp: true, doc: 'DOC-15', mechanism: 'AAA+ hexamer extracts ubiquitylated condensate/ERAD clients for 26S clearance.' },
    polyp: { id: 'polyp', label: 'Inorganic Polyphosphate (polyP Chemical Holdase)', force_pN: 0.0, chi_shift: -0.006, k_rescue_boost: 0.09, k_disagg_boost: 0.015, requires_atp: false, doc: 'DOC-14 / DOC-02', mechanism: 'ATP-independent polyanion stabilizes unfolded clients during oxidative stress (-50% ATP).' },
  };

  const MODULATOR_SPECS = {
    none: { id: 'none', label: 'No Small-Molecule Modulator', chi_shift: 0.0, k_lg_scale: 1.0, k_gf_scale: 1.0, k_rescue_add: 0.0, k_disagg_add: 0.0, doc: 'DOC-02', mechanism: 'Baseline buffer without exogenous small-molecule modulator.' },
    lipoamide: { id: 'lipoamide', label: 'Lipoamide (CHEMBL1403899)', chi_shift: -0.008, k_lg_scale: 0.55, k_gf_scale: 0.45, k_rescue_add: 0.05, k_disagg_add: 0.01, doc: 'DOC-02 / DOC-04', mechanism: 'Redox-active dithiolane partitions into stress granules to maintain liquid dynamics.' },
    mitoxantrone: { id: 'mitoxantrone', label: 'Mitoxantrone (CHEMBL58)', chi_shift: -0.012, k_lg_scale: 0.65, k_gf_scale: 0.55, k_rescue_add: 0.04, k_disagg_add: 0.01, doc: 'DOC-04', mechanism: 'Planar anthraquinone intercalates RNA/aromatic sticker networks, suppressing TDP-43/FUS arrest.' },
    egcg: { id: 'egcg', label: 'EGCG Polyphenol (CHEMBL297453)', chi_shift: -0.006, k_lg_scale: 0.72, k_gf_scale: 0.30, k_rescue_add: 0.03, k_disagg_add: 0.035, doc: 'DOC-02', mechanism: 'Remodels cross-beta steric-zipper fibers into off-pathway non-toxic oligomers.' },
    hexanediol: { id: 'hexanediol', label: '1,6-Hexanediol (CHEMBL458616)', chi_shift: -0.030, k_lg_scale: 0.40, k_gf_scale: 0.90, k_rescue_add: 0.08, k_disagg_add: 0.00, doc: 'DOC-03 / DOC-04', mechanism: 'Aliphatic diol disrupts weak hydrophobic/aromatic contacts in fresh liquid droplets.' },
    atp: { id: 'atp', label: 'ATP Biological Hydrotrope (CHEMBL14249)', chi_shift: -0.022, k_lg_scale: 0.60, k_gf_scale: 0.75, k_rescue_add: 0.06, k_disagg_add: 0.01, doc: 'DOC-05 / DOC-04', mechanism: 'Millimolar ATP acts as amphiphilic hydrotrope dissolving aromatic/cation-pi condensates.' },
  };

  // Unified dropdown catalog combining chaperones & small molecules
  const PROTEOSTASIS_MODES = {
    none: { ...CHAPERONE_SPECS.none, kind: 'chaperone', chaperone: 'none', modulator: 'none' },
    shsp: { ...CHAPERONE_SPECS.shsp, kind: 'chaperone', chaperone: 'shsp', modulator: 'none' },
    hsp70_hsp110: { ...CHAPERONE_SPECS.hsp70_hsp110, kind: 'chaperone', chaperone: 'hsp70_hsp110', modulator: 'none' },
    hsp70_hsp104: { ...CHAPERONE_SPECS.hsp70_hsp104, kind: 'chaperone', chaperone: 'hsp70_hsp104', modulator: 'none' },
    kapbeta2: { ...CHAPERONE_SPECS.kapbeta2, kind: 'chaperone', chaperone: 'kapbeta2', modulator: 'none' },
    vcp_p97: { ...CHAPERONE_SPECS.vcp_p97, kind: 'chaperone', chaperone: 'vcp_p97', modulator: 'none' },
    polyp: { ...CHAPERONE_SPECS.polyp, kind: 'chaperone', chaperone: 'polyp', modulator: 'none' },
    lipoamide: { ...MODULATOR_SPECS.lipoamide, kind: 'modulator', chaperone: 'none', modulator: 'lipoamide', force_pN: 0.0 },
    mitoxantrone: { ...MODULATOR_SPECS.mitoxantrone, kind: 'modulator', chaperone: 'none', modulator: 'mitoxantrone', force_pN: 0.0 },
    egcg: { ...MODULATOR_SPECS.egcg, kind: 'modulator', chaperone: 'none', modulator: 'egcg', force_pN: 0.0 },
  };

  const STERIC_ZIPPER_MOTIFS = [
    'VQIVYK', 'VQIINK', 'GAVVTG', 'VTAVA', 'NNFGAI', 'NFGAIL',
    'SYSSYG', 'GFGGNVNF', 'NVNFG', 'GNYNN', 'QQQQQQ', 'GYNGFG',
  ];
  const LARKS_PATTERNS = [
    /[ST]Y[ST]G[ST]/g,
    /SYSGYS/g,
    /SYSSYG/g,
    /GYNGFG/g,
    /GFGGN[DV]NFG/g,
    /SSGS[YG]/g,
    /Y[GS]{2,3}Y/g,
  ];
  const PY_NLS_PATTERN = /[RK][A-Z]{2,5}PY/g;

  const CLIENTS = {
    RNA_POLII_CTD: { id: 'RNA_POLII_CTD', label: 'RNA Pol II CTD', chargePref: 0.45, aromPref: 0.65, rnaPref: 0.25 },
    RNAP_POLY_U:   { id: 'RNAP_POLY_U',   label: 'Poly(U) RNA Polyanion', chargePref: 0.85, aromPref: 0.20, rnaPref: 0.90 },
    TDP43_CLIENT:  { id: 'TDP43_CLIENT',  label: 'TDP-43 LCD Client', chargePref: 0.25, aromPref: 0.85, rnaPref: 0.45 },
    INERT_GFP:     { id: 'INERT_GFP',     label: 'Inert mCherry / GFP Tracer', chargePref: 0.05, aromPref: 0.08, rnaPref: 0.05 },
  };

  const FALLBACK_CONSTRUCTS = [
    {
      id: 'FUS_LCD_WT',
      name: 'FUS Prion-like LCD WT (1-214)',
      family: 'Wang 2018 / Babinchak 2020 (FUS)',
      uniprot: 'P35637',
      pdbIds: ['6BWZ', '5XRR'],
      docIds: ['DOC-02', 'DOC-04'],
      linkedLlpsId: 'FUS_G156E',
      linkedStructureId: '8AW3',
      mutationTag: 'WT',
      sequence: 'MASNDYTQQATQSYGAYPTQPGQGYSQQSSQPYGQQSYSGYSQSTDTSGYGQSSYSSYGQSQNTGYGTQSTPQGYGSTGGYGSSQSSQSSYGQQSSYPGYGQQPAPSSTSGSYGSSSQSSSYGQPQSGSYSQQPSYGGQQQSYGQQQSYNPPQGYGQQNQYNSSSGGGGGGGGGGNYGQDQSSMSSGGGSGGGYGNQDQSGGGGSGGYGQQDRG',
      description: 'Canonical Tyr/Gln/Gly/Ser low-complexity domain driving reversible LLPS via LARKS (37SYSGYS42) and RAC (54SYSSYG59) contacts.',
    },
    {
      id: 'TAU_2N4R',
      name: 'Human Tau 2N4R WT (441 aa)',
      family: 'Kanaan 2020 (Tau Proteopathy)',
      uniprot: 'P10636-8',
      pdbIds: ['5O3L', '6QJH'],
      docIds: ['DOC-01', 'DOC-02'],
      linkedLlpsId: 'TAU_2N4R',
      linkedStructureId: '1UBQ',
      mutationTag: 'WT',
      sequence: 'MAEPRQEFEVMEDHAGTYGLGDRKDQGGYTMHQDQEGDTDAGLKESPLQTPTEDGSEEPGSETSDAKSTPTAEDVTAPLVDEGAPGKQAAAQPHTEIPEGTTAEEAGIGDTPSLEDEAAGHVTQARMVSKSKDGTGSDDKKAKGADGKTKIATPRGAAPPGQKGQANATRIPAKTPPAPKTPPSSGEPPKSGDRSGYSSPGSPGTPGSRSRTPSLPTPPTREPKKVAVVRTPPKSPSSAKSRLQTAPVPMPDLKNVKSKIGSTENLKHQPGGGKVQIINKKLDLSNVQSKCGSKDNIKHVPGGGSVQIVYKPVDLSKVTSKCGSLGNIHHKPGGGQVEVKSEKLDFKDRVQSKIGSLDNITHVPGGGNKKIETHKLTFRENAKAKTDHGAEIVYKSPVVSGDTSPRHLSNVSSTGSIDMVDSPQLATLADEVSASLAKQGL',
      description: 'Bipartite acidic NT + basic MTBR Tau isoform forming liquid droplets (CDC 0.74 uM) that mature into TNT2+/TOC1+ oligomers.',
    },
    {
      id: 'TAU_MTBR',
      name: 'Tau MTBR Alone (225-380 · q=+16.3 · Negative Control)',
      family: 'Kanaan 2020 (Tau Proteopathy)',
      uniprot: 'P10636-8',
      pdbIds: ['5O3L'],
      docIds: ['DOC-01'],
      linkedLlpsId: 'TAU_MTBR',
      linkedStructureId: '1UBQ',
      mutationTag: 'MTBR_225_380',
      sequence: 'KVAVVRTPPKSPSSAKSRLQTAPVPMPDLKNVKSKIGSTENLKHQPGGGKVQIINKKLDLSNVQSKCGSKDNIKHVPGGGSVQIVYKPVDLSKVTSKCGSLGNIHHKPGGGQVEVKSEKLDFKDRVQSKIGSLDNITHVPGGGNKKIETHKLTFRE',
      description: 'Isolated cationic microtubule-binding repeats (aa 225-380, q=+16.3) lacking the anionic N-terminal domain; remains sub-critical/diffuse (Kanaan 2020 negative control).',
    },
    {
      id: 'DDX4_NTERM',
      name: 'DDX4 N-terminal IDR (1-236)',
      family: 'Ribeiro 2019 (Hydration & Coacervation)',
      uniprot: 'Q9NQI0',
      pdbIds: [],
      docIds: ['DOC-05'],
      linkedLlpsId: 'DDX4_NTERM',
      linkedStructureId: '8AW3',
      mutationTag: 'WT',
      sequence: 'MGDEDWEAEINPHMSSYVPIFEKDRYSGENGDNFNRTPASSSEMDDGPSRRDHFMKSGFASGRNFGNRDAGECNKRDNTSTMGGFGVGKSFGNRGFSNSRFEDGDSSGFWRESSNDCEDNPTRNRGFSKRGGYRDGNNSEASGPYRRGGRGSFRGCRGGFGLGSPNNDLDPDECMQRTGGLFGSRRPVLSGTGNGDTSQSRSGSGSERGGYKGLNEEVITGSGKNSWKSEAEGGESS',
      description: 'Block-charge FG/RG IDR (~73 v/v% droplet water) driven by Arg-Tyr cation-pi and hydration-water release entropy.',
    },
    {
      id: 'NPM1_WT',
      name: 'NPM1 Nucleophosmin Granular Component',
      family: 'Ribeiro 2019 / Feric 2016 (Nucleolus)',
      uniprot: 'P06748',
      pdbIds: ['5EHD'],
      docIds: ['DOC-05', 'DOC-02'],
      linkedLlpsId: 'DDX4_NTERM',
      linkedStructureId: '8AW3',
      mutationTag: 'WT',
      sequence: 'MEDSMDMDMSPLRPQNYLFGCELKADKDYHFKVDNDENEHQLSLRTVSLGAGAKDELHIVEAEAMNYEGSPIKVTLATLKMSVQPTVSLGGFEITPPVVLRLKCGSGPVHISGQHLVAVEEDAESEDEEEEDVKLLSISGKRSAPGGGSKVPQKKVKLAADDDDDDEEDDDEDDDDDDFDDEEAEEKAPVKKSIRDTPAKNAQKSNQNGKDSKPSSTPRSKGQESFKKQEKTPKTPKGPSSVEDIKAKMQASIEKGGSLPKVEAKFINYVKNCFRMTDQEAIQDLWQWRKSL',
      description: 'Acidic A-tracts and basic R-motifs form the outer Granular Component shell engulfing FIB1 DFC cores (Feric 2016).',
    },
    {
      id: 'FIB1_WT',
      name: 'Fibrillarin (FIB1) DFC Core Scaffold',
      family: 'Ribeiro 2019 / Feric 2016 (Nucleolus)',
      uniprot: 'P22087',
      pdbIds: ['2IPX'],
      docIds: ['DOC-05', 'DOC-02'],
      linkedLlpsId: 'DDX4_NTERM',
      linkedStructureId: '8AW3',
      mutationTag: 'WT',
      sequence: 'MKPGFSPRGGGFGGRGGFGDRGGRGGRGGFGGGRGRGGGFRGRGRGGGGGGGGGGGGGRGGGGFHSGGNRGRGRGGKRGNQSGKNVMVEPHRHEGVFICRGKEDALVTKNLVPGESVYGEKRVSISEGDDKIEYRAWNPFRSKLAAAILGGVDQIHIKPGAKVLYLGAASGTTVSHVSDIVGPDGLVYAVEFSHRSGRDLINLAKKRTNIIPVIEDARHPHKYRMLIAMVDVIFADVAQPDQTRIVALNAHTFLRNGGHFVISIKANCIDSTASAEAVFASEVKKMQQENMKPQEQLTLEPYERDHAVVVGVYRPPPKVKN',
      description: 'Gly/Arg-rich GAR domain + methyltransferase core forming the inner dense fibrillar component (DFC) inside NPM1 GC.',
    },
    {
      id: 'DAS_SV1',
      name: 'Das-Pappu sv1 (EKEK)25 (kappa=0.0009)',
      family: 'Das & Pappu 2013 (sv1-sv30)',
      uniprot: 'SYNTH_SV1',
      pdbIds: [],
      docIds: ['DOC-02'],
      linkedLlpsId: 'TAU_NTMT',
      linkedStructureId: '1CRN',
      mutationTag: 'sv1',
      sequence: 'EKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEKEK',
      description: 'Maximally well-mixed strong polyampholyte benchmark (FCR=1.0, NCPR=0, kappa=0.0009).',
    },
    {
      id: 'DAS_SV30',
      name: 'Das-Pappu sv30 E25K25 (kappa=1.0000)',
      family: 'Das & Pappu 2013 (sv1-sv30)',
      uniprot: 'SYNTH_SV30',
      pdbIds: [],
      docIds: ['DOC-02'],
      linkedLlpsId: 'TAU_2N4R',
      linkedStructureId: '1CRN',
      mutationTag: 'sv30',
      sequence: 'EEEEEEEEEEEEEEEEEEEEEEEEEKKKKKKKKKKKKKKKKKKKKKKKKK',
      description: 'Maximally segregated diblock strong polyampholyte benchmark (FCR=1.0, NCPR=0, kappa=1.0000).',
    },
  ];

  function getBundle() {
    if (typeof root !== 'undefined' && root.LLPS_GRAMMAR_DATA) return root.LLPS_GRAMMAR_DATA;
    if (typeof globalThis !== 'undefined' && globalThis.LLPS_GRAMMAR_DATA) return globalThis.LLPS_GRAMMAR_DATA;
    return null;
  }

  function getConstructs() {
    const b = getBundle();
    return b && Array.isArray(b.constructs) && b.constructs.length ? b.constructs : FALLBACK_CONSTRUCTS;
  }

  function getConstructById(id) {
    const list = getConstructs();
    return list.find(c => c.id === id) || list[0];
  }

  function normalizeSequence(rawSeq, strict = false) {
    const lines = String(rawSeq ?? '')
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(l => l && !l.startsWith('>'));
    const joined = lines.join('').replace(/\s+/g, '').toUpperCase();
    const invalidChars = [];
    const cleanedChars = [];
    const seenInvalid = new Set();
    for (let i = 0; i < joined.length; i++) {
      const ch = joined[i];
      if (STANDARD_SET.has(ch)) {
        cleanedChars.push(ch);
      } else if (!seenInvalid.has(ch)) {
        seenInvalid.add(ch);
        invalidChars.push(ch);
      }
    }
    const sequence = cleanedChars.join('');
    const valid = sequence.length > 0 && invalidChars.length === 0;
    if (strict && !valid) {
      throw new Error(`Invalid amino acid sequence (len=${sequence.length}, invalid=${invalidChars.join(',')})`);
    }
    return {
      sequence,
      seq: sequence,
      raw_length: joined.length,
      length: sequence.length,
      valid,
      invalid_chars: invalidChars,
      invalidChars,
    };
  }

  function classifyResidue(aa) {
    const ch = String(aa || '').toUpperCase();
    if (AROMATIC_STICKERS.has(ch)) return 'aromatic_sticker';
    if (CATIONIC_STICKERS.has(ch) || ch === 'H') return 'cationic_sticker';
    if (ANIONIC_RESIDUES.has(ch)) return 'anionic_residue';
    if (POLAR_STICKERS.has(ch)) return 'polar_sticker';
    if (FLEXIBLE_SPACERS.has(ch)) return 'flexible_spacer';
    if (HYDROPHOBIC_SPACERS.has(ch)) return 'hydrophobic_spacer';
    return 'unknown';
  }

  function residueCharge(aa, ph = 7.4) {
    if (aa === 'R') return 1.0 / (1.0 + Math.pow(10.0, ph - 12.5));
    if (aa === 'K') return 1.0 / (1.0 + Math.pow(10.0, ph - 10.5));
    if (aa === 'H') return 1.0 / (1.0 + Math.pow(10.0, ph - 6.0));
    if (aa === 'D') return -1.0 / (1.0 + Math.pow(10.0, 3.9 - ph));
    if (aa === 'E') return -1.0 / (1.0 + Math.pow(10.0, 4.3 - ph));
    return 0.0;
  }

  function discreteChargeInt(aa, ph = 7.4) {
    if (aa === 'R' || aa === 'K') return 1;
    if (aa === 'D' || aa === 'E') return -1;
    if (aa === 'H' && ph < 6.0) return 1;
    return 0;
  }

  function dasPappuDeltaCharge(charges, g) {
    const L = charges.length;
    if (L < g) return 0.0;
    let nPos = 0;
    let nNeg = 0;
    for (let i = 0; i < L; i++) {
      if (charges[i] > 0) nPos++;
      else if (charges[i] < 0) nNeg++;
    }
    const fPos = nPos / L;
    const fNeg = nNeg / L;
    if (fPos + fNeg === 0.0) return 0.0;
    const sigmaGlob = ((fPos - fNeg) * (fPos - fNeg)) / (fPos + fNeg);
    const nBlobs = L - g + 1;
    let bp = 0;
    let bm = 0;
    for (let i = 0; i < g; i++) {
      if (charges[i] > 0) bp++;
      else if (charges[i] < 0) bm++;
    }
    let total = 0.0;
    for (let i = 0; i < nBlobs; i++) {
      let sigmaI = 0.0;
      if (bp + bm > 0) {
        const fpI = bp / g;
        const fmI = bm / g;
        sigmaI = ((fpI - fmI) * (fpI - fmI)) / (fpI + fmI);
      }
      const diff = sigmaI - sigmaGlob;
      total += diff * diff;
      if (i + g < L) {
        if (charges[i] > 0) bp--;
        else if (charges[i] < 0) bm--;
        if (charges[i + g] > 0) bp++;
        else if (charges[i + g] < 0) bm++;
      }
    }
    return total / nBlobs;
  }

  function computeKappaFromCharges(charges) {
    const L = charges.length;
    let nPos = 0;
    let nNeg = 0;
    for (let i = 0; i < L; i++) {
      if (charges[i] > 0) nPos++;
      else if (charges[i] < 0) nNeg++;
    }
    if (nPos === 0 || nNeg === 0 || L < 5) return 0.0;
    const diblock = new Int8Array(L);
    for (let i = 0; i < nPos; i++) diblock[i] = 1;
    for (let i = L - nNeg; i < L; i++) diblock[i] = -1;
    const blobSizes = L >= 6 ? [5, 6] : [5];
    let ratioSum = 0.0;
    for (const g of blobSizes) {
      const dMax = dasPappuDeltaCharge(diblock, g);
      if (dMax > 1e-15) {
        ratioSum += dasPappuDeltaCharge(charges, g) / dMax;
      }
    }
    return Math.max(0.0, Math.min(1.0, ratioSum / blobSizes.length));
  }

  function computeKappa(seq, ph = 7.4) {
    const L = seq.length;
    const charges = new Int8Array(L);
    for (let i = 0; i < L; i++) charges[i] = discreteChargeInt(seq[i], ph);
    return computeKappaFromCharges(charges);
  }

  function cyclicDeltaBinary(bits, g) {
    const L = bits.length;
    if (L < g || L === 0) return 0.0;
    let ones = 0;
    for (let i = 0; i < L; i++) ones += bits[i];
    const p = ones / L;
    let win = 0;
    for (let k = 0; k < g; k++) win += bits[k % L];
    let total = 0.0;
    for (let i = 0; i < L; i++) {
      const fi = win / g;
      const diff = fi - p;
      total += diff * diff;
      win -= bits[i];
      win += bits[(i + g) % L];
    }
    return total / L;
  }

  function computeOmegaArom(seq) {
    const L = seq.length;
    const bits = new Int8Array(L);
    let nArom = 0;
    for (let i = 0; i < L; i++) {
      if (AROMATIC_STICKERS.has(seq[i])) {
        bits[i] = 1;
        nArom++;
      }
    }
    if (nArom <= 1 || nArom >= L - 1 || L < 5) return 0.0;
    const diblock = new Int8Array(L);
    for (let i = 0; i < nArom; i++) diblock[i] = 1;
    const blobSizes = L >= 6 ? [5, 6] : [5];
    let ratioSum = 0.0;
    for (const g of blobSizes) {
      const dMax = cyclicDeltaBinary(diblock, g);
      if (dMax > 1e-15) {
        ratioSum += cyclicDeltaBinary(bits, g) / dMax;
      }
    }
    return Math.max(0.0, Math.min(1.0, ratioSum / blobSizes.length));
  }

  function computeSCD(seq, ph = 7.4) {
    const L = seq.length;
    if (L < 2) return 0.0;
    const idx = [];
    const qs = [];
    for (let i = 0; i < L; i++) {
      const q = residueCharge(seq[i], ph);
      if (Math.abs(q) > 1e-12) {
        idx.push(i);
        qs.push(q);
      }
    }
    if (idx.length < 2) return 0.0;
    let acc = 0.0;
    for (let a = 0; a < idx.length - 1; a++) {
      const ia = idx[a];
      const qa = qs[a];
      for (let b = a + 1; b < idx.length; b++) {
        acc += qa * qs[b] * Math.sqrt(idx[b] - ia);
      }
    }
    return acc / L;
  }

  function dasPappuRegion(fcr, ncprDiscrete) {
    const absNcpr = Math.abs(ncprDiscrete);
    if (absNcpr > 0.35) return ncprDiscrete > 0.0 ? 'R5' : 'R4';
    if (fcr < 0.25) return 'R1';
    if (fcr <= 0.35) return 'R2';
    return 'R3';
  }

  function dasPappuRegionLabel(region) {
    const labels = {
      R1: 'R1 · Weak Polyampholyte / Globule',
      R2: 'R2 · Janus / Boundary Context',
      R3: 'R3 · Strong Polyampholyte',
      R4: 'R4 · Strong Polyelectrolyte (-)',
      R5: 'R5 · Strong Polyelectrolyte (+)',
    };
    return labels[region] || region;
  }

  function detectSequenceMotifs(seq) {
    const larksHits = [];
    for (const pat of LARKS_PATTERNS) {
      pat.lastIndex = 0;
      let m;
      while ((m = pat.exec(seq)) !== null) {
        larksHits.push({ motif: m[0], category: 'LARKS', start: m.index + 1, end: m.index + m[0].length });
        if (m.index === pat.lastIndex) pat.lastIndex++;
      }
    }

    const zipperHits = [];
    for (const zm of STERIC_ZIPPER_MOTIFS) {
      let start = 0;
      while (true) {
        const idx = seq.indexOf(zm, start);
        if (idx === -1) break;
        zipperHits.push({ motif: zm, category: 'Steric Zipper', start: idx + 1, end: idx + zm.length });
        start = idx + 1;
      }
    }

    const pyNlsHits = [];
    PY_NLS_PATTERN.lastIndex = 0;
    let pm;
    while ((pm = PY_NLS_PATTERN.exec(seq)) !== null) {
      pyNlsHits.push({ motif: pm[0], category: 'PY-NLS', start: pm.index + 1, end: pm.index + pm[0].length });
      if (pm.index === PY_NLS_PATTERN.lastIndex) PY_NLS_PATTERN.lastIndex++;
    }

    const rgMatches = seq.match(/RGG?/g) || [];
    const cysCount = (seq.match(/C/g) || []).length;

    const allPills = [
      ...zipperHits.slice(0, 12),
      ...larksHits.slice(0, 12),
      ...pyNlsHits.slice(0, 6),
    ].sort((a, b) => a.start - b.start || a.end - b.end);

    return {
      larks_count: larksHits.length,
      larks_hits: larksHits.slice(0, 12),
      zipper_count: zipperHits.length,
      zipper_hits: zipperHits.slice(0, 12),
      py_nls_count: pyNlsHits.length,
      py_nls_hits: pyNlsHits.slice(0, 6),
      rg_rgg_count: rgMatches.length,
      cys_count: cysCount,
      allHits: allPills,
    };
  }

  function computeSequenceMetrics(rawSeq, ph = 7.4) {
    const norm = normalizeSequence(rawSeq, false);
    const seq = norm.sequence;
    const L = seq.length;
    if (L === 0) {
      return {
        sequence: '',
        seq: '',
        valid: false,
        invalid_chars: norm.invalid_chars,
        invalidChars: norm.invalid_chars,
        length: 0,
        ph,
        counts: Object.fromEntries(STANDARD_AAS.split('').map(a => [a, 0])),
        n_aromatic: 0, n_cationic: 0, n_histidine: 0, n_anionic: 0,
        n_polar: 0, n_flexible_spacer: 0, n_hydrophobic_spacer: 0,
        f_aromatic: 0, f_plus: 0, f_minus: 0, fcr: 0, ncpr_discrete: 0, ncpr_ph: 0,
        kappa: 0, scd_ph: 0, omega_arom: 0, mean_kd: 0, h_norm: 0.5, d_uversky: 0,
        is_idr: false, das_pappu_region: 'R1', das_pappu_label: dasPappuRegionLabel('R1'),
        motifs: { larks_count: 0, larks_hits: [], zipper_count: 0, zipper_hits: [], py_nls_count: 0, py_nls_hits: [], rg_rgg_count: 0, cys_count: 0, allHits: [] },
        residues: [],
      };
    }

    const counts = {};
    for (const aa of STANDARD_AAS) counts[aa] = 0;
    for (let i = 0; i < L; i++) counts[seq[i]]++;

    const nArom = counts.Y + counts.F + counts.W;
    const nCat = counts.R + counts.K;
    const nHis = counts.H;
    const nAni = counts.D + counts.E;
    const nPol = counts.Q + counts.N + counts.S;
    const nSpc = counts.G + counts.P + counts.A + counts.T;
    const nHyd = counts.V + counts.I + counts.L + counts.M + counts.C;

    const qDisc = new Int8Array(L);
    let nPosDisc = 0;
    let nNegDisc = 0;
    let qContSum = 0.0;
    let kdSum = 0.0;
    const residues = [];

    for (let i = 0; i < L; i++) {
      const aa = seq[i];
      const qd = discreteChargeInt(aa, ph);
      const qc = residueCharge(aa, ph);
      qDisc[i] = qd;
      if (qd > 0) nPosDisc++;
      else if (qd < 0) nNegDisc++;
      qContSum += qc;
      const kd = KYTE_DOOLITTLE[aa];
      kdSum += kd;
      const meta = AA_META[aa];
      residues.push({ index: i + 1, aa, cls: meta.cls, clsLabel: meta.clsLabel, qCont: qc, kd, name: meta.name });
    }

    const normZero = v => (Math.abs(v) < 1e-15 ? 0.0 : v);
    const fPlus = nPosDisc / L;
    const fMinus = nNegDisc / L;
    const fcr = fPlus + fMinus;
    const ncprDisc = fPlus - fMinus;
    const ncprPh = normZero(qContSum / L);

    const kappa = normZero(computeKappaFromCharges(qDisc));
    const scdPh = normZero(computeSCD(seq, ph));
    const omegaArom = normZero(computeOmegaArom(seq));

    const meanKd = kdSum / L;
    const hNorm = (meanKd + 4.5) / 9.0;
    const dUversky = 2.785 * hNorm - 1.151 - Math.abs(ncprDisc);
    const region = dasPappuRegion(fcr, ncprDisc);
    const motifs = detectSequenceMotifs(seq);

    return {
      sequence: seq,
      seq,
      valid: norm.valid,
      invalid_chars: norm.invalid_chars,
      invalidChars: norm.invalid_chars,
      length: L,
      ph,
      counts,
      n_aromatic: nArom,
      n_cationic: nCat,
      n_histidine: nHis,
      n_anionic: nAni,
      n_polar: nPol,
      n_flexible_spacer: nSpc,
      n_hydrophobic_spacer: nHyd,
      f_aromatic: nArom / L,
      f_plus: fPlus,
      f_minus: fMinus,
      fcr,
      ncpr_discrete: ncprDisc,
      ncpr_ph: ncprPh,
      kappa,
      scd_ph: scdPh,
      omega_arom: omegaArom,
      mean_kd: meanKd,
      h_norm: hNorm,
      d_uversky: dUversky,
      is_idr: dUversky < 0.0,
      das_pappu_region: region,
      das_pappu_label: dasPappuRegionLabel(region),
      motifs,
      residues,
      clsCounts: { arom: nArom, cat: nCat + nHis, ani: nAni, pol: nPol, spc: nSpc, hyd: nHyd },
    };
  }

  function fhCritical(nEff) {
    const sn = Math.sqrt(nEff);
    return { phi_c: 1.0 / (1.0 + sn), chi_c: 0.5 * Math.pow(1.0 + 1.0 / sn, 2) };
  }

  function fhSpinodal(nEff, chi) {
    const { chi_c } = fhCritical(nEff);
    if (chi <= chi_c + 1e-9) return null;
    const a = 2.0 * chi * nEff;
    const b = -(2.0 * chi * nEff + 1.0 - nEff);
    const disc = b * b - 4.0 * a;
    if (disc <= 0.0) return null;
    const sd = Math.sqrt(disc);
    return [(-b - sd) / (2.0 * a), (-b + sd) / (2.0 * a)];
  }

  function fhMu(phi, nEff, chi) {
    const p = Math.max(1e-300, Math.min(1.0 - 1e-15, phi));
    const oneM = 1.0 - p;
    return {
      mu_s: Math.log1p(-p) + (1.0 - 1.0 / nEff) * p + chi * p * p,
      mu_p: Math.log(p) - (nEff - 1.0) * oneM + chi * nEff * oneM * oneM,
    };
  }

  function fhMuLog(lp, nEff, chi) {
    if (lp >= -36.0) {
      const p = Math.exp(lp);
      const oneM = 1.0 - p;
      return {
        mu_s: Math.log1p(-p) + (1.0 - 1.0 / nEff) * p + chi * p * p,
        mu_p: lp - (nEff - 1.0) * oneM + chi * nEff * oneM * oneM,
      };
    }
    return {
      mu_s: 0.0,
      mu_p: lp - (nEff - 1.0) + chi * nEff,
    };
  }

  function bisect(fn, lo, hi, iters = 80) {
    let a = lo;
    let b = hi;
    let fa = fn(a);
    for (let i = 0; i < iters; i++) {
      const m = 0.5 * (a + b);
      const fm = fn(m);
      if (fm === 0.0 || Math.abs(b - a) <= 1e-15 * Math.max(1.0, Math.abs(a), Math.abs(b))) return m;
      if ((fa <= 0 && fm <= 0) || (fa >= 0 && fm >= 0)) {
        a = m;
        fa = fm;
      } else {
        b = m;
      }
    }
    return 0.5 * (a + b);
  }

  function solveBinodal(nEff, chi) {
    const spin = fhSpinodal(nEff, chi);
    if (!spin) return null;
    const [phi_s1, phi_s2] = spin;
    if (phi_s2 - phi_s1 <= 1e-7) return null;
    const mu_p_s1 = fhMu(phi_s1, nEff, chi).mu_p;

    let hi2 = 1.0 - 1e-13;
    if (fhMu(hi2, nEff, chi).mu_p > mu_p_s1) {
      hi2 = bisect(p => fhMu(p, nEff, chi).mu_p - mu_p_s1, phi_s2 + 1e-12 * (1.0 - phi_s2), hi2, 80);
    }
    if (fhMu(hi2, nEff, chi).mu_p >= mu_p_s1) {
      hi2 -= 1e-14 * (hi2 - phi_s2);
    }
    const matchPhi1Log = phi2 => {
      const mu_p2 = fhMu(phi2, nEff, chi).mu_p;
      const hi = Math.log(phi_s1);
      if (fhMuLog(hi, nEff, chi).mu_p - mu_p2 <= 0.0) return hi;
      let lo = Math.min(-30.0, mu_p2 + (nEff - 1.0) - chi * nEff - 10.0);
      while (fhMuLog(lo, nEff, chi).mu_p - mu_p2 >= 0.0 && lo > -1e6) lo -= 50.0;
      return bisect(lp => fhMuLog(lp, nEff, chi).mu_p - mu_p2, lo, hi, 80);
    };
    const dmSolvent = phi2 => fhMuLog(matchPhi1Log(phi2), nEff, chi).mu_s - fhMu(phi2, nEff, chi).mu_s;
    const span = hi2 - phi_s2;
    let lo2 = phi_s2 + 1e-6 * span;
    let hi2In = hi2 - 1e-6 * span;
    if (dmSolvent(lo2) * dmSolvent(hi2In) > 0.0) {
      lo2 = phi_s2 + 1e-9 * span;
      hi2In = hi2 - 1e-9 * span;
    }
    const phi2 = bisect(dmSolvent, lo2, hi2In, 80);
    const lp1 = matchPhi1Log(phi2);
    const phi1 = Math.exp(lp1);
    const m1 = fhMuLog(lp1, nEff, chi);
    const m2 = fhMu(phi2, nEff, chi);
    return {
      phi_dil: phi1,
      phi_dense: phi2,
      phi_s1,
      phi_s2,
      mu_residual: Math.max(Math.abs(m1.mu_s - m2.mu_s), Math.abs(m1.mu_p - m2.mu_p)),
    };
  }

  function computeDrivingForces(metrics, opts = {}) {
    const saltMM = Number.isFinite(opts.saltMM) ? opts.saltMM : (Number.isFinite(opts.salt_mM) ? opts.salt_mM : 150.0);
    const rnaRatio = Number.isFinite(opts.rnaRatio) ? opts.rnaRatio : (Number.isFinite(opts.rna_ratio) ? opts.rna_ratio : 0.0);
    const atpMm = Number.isFinite(opts.atpMm) ? opts.atpMm : (Number.isFinite(opts.atp_mM) ? opts.atp_mM : 0.0);
    const hexPct = Number.isFinite(opts.hexPct) ? opts.hexPct : (Number.isFinite(opts.hex_pct) ? opts.hex_pct : 0.0);
    const tempC = Number.isFinite(opts.tempC) ? opts.tempC : (Number.isFinite(opts.temp_C) ? opts.temp_C : 22.0);
    const pegPct = Number.isFinite(opts.pegPct) ? opts.pegPct : (Number.isFinite(opts.peg_pct) ? opts.peg_pct : 5.0);
    const chaperone = opts.chaperone || 'none';

    const L = Math.max(1, metrics.length);
    const c = metrics.counts;
    const nR = c.R || 0;
    const nK = c.K || 0;
    const nY = c.Y || 0;
    const nF = c.F || 0;
    const nW = c.W || 0;
    const nQ = c.Q || 0;
    const nN = c.N || 0;
    const nS = c.S || 0;
    const nPlus = metrics.f_plus * L;
    const nMinus = metrics.f_minus * L;
    const nArom = metrics.n_aromatic;

    const u_catpi = (
      1.00 * nR * nY
      + 0.62 * nR * nF
      + 1.15 * nR * nW
      + 0.38 * nK * nY
      + 0.22 * nK * nF
      + 0.45 * nK * nW
    ) / L;

    const u_pipi = (
      0.55 * nY * nY
      + 0.40 * nF * nF
      + 0.72 * nW * nW
      + 0.48 * nY * nF
      + 0.64 * nY * nW
    ) / L;

    const u_qns = 0.24 * Math.pow(nQ + 0.90 * nN + 0.55 * nS, 2) / Math.pow(L, 1.5);

    const f_scr = Math.exp(-Math.max(0.0, saltMM) / 220.0);
    const alphaScd = 0.014;
    const betaNcpr = 0.28;
    const u_elec_pattern = -alphaScd * metrics.scd_ph * f_scr;
    const u_ncpr_penalty = -betaNcpr * (metrics.ncpr_ph * metrics.ncpr_ph) * L * f_scr;
    const u_hydrophobic = 0.18 * (metrics.n_hydrophobic_spacer / L);

    const n_eff = Math.max(18.0, Math.min(140.0, 12.0 + 0.22 * L));
    const { phi_c, chi_c } = fhCritical(n_eff);

    const fHyd = metrics.n_hydrophobic_spacer / L;
    const fPro = (c.P || 0) / L;
    const fCatpiArom = (nR + nK + nArom) / L;
    const lcstScore = 1.6 * fHyd + 0.9 * fPro + 0.25 * Math.max(0.0, metrics.mean_kd + 1.5) - 1.35 * fCatpiArom - 0.25 * metrics.fcr;

    let thermo_mode = 'UCST';
    if (lcstScore > 0.38) thermo_mode = 'LCST';
    else if (lcstScore > 0.24 && fCatpiArom > 0.10) thermo_mode = 'Dual-Thermo';

    let dHBase, dSH2oBase;
    if (thermo_mode === 'LCST') {
      dHBase = 1.4 + 2.8 * fHyd;
      dSH2oBase = 10.5 + 14.0 * fHyd;
    } else if (thermo_mode === 'Dual-Thermo') {
      dHBase = -0.35 + 1.8 * fHyd;
      dSH2oBase = 8.4 + 7.0 * fHyd;
    } else {
      dHBase = -1.1 - 0.12 * (u_catpi + u_pipi);
      dSH2oBase = 5.4 + 1.45 * (u_catpi + u_pipi) + 5.5 * fHyd;
    }

    const tempK = 273.15 + tempC;
    const dH_demix_kJ = dHBase + 0.08 * Math.max(0.0, atpMm);
    const minus_TdS_H2O_kJ = -(tempK * dSH2oBase) / 1000.0 + 0.14 * Math.max(0.0, atpMm);
    const dG_demix_kJ = dH_demix_kJ + minus_TdS_H2O_kJ;

    const r_star_rna = Math.max(0.05, (nPlus - nMinus + 0.3 * nArom) / 12.0);
    const r_rna = Math.max(0.0, rnaRatio);
    let dchi_rna = 0.0;
    let rna_regime = 'RNA-Free Regime';
    if (r_rna > 0.0) {
      const xRna = r_rna / r_star_rna;
      const rnaAffinity = 0.045 + 0.16 * ((nR + 0.55 * nK) / L) + 0.06 * (nArom / L);
      const reentrantTerm = (2.0 * xRna) / (1.0 + xRna * xRna) - 0.52 * Math.max(0.0, xRna - 1.5);
      dchi_rna = rnaAffinity * reentrantTerm * f_scr;
      if (xRna < 0.15) rna_regime = 'Sub-stoichiometric RNA';
      else if (xRna <= 1.8) rna_regime = 'Reentrant Coacervation Peak';
      else rna_regime = 'Charge-Inversion Dissolution (RNA Excess)';
    }

    const rawDrive = 0.030 * u_catpi + 0.024 * u_pipi + 0.024 * u_qns + 0.042 * u_hydrophobic;
    const stickerDensity = 0.155 * Math.tanh(rawDrive / 0.11);
    const patternTerm = 0.028 * u_elec_pattern + 0.14 * u_ncpr_penalty + 0.016 * (metrics.fcr > 0.18 ? metrics.kappa : 0.0);
    const motifBonus = 0.005 * Math.min(4, metrics.motifs.larks_count + metrics.motifs.zipper_count);
    const chi_seq = chi_c - 0.032 + stickerDensity + patternTerm + motifBonus;

    let dchiTemp;
    if (thermo_mode === 'UCST') dchiTemp = 0.0038 * (22.0 - tempC);
    else if (thermo_mode === 'LCST') dchiTemp = 0.0038 * (tempC - 37.0);
    else dchiTemp = 0.00018 * Math.pow(tempC - 28.0, 2) - 0.005;

    const chapSpec = CHAPERONE_SPECS[chaperone] || CHAPERONE_SPECS.none;
    const chapShift = chapSpec.chi_shift;
    const modulator = opts.modulator || 'none';
    const modSpec = MODULATOR_SPECS[modulator] || MODULATOR_SPECS.none;
    const modShift = modSpec.chi_shift || 0.0;
    const dchiPeg = 0.0052 * pegPct;
    const dchiHex = -0.024 * Math.max(0.0, hexPct);
    const dchiAtp = -0.011 * Math.max(0.0, atpMm);
    const dchiSalt = -0.00018 * Math.max(0.0, saltMM - 150.0) * (0.4 + 0.8 * metrics.fcr) + 0.00004 * (saltMM - 150.0) * (nArom / L);

    const chi_eff = Math.max(0.32, chi_seq + dchiTemp + dchiPeg + dchiHex + dchiAtp + dchiSalt + dchi_rna + chapShift + modShift);

    const cRefUM = 580.0;
    const binodal = solveBinodal(n_eff, chi_eff);
    let csat_uM, cdense_uM, enrichment, phase_separated, mu_residual;
    if (!binodal) {
      csat_uM = Infinity;
      cdense_uM = cRefUM * (1.0 / n_eff);
      enrichment = 1.0;
      phase_separated = false;
      mu_residual = 0.0;
    } else {
      csat_uM = binodal.phi_dil * cRefUM;
      cdense_uM = binodal.phi_dense * cRefUM;
      enrichment = cdense_uM / Math.max(1e-9, csat_uM);
      phase_separated = true;
      mu_residual = binodal.mu_residual;
    }

    const dg_drive_kBT = -(u_catpi + u_pipi + u_qns + Math.max(-2.0, u_elec_pattern + u_ncpr_penalty) + u_hydrophobic);

    return {
      n_eff,
      phi_c,
      chi_c,
      chi_seq,
      chi_eff,
      u_catpi,
      u_pipi,
      u_qns,
      u_elec_pattern,
      u_ncpr_penalty,
      u_hydrophobic,
      f_scr,
      dg_drive_kBT,
      thermo_mode,
      dH_demix_kJ,
      dS_h2o_J_molK: dSH2oBase,
      minus_TdS_H2O_kJ,
      dG_demix_kJ,
      r_star_rna,
      rna_ratio: r_rna,
      dchi_rna,
      rna_regime,
      binodal,
      csat_uM,
      cdense_uM,
      enrichment,
      phase_separated,
      mu_residual,
    };
  }

  function solvePhaseLayering(seqA, seqB, opts = {}) {
    const saltMM = Number.isFinite(opts.saltMM) ? opts.saltMM : (Number.isFinite(opts.salt_mM) ? opts.salt_mM : 150.0);
    const rnaRatio = Number.isFinite(opts.rnaRatio) ? opts.rnaRatio : (Number.isFinite(opts.rna_ratio) ? opts.rna_ratio : 0.0);
    const tempC = Number.isFinite(opts.tempC) ? opts.tempC : (Number.isFinite(opts.temp_C) ? opts.temp_C : 22.0);
    const pegPct = Number.isFinite(opts.pegPct) ? opts.pegPct : (Number.isFinite(opts.peg_pct) ? opts.peg_pct : 5.0);
    const ph = Number.isFinite(opts.ph) ? opts.ph : (Number.isFinite(opts.pH) ? opts.pH : 7.4);
    const clientKey = opts.clientKey || 'RNA_POLII_CTD';

    const ma = computeSequenceMetrics(seqA, ph);
    const mb = computeSequenceMetrics(seqB, ph);
    const da = computeDrivingForces(ma, { saltMM, rnaRatio, tempC, pegPct });
    const db = computeDrivingForces(mb, { saltMM, rnaRatio, tempC, pegPct });

    const excessA = Math.max(0.0, da.chi_eff - da.chi_c);
    const excessB = Math.max(0.0, db.chi_eff - db.chi_c);
    const packA = ma.f_aromatic + 0.65 * ma.f_plus + 0.85 * Math.max(0.0, ma.h_norm - 0.32);
    const packB = mb.f_aromatic + 0.65 * mb.f_plus + 0.85 * Math.max(0.0, mb.h_norm - 0.32);

    const gamma_AC_uN_m = 0.22 + 8.0 * excessA + 3.2 * packA;
    const gamma_BC_uN_m = 0.22 + 8.0 * excessB + 3.2 * packB;

    const dNcpr = Math.abs(ma.ncpr_ph - mb.ncpr_ph);
    const dKd = Math.abs(ma.mean_kd - mb.mean_kd) / 9.0;
    const dCatpi = Math.abs(da.u_catpi - db.u_catpi) / (1.0 + da.u_catpi + db.u_catpi);
    const dQns = Math.abs(da.u_qns - db.u_qns) / (1.0 + da.u_qns + db.u_qns);
    const rnaSplit = 0.12 * Math.abs(da.dchi_rna - db.dchi_rna);
    const gamma_AB_uN_m = 1.05 * dNcpr + 1.15 * dKd + 0.45 * dCatpi + 0.35 * dQns + rnaSplit;

    const S_A = gamma_BC_uN_m - (gamma_AB_uN_m + gamma_AC_uN_m);
    const S_B = gamma_AC_uN_m - (gamma_AB_uN_m + gamma_BC_uN_m);
    const S_C = gamma_AB_uN_m - (gamma_AC_uN_m + gamma_BC_uN_m);

    let topology = 'Partial Wetting / Janus Demixed';
    if (gamma_AB_uN_m < 0.08) topology = 'Homogeneous Co-Mixed Condensate';
    else if (S_B > 0.0) topology = 'Concentric Core-Shell (A core inside B shell)';
    else if (S_A > 0.0) topology = 'Inverted Core-Shell (B core inside A shell)';

    const client_kp = Math.exp(Math.max(-4.0, Math.min(6.0, 2.2 * (da.chi_eff - da.chi_c) - 1.1 * gamma_AB_uN_m)));
    const client = CLIENTS[clientKey] || CLIENTS.RNA_POLII_CTD;

    return {
      gamma_AC_uN_m,
      gamma_BC_uN_m,
      gamma_AB_uN_m,
      S_A,
      S_B,
      S_C,
      topology,
      client_kp,
      clientLabel: client.label,
      driving_a: da,
      driving_b: db,
      metrics_a: ma,
      metrics_b: mb,
    };
  }

  function simulateAgingODE(metrics, driving, opts = {}) {
    const chaperone = opts.chaperone || 'none';
    const modulator = opts.modulator || 'none';
    const atpMm = Number.isFinite(opts.atpMm) ? opts.atpMm : (Number.isFinite(opts.atp_mM) ? opts.atp_mM : 2.0);
    const rosLoad = Number.isFinite(opts.rosLoad) ? opts.rosLoad : (Number.isFinite(opts.ros_load) ? opts.ros_load : 0.0);
    const mutationTag = String(opts.mutationTag || opts.mutation_tag || '');
    const tMaxH = Number.isFinite(opts.tMaxH) ? opts.tMaxH : (Number.isFinite(opts.t_max_h) ? opts.t_max_h : 48.0);
    const dtH = Number.isFinite(opts.dtH) ? opts.dtH : (Number.isFinite(opts.dt_h) ? opts.dt_h : 0.25);
    const init = Array.isArray(opts.initialState) ? opts.initialState : [1.0, 0.0, 0.0];

    const motifs = metrics.motifs;
    const qnsFrac = metrics.n_polar / Math.max(1, metrics.length);
    const larksTerm = 0.018 * Math.min(6, motifs.larks_count);
    const omegaTerm = 0.045 * Math.pow(metrics.omega_arom, 1.4);
    const qnsTerm = 0.032 * qnsFrac;
    const zipperTerm = 0.024 * Math.min(5, motifs.zipper_count);

    const mutUpper = mutationTag.toUpperCase();
    let mutBoost = 0.0;
    const mutTags = [
      ['P301L', 0.065], ['P301S', 0.055], ['G156E', 0.085], ['D262V', 0.075],
      ['D290V', 0.075], ['S20G', 0.060], ['A53T', 0.050], ['AT8', 0.035],
    ];
    for (const [tag, val] of mutTags) {
      if (mutUpper.includes(tag)) mutBoost += val;
    }

    const denseAccel = driving.phase_separated ? 1.35 : 0.18;
    const chap = CHAPERONE_SPECS[chaperone] || CHAPERONE_SPECS.none;
    const mod = MODULATOR_SPECS[modulator] || MODULATOR_SPECS.none;

    const atpFactor = chap.requires_atp ? Math.min(1.5, Math.max(0.0, atpMm) / 2.0) : 1.0;
    const rosClamped = Math.max(0.0, Math.min(1.0, rosLoad));
    const polypRosBoost = chaperone === 'polyp' ? (1.0 + 0.85 * rosClamped) : 1.0;
    const rosDamage = 1.0 + 0.65 * rosClamped * (chaperone === 'polyp' || chaperone === 'shsp' ? 0.35 : 1.0);
    const pyNlsBonus = (chaperone === 'kapbeta2' && motifs.py_nls_count > 0) ? 1.35 : 1.0;

    const k_lg = Math.max(0.002, (0.014 + larksTerm + omegaTerm + qnsTerm + 0.4 * mutBoost) * denseAccel * mod.k_lg_scale);
    const k_gf = Math.max(0.001, (0.008 + zipperTerm + mutBoost + 0.35 * omegaTerm) * denseAccel * rosDamage * mod.k_gf_scale);

    const k_rescue_gl = Math.max(0.0, chap.k_rescue_boost * atpFactor * polypRosBoost * pyNlsBonus + mod.k_rescue_add);
    const k_disagg_fg = Math.max(0.0, chap.k_disagg_boost * atpFactor * polypRosBoost * pyNlsBonus + mod.k_disagg_add);

    const rhs = st => {
      const [lv, gv, fv] = st;
      return [
        -k_lg * lv + k_rescue_gl * gv,
        k_lg * lv - (k_rescue_gl + k_gf) * gv + k_disagg_fg * fv,
        k_gf * gv - k_disagg_fg * fv,
      ];
    };

    const nSteps = Math.round(tMaxH / dtH);
    const sSum = (init[0] + init[1] + init[2]) || 1.0;
    let state = [init[0] / sSum, init[1] / sSum, init[2] / sSum];
    const trajectory = [];
    const fullTimes = [];
    const L_arr = [];
    const G_arr = [];
    const F_arr = [];

    for (let step = 0; step <= nSteps; step++) {
      const tNow = Number((step * dtH).toFixed(4));
      fullTimes.push(tNow);
      L_arr.push(state[0]);
      G_arr.push(state[1]);
      F_arr.push(state[2]);
      if (step % 4 === 0 || step === nSteps) {
        trajectory.push({ t_h: tNow, L: state[0], G: state[1], F: state[2], mass_sum: state[0] + state[1] + state[2] });
      }
      if (step === nSteps) break;
      const k1 = rhs(state);
      const s2 = [state[0] + 0.5 * dtH * k1[0], state[1] + 0.5 * dtH * k1[1], state[2] + 0.5 * dtH * k1[2]];
      const k2 = rhs(s2);
      const s3 = [state[0] + 0.5 * dtH * k2[0], state[1] + 0.5 * dtH * k2[1], state[2] + 0.5 * dtH * k2[2]];
      const k3 = rhs(s3);
      const s4 = [state[0] + dtH * k3[0], state[1] + dtH * k3[1], state[2] + dtH * k3[2]];
      const k4 = rhs(s4);
      const nxt = [
        Math.max(0.0, state[0] + (dtH / 6.0) * (k1[0] + 2.0 * k2[0] + 2.0 * k3[0] + k4[0])),
        Math.max(0.0, state[1] + (dtH / 6.0) * (k1[1] + 2.0 * k2[1] + 2.0 * k3[1] + k4[1])),
        Math.max(0.0, state[2] + (dtH / 6.0) * (k1[2] + 2.0 * k2[2] + 2.0 * k3[2] + k4[2])),
      ];
      const normS = nxt[0] + nxt[1] + nxt[2] || 1.0;
      state = [nxt[0] / normS, nxt[1] / normS, nxt[2] / normS];
    }

    const finalPt = trajectory[trajectory.length - 1];
    let agingRegime = 'Reversible Liquid Droplet';
    if (finalPt.F >= 0.45) agingRegime = 'Cross-beta Steric-Zipper Fibril';
    else if (finalPt.G >= 0.35) agingRegime = 'Viscoelastic Gel / LARKS Arrest';

    return {
      k_LG_per_h: k_lg,
      k_GF_per_h: k_gf,
      k_rescue_GL_per_h: k_rescue_gl,
      k_disagg_FG_per_h: k_disagg_fg,
      chaperone,
      chaperone_force_pN: chap.force_pN,
      modulator,
      final_state: finalPt,
      aging_regime: agingRegime,
      trajectory,
      times: fullTimes,
      L: L_arr,
      G: G_arr,
      F: F_arr,
    };
  }

  function evaluateConstruct(rawSeq, opts = {}) {
    const ph = Number.isFinite(opts.ph) ? opts.ph : (Number.isFinite(opts.pH) ? opts.pH : 7.4);
    const protSel = opts.proteostasis && PROTEOSTASIS_MODES[opts.proteostasis]
      ? PROTEOSTASIS_MODES[opts.proteostasis]
      : null;
    const chaperone = opts.chaperone || (protSel ? protSel.chaperone : 'none');
    const modulator = opts.modulator || (protSel ? protSel.modulator : 'none');
    const atpMm = Number.isFinite(opts.atpMm) ? opts.atpMm : (Number.isFinite(opts.atp_mM) ? opts.atp_mM : 0.0);
    const hexPct = Number.isFinite(opts.hexPct) ? opts.hexPct : (Number.isFinite(opts.hex_pct) ? opts.hex_pct : 0.0);
    const rosLoad = Number.isFinite(opts.rosLoad) ? opts.rosLoad : (Number.isFinite(opts.rosPct) ? opts.rosPct / 100.0 : 0.0);

    const metrics = computeSequenceMetrics(rawSeq, ph);
    const driving = computeDrivingForces(metrics, { ...opts, chaperone, modulator, atpMm, hexPct });
    const aging = simulateAgingODE(metrics, driving, {
      chaperone,
      modulator,
      atpMm: atpMm > 0.0 ? atpMm : 2.0,
      rosLoad,
      mutationTag: opts.mutationTag || opts.mutation_tag || '',
    });
    return { metrics, driving, aging };
  }

  function mutateSequence(seqInput, op) {
    const seq = normalizeSequence(seqInput).sequence;
    if (!seq) return '';
    if (op === 'Y_TO_S') return seq.replaceAll('Y', 'S');
    if (op === 'R_TO_K') return seq.replaceAll('R', 'K');
    if (op === 'P301L') {
      if (seq.length >= 301 && seq[300] === 'P') return seq.slice(0, 300) + 'L' + seq.slice(301);
      const idx = seq.indexOf('PGGG');
      if (idx >= 0) return seq.slice(0, idx) + 'LGGG' + seq.slice(idx + 4);
      const p = seq.indexOf('P');
      return p >= 0 ? seq.slice(0, p) + 'L' + seq.slice(p + 1) : seq;
    }
    if (op === 'G156E') {
      if (seq.length >= 156 && seq[155] === 'G') return seq.slice(0, 155) + 'E' + seq.slice(156);
      const g = seq.indexOf('G');
      return g >= 0 ? seq.slice(0, g) + 'E' + seq.slice(g + 1) : seq;
    }
    if (op === 'D262V') {
      if (seq.length >= 262 && seq[261] === 'D') return seq.slice(0, 261) + 'V' + seq.slice(262);
      const d = seq.indexOf('D');
      return d >= 0 ? seq.slice(0, d) + 'V' + seq.slice(d + 1) : seq;
    }
    if (op === 'SCRAMBLE_KAPPA') {
      const pos = [];
      const neu = [];
      const neg = [];
      for (const ch of seq) {
        if (ch === 'R' || ch === 'K') pos.push(ch);
        else if (ch === 'D' || ch === 'E') neg.push(ch);
        else neu.push(ch);
      }
      if (computeKappa(seq, 7.4) > 0.45) {
        const out = [];
        const maxC = Math.max(pos.length, neg.length);
        let ni = 0;
        const step = Math.max(1, Math.floor(neu.length / Math.max(1, maxC)));
        for (let i = 0; i < maxC; i++) {
          if (i < pos.length) out.push(pos[i]);
          if (i < neg.length) out.push(neg[i]);
          for (let k = 0; k < step && ni < neu.length; k++) out.push(neu[ni++]);
        }
        while (ni < neu.length) out.push(neu[ni++]);
        return out.join('');
      }
      return pos.join('') + neu.join('') + neg.join('');
    }
    if (op === 'CLUSTER_AROM') {
      const arom = [];
      const rest = [];
      for (const ch of seq) {
        if (AROMATIC_STICKERS.has(ch)) arom.push(ch);
        else rest.push(ch);
      }
      const mid = Math.floor(rest.length / 2);
      return rest.slice(0, mid).join('') + arom.join('') + rest.slice(mid).join('');
    }
    return seq;
  }

  function intrinsicStickerWeight(aa, ph = 7.4) {
    if (aa === 'W') return 1.00;
    if (aa === 'Y') return 0.90;
    if (aa === 'R') return 0.86;
    if (aa === 'F') return 0.68;
    if (aa === 'Q') return 0.42;
    if (aa === 'N') return 0.38;
    if (aa === 'K') return 0.34;
    if (aa === 'H') {
      const qh = 1.0 / (1.0 + Math.pow(10.0, ph - 6.0));
      return 0.14 + 0.26 * qh;
    }
    if (aa === 'S') return 0.24;
    if (aa === 'D' || aa === 'E') return 0.22;
    if (aa === 'C' || aa === 'M') return 0.24;
    if (aa === 'V' || aa === 'I' || aa === 'L') return 0.22;
    return 0.06;
  }

  function computeResidueLlpsProfile(rawSeq, opts = {}) {
    const ph = Number.isFinite(opts.ph) ? opts.ph : 7.4;
    const saltMM = Number.isFinite(opts.saltMM) ? opts.saltMM : (Number.isFinite(opts.salt_mM) ? opts.salt_mM : 150.0);
    const windowSize = Number.isFinite(opts.window) ? opts.window : 5;
    const metrics = computeSequenceMetrics(rawSeq, ph);
    const seq = metrics.sequence;
    const L = metrics.length;
    const half = Math.max(1, Math.floor(windowSize / 2));
    const fScr = Math.exp(-Math.max(0.0, saltMM) / 220.0);

    const qCont = new Array(L);
    const kdNorm = new Array(L);
    const intrinsic = new Array(L);
    for (let i = 0; i < L; i++) {
      const aa = seq[i];
      qCont[i] = residueCharge(aa, ph);
      kdNorm[i] = ((KYTE_DOOLITTLE[aa] || 0.0) + 4.5) / 9.0;
      intrinsic[i] = intrinsicStickerWeight(aa, ph);
    }

    const motifs = metrics.motifs;
    const motifRisk = new Array(L).fill(0.0);
    for (const hit of motifs.larks_hits || []) {
      for (let p = Math.max(0, hit.start - 1); p < Math.min(L, hit.end); p++) motifRisk[p] += 0.45;
    }
    for (const hit of motifs.zipper_hits || []) {
      for (let p = Math.max(0, hit.start - 1); p < Math.min(L, hit.end); p++) motifRisk[p] += 0.85;
    }

    const local_charge = [];
    const local_hydropathy = [];
    const local_sticker_density = [];
    const lspt_nucleation_risk = [];
    const residues = [];

    for (let i = 0; i < L; i++) {
      const lo = Math.max(0, i - half);
      const hi = Math.min(L, i + half + 1);
      const wlen = hi - lo;
      let sumQ = 0.0, sumH = 0.0, sumInt = 0.0, aromCnt = 0;
      for (let k = lo; k < hi; k++) {
        sumQ += qCont[k];
        sumH += kdNorm[k];
        sumInt += intrinsic[k];
        if (AROMATIC_STICKERS.has(seq[k])) aromCnt++;
      }
      const meanQ = sumQ / wlen;
      const meanH = sumH / wlen;
      const meanInt = sumInt / wlen;
      const aromWin = aromCnt / wlen;

      const aaI = seq[i];
      const qi = qCont[i];
      let pairSum = 0.0;
      const jLo = Math.max(0, i - 12);
      const jHi = Math.min(L, i + 13);
      for (let j = jLo; j < jHi; j++) {
        if (j === i) continue;
        const dist = Math.abs(j - i);
        const wD = Math.exp(-dist / 6.0);
        const aaJ = seq[j];
        const qj = qCont[j];
        let pairE = 0.0;
        if ((aaI === 'R' && AROMATIC_STICKERS.has(aaJ)) || (aaJ === 'R' && AROMATIC_STICKERS.has(aaI))) {
          pairE += (aaI === 'W' || aaJ === 'W') ? 1.05 : ((aaI === 'Y' || aaJ === 'Y') ? 0.95 : 0.62);
        } else if ((aaI === 'K' && AROMATIC_STICKERS.has(aaJ)) || (aaJ === 'K' && AROMATIC_STICKERS.has(aaI))) {
          pairE += (aaI === 'Y' || aaJ === 'Y') ? 0.40 : 0.24;
        } else if (AROMATIC_STICKERS.has(aaI) && AROMATIC_STICKERS.has(aaJ)) {
          pairE += 0.68;
        }
        if (qi * qj < -0.15) pairE += 0.42 * fScr;
        if (POLAR_STICKERS.has(aaI) && POLAR_STICKERS.has(aaJ)) pairE += 0.24;
        pairSum += pairE * wD;
      }

      const pairNorm = Math.min(1.0, pairSum / 2.2);
      const stickerD = Math.max(0.0, Math.min(1.0, 0.52 * meanInt + 0.48 * pairNorm));
      const riskI = Math.max(0.0, Math.min(1.0, motifRisk[i] + 0.35 * aromWin + (meanH > 0.62 ? 0.12 : 0.0)));

      local_charge.push(Number(meanQ.toFixed(5)));
      local_hydropathy.push(Number(meanH.toFixed(5)));
      local_sticker_density.push(Number(stickerD.toFixed(5)));
      lspt_nucleation_risk.push(Number(riskI.toFixed(5)));
      residues.push({
        pos: i + 1,
        aa: aaI,
        charge_q: Number(qi.toFixed(4)),
        local_charge: Number(meanQ.toFixed(4)),
        local_hydropathy: Number(meanH.toFixed(4)),
        sticker_density: Number(stickerD.toFixed(4)),
        lspt_risk: Number(riskI.toFixed(4)),
      });
    }

    const c = metrics.counts;
    const sticker_valence = (
      1.00 * (c.R || 0)
      + 0.42 * (c.K || 0)
      + 1.00 * (c.Y || 0)
      + 0.72 * (c.F || 0)
      + 1.15 * (c.W || 0)
      + 0.22 * ((c.Q || 0) + (c.N || 0) + 0.60 * (c.S || 0))
      + 0.35 * (motifs.larks_count + motifs.zipper_count)
    );
    const percolation_pc = 1.0 / Math.max(1.0, sticker_valence - 1.0);

    const sticker_patches = [];
    let pStart = -1;
    const pushPatch = (sIdx, eIdx) => {
      const sub = seq.slice(sIdx, eIdx);
      let nA = 0, nR = 0, hasChg = false;
      let peak = 0;
      for (let k = sIdx; k < eIdx; k++) {
        if (local_sticker_density[k] > peak) peak = local_sticker_density[k];
      }
      for (const ch of sub) {
        if (AROMATIC_STICKERS.has(ch)) nA++;
        if (CATIONIC_STICKERS.has(ch)) nR++;
        if (ANIONIC_RESIDUES.has(ch) || CATIONIC_STICKERS.has(ch)) hasChg = true;
      }
      const dom = (nA > 0 && nR > 0) ? 'Cation-pi (R/K-Y)' : (nA > 0 ? 'Pi-pi Aromatic' : (hasChg ? 'Electrostatic Block' : 'Polar / LARKS Zipper'));
      sticker_patches.push({
        start: sIdx + 1,
        end: eIdx,
        length: eIdx - sIdx,
        seq: sub,
        peak_sticker: peak,
        dominant_driver: dom,
      });
    };
    const meanSd = local_sticker_density.reduce((s, v) => s + v, 0) / L;
    const patchThresh = Math.max(0.35, meanSd + 0.03);
    for (let i = 0; i < L; i++) {
      if (local_sticker_density[i] >= patchThresh && pStart === -1) pStart = i;
      else if (local_sticker_density[i] < patchThresh && pStart !== -1) {
        if (i - pStart >= 3) pushPatch(pStart, i);
        pStart = -1;
      }
    }
    if (pStart !== -1 && L - pStart >= 3) pushPatch(pStart, L);

    return {
      length: L,
      window: windowSize,
      sticker_valence: Number(sticker_valence.toFixed(4)),
      percolation_pc: Number(percolation_pc.toFixed(5)),
      mean_sticker_density: Number((local_sticker_density.reduce((s, v) => s + v, 0) / L).toFixed(5)),
      peak_sticker_density: Number(Math.max(...local_sticker_density).toFixed(5)),
      mean_lspt_risk: Number((lspt_nucleation_risk.reduce((s, v) => s + v, 0) / L).toFixed(5)),
      local_charge,
      local_hydropathy,
      local_sticker_density,
      lspt_nucleation_risk,
      sticker_patches: sticker_patches.slice(0, 16),
      residues,
    };
  }

  function simulateLlpsMechanism(rawSeqA, opts = {}) {
    const ph = Number.isFinite(opts.ph) ? opts.ph : 7.4;
    const saltMM = Number.isFinite(opts.saltMM) ? opts.saltMM : (Number.isFinite(opts.salt_mM) ? opts.salt_mM : 150.0);
    const rnaRatio = Number.isFinite(opts.rnaRatio) ? opts.rnaRatio : (Number.isFinite(opts.rna_ratio) ? opts.rna_ratio : 0.2);
    const atpMm = Number.isFinite(opts.atpMm) ? opts.atpMm : (Number.isFinite(opts.atp_mM) ? opts.atp_mM : 0.0);
    const hexPct = Number.isFinite(opts.hexPct) ? opts.hexPct : (Number.isFinite(opts.hex_pct) ? opts.hex_pct : 0.0);
    const tempC = Number.isFinite(opts.tempC) ? opts.tempC : (Number.isFinite(opts.temp_C) ? opts.temp_C : 22.0);
    const pegPct = Number.isFinite(opts.pegPct) ? opts.pegPct : (Number.isFinite(opts.peg_pct) ? opts.peg_pct : 5.0);
    const protSel = opts.proteostasis && PROTEOSTASIS_MODES[opts.proteostasis]
      ? PROTEOSTASIS_MODES[opts.proteostasis]
      : null;
    const chaperone = opts.chaperone || (protSel ? protSel.chaperone : 'none');
    const modulator = opts.modulator || (protSel ? protSel.modulator : 'none');
    const rosLoad = Number.isFinite(opts.rosLoad) ? opts.rosLoad : (Number.isFinite(opts.ros_load) ? opts.ros_load : 0.0);
    const c0UM = Number.isFinite(opts.c0UM) ? opts.c0UM : (Number.isFinite(opts.c0_uM) ? opts.c0_uM : 5.0);
    const mutationTag = String(opts.mutationTag || opts.mutation_tag || '');
    const clientKey = opts.clientKey || 'RNA_POLII_CTD';

    const ev = evaluateConstruct(rawSeqA, {
      ph, saltMM, rnaRatio, atpMm, hexPct, tempC, pegPct, chaperone, modulator, rosLoad, mutationTag,
    });
    const m = ev.metrics;
    const d = ev.driving;
    const a = ev.aging;
    const profile = computeResidueLlpsProfile(m.sequence, { ph, saltMM, window: 5 });
    const rawB = opts.rawSeqB || opts.partnerSeq || '';
    const normB = rawB ? normalizeSequence(rawB, false).sequence : '';
    const partnerSeq = normB || 'DDDDEDDDDDEEEEEKKKGQGYSYSYSSYGQGPGGGKKKKKK';
    const layering = solvePhaseLayering(m.sequence, partnerSeq, { saltMM, rnaRatio, tempC, pegPct, ph, clientKey });

    const rg_over_rcoil = Math.max(0.45, Math.min(1.35, 1.08 - 0.36 * profile.mean_sticker_density - 0.18 * (m.fcr > 0.16 ? m.kappa : 0.0) + 0.14 * Math.abs(m.ncpr_ph)));
    const water_shell_pct = Math.max(35.0, Math.min(92.0, 74.0 - 18.0 * m.f_aromatic - 10.0 * Math.max(0.0, m.h_norm - 0.4) + 12.0 * m.fcr - 0.25 * Math.max(0.0, tempC - 20.0)));
    const supersaturation = (d.phase_separated && Number.isFinite(d.csat_uM) && d.csat_uM > 0) ? (c0UM / d.csat_uM) : 0.0;
    let p_bond = 1.0 / (1.0 + Math.exp(-5.5 * (d.chi_eff - d.chi_c + 0.012)));
    let demix_regime = 'Binodal Nucleation & Growth (Sticker Percolated)';
    if (!d.phase_separated || supersaturation < 1.0) {
      p_bond *= 0.42;
      demix_regime = 'Single-Phase Hydrated Coil (c0 < c_sat)';
    } else if (supersaturation >= 2.2 && (d.chi_eff - d.chi_c) > 0.045) {
      demix_regime = 'Spinodal Decomposition + Rapid Network Percolation';
    }
    const percolated = Boolean(p_bond >= profile.percolation_pc && d.phase_separated);
    const csatText = Number.isFinite(d.csat_uM) ? d.csat_uM.toFixed(2) : 'inf';

    const stages = [
      {
        stage: 1,
        id: 'hydration_ensemble',
        title: '1. Hydrated Chain Ensemble & Charge/Sticker Patterning',
        phase_state: m.das_pappu_region,
        summary: `${m.length} aa chain (${m.das_pappu_label}); kappa=${m.kappa.toFixed(3)}, omega_arom=${m.omega_arom.toFixed(3)}; structured cage water ~${water_shell_pct.toFixed(0)}%.`,
        metrics: { rg_over_rcoil: Number(rg_over_rcoil.toFixed(4)), water_shell_pct: Number(water_shell_pct.toFixed(2)), kappa: Number(m.kappa.toFixed(4)), omega_arom: Number(m.omega_arom.toFixed(4)) },
      },
      {
        stage: 2,
        id: 'sticker_dehydration',
        title: '2. Residue Sticker Bridging & Entropic Water Release',
        phase_state: d.thermo_mode,
        summary: `Cation-pi=${d.u_catpi.toFixed(2)}, pi-pi=${d.u_pipi.toFixed(2)}, QNS=${d.u_qns.toFixed(2)}; bulk water expulsion contributes -T*DeltaS=${d.minus_TdS_H2O_kJ.toFixed(2)} kJ/mol (dG=${d.dG_demix_kJ.toFixed(2)} kJ/mol).`,
        metrics: { u_catpi: Number(d.u_catpi.toFixed(4)), u_pipi: Number(d.u_pipi.toFixed(4)), dG_demix_kJ: Number(d.dG_demix_kJ.toFixed(4)), dchi_rna: Number(d.dchi_rna.toFixed(5)) },
      },
      {
        stage: 3,
        id: 'binodal_percolation',
        title: '3. Critical Demixing, Coacervation & Sticker Percolation',
        phase_state: demix_regime,
        summary: `chi_eff=${d.chi_eff.toFixed(3)} vs chi_c=${d.chi_c.toFixed(3)}; c_sat=${csatText} uM; p_bond=${p_bond.toFixed(3)} vs p_c=${profile.percolation_pc.toFixed(3)}.`,
        metrics: { supersaturation: Number(supersaturation.toFixed(3)), p_bond: Number(p_bond.toFixed(4)), percolation_pc: profile.percolation_pc, enrichment: Number(d.enrichment.toFixed(2)) },
      },
      {
        stage: 4,
        id: 'multiphase_layering',
        title: '4. Multiphase Interfacial Tension & Core-Shell Wetting',
        phase_state: layering.topology,
        summary: `gamma_AC=${layering.gamma_AC_uN_m.toFixed(2)}, gamma_BC=${layering.gamma_BC_uN_m.toFixed(2)}, gamma_AB=${layering.gamma_AB_uN_m.toFixed(2)} uN/m -> S_A=${layering.S_A.toFixed(2)}, S_B=${layering.S_B.toFixed(2)}; Client K_p=${layering.client_kp.toFixed(2)}.`,
        metrics: { gamma_AB: Number(layering.gamma_AB_uN_m.toFixed(4)), S_A: Number(layering.S_A.toFixed(4)), S_B: Number(layering.S_B.toFixed(4)), client_kp: Number(layering.client_kp.toFixed(3)) },
      },
      {
        stage: 5,
        id: 'lspt_disaggregation',
        title: '5. Kinetic Arrest (LARKS / Steric Zippers) & Disaggregase Clearance',
        phase_state: a.aging_regime,
        summary: `48h fate: L=${(a.final_state.L * 100).toFixed(0)}%, G=${(a.final_state.G * 100).toFixed(0)}%, F=${(a.final_state.F * 100).toFixed(0)}% under ${chaperone} (${a.chaperone_force_pN.toFixed(0)} pN) + ${modulator}.`,
        metrics: { L48: Number(a.final_state.L.toFixed(4)), G48: Number(a.final_state.G.toFixed(4)), F48: Number(a.final_state.F.toFixed(4)), force_pN: a.chaperone_force_pN },
      },
    ];

    return {
      evaluation: ev,
      profile,
      layering,
      rg_over_rcoil,
      water_shell_pct,
      supersaturation,
      p_bond,
      percolated,
      demix_regime,
      stages,
    };
  }

  const API = {
    STANDARD_AAS,
    KYTE_DOOLITTLE,
    AA_META,
    CHAPERONE_SPECS,
    MODULATOR_SPECS,
    PROTEOSTASIS_MODES,
    CLIENTS,
    getBundle,
    getConstructs,
    getConstructById,
    normalizeSequence,
    classifyResidue,
    residueCharge,
    discreteChargeInt,
    computeKappa,
    computeOmegaArom,
    computeSCD,
    dasPappuRegion,
    dasPappuRegionLabel,
    detectSequenceMotifs,
    computeSequenceMetrics,
    fhCritical,
    fhSpinodal,
    fhMu,
    fhMuLog,
    solveBinodal,
    computeDrivingForces,
    solvePhaseLayering,
    simulateAgingODE,
    evaluateConstruct,
    mutateSequence,
    computeResidueLlpsProfile,
    simulateLlpsMechanism,
  };

  root.LlpsGrammarEngine = API;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
