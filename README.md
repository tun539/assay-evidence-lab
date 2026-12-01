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

**Assay Evidence Studio** turns those failure modes into **13 interactive workbenches (19 Studio pages)** running 100% locally in your browser via **WebGL2**, **HTML5 Canvas**, and **SVG**, paired with verifiable **Python 3.12 / SciPy / scikit-learn / PyTorch** scripts across **6 Jupyter notebooks** and **SHA-256 signed evidence packets**. Every prediction traces directly back to coordinates, concentration splits, residuals, or primary citations.

```mermaid
flowchart LR
  A["Primary Data & Notebooks<br/>(AFDB v6 · PDB · KEGG · Puromycin · WDBC · Golub · Colab)"] --> B["12 Interactive Studio Labs<br/>(WebGL2 3D · MACE/BioEmu · Cryo-ET · SPT · Kinetics · Calibration · EN/ES)"]
  B <-->|"JSON Weights / Fits / Audits<br/>(Colab-to-Studio Bridge)"| A
  B -->|"Stateful Share Links<br/>(?preset= · ?t= · ?cmd=)"| B
  B -->|"Capture Runs + Self-Check Scores"| C["Evidence Workspace<br/>(Side-by-Side SVG Diffs · Rubric Grading)"]
  C -->|"SHA-256 Signed Packet"| D["Portable Deliverables<br/>(assay-evidence/1 JSON · Markdown · CSV · Print/PDF)"]
```

---

## Complete Lab Directory (13 Scientific Workbenches · 19 Pages)

| Domain | Lab & Live Link | Core Capabilities & Quantitative Audits | Saved to Workspace & Tests |
| :--- | :--- | :--- | :--- |
| **AI Training & RL Foundry** | [BioAI Training & RL Foundry](https://tun539.github.io/assay-evidence-lab/training.html) (`studio/training.html`) | Unified interactive inspector for **12 heavyweight ML, DL & Deep RL runs** (`FoldingEGNN`, `CodonFoldTransformer`, `HNN Symplectic Potential`, `TomoLPD + SPT-TCN`, `AdaptiveCryoTilt Dueling PER DQN`, `DynaBioKinetics World Ensemble`, `SAC Cryptic-Pocket MD`, `Shielded Grammar A2C`, `WDBC Nested Stacking`, `Golub 7,129-Probe ElasticNet`, `Cellpose Mask-Failure HGB`, `Kinetics Laplace Selector`) with trajectory scrubbers, ablation bars, Colab links & Studio JSON bridges | ✅ `Yes` · `ml/verify_notebooks.py`, `test-studio-dom.cjs` |
| **3D Structure & Genomics** | [3D Molecular & Gene Studio](https://tun539.github.io/assay-evidence-lab/structure.html) (`studio/structure.html`) | WebGL2 cartoon ribbons for **18 bundled 3D structures** (flagship `PDB 8AW3` Protein–RNA–2×Zn²⁺ `ipTM 0.78`, `7` experimental PDBs, `10` AlphaFold DB v6 folds), interactive 48×48 **PAE matrices**, per-residue `pLDDT`, live RCSB/AFDB `.cif`/`.pdb` fetch & local file upload | ✅ `Yes` · `test-studio-pages.cjs`, `test-studio-dom.cjs` |
| **3D Structure & Genomics** | [3D Gene & DNA Lab](https://tun539.github.io/assay-evidence-lab/dna.html) (`studio/dna.html`) | **10 linked KEGG coding genes** (`MT-ATP6`, `rplJ`, `TDH3`, `rbcL`, `AT4G14320`, `TP53`, `HBB`, `INS`, `recA`, `SOD1`) in shaded 3D B-DNA duplexes (`3.38 Å/bp`, major/minor grooves, H-bonds), live codon→AlphaFold residue jump, FASTA export & read assembly | `Atlas linked` · `test-studio-pages.cjs` |
| **3D Structure & Genomics** | [Linked Residue Explorer](https://tun539.github.io/assay-evidence-lab/linked.html) (`studio/linked.html`) | 8 Å Cα contact map + WebGL2 residue-pair distance bridge synced with AlphaFold PAE blocks across all 10 gene folds | `Structure link` · `test-studio-dom.cjs` |
| **3D Structure & Genomics** | [3D Research Atlas](https://tun539.github.io/assay-evidence-lab/atlas.html) (`studio/atlas.html`) | Unified 3D constellation explorer connecting **11 research stations**, concept self-checks, and EN/VI bilingual briefings | `Hub` · `test-studio-dom.cjs` |
| **Kinetics & Molecular AI** | [Kinetics & OOD Workbench](https://tun539.github.io/assay-evidence-lab/kinetics.html) (`studio/kinetics.html`) | **6 nonlinear rate laws** (`Shared MM`, `Sep Vmax`, `Sep Km`, `Sep Both`, `Hill n`, `Haldane Ki`) × **5 curated OOD benchmarks** + custom CSV across **9 diagnostic views** (`Log10[S]`, Lineweaver–Burk, Hanes–Woolf, Parity, Q–Q, 2D SSE contours, Fisher D-optimal next-dose, AICc, 500-draw bootstrap CIs) | ✅ `Yes` · `test-fit.cjs`, `kinetics/` |
| **Kinetics & Molecular AI** | [Enzyme Kinetics Practical](https://tun539.github.io/assay-evidence-lab/practical.html) (`studio/practical.html`) | Classroom & local-CSV (`drag & drop`) practical comparing Shared vs. Separate saturation curves via **Leave-1-[S]-Out CV**, OOD extrapolation zone, Colab fit overlay (`#prac-colab-import`), `#share-link`, Markdown audit & 2-question challenge | ✅ `Yes` · `test-fit.cjs`, `test-studio-dom.cjs` |
| **Kinetics & Molecular AI** | [Molecular Learning Lab](https://tun539.github.io/assay-evidence-lab/molecular.html) (`studio/molecular.html`) | Active-learning tabular **Q-policy**, PyTorch/RF enzyme classification, SMILES/`molforge` & `STRIPES` descriptors, `ChemLint` leakage audits & dual WebGL2 3D GAPDH (`P00359`) catalysis docking | ✅ `Yes` · `ml/molecular.py`, `ml/verify_notebooks.py` |
| **Physics & Bio-Imaging** | [Simulation & BioEmu Workbench](https://tun539.github.io/assay-evidence-lab/simulation.html) (`studio/simulation.html`) | **Track A**: 5 potentials × 5 conservative MLIPs (`Harmonic`, `Taylor`, `RBF-GP`, `MACE-style Radial–Bessel`, `Neural Committee` + active DFT queries), `Velocity Verlet` vs. `Euler`/`RK4`/`BAOAB`, $\Delta H(t)$ drift & $S(\omega)$ spectra. **Track B**: `Langevin MD`, `MCMC`, `Metadynamics`, `BioEmu` across 2D Müller–Brown / Ramachandran $(\phi,\psi)$ + 3D breathing (`1MBO`, `1UBQ`, `TP53`) | ✅ `Yes` · `test-simulation.cjs`, `evidence/check_simulation.py` |
| **Physics & Bio-Imaging** | [Inside the Specimen · Cryo-ET](https://tun539.github.io/assay-evidence-lab/tomography.html) (`studio/tomography.html`) | **16 specimens** × **6 tomographic solvers** (`SIRT`, `SART`, `FBP Ram-Lak`, `WBP Hann`, `Poisson MLEM`, `CS-TV FISTA`), $\text{FRC}_{0.143}$, 2D Central-Slice **Missing Wedge**, 300 kV CTF phase-flipping, Hansen L-curve, Leave-One-Tilt-Out CV & Kaipio–Somersalo Inverse-Crime audit | ✅ `Yes` · `test-tomography.cjs` |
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
- **12 quantitative labs** push structured records into browser storage (`assay-evidence-records-v1`) carrying `kind` (`measured` vs. `simulated`), `comparisonKey` compatibility guards, and optional **`details.selfCheckScore` / `details.selfCheckTotal` / `details.selfCheck`**.
- **Rubric aggregation (`summarizeCheckpoints`)**: `workspace.html` aggregates `#stat-rubric` (`earned / possible` across verified runs), surfaces self-check status on each card, renders side-by-side SVG comparisons with **Swap A ↔ B**, and embeds a **`## Self-check rubric summary`** section automatically in Markdown exports and **Print / Save PDF** reports.
- **Canonical FIPS 180-4 SHA-256 signing**: `evidenceRecords.signPacket(...)` emits canonical sorted-key `assay-evidence/1` packets with `integrity.sha256`; re-importing into any copy of Studio verifies integrity and flags modified packets (`verified` vs. `tampered` vs. `unsigned`). See `node studio/test-evidence-records.cjs`.

---

## Multi-Audience Accessibility & Bilingual Studio (`EN / VI`)

Accessible from the persistent header bar across all **19 Studio pages** ([`studio/studio-prefs.js`](studio/studio-prefs.js)):
- **4 Audience Depth Tiers**: **Explorer** (everyday intuition), **Student** (guided hypotheses & interactive challenges), **Biologist** (catalytic sites, PAE/pLDDT & units), and **Researcher** (nested CV diagnostics, `.cif` fetching & raw CSV/JSON provenance).
- **Global Quick-Jump Palette (`Ctrl+K` / `/`)**: Search and jump immediately across all **13 labs**, **12 ML/DL/RL trainings**, and flagship **PDB/AlphaFold models** from any header bar.
- **Bilingual EN / VI Toggle & 12-Term Glossary (`?`)**: Translates navigation, lab banners, guided tours, glossary terms (`pLDDT`, `PAE`, `pTM & ipTM`, `Calibration AUROC vs Brier/ECE`, `Hamiltonian F = −∇U`, `Deep RL PER/Dyna/SAC`, `Stability Selection`, `Missing-Wedge Cryo-ET`, `OOD Extrapolation`, `SMILES/STRIPES`), and station explanations live.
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
| **Deep Learning Suite (4 runs)** | `FoldingEGNN` (radial-Bessel GNN on 10 AFDB v6 folds), `CodonFoldTransformer` (Conv1D + 6-Head Transformer on KEGG CDS), `HNN_MullerMorseNet` ($C^\infty$ Verlet drift control), `TomoLPD` + `SPT_TCN` | [`ml/DeepLearning_BioStructures_Physics_Suite.ipynb`](ml/DeepLearning_BioStructures_Physics_Suite.ipynb) · [Colab](https://colab.research.google.com/github/tun539/assay-evidence-lab/blob/main/ml/DeepLearning_BioStructures_Physics_Suite.ipynb) |
| **Reinforcement Learning Suite (4 runs)** | `AdaptiveCryoTilt` Dueling PER DQN, `DynaBioKinetics` 5-head Ensemble UCB, `SAC_CrypticPocket_BiasAgent` continuous MD barrier policy, `ShieldedGrammarA2C` (`language.html` bridge) | [`ml/ReinforcementLearning_ActiveBioAI_Suite.ipynb`](ml/ReinforcementLearning_ActiveBioAI_Suite.ipynb) · [Colab](https://colab.research.google.com/github/tun539/assay-evidence-lab/blob/main/ml/ReinforcementLearning_ActiveBioAI_Suite.ipynb) |
| **Classical & Calibrated ML Suite (4 runs)** | `WDBC_Stacking_IsotonicAudit` (569 rows, `research.html` bridge), `Golub_ElasticNet_StabilityPanel` (7,129 probes), `Cellpose_MaskFailure_HGB`, `Kinetics_LaplaceBIC_Selector` (`practical.html` bridge) | [`ml/ClassicalML_Calibration_Omics_Suite.ipynb`](ml/ClassicalML_Calibration_Omics_Suite.ipynb) · [Colab](https://colab.research.google.com/github/tun539/assay-evidence-lab/blob/main/ml/ClassicalML_Calibration_Omics_Suite.ipynb) |
| **Starter PyTorch & RL Reference** | `KinResNet` (heteroscedastic Gaussian NLL + MC Dropout), `GolubAttentionNet`, `PredictedLDDTHead` calibration, Conservative Potential, Tabular Q-learning, Double DQN, continuous-dose PPO-Clip | [`ml/BioAI_PyTorch_ML_RL_Suite.ipynb`](ml/BioAI_PyTorch_ML_RL_Suite.ipynb) · [Colab](https://colab.research.google.com/github/tun539/assay-evidence-lab/blob/main/ml/BioAI_PyTorch_ML_RL_Suite.ipynb) · [`ml/MolecularLearning.ipynb`](ml/MolecularLearning.ipynb) · [`ml/MultilingualTraining.ipynb`](ml/MultilingualTraining.ipynb) |
| **Scientific Python** | `NumPy`, `SciPy`, `Pandas`, `scikit-learn` for nonlinear kinetics, nested CV calibration, Golub cohorts, and Segmentation/AlphaFold CLI scoring | [`kinetics/model.py`](kinetics/model.py) · [`research/benchmark.py`](research/benchmark.py) · [`research/expression.py`](research/expression.py) · [`NucleusAudit/train.py`](NucleusAudit/train.py) · [`evidence/audit.py`](evidence/audit.py) |
| **Browser Engine** | Vanilla JS, WebGL2 ribbons & PAE heatmaps, HiDPI Canvas, accessible SVG plots, pure-JS SHA-256 packet verification | `studio/mol3d-webgl.js` · `studio/mol3d-engine.js` · `studio/evidence-records.js` · `studio/studio-prefs.js` |
| **3D Structure Refresh** | Refreshes bundled KEGG/AlphaFold DB v6 (`studio/folds/*.js`) & RCSB PDB experimental complexes (`studio/experimental.js`) | `scripts/refresh_gene_models.py` · `scripts/refresh_experimental_and_dna.py` |

Data attributions: AlphaFold coordinates & PAE matrices derive from [AlphaFold Protein Structure Database](https://alphafold.ebi.ac.uk/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); experimental complexes come from [RCSB PDB](https://www.rcsb.org/); coding sequences from KEGG; Puromycin enzyme rates from M. A. Treloar (1974) via [Rdatasets](https://stat.ethz.ch/R-manual/R-devel/library/datasets/html/Puromycin.html); Cellpose & AlphaFold Head audit algorithms reference upstream `MouseLand/cellpose` and `google-deepmind/alphafold`. Early UI exploration used a separate [Lovable concept prototype](https://lovable.dev/projects/a7c9db51-fe59-46af-bd6a-52c1b9d893ce). The original repository code is licensed under [MIT](LICENSE); reference implementations and educational texts include AI-assisted authoring (see [`CONTRIBUTING.md`](CONTRIBUTING.md)).

---

## Reproduce & Verify Everything Locally

Every push and pull request runs the full verification pipeline in [`.github/workflows/`](.github/workflows): **10 Node.js unit/DOM suites**, **JS syntax validation**, **5 Python/scikit-learn/notebook suites**, **offline ZIP build**, and a **19-page headless Chrome WebGL2/pixel layout audit**.

```sh
# 1. Install Python dependencies (tested on Python 3.12)
python -m pip install -r NucleusAudit/requirements.txt -r evidence/requirements.txt

# 2. Run all 10 browser-engine, rubric, config & DOM tests + JS syntax checks (Node 22+)
node studio/test-fit.cjs
node studio/test-simulation.cjs
node studio/test-tomography.cjs
node studio/test-transport.cjs
node studio/test-audit.cjs
node studio/test-expression.cjs
node studio/test-evidence-records.cjs
node studio/test-studio-config.cjs
node studio/test-studio-pages.cjs
node studio/test-studio-dom.cjs
for f in studio/*.js studio/prds/*.js scripts/*.cjs; do node --check "$f"; done
python scripts/compile_prd_lab.py --check

# 3. Run Python verification suites (Biopython, ASE, pymatgen, PyBaMM & ML parity)
python evidence/check_ase_argon.py
python evidence/check_pymatgen_crystal.py
PYBAMM_DISABLE_TELEMETRY=true python evidence/check_pybamm_battery.py
python evidence/verify_1ubq_biopython.py
python -m unittest discover -s kinetics
PYBAMM_DISABLE_TELEMETRY=true python -m unittest discover -s evidence
python NucleusAudit/verify.py
python research/verify.py
python ml/verify_notebooks.py

# 4. Build static bundle + offline ZIP and audit all 19 pages in headless Chrome
python scripts/build_site.py --out /tmp/verify-site
node scripts/verify_live_chrome.cjs --studio-dir /tmp/verify-site

# Optional: audit a live deployment directly
node scripts/verify_live_chrome.cjs --base-url https://tun539.github.io/assay-evidence-lab/

# Optional: refit kinetics CSV or regenerate dataset bundles
python kinetics/model.py --csv my_assay.csv --out my_results
python studio/build.py
```

Related docs: [`SIMULATIONS.md`](SIMULATIONS.md) · [`TEACHING.md`](TEACHING.md) · [`LANDSCAPE.md`](LANDSCAPE.md) · [`PLAY.md`](PLAY.md) · [`DEPLOY.md`](DEPLOY.md) · [`CONTRIBUTING.md`](CONTRIBUTING.md) · [`research/README.md`](research/README.md) · [`NucleusAudit/README.md`](NucleusAudit/README.md) · [`evidence/README.md`](evidence/README.md)
