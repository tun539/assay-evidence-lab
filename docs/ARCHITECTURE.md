# Assay Evidence Studio Architecture

## 1. Platform Topology (13 Labs · 19 Pages · 6 Notebooks)
- **Core Runtime**: `studio/studio-nav.js` (header + resources + context bar), `studio/studio-prefs.js` (`EN/VI`, 4 audiences, Okabe–Ito, 12-term Glossary, `Ctrl+K` Quick Jump), `studio/studio-ui.js` & `studio/studio-ui.css` (shared buttons, KPIs, challenges, SVG helpers, tokens), `studio/evidence-records.js` (`assay-evidence/1` localStorage + FIPS 180-4 SHA-256 packet verification).
- **3D Engine**: `studio/mol3d-webgl.js` + `studio/mol3d-engine.js` (`parsePDB`, `parseCIF`, `missingBackbone` safety guard, Catmull–Rom ribbons, PAE/contact matrices).
- **Independent Python Scientific Verifiers (`evidence/`)**:
  - `evidence/verify_1ubq_biopython.py` + `evidence/capture_structure_browser.cjs`: Audits live `structure.html` 2dp display + 3dp Measurement CSV + 8 Å Contacts CSV + missing-`CA` negative test against SHA-256 verified `evidence/fixtures/1UBQ.pdb` via `Bio.PDB.PDBParser`.
  - `evidence/check_ase_argon.py`: Verifies ASE `LennardJones` (`σ=3.40 Å, ε=0.0103 eV, rc=3σ, smooth=False`) signed x-forces vs `-(E(r+h)-E(r-h))/(2h)` across 81 separations + equilibrium `2^(1/6)σ` (`h=1e-4 Å` & `h/2=5e-5 Å`), emitting CSV/JSON + `studio/ase-argon-data.js` + `docs/assets/ase-argon-force-check.svg`.
  - `evidence/check_simulation.py` & `evidence/audit.py`: Canonical `scientific-simulation/1` polynomial check and `evidence-audit/1` Cellpose/AlphaFold verification.
- **Notebooks (`ml/`)**: `DeepLearning_BioStructures_Physics_Suite.ipynb`, `ReinforcementLearning_ActiveBioAI_Suite.ipynb`, `ClassicalML_Calibration_Omics_Suite.ipynb`, `BioAI_PyTorch_ML_RL_Suite.ipynb`, `MolecularLearning.ipynb`, `MultilingualTraining.ipynb`.
