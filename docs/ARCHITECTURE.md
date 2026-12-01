# Assay Evidence Studio Architecture

## 1. Platform Topology (13 Labs · 19 Pages · 6 Notebooks)
- **Shared Unicorn UI & PRD SDK**:
  - `studio/studio-ui.css`: Deduplicated token, layout, KPI, chart, table, challenge, `.trust-strip`, `.biopy-audit-bar`, and `.studio-prd-host` system (`-68.9%` Studio CSS reduction: `6,474 -> 2,011` lines across `9` domain stylesheets).
  - `studio/studio-ui.js` (`StudioUI`): Shared DOM (`byId`, `esc`, `setText`), number formatting (`fmtNum`), SVG creation & hover tooltips (`svgEl`, `bindTooltip`, `downloadSvg`), blob export (`downloadBlob`), palettes (`palette`), KPI cards (`renderKpis`), and checkpoint quizzes (`renderChallenge`).
  - `studio/studio-prd-engine.js` (`StudioPrdEngine`) + `scripts/compile_prd_lab.py`: Compiles a `22`-line declarative `.prd.json` specification (`studio/prds/scientific-verifiers.prd.json`) into an offline runnable `11`-check verifier workbench (`methods.html#verified-prd`, `118.2×` vs ~`2,600`-line legacy workbench).
- **Unified 3D Orbit & Auto-Spin Camera Contract**:
  - `studio/mol3d-engine.js`, `studio/structure.js`, `studio/linked.js`, `studio/molecular-scene.js`, `studio/atlas.js`, `studio/gene-model.js`, `studio/tomography-workbench.js`, `studio/transport-workbench.js`: Frame-rate-independent delta-time spin (`dt`), automatic pause during pointer drag or camera `tweenTo` transitions, `onpointercancel` drag cleanup, synchronized dual-enzyme `#auto-orbit`, and symmetric `reducedMotion` cancellation (`onSpinChange`).
- **Core Navigation & Storage**: `studio/studio-nav.js`, `studio/studio-prefs.js` (`EN/VI`, 4 audiences, Okabe–Ito, 12-term Glossary, `Ctrl+K`), `studio/evidence-records.js` (`assay-evidence/1` localStorage + FIPS 180-4 SHA-256).
- **Independent Python Scientific Verifiers (`evidence/`)**:
  - `evidence/verify_1ubq_biopython.py` + `evidence/capture_structure_browser.cjs`: Audits live `structure.html` 2dp display + 3dp Measurement CSV + 8 Å Contacts CSV + missing-`CA` negative test against SHA-256 verified `evidence/fixtures/1UBQ.pdb` via `Bio.PDB.PDBParser`, alongside in-app Quick-Audit controls on `structure.html`.
  - `evidence/check_ase_argon.py`: Verifies ASE `LennardJones` (`σ=3.40 Å, ε=0.0103 eV, rc=3σ, smooth=False`) signed x-forces vs `-(E(r+h)-E(r-h))/(2h)` across 81 separations + equilibrium `2^(1/6)σ` (`h=1e-4 Å` & `h/2=5e-5 Å`), emitting CSV/JSON + `studio/ase-argon-data.js` + `docs/assets/ase-argon-force-check.svg` rendered at `simulation.html#ase-argon-section`.
  - `evidence/check_pymatgen_crystal.py`: Verifies `pymatgen` `Fm-3m` FCC Argon (`#225`, `CN=12`, packing fraction `0.74048`) nearest-neighbor parity (`4.44e-16 Å`) against ASE equilibrium separation `r_eq = 3.816371 Å`.
  - `evidence/check_pybamm_battery.py`: Quantifies `PyBaMM` (`Chen2020`, `CasadiSolver`) reduced-order `SPM` vs. full `DFN` polarization divergence across discharge rates (`0.2C` RMSE `10.99 mV` → `2.0C` RMSE `159.12 mV`, `14.47×`).
  - `evidence/check_simulation.py` & `evidence/audit.py`: Canonical `scientific-simulation/1` polynomial check and `evidence-audit/1` Cellpose/AlphaFold verification.
- **Notebooks (`ml/`)**: `DeepLearning_BioStructures_Physics_Suite.ipynb`, `ReinforcementLearning_ActiveBioAI_Suite.ipynb`, `ClassicalML_Calibration_Omics_Suite.ipynb`, `BioAI_PyTorch_ML_RL_Suite.ipynb`, `MolecularLearning.ipynb`, `MultilingualTraining.ipynb`.
