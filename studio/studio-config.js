'use strict';

/**
 * Assay Evidence Studio — Editable Product Configuration
 *
 * Edit this file from anywhere (GitHub web editor, phone, VS Code, or CLI)
 * and commit to `main` to deploy automatically.
 *
 * Prefer a visual editor? Open `customize.html` in the live app, preview
 * your edits in real time, then copy/paste the generated file here.
 */
globalThis.STUDIO_CONFIG = {
  brandName: 'Assay Evidence Studio',
  brandMark: '∿',
  heroTitlePrefix: 'Assay',
  heroTitleAccent: 'Evidence Studio',
  heroIntro: 'Explore 18 AlphaFold & Cosmos 3D structures, train molML molecular learning policies in synchronized 3D catalysis, audit 6-model enzyme kinetics, run MACE/BioEmu ensembles, reconstruct Cryo-ET tomograms, and export reproducible evidence packets.',
  repoUrl: 'https://github.com/tun539/assay-evidence-lab',
  theme: {
    primary: '#18493c',
    primaryHover: '#22624f',
    accent: '#337953',
    background: '#f5f7f2',
    surfaceTint: '#edf5ec',
  },
  workspaceBanner: {
    enabled: true,
    emptyText: 'Capture runs and self-checks from any of the 16 quantitative labs, compare compatible results with SVG charts, and export SHA-256 signed JSON, Markdown, or CSV packets.',
  },
  labs: [
    { id: 'training', title: 'BioAI Training & RL Foundry (24 trains)', href: 'training.html', description: 'Compare 24 PyTorch DL, Deep RL (Dueling DQN, Dyna-Q, SAC, VES-NN, Shielded OptoDroplet/A2C) & calibrated ML training runs with trajectories and Colab JSON bridges.', savesToWorkspace: true },
    { id: 'condensates', title: 'Condensates, Imaging & PySCF DFT Lab', href: 'condensates.html', description: 'Xue et al. (2025) 155-ref LLPS audit, Kanaan 2020 FRAP, Brownian 4096, Cahn–Hilliard FFT, Nucleolus 3-layer biogenesis, PDB 8AWT & CPU PySCF RKS/PBE DFT.', savesToWorkspace: true },
    { id: 'atomistic', title: 'Atomistic ML & Eipgen 182-Model Suite', href: 'atomistic.html', description: 'Zero-omission Eipgen Atomistic ML catalog (182 models), cKDTree 183.7× O(N log N) search, SchNet/DimeNet/PaiNN/MACE ν=3 forces, SQM Δ-ML, CGnet/VES & EMLE.', savesToWorkspace: true },
    { id: 'structure', title: '3D Molecular & Gene Structure Studio', href: 'structure.html', description: 'AlphaFold-style 3D cartoon workbench with PDB 8AW3, 10 KEGG gene folds, real PAE maps, audience modes, and local .PDB upload.', savesToWorkspace: true },
    { id: 'dna', title: '3D Gene & DNA Lab (10 genes)', href: 'dna.html', description: 'Explore 10 KEGG genes in shaded 3D duplexes, jump from any codon straight into its AlphaFold residue, export FASTA, and assemble reads.', savesToWorkspace: false },
    { id: 'kinetics', title: 'Kinetics & OOD benchmark workbench', href: 'kinetics.html', description: 'Audit 6 rate laws (Michaelis–Menten, Hill cooperativity & Haldane substrate inhibition) across 9 diagnostic graphs and OOD holdouts.', savesToWorkspace: true },
    { id: 'simulation', title: 'Simulation & ML force-field workbench', href: 'simulation.html', description: 'Audit 5 MLIP force fields (MACE/GP/Committee), symplectic phase space, vibrational spectra, 2D Ramachandran & Müller–Brown landscapes, and 3D BioEmu ensembles.', savesToWorkspace: true },
    { id: 'tomography', title: 'Inside the specimen · Cryo-ET & tomography', href: 'tomography.html', description: 'Reconstruct 16 AlphaFold, PDB & Shepp–Logan specimens across 6 solvers (SIRT, SART, FBP, WBP, MLEM, CS-TV), FRC 0.143 resolution, and missing-wedge audits.', savesToWorkspace: true },
    { id: 'llps', title: 'Inside the condensate · LLPS & maturation', href: 'llps.html', description: 'Solve exact Flory–Huggins coexistence binodals, synchronized 3D/slice FRAP kymographs, Tau 2N4R/P301L CDCs, HP1a N&B/RICS boundary spikes & Ostwald scaling across 12 constructs.', savesToWorkspace: true },
    { id: 'llps-grammar', title: 'Sequence-level LLPS & phase layering', href: 'llps-grammar.html', description: '6-model AA LLPS, 4-pane dynamic theater, kappa/SCD/Omega_arom, Ribeiro hydration, reentrant RNA, core-shell layering & Hsp70/Hsp104 ODE across 360 constructs.', savesToWorkspace: true },
    { id: 'transport', title: '3D molecular transport & SPT workbench', href: 'transport.html', description: 'Track 3D macromolecules across 8 regimes (Brownian, viscoelastic fBm, CTRW traps, Spot-On 2-state), Michalet–Berglund CVE & CRLB, and 7-model held-out NLL.', savesToWorkspace: true },
    { id: 'audit', title: 'Cellpose & AlphaFold prediction audit', href: 'audit.html', description: 'Audit 5 microscopy instance segmenters (Hungarian IoU, Panoptic PQ, merge/split taxonomy) alongside AlphaFold softmax logits, ECE calibration, and 48×48 PAE pTM.', savesToWorkspace: true },
    { id: 'molecular', title: 'Molecular learning lab', href: 'molecular.html', description: 'Train active-learning Q-policies & PyTorch/RF models on enzyme kinetics in synchronized dual WebGL2 3D pocket catalysis, molforge SMILES & ChemLint audits.', savesToWorkspace: true },
    { id: 'expression', title: 'Gene expression atlas', href: 'expression.html', description: 'Explore 7,129 Golub probes across train/test cohorts with MA/scatter replication, ROC/PR curves, 34-patient waterfalls, leakage audits, and 3D AlphaFold bridges.', savesToWorkspace: true },
    { id: 'research', title: 'Research benchmark', href: 'research.html', description: 'Audit 5×4 nested CV calibration across 569 cytology specimens (AUROC, Brier & Murphy decomposition, ECE, Decision Curve Net Benefit) and import Colab JSON benchmarks.', savesToWorkspace: true },
    { id: 'practical', title: 'Enzyme kinetics practical', href: 'practical.html', description: 'Fit shared vs. separate Michaelis–Menten saturation curves on Treloar Puromycin or local CSVs with Leave-1-[S]-Out CV, OOD zone plots & Colab fit overlay.', savesToWorkspace: true },
    { id: 'language', title: 'Language and physics lab', href: 'language.html', description: 'Test bilingual EN/ES grounding, symbolic safety gates, gradient-guided filler compression, live 3D weight trajectories, and Colab weight imports.', savesToWorkspace: true },
  ],
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = globalThis.STUDIO_CONFIG;
}
