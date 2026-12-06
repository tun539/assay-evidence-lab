# Assay Evidence Studio

![Assay Evidence Studio · Biology, machine learning, and interactive experiments](docs/assets/assay-evidence-banner.svg)

**An open, browser-native scientific workbench & BioAI discovery studio for connecting 3D molecular structures, mechanistic physics, ML benchmarks, and tamper-evident evidence packets — with zero backend lock-in.**

[![Open Live Studio](https://img.shields.io/badge/OPEN-LIVE%20STUDIO-17483c?style=for-the-badge)](https://tun539.github.io/assay-evidence-lab/)
[![3D Molecular Studio](https://img.shields.io/badge/3D%20STUDIO-18%20MODELS-0053D6?style=for-the-badge)](https://tun539.github.io/assay-evidence-lab/structure.html)
[![Play 3D Atlas](https://img.shields.io/badge/EXPLORE-3D%20ATLAS-176953?style=for-the-badge)](https://tun539.github.io/assay-evidence-lab/atlas.html)
[![Evidence Workspace](https://img.shields.io/badge/WORKSPACE-SHA--256%20PACKETS-12343d?style=for-the-badge)](https://tun539.github.io/assay-evidence-lab/workspace.html)
[![Download Offline App](https://img.shields.io/badge/DOWNLOAD-OFFLINE%20ZIP-b86c2f?style=for-the-badge)](https://tun539.github.io/assay-evidence-lab/assay-evidence-studio.zip)
[![Open PyTorch & RL Colab](https://img.shields.io/badge/COLAB-PYTORCH%20%26%20RL%20SUITE-b04437?style=for-the-badge)](https://colab.research.google.com/github/tun539/assay-evidence-lab/blob/main/ml/BioAI_PyTorch_ML_RL_Suite.ipynb)

[Quick Start (`PLAY.md`)](PLAY.md) · [Customize & Deploy](https://tun539.github.io/assay-evidence-lab/customize.html) · [Deploy Anywhere (`DEPLOY.md`)](DEPLOY.md) · [Instructor Guide (`TEACHING.md`)](TEACHING.md) · [Methods & Sources](https://tun539.github.io/assay-evidence-lab/methods.html) · [MIT License](LICENSE)

---

## Why Assay Evidence Studio

Modern computational biology and scientific ML break in repeatable ways: **same-concentration data leakage**, **overconfident poorly calibrated probabilities**, **out-of-distribution (OOD) force-field blowups**, **missing-wedge tomography artifacts**, and **unconstrained model outputs** when inputs leave training support.

**Assay Evidence Studio** turns those failure modes into **17 interactive workbenches (24 Studio pages)** running 100% locally in your browser via **WebGL2**, **HTML5 Canvas**, and **SVG**, paired with verifiable **Python 3.12 / SciPy / PySCF / Biopython / ASE / scikit-learn / PyTorch** scripts across **17+ executed Jupyter notebooks** (`>63%` raw / `>72%` Linguist Python + Notebook share) and **SHA-256 signed evidence packets**. Every prediction traces directly back to coordinates, concentration splits, Source Data workbooks, residuals, or primary citations.

```mermaid
flowchart LR
  A["Primary Data & Notebooks<br/>(18-Doc LLPS Corpus · 150 Sequences · Xue 2025 155+28 Refs · Kanaan 2020 · UniProt · OpenTargets · AFDB v6 · PDB)"] --> B["17 Interactive Studio Workbenches (24 Pages)<br/>(Sequence LLPS Grammar · Inside Condensate · CellGemma E4B · Condensates & DFT · Atomistic ML · WebGL2 3D · Cryo-ET)"]
  B <-->|"JSON Weights / Fits / Audits<br/>(Colab-to-Studio Bridge)"| A
  B -->|"Stateful Share Links<br/>(?mode= · ?preset= · ?t= · ?cmd=)"| B
  B -->|"Capture Runs + Self-Check Scores"| C["Evidence Workspace<br/>(Side-by-Side SVG Diffs · Rubric Grading)"]
  C -->|"SHA-256 Signed Packet"| D["Portable Deliverables<br/>(assay-evidence/1 JSON · Markdown · CSV · Print/PDF)"]
```

---

## Complete Lab Directory (17 Scientific Workbenches · 24 Pages)

| Domain | Lab & Live Link | Core Capabilities & Quantitative Audits | Saved to Workspace & Tests |
| :--- | :--- | :--- | :--- |
| **Condensates, Imaging & DFT** | [Condensates, Imaging & PySCF DFT Lab](https://tun539.github.io/assay-evidence-lab/condensates.html) (`studio/condensates.html`) | Full **Xue et al. (2025, PMC12647606)** **155 + 28** reference audit & 7-figure map, **Kanaan (2020)** tau Source Data FRAP (`A10=93.367 s, B10=0.640708`, `50` droplets + `G16` audit), **Brownian `N=4096`** (`4×SE`) vs Fokker–Planck PDE, 2D/3D FFT Cahn–Hilliard, 3-layer Nucleolus (`FC`/`DFC`/`GC`), `PDB 8AWT` (`EMD-15696`) cryo-EM, Digman phasor `(g,s)`, Maxwell `G*(ω)` & **CPU PySCF `RKS/PBE def2-SVP`** `H2O` / `(H2O)2` BSSE | ✅ `Yes` · `test-condensates.cjs`, `verify_kanaan_frap.py`, `compute_pyscf_water_dft.py` |
| **Atomistic ML & Equivariant AI** | [Atomistic ML & Eipgen 182-Model Suite](https://tun539.github.io/assay-evidence-lab/atomistic.html) (`studio/atomistic.html`) | Zero-omission clone & vectorized speed reorganization of **Eipgen/Atomistic-ML** (**182 models** across 6 pillars), hoisted **`cKDTree` O(*N* log *N*)** neighbor search (`183.7×` speedup at `N=1,024`), exact analytical conservative forces (`SchNet`, `DimeNet`, `PaiNN`, `MACE ν=3`, `< 2e-7 Ha/Å`), SQM `Δ`-ML + Mahalanobis OOD, `CGnet`/`AICG`, `mlcolvar`/`VES`, and Thole-damped `EMLE` | ✅ `Yes` · `test-atomistic.cjs`, `atomistic_ml/tests`, `atomistic_ml/optim_bench.py` |
| **AI Training & RL Foundry** | [BioAI Training & RL Foundry](https://tun539.github.io/assay-evidence-lab/training.html) (`studio/training.html`) | Unified interactive inspector for **24 ML, DL & Deep RL runs** (`DL-1..8`, `RL-1..8`, `ML-1..8`) spanning FoldingEGNN, Sobolev SchNet/DimeNet, MACE ν=3 Verlet, Inverse Cahn–Hilliard PINN, PySCF DeepDFT + EMLE, Active FRAP PPO, Optical Trap SAC, VES-NN Barrier RL, Shielded OptoDroplet & A2C, WDBC Stacking, Golub ElasticNet, LLPS GBDT, Phasor/Wiener, and SOAP GAP / SQM Δ-ML | ✅ `Yes` · `ml/verify_notebooks.py`, `test-studio-dom.cjs` |
| **3D Structure & Genomics** | [3D Molecular & Gene Studio](https://tun539.github.io/assay-evidence-lab/structure.html) (`studio/structure.html`) | WebGL2 cartoon ribbons for **18 bundled 3D structures** (flagship `PDB 8AW3` Protein–RNA–2×Zn²⁺ `ipTM 0.78`, `7` experimental PDBs, `10` AlphaFold DB v6 folds), interactive 48×48 **PAE matrices**, per-residue `pLDDT`, live RCSB/AFDB `.cif`/`.pdb` fetch & local file upload | ✅ `Yes` · `test-studio-pages.cjs`, `test-studio-dom.cjs` |
| **3D Structure & Genomics** | [3D Gene & DNA Lab](https://tun539.github.io/assay-evidence-lab/dna.html) (`studio/dna.html`) | **10 linked KEGG coding genes** (`MT-ATP6`, `rplJ`, `TDH3`, `rbcL`, `AT4G14320`, `TP53`, `HBB`, `INS`, `recA`, `SOD1`) in shaded 3D B-DNA duplexes (`3.38 Å/bp`, major/minor grooves, H-bonds), live codon→AlphaFold residue jump, FASTA export & read assembly | `Atlas linked` · `test-studio-pages.cjs` |
| **3D Structure & Genomics** | [Linked Residue Explorer](https://tun539.github.io/assay-evidence-lab/linked.html) (`studio/linked.html`) | 8 Å Cα contact map + WebGL2 residue-pair distance bridge synced with AlphaFold PAE blocks across all 10 gene folds | `Structure link` · `test-studio-dom.cjs` |
| **3D Structure & Genomics** | [3D Research Atlas](https://tun539.github.io/assay-evidence-lab/atlas.html) (`studio/atlas.html`) | Unified 3D constellation explorer connecting **14 research stations**, concept self-checks, and EN/VI bilingual briefings | `Hub` · `test-studio-dom.cjs` |
| **Kinetics & Molecular AI** | [Kinetics & OOD Workbench](https://tun539.github.io/assay-evidence-lab/kinetics.html) (`studio/kinetics.html`) | **6 nonlinear rate laws** (`Shared MM`, `Sep Vmax`, `Sep Km`, `Sep Both`, `Hill n`, `Haldane Ki`) × **5 curated OOD benchmarks** + custom CSV across **9 diagnostic views** (`Log10[S]`, Lineweaver–Burk, Hanes–Woolf, Parity, Q–Q, 2D SSE contours, Fisher D-optimal next-dose, AICc, 500-draw bootstrap CIs) | ✅ `Yes` · `test-fit.cjs`, `kinetics/` |
| **Kinetics & Molecular AI** | [Enzyme Kinetics Practical](https://tun539.github.io/assay-evidence-lab/practical.html) (`studio/practical.html`) | Classroom & local-CSV (`drag & drop`) practical comparing Shared vs. Separate saturation curves via **Leave-1-[S]-Out CV**, OOD extrapolation zone, Colab fit overlay (`#prac-colab-import`), `#share-link`, Markdown audit & 2-question challenge | ✅ `Yes` · `test-fit.cjs`, `test-studio-dom.cjs` |
| **Kinetics & Molecular AI** | [Molecular Learning Lab](https://tun539.github.io/assay-evidence-lab/molecular.html) (`studio/molecular.html`) | Active-learning tabular **Q-policy**, PyTorch/RF enzyme classification, SMILES/`molforge` & `STRIPES` descriptors, `ChemLint` leakage audits & dual WebGL2 3D GAPDH (`P00359`) catalysis docking | ✅ `Yes` · `ml/molecular.py`, `ml/verify_notebooks.py` |
| **Physics & Bio-Imaging** | [Simulation & BioEmu Workbench](https://tun539.github.io/assay-evidence-lab/simulation.html) (`studio/simulation.html`) | **Track A**: 5 potentials × 5 conservative MLIPs (`Harmonic`, `Taylor`, `RBF-GP`, `MACE-style Radial–Bessel`, `Neural Committee` + active DFT queries), `Velocity Verlet` vs. `Euler`/`RK4`/`BAOAB`, $\Delta H(t)$ drift & $S(\omega)$ spectra. **Track B**: `Langevin MD`, `MCMC`, `Metadynamics`, `BioEmu` across 2D Müller–Brown / Ramachandran $(\phi,\psi)$ + 3D breathing (`1MBO`, `1UBQ`, `TP53`) | ✅ `Yes` · `test-simulation.cjs`, `evidence/check_simulation.py` |
| **Physics & Bio-Imaging** | [Inside the Specimen · Cryo-ET](https://tun539.github.io/assay-evidence-lab/tomography.html) (`studio/tomography.html`) | **16 specimens** × **6 tomographic solvers** (`SIRT`, `SART`, `FBP Ram-Lak`, `WBP Hann`, `Poisson MLEM`, `CS-TV FISTA`), $\text{FRC}_{0.143}$, 2D Central-Slice **Missing Wedge**, 300 kV CTF phase-flipping, Hansen L-curve, Leave-One-Tilt-Out CV & Kaipio–Somersalo Inverse-Crime audit | ✅ `Yes` · `test-tomography.cjs` |
| **Physics & Bio-Imaging** | [Sequence-Level LLPS & Phase Layering](https://tun539.github.io/assay-evidence-lab/llps-grammar.html) (`studio/llps-grammar.html`) | **10×+ corpus synthesis** across **18 primary papers & 16 figure plates** (**150 curated sequences**, 20-AA grammar, 21×21 residue/RNA matrix, 90 LARKS/zipper/NLS motifs, 45 core–shell systems, 750 measurements, 130 modulators): stickers-and-spacers (`Arg–Tyr` cation–π, π–π, `Q/N/S`), `κ` / `SCD` / `Ω_arom`, Ribeiro hydration `ΔH/−TΔS`, reentrant RNA, Feric core–shell wetting, Hsp70/Hsp104 disaggregase ODE & optional live RCSB/UniProt/ChEMBL checks | ✅ `Yes` · `test-llps-grammar.cjs`, `check_llps_grammar.py`, `audit_llps_corpus_10x.py` |
| **Physics & Bio-Imaging** | [Inside the Condensate · LLPS Slices](https://tun539.github.io/assay-evidence-lab/llps.html) (`studio/llps.html`) | **15 IDR/condensate constructs** (`Tau 2N4R/P301L/AT8/NTMT/MTBR`, `HP1a/CBX5`, `FUS G156E`, `TDP-43`, `hnRNPA1`, `α-Synuclein`, `MED1/BRD4`, `DDX4`, `SPARK`, `FRQ/CRY1`) solving exact common-tangent **Flory–Huggins coexistence**, synchronized **4-pane 3D/slice/FRAP kymograph/aged stage**, **N&B variance (2.06) & RICS barrier (0.10 μm²/s)**, Ostwald $\tau = -1.51$, plus `SwitchesDeck`, CSV & Databricks MLflow/Unity Catalog schema exports | ✅ `Yes` · `test-llps.cjs`, `evidence/check_llps.py` |
| **Physics & Bio-Imaging** | [3D Molecular Transport & SPT](https://tun539.github.io/assay-evidence-lab/transport.html) (`studio/transport.html`) | **8 stochastic diffusion regimes** (Brownian, Directed Drift, Harmonic Trap, Anisotropic, Flow, `AnDi` viscoelastic **fBm**, Pareto **CTRW** ergodicity breaking, `Spot-On` 2-state Markov) + Stokes–Einstein hydrodynamics on 14 AFDB/PDB tracers, Michalet–Berglund **CVE & CRLB**, Virtual 3D FRAP & 7-model NLL ranking | ✅ `Yes` · `test-transport.cjs` |
| **Calibration & Safety** | [Prediction Audit Workbench](https://tun539.github.io/assay-evidence-lab/audit.html) (`studio/audit.html`) | **5 Cellpose/microscopy pipelines** (`Hungarian IoU` matching, `COCO mAP@[0.50:0.95]`, `Panoptic Quality PQ = SQ × RQ`, Boundary F1, Merge/Split taxonomy) + **AlphaFold `PredictedLDDTHead` softmax** logits, post-hoc temperature **ECE**, Jumper Eq. 38 **PAE pTM**, and `evidence/audit.py` JSON import | ✅ `Yes` · `test-audit.cjs`, `evidence/test_audit.py` |
| **Calibration & Safety** | [Gene Expression Atlas](https://tun539.github.io/assay-evidence-lab/expression.html) (`studio/expression.html`) | **7,129 Golub AML/ALL microarray probes**, MA/scatter cohort replication, 3-classifier ROC/PR curves, 34-patient waterfall plots, clean-vs-leaky split audit & 3D AlphaFold probe bridges (`TP53`, `SOD1`, `GAPDH`) | ✅ `Yes` · `test-expression.cjs`, `research/expression.py` |
| **Calibration & Safety** | [Research Calibration Benchmark](https://tun539.github.io/assay-evidence-lab/research.html) (`studio/research.html`) | **569 WDBC specimens** (`5×4` nested CV, `1,000` paired bootstrap draws): **AUROC** vs **Pooled Brier Score**, **Murphy (1973) Decomposition** (`Unc − Res + Rel`), 10-bin **ECE**, **Log Loss (BCE)**, **Decision Curve Net Benefit** (guarded `τ ≥ 0.99`), outer-fold stability charts, `#share-link`, Colab JSON import & 2-question challenge | ✅ `Yes` · `research/verify.py`, `test-studio-dom.cjs` |
| **Calibration & Safety** | [Language & Physics Lab](https://tun539.github.io/assay-evidence-lab/language.html) (`studio/language.html`) | **Bilingual EN/ES spatial grounding** (`96` train / `48` test, `12` meanings): Top-5 softmax probabilities, per-token signed logit contributions `w[token][y*]`, **Symbolic 3-Slot Safety Gate** (withholding physics on OOV or conflicting actions), **Gradient-Guided Beam Compression**, HiDPI 3D trajectory canvas + HUD, Colab weight JSON import, `#share-link` & `#lang-challenge` | ✅ `Yes` · `ml/train.py`, `test-studio-dom.cjs` |

> Supporting platform pages: [Studio Home (`index.html`)](https://tun539.github.io/assay-evidence-lab/) · [Evidence Workspace (`workspace.html`)](https://tun539.github.io/assay-evidence-lab/workspace.html) · [Customize & Deploy (`customize.html`)](https://tun539.github.io/assay-evidence-lab/customize.html) · [Methods & Citations (`methods.html`)](https://tun539.github.io/assay-evidence-lab/methods.html).

---

## Colab-to-Studio Bridge, Permalinks & SHA-256 Workspace Packets

### 1. Import Colab / Python Outputs Straight Into the Browser
Run training or inference in [`ml/BioAI_PyTorch_ML_RL_Suite.ipynb`](ml/BioAI_PyTorch_ML_RL_Suite.ipynb) (or local scripts) and inspect your own `.json` exports directly inside the interactive UI — zero backend server needed:

| Lab | Trigger Button | Expected JSON Schema |
| :--- | :--- | :--- |
| **Research Benchmark** (`research.html`) | `Import Colab JSON` | Matches `research/benchmark.py`: `{ models: [{ key, name, fold_auc?, mean_auc?, delta_brier?, interval?, params? }], rows: [[id, y, fold, ...probs]] }` (`models.length ≥ 2`, `rows.length ≥ 10`, `probs ∈ [0, 1]`) |
| **Enzyme Practical** (`practical.html`) | `Import Colab Fit (.json)` | Parametric reference overlay `{ treated: { vmax, km }, untreated: { vmax, km }, label? }` (or flat `vmax_treated`...) **or** raw points `{ observations: [{ conc, rate, state }], dataset?, unitX?, unitY? }` |
| **Language & Physics** (`language.html`) | `Import Colab Weights` | Matches `ml/train.py`: `{ vocab, meanings, weights[V][C], bias[C], dictionary, accuracy?, train?, test?, loss? }` |
| **Prediction Audit** (`audit.html`) | `Import JSON audit` | `evidence-audit/1` report emitted by `python evidence/audit.py` (see [`evidence/README.md`](evidence/README.md)) |

### 2. Stateful Permalink Snapshots (`#share-link`)
Every benchmark & lab state can be shared verbatim via query string using `StudioPrefs.copyPermalink(...)`:
- `research.html?preset=rf-vs-lr&model=forest&t=0.80&left=reliability&right=brier&ref=1`
- `practical.html?preset=tight&track=grad&ux=uM`
- `language.html?cmd=por+favor+suelta+la+esfera+de+color+verde&out=en&stage=3`
- Audience & localization preferences append automatically (`&audience=researcher&lang=vi`).

### 3. Tamper-Evident Evidence Workspace & Self-Check Grading (`workspace.html`)
- **16 quantitative labs** push structured records into browser storage (`assay-evidence-records-v1`) carrying `kind` (`measured` vs. `simulated`), `comparisonKey` compatibility guards, and optional **`details.selfCheckScore` / `details.selfCheckTotal` / `details.selfCheck`**.
- **Rubric aggregation (`summarizeCheckpoints`)**: `workspace.html` aggregates `#stat-rubric` (`earned / possible` across verified runs), surfaces self-check status on each card, renders side-by-side SVG comparisons with **Swap A ↔ B**, and embeds a **`## Self-check rubric summary`** section automatically in Markdown exports and **Print / Save PDF** reports.
- **Canonical FIPS 180-4 SHA-256 signing**: `evidenceRecords.signPacket(...)` emits canonical sorted-key `assay-evidence/1` packets with `integrity.sha256`; re-importing into any copy of Studio verifies integrity and flags modified packets (`verified` vs. `tampered` vs. `unsigned`). See `node studio/test-evidence-records.cjs`.

---

## Multi-Audience Accessibility & Bilingual Studio (`EN / VI`)

Accessible from the persistent header bar across all **24 Studio pages** ([`studio/studio-prefs.js`](studio/studio-prefs.js)):
- **4 Audience Depth Tiers**: **Explorer** (everyday intuition), **Student** (guided hypotheses & interactive challenges), **Biologist** (catalytic sites, PAE/pLDDT & units), and **Researcher** (nested CV diagnostics, `.cif` fetching & raw CSV/JSON provenance).
- **Global Quick-Jump Palette (`Ctrl+K` / `/`)**: Search and jump immediately across all **17 labs**, **24 ML/DL/RL trainings**, and flagship **PDB/AlphaFold models** from any header bar.
- **Bilingual EN / VI Toggle & 14-Term Glossary (`?`)**: Translates navigation, lab banners, guided tours, glossary terms (`pLDDT`, `PAE`, `pTM & ipTM`, `Calibration AUROC vs Brier/ECE`, `Hamiltonian F = −∇U`, `Deep RL PER/Dyna/SAC`, `Stability Selection`, `Missing-Wedge Cryo-ET`, `LLPS Binodal & FRAP`, `OOD Extrapolation`, `SMILES/STRIPES`), and station explanations live.
- **Accessibility Modes**: **Okabe–Ito colorblind-safe palettes** synced across WebGL2 ribbons & 2D charts, **High Contrast**, **Reduced Motion**, large-text toggle, and keyboard 3D viewport controls (`←`/`→`).

---

## Reproduce the scientific checks

Two automated physical-verification checks validate both what reviewers see in the browser and the underlying mathematical physics ([Architecture & Token Map](docs/ARCHITECTURE.md) · [`studio/studio-manifest.json`](studio/studio-manifest.json)):

```sh
# 1. Install Biopython & ASE check dependencies (Python 3.12+)
python -m pip install -r evidence/requirements.txt

# 2. Biopython 1UBQ distance & missing-Cα UI/CSV check (requires Node 22+ & Chrome/Chromium)
python evidence/verify_1ubq_biopython.py

# 3. ASE Argon Dimer (Ar2) Lennard-Jones force vs. central difference check
python evidence/check_ase_argon.py

# 4. Run full automated evidence test suite
python -m unittest discover -s evidence
```

### 1. Biopython `1UBQ` Distance & Missing-Cα Browser Verification (Check First)
- **Live workbench**: [Structure Studio (`1UBQ`)](https://tun539.github.io/assay-evidence-lab/structure.html?protein=1UBQ) · **Deposited fixture**: [`evidence/fixtures/1UBQ.pdb`](evidence/fixtures/1UBQ.pdb) ([SHA-256 manifest](evidence/fixtures/1UBQ.pdb.sha256.json): `d4a6812d8951cf6594e6a0763f089e35f5a80b62acb3c117b2c5565228a7b161`, Chain `A`, Model `0`, blank `icode`, atom `CA`) · **Audit report**: [`evidence/reports/1ubq_audit.json`](evidence/reports/1ubq_audit.json).
- Clicking three pairs in the real interface and comparing both the `#reading` readout (`2` decimals, tol `0.005 + 1e-5 Å`) and the downloaded Measurement CSV (`3` decimals, tol `0.0005 + 1e-5 Å`, `rtol=0.0`) against `Bio.PDB.PDBParser(QUIET=True)`:

| Chain | Residue A | Residue B | Viewer 2dp (Å) | CSV 3dp (Å) | Bio.PDB (Å) | CSV Abs Error (Å) | 8 Å Contact | Verdict |
| :--- | :--- | :--- |---:|---:|---:|---:|:---:|:---:|
| `A` | `MET 1 (CA)` | `GLN 2 (CA)` | `3.80` | `3.804` | `3.804452` | `0.000452` | Yes (`≤ 8 Å`) | PASS |
| `A` | `MET 1 (CA)` | `GLU 16 (CA)` | `5.51` | `5.506` | `5.505704` | `0.000296` | Yes (`≤ 8 Å`) | PASS |
| `A` | `MET 1 (CA)` | `ILE 44 (CA)` | `18.23` | `18.234` | `18.233632` | `0.000368` | No (`> 8 Å`) | PASS |
| `A` | `MET 1 (CA)` | `GLU 16` (CA omitted, test derivative) | `Unavailable` | Blocked | n/a (`CA` deleted) | n/a | Missing surfaced (`LEU 15`, `VAL 17` preserved) | PASS |

- **Viewer/Protocol References**: Measurement selection and live readout cross-check align with the [Mol* Measurements workflow](https://molstar.org/viewer-docs/tips/measurements/); Studio's Cα/C4′ backbone contact map distinguishes itself explicitly from all-heavy closest-atom contacts as documented in [`mdtraj.compute_contacts`](https://www.mdtraj.org/development/api/generated/mdtraj.compute_contacts.html).

### 2. ASE Argon Dimer (`Ar₂`) Force vs. Two-Energy Central Difference (Check Second)
- **Live workbench**: [Simulation & BioEmu Workbench (`#ase-argon-section`)](https://tun539.github.io/assay-evidence-lab/simulation.html#ase-argon-section) · **Generated artifacts**: [`evidence/reports/ase_argon_dimer.csv`](evidence/reports/ase_argon_dimer.csv) · [`evidence/reports/ase_argon_dimer.json`](evidence/reports/ase_argon_dimer.json) · [ASE `LennardJones` calculator reference](https://docs.ase-lib.org/_modules/ase/calculators/lj.html).
- Setup: nonperiodic `Atoms("Ar2", positions=[[0,0,0],[r,0,0]], pbc=False)` with `LennardJones(sigma=3.40, epsilon=0.0103, rc=10.20, smooth=False)` (`ASE 3.26.0`, `NumPy 1.26.4`) across `81` grid separations over `[3.23, 6.80] Å` plus equilibrium `r_eq = 2^(1/6)σ ≈ 3.816371 Å`.
- Comparing `get_forces()[1, 0]` (`+x` signed force on moving Atom `1`) against `-(E(r+h) - E(r-h)) / (2h)`:
  - At `h = 0.0001 Å`: **max `|F_ASE - F_FD| = 7.305e-09 eV/Å` at `r = 3.23000 Å`** (well below declared acceptance target `1e-07 eV/Å`).
  - At `h/2 = 0.00005 Å`: **max `|F_ASE - F_FD| = 1.825e-09 eV/Å` at `r = 3.23000 Å`** (`4.00×` $O(h^2)$ step refinement confirmed).
  - Sign convention: `F_x > 0` (repulsive push to the right) for `r < r_eq`, `F_x = 0` at `r_eq` (`-2.16e-17 eV/Å`), and `F_x < 0` (attractive pull leftward) for `r > r_eq`.
- **Scope & Cutoff Convention**: `LennardJones(smooth=False)` shifts potential energy by a constant `E_shift` so `V(r_c) = 0` while keeping forces inside `r < r_c` unchanged; this check verifies internal energy–force differentiation consistency for the chosen potential parameters rather than fitting experimental Ar scattering data.

![ASE Argon Dimer Signed Force and Central-Difference Error Check](docs/assets/ase-argon-force-check.svg)

### 3. `pymatgen` Crystal Parity & `PyBaMM` Electrochemistry Verifiers
- **`pymatgen 2024.8.9` (`FCC Ar` Crystal Parity)** ([`evidence/check_pymatgen_crystal.py`](evidence/check_pymatgen_crystal.py) · [`evidence/reports/pymatgen_fcc_argon.json`](evidence/reports/pymatgen_fcc_argon.json)): Builds cubic `Fm-3m` (`#225`, `CN = 12`, packing `0.74048`) Argon crystal and verifies nearest-neighbor spacing `3.816371 Å` matches ASE equilibrium $r_{\text{eq}} = 2^{1/6}\sigma$ to `4.44e-16 Å`.
- **`PyBaMM 25.6.0` (`Chen2020 SPM vs. DFN`)** ([`evidence/check_pybamm_battery.py`](evidence/check_pybamm_battery.py) · [`evidence/reports/pybamm_discharge_audit.json`](evidence/reports/pybamm_discharge_audit.json)): Tests electrolyte-polarization hypothesis validity across C-rates — reduced-order `SPM` stays within `10.99 mV` RMSE of full `DFN` at `0.2C` (`3.4078 V` vs `3.3967 V`) but diverges **`14.47×`** to `159.12 mV` RMSE at `2.0C` (`3.1182 V` vs `2.9081 V`).

| Domain Toolchain Tier | Verified in CI & Live UI | Companion Domain Stacks (Outside Core Bio-Assay CI) |
| :--- | :--- | :--- |
| **Bio / Materials / Battery / ML** | `Biopython 1.85`, `ASE 3.26.0`, `pymatgen 2024.8.9`, `PyBaMM 25.6.0`, `SciPy`, `scikit-learn`, `PyTorch`, `TensorFlow` | `LAMMPS` *(periodic MSD dynamics on MPI/Linux)*, `Quantum ESPRESSO` *(plane-wave DFT)* |
| **CFD / FEM / Instrument Hardware** | Browser WebGL2 / Symplectic / Cryo-ET / SPT engines | `Gmsh`, `OpenFOAM`, `SU2`, `CalculiX`, `Elmer`, `FEniCSx`, `CadQuery`, `OpenSCAD`, `KiCad`, `ngspice`, `Xyce`, `Yosys`, `Verilator` |

---

## Unicorn Declarative PRD SDK & Shared UI Architecture (>100× Compression)

- **Shared Component, Orbit & Token Core (`-68.9%` Studio CSS)**: [`studio/studio-ui.css`](studio/studio-ui.css) & [`studio/studio-ui.js`](studio/studio-ui.js) unify tokens, KPI strips, plot stages, interactive tooltips, challenges, and blob/SVG exports across Studio workbenches — reducing total Studio CSS from `6,474` to `2,011` lines — paired with frame-rate-independent delta-time `auto-orbit` / `spin` camera controls across `mol3d-engine.js`, `molecular-scene.js`, `atlas.js`, `gene-model.js`, `structure.js`, and `linked.js`.
- **Declarative PRD Runtime (`118.2×` Author Compression)**: [`studio/studio-prd-engine.js`](studio/studio-prd-engine.js) + [`scripts/compile_prd_lab.py`](scripts/compile_prd_lab.py) compile a **22-line** `.prd.json` spec ([`studio/prds/scientific-verifiers.prd.json`](studio/prds/scientific-verifiers.prd.json)) into a full interactive **11-check** verifier workbench rendered at [`methods.html#verified-prd`](https://tun539.github.io/assay-evidence-lab/methods.html#verified-prd) (compared against a `2,600`-line bespoke workbench baseline).
- **In-App Discovery & Fast Agent Entry (`379×` Token Reduction)**: Direct [`structure.html?protein=1UBQ`](https://tun539.github.io/assay-evidence-lab/structure.html?protein=1UBQ&a=0&b=1) quick-audit buttons cross-check 2dp viewer display vs. 3dp CSV vs. `Bio.PDB`, while [`AGENTS.md`](AGENTS.md) + [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) + [`studio/studio-manifest.json`](studio/studio-manifest.json) + [`.aiignore`](.aiignore) compress cold-start repository onboarding from `~904.9k` tokens down to `~2.4k` tokens (`379.1×`).

---

## Featured Reference Studies

### 1. Enzyme Kinetics · Puromycin (Treloar 1974)
Holding out all observations at one substrate concentration at a time (`0.02–1.1 ppm`, `23` observations across `6` folds), allowing condition-specific plateaus lowers pooled leave-one-concentration-out RMSE substantially, while allowing both $V_{\max}$ and $K_m$ to vary achieves the lowest overall error:

| Parameters allowed to differ | Held-concentration RMSE (`counts/min/min`) | Scientific Interpretation |
|---|---:|---|
| **Neither (Shared curve)** | **19.33** | Common saturation curve misses divergence at high `[S]`. |
| **Apparent $V_{\max}$** | **11.92** | Fitted plateaus `166.60` untreated vs. `208.63` treated at shared `Km = 0.0580 ppm`. |
| **Apparent $K_m$** | **16.50** | Horizontal affinity shift alone leaves systematic plateau residuals. |
| **Both $V_{\max}$ & $K_m$** | **11.62** | Lowest pooled error (`0.30` better than separate plateaus); independent preparations and dense mid-`Km` replicates would resolve the remaining gap. |

![Measured galactosyltransferase reaction rates in two conditions and prediction error for four kinetic models](kinetics/comparison.png)

[Open Enzyme Practical](https://tun539.github.io/assay-evidence-lab/practical.html) · [Kinetics 6-Model Workbench](https://tun539.github.io/assay-evidence-lab/kinetics.html) · [Puromycin CSV](kinetics/puromycin.csv) · [Fits JSON](kinetics/fits.json) · [Held-Out Predictions](kinetics/predictions.csv)

### 2. Ranking vs. Probability Calibration · WDBC (569) & NucleusAudit (114)
- **WDBC `5×4` Nested CV** ([`research/benchmark.py`](research/benchmark.py), [`research/README.md`](research/README.md)): Demonstrates why near-0.99 AUROC models (such as tree-vote ensembles) can incur higher Brier squared error and Log Loss than well-calibrated logistic regression, evaluated via paired bootstrap Brier intervals and Decision Curve Net Benefit.
- **NucleusAudit Feature-Removal Ablation** ([`NucleusAudit/README.md`](NucleusAudit/README.md)): Tests 114 held-out cytology specimens (`ROC-AUC 0.9901` for the 30-feature classifier, `2` missed positives) with independently replayable weights.

### 3. Gene Expression Leukemia Atlas & Language Grounding
- **Golub AML/ALL Microarray Cohort** ([`research/expression.py`](research/expression.py)): Search `7,129` probes, inspect fixed `25`-probe training-only selection (`r = 0.603`, Ridge `R² = 0.916`) without test leakage, and jump from probes to 3D AlphaFold folds.
- **Language & Physics EN/ES Grounding** ([`ml/train.py`](ml/train.py), [`ml/MultilingualTraining.ipynb`](ml/MultilingualTraining.ipynb)): Compares grouped template holdouts (`96` training / `48` held-out prompts) alongside symbolic parse safety validation and gradient beam compression.

---

## Customize, Run Locally & Deploy Anywhere

1. **Zero-Install Visual Customizer**: Edit brand title, hex theme, banner, and all 12 lab cards interactively in [`customize.html`](https://tun539.github.io/assay-evidence-lab/customize.html), preview in local storage (`studioRuntime`), then paste the exported [`studio/studio-config.js`](studio/studio-config.js) straight into GitHub's web editor.
2. **Offline Portable Bundle**: [Download `assay-evidence-studio.zip`](https://tun539.github.io/assay-evidence-lab/assay-evidence-studio.zip) (`112` pre-built files), extract, and open `studio/index.html` or `studio/atlas.html` in any modern browser — works offline with zero server setup.
3. **Run Local Dev Server & Multi-Host Build**:
   - Play locally: `python scripts/play_studio.py` (see [`PLAY.md`](PLAY.md))
   - Build static bundle + offline ZIP + `build-info.json`: `python scripts/build_site.py --out dist` (`103` Studio files + `112`-file ZIP)
   - Multi-host configs ready out of the box for **GitHub Pages**, **Vercel** (`vercel.json`), **Netlify** (`netlify.toml`), and **Cloudflare Pages** — see [`DEPLOY.md`](DEPLOY.md).

---

## Tools, Notebooks & Upstream Attribution

| Component | Stack & Role | Entry Points |
| :--- | :--- | :--- |
| **Deep Learning Suites (8 runs)** | `DL-1..4` (`FoldingEGNN`, `CodonFoldTransformer`, `HNN_MullerMorseNet`, `TomoLPD+SPT-TCN`) + `DL-5..6` Sobolev SchNet/DimeNet & MACE ν=3 + `DL-7..8` Inverse Cahn–Hilliard PINN & PySCF DeepDFT + EMLE | [`ml/DeepLearning_BioStructures_Physics_Suite.ipynb`](ml/DeepLearning_BioStructures_Physics_Suite.ipynb) · [`DL_Equivariant`](ml/DL_Equivariant_SchNet_PaiNN_MACE_ForceField_Suite.ipynb) · [`DL_PINN_DeepDFT`](ml/DL_PINN_CahnHilliard_FokkerPlanck_DeepDFT_Suite.ipynb) |
| **Reinforcement Learning Suites (8 runs)** | `RL-1..4` (`AdaptiveCryoTilt`, `DynaBioKinetics`, `SAC_CrypticPocket`, `ShieldedGrammarA2C`) + `RL-5..6` Active Dual-Radius FRAP & Optical-Trap Chirp + `RL-7..8` TICA+VES Barrier Nucleation & Shielded OptoDroplet | [`ml/ReinforcementLearning_ActiveBioAI_Suite.ipynb`](ml/ReinforcementLearning_ActiveBioAI_Suite.ipynb) · [`RL_ActiveFRAP`](ml/RL_ActiveFRAP_LaserBleach_OpticalTrap_Control_Suite.ipynb) · [`RL_VES`](ml/RL_EnhancedSampling_VES_AutoencoderCV_CoarseGrained_Suite.ipynb) |
| **Classical & Calibrated ML Suites (8 runs)** | `ML-1..4` (WDBC Stacking, Golub ElasticNet, Cellpose HistGB, Puromycin Laplace) + `ML-5..6` LLPS Sticker–Spacer GBDT, Nuclear Permutation Null, Phasor `(g,s)` & Wiener Deconv + `ML-7..8` SOAP GAP Kernel & Extended Hückel SQM Δ-ML | [`ml/ClassicalML_Calibration_Omics_Suite.ipynb`](ml/ClassicalML_Calibration_Omics_Suite.ipynb) · [`ML_LLPS`](ml/ML_LLPS_SequenceGrammar_PhaseDiagram_CalibratedGBDT.ipynb) · [`ML_Microscopy`](ml/ML_Microscopy_Phasor_Deconvolution_Unmixing_Suite.ipynb) · [`ML_Kernel_GAP`](ml/ML_Kernel_GAP_SOAP_Wigner_DeltaLearning_Suite.ipynb) |
| **Verification & Test Notebooks (4 suites)** | Executed primary evidence, PDE convergence, Cellular Switches / UPRosome / Ht-REC & Cryo-EM/DFT/Atomistic parity suites + Starter PyTorch & RL references | [`Cellular_Switches_UPR_HtREC_Suite`](ml/Cellular_Switches_UPR_HtREC_Suite.ipynb) · [`TestSuite_Kanaan2020`](ml/TestSuite_Kanaan2020_LLPS155_PrimaryEvidence_Audit.ipynb) · [`TestSuite_PDE`](ml/TestSuite_PDE_Brownian_CahnHilliard_Biogenesis_Convergence.ipynb) · [`TestSuite_CryoEM_DFT`](ml/TestSuite_CryoEM_8AWT_PySCF_DFT_AtomisticForce_Parity.ipynb) · [`ml/BioAI_PyTorch_ML_RL_Suite.ipynb`](ml/BioAI_PyTorch_ML_RL_Suite.ipynb) |
| **LLPS Hydration, Chaperone Rescue & Cellular Switches** | 15-construct Flory–Huggins LLPS + Ribeiro `ΔH / −TΔS_H2O` + Mogk `10–20 pN` entropic pulling + Schwarz 7-ODE Rb–E2F (`0.795` serum vs `0.682` MEK-i) + Sepulveda `HSP47/BiP/IRE1α` (`72.3 nM`) + León-Ortiz `rtel-1;msh-2` (`p=3.2e-5`) + Dunlap CSP/TSP + Jee `Ago2-Slicer` | [`studio/llps.html#switches-deck`](https://tun539.github.io/assay-evidence-lab/llps.html#switches-deck) · [`evidence/check_llps.py`](evidence/check_llps.py) · [`evidence/check_cellular_switches.py`](evidence/check_cellular_switches.py) · [`cellular-switches.prd.json`](studio/prds/cellular-switches.prd.json) |
| **Condensates & Atomistic ML Libraries** | Brownian/Fokker–Planck, 2D/3D FFT Cahn–Hilliard, 3-layer Nucleolus, Phasor/Maxwell (`condensates/`); O(N log N) `cKDTree`, SOAP/Wigner/ACSF, E(3) conservative forces, SQM Δ-ML, VES, EMLE (`atomistic_ml/`) | [`condensates/`](condensates/) · [`atomistic_ml/`](atomistic_ml/) · [`evidence/verify_kanaan_frap.py`](evidence/verify_kanaan_frap.py) · [`evidence/verify_8awt_mmcif.py`](evidence/verify_8awt_mmcif.py) · [`evidence/compute_pyscf_water_dft.py`](evidence/compute_pyscf_water_dft.py) |
| **Scientific Python & Browser Engine** | Vanilla JS, WebGL2 ribbons & PAE heatmaps, HiDPI Canvas, accessible SVG plots, pure-JS SHA-256 packet verification (`studio/`); `kinetics/`, `research/`, `NucleusAudit/`, `evidence/` | `studio/mol3d-webgl.js` · `studio/condensates-engine.js` · `studio/atomistic-engine.js` · [`kinetics/model.py`](kinetics/model.py) · [`research/benchmark.py`](research/benchmark.py) · [`evidence/audit.py`](evidence/audit.py) |
| **3D Structure Refresh** | Refreshes bundled KEGG/AlphaFold DB v6 (`studio/folds/*.js`) & RCSB PDB experimental complexes (`studio/experimental.js`) | `scripts/refresh_gene_models.py` · `scripts/refresh_experimental_and_dna.py` |

Data attributions: AlphaFold coordinates & PAE matrices derive from [AlphaFold Protein Structure Database](https://alphafold.ebi.ac.uk/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); experimental complexes come from [RCSB PDB](https://www.rcsb.org/) (including [Wilkinson et al. 2023 `PDB 8AWT`](https://www.rcsb.org/structure/8AWT) / `EMD-15696`); condensate review catalog and primary Source Data audit cover [Xue et al. (2025, `PMC12647606`)](https://doi.org/10.1038/s42004-025-01756-z) and [Kanaan et al. (2020)](https://doi.org/10.1038/s41467-020-16580-3); atomistic ML architecture catalog is cloned and preserved with full MIT attribution under [`vendor/eipgen_atomistic_ml/`](vendor/eipgen_atomistic_ml/ORIGIN_PROVENANCE.json) from [`Eipgen/Atomistic-Machine-Learning-for-Computational-Chemistry`](https://github.com/Eipgen/Atomistic-Machine-Learning-for-Computational-Chemistry); coding sequences come from KEGG; Puromycin enzyme rates from M. A. Treloar (1974) via [Rdatasets](https://stat.ethz.ch/R-manual/R-devel/library/datasets/html/Puromycin.html); Cellpose & AlphaFold Head audit algorithms reference upstream `MouseLand/cellpose` and `google-deepmind/alphafold`. Early UI exploration used a separate [Lovable concept prototype](https://lovable.dev/projects/a7c9db51-fe59-46af-bd6a-52c1b9d893ce). The original repository code is licensed under [MIT](LICENSE); reference implementations and educational texts include AI-assisted authoring (see [`CONTRIBUTING.md`](CONTRIBUTING.md)).

---

## Reproduce & Verify Everything Locally

Every push and pull request runs the full verification pipeline in [`.github/workflows/`](.github/workflows): **15+ Node.js unit/DOM suites**, **JS syntax validation**, **Python/PySCF/Biopython/ASE/SciPy/scikit-learn/notebook suites**, **10×+ LLPS corpus & sequence-grammar parity audits**, **additive zero-deletion & >60% Python/Notebook ratio guard**, **offline ZIP build**, and a **24-page headless Chrome WebGL2/pixel layout audit**.

```sh
# 1. Install Python dependencies (tested on Python 3.12)
python -m pip install -r NucleusAudit/requirements.txt -r evidence/requirements.txt

# 2. Run all 13 browser-engine, rubric, config & DOM tests + JS syntax checks (Node 22+)
node studio/test-fit.cjs
node studio/test-simulation.cjs
node studio/test-tomography.cjs
node studio/test-llps.cjs
node studio/test-llps-grammar.cjs
node studio/test-transport.cjs
node studio/test-audit.cjs
node studio/test-expression.cjs
node studio/test-evidence-records.cjs
node studio/test-condensates.cjs
node studio/test-atomistic.cjs
node studio/test-studio-config.cjs
node studio/test-studio-pages.cjs
node studio/test-studio-dom.cjs
for f in studio/*.js studio/prds/*.js scripts/*.cjs; do node --check "$f"; done
python scripts/compile_prd_lab.py --check

# 3. Run Python verification suites (Biopython, ASE, pymatgen, PyBaMM, PySCF DFT, LLPS, Atomistic ML & Notebooks)
python evidence/check_ase_argon.py
python evidence/check_pymatgen_crystal.py
PYBAMM_DISABLE_TELEMETRY=true python evidence/check_pybamm_battery.py
python evidence/check_llps.py
python evidence/check_cellular_switches.py
python evidence/verify_1ubq_biopython.py
python scripts/build_llps_catalog.py --check
python scripts/build_llps_grammar_dataset.py --check
python evidence/check_llps_grammar.py
python evidence/audit_llps_corpus_10x.py
python evidence/verify_kanaan_frap.py
python evidence/verify_8awt_mmcif.py
python evidence/compute_pyscf_water_dft.py
python -m unittest discover -s kinetics
PYBAMM_DISABLE_TELEMETRY=true python -m unittest discover -s evidence
python -m unittest discover -s condensates/tests
python -m unittest discover -s atomistic_ml/tests
python NucleusAudit/verify.py
python research/verify.py
python ml/verify_notebooks.py
python scripts/verify_repo_metrics.py

# 4. Build static bundle + offline ZIP and audit all 24 pages in headless Chrome
python scripts/build_site.py --out /tmp/verify-site
node scripts/verify_live_chrome.cjs --studio-dir /tmp/verify-site

# Optional: audit a live deployment directly
node scripts/verify_live_chrome.cjs --base-url https://tun539.github.io/assay-evidence-lab/

# Optional: refit kinetics CSV or regenerate dataset bundles
python kinetics/model.py --csv my_assay.csv --out my_results
python studio/build.py
```

Related docs: [`SIMULATIONS.md`](SIMULATIONS.md) · [`TEACHING.md`](TEACHING.md) · [`LANDSCAPE.md`](LANDSCAPE.md) · [`PLAY.md`](PLAY.md) · [`DEPLOY.md`](DEPLOY.md) · [`CONTRIBUTING.md`](CONTRIBUTING.md) · [`research/README.md`](research/README.md) · [`NucleusAudit/README.md`](NucleusAudit/README.md) · [`evidence/README.md`](evidence/README.md)
