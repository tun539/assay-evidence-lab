# Assay Evidence Studio Architecture

## 1. Platform Topology (13 Labs · 19 Pages · 6 Notebooks)
- **Shared Unicorn UI & PRD SDK**:
  - `studio/studio-ui.css`: Deduplicated token, layout, KPI, chart, table, challenge, `.trust-strip`, `.biopy-audit-bar`, and `.studio-prd-host` system (`-69.0%` Studio CSS line reduction across 9 domain stylesheets).
  - `studio/studio-ui.js` (`StudioUI`): Shared DOM (`byId`, `esc`, `setText`), number formatting (`fmtNum`), SVG creation & hover tooltips (`svgEl`, `bindTooltip`, `downloadSvg`), blob export (`downloadBlob`), palettes (`palette`), KPI cards (`renderKpis`), and checkpoint quizzes (`renderChallenge`).
  - `studio/studio-prd-engine.js` (`StudioPrdEngine`) + `scripts/compile_prd_lab.py`: Compiles a 20-line declarative `.prd.json` specification (`studio/prds/scientific-verifiers.prd.json`) into an offline runnable multi-panel verifier workbench (`methods.html#verified-prd`, `130×` vs ~2,600 lines of bespoke workbench boilerplate).
- **Core Navigation & Storage**: `studio/studio-nav.js` (header + resources + context bar), `studio/studio-prefs.js` (`EN/VI`, 4 audiences, Okabe–Ito, 12-term Glossary, `Ctrl+K` Quick Jump), `studio/evidence-records.js` (`assay-evidence/1` localStorage + FIPS 180-4 SHA-256 packet verification).
- **3D Engine**: `studio/mol3d-webgl.js` + `studio/mol3d-engine.js` (`parsePDB`, `parseCIF`, `missingBackbone` safety guard, Catmull–Rom ribbons, PAE/contact matrices).
- **Independent Python Scientific Verifiers (`evidence/`)**:
  - `evidence/verify_1ubq_biopython.py` + `evidence/capture_structure_browser.cjs`: Audits live `structure.html` 2dp display + 3dp Measurement CSV + 8 Å Contacts CSV + missing-`CA` negative test against SHA-256 verified `evidence/fixtures/1UBQ.pdb` via `Bio.PDB.PDBParser`, alongside in-app Quick-Audit controls on `structure.html`.
  - `evidence/check_ase_argon.py`: Verifies ASE `LennardJones` (`σ=3.40 Å, ε=0.0103 eV, rc=3σ, smooth=False`) signed x-forces vs `-(E(r+h)-E(r-h))/(2h)` across 81 separations + equilibrium `2^(1/6)σ` (`h=1e-4 Å` & `h/2=5e-5 Å`), emitting CSV/JSON + `studio/ase-argon-data.js` + `docs/assets/ase-argon-force-check.svg` rendered interactively at `simulation.html#ase-argon-section`.
  - `evidence/check_simulation.py` & `evidence/audit.py`: Canonical `scientific-simulation/1` polynomial check and `evidence-audit/1` Cellpose/AlphaFold verification.
- **Notebooks (`ml/`)**: `DeepLearning_BioStructures_Physics_Suite.ipynb`, `ReinforcementLearning_ActiveBioAI_Suite.ipynb`, `ClassicalML_Calibration_Omics_Suite.ipynb`, `BioAI_PyTorch_ML_RL_Suite.ipynb`, `MolecularLearning.ipynb`, `MultilingualTraining.ipynb`.
