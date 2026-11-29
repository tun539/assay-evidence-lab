# Play and modify Assay Evidence Studio

## Start the Biology missions

1. Extract the complete ZIP to a folder. Keep the files and folders together.
2. Open `studio/atlas.html` in a desktop browser.
3. Orbit the map with the mouse or arrow keys. Select a station, run its experiment, and return to answer its evidence checkpoint.

The labs use bundled assets and run in the browser. The original references and GitHub links open online. For browser features tied to an HTTP origin, or to keep checkpoint progress on a stable localhost address, run `python scripts/play_studio.py` from the extracted folder. On Windows, use `py scripts/play_studio.py` if Python is installed under the `py` launcher. No packages are needed for this launcher.

## Make it yours

| File | What to change |
| --- | --- |
| `studio/atlas.js` | Mission tasks, station labels, checkpoint questions and evidence feedback |
| `studio/atlas.css` | Atlas palette, layout, controls and mobile styles |
| `studio/studio-nav.js`, `studio/studio-nav.css`, `studio/favicon.svg` | Unified responsive Studio header, Resources dropdown, contextual links, live Evidence Workspace badge, and favicon |
| `studio/index.html` | Studio landing page, Cosmos-curated 3D specimen gallery, audience pathways, and 12-lab grid |
| `studio/structure.html`, `studio/structure.css`, `studio/structure.js`, `studio/mol3d-engine.js` | AlphaFold-style 18-model 3D Molecular Studio, Catmull–Rom cartoon ribbon renderer, PAE matrix, local `.pdb` parser, and accessibility modes |
| `studio/dna.html`, `studio/gene-model.js`, `studio/folds/*.js` | 10-gene 3D DNA double-helix lab, codon-to-protein translation bridge, and bundled AlphaFold DB v6 gene folds |
| `studio/kinetics.html`, `studio/kinetics.css`, `studio/kinetics-analytics.js`, `studio/kinetics-workbench.js` | 6-model Enzyme Kinetics & OOD Benchmark Workbench (including Cooperative Hill & Haldane Substrate Inhibition), 9 diagnostic graph views, 2D SSE confidence contours, and Fisher active-learning curves |
| `studio/simulation.html`, `studio/simulation.css`, `studio/sim-engine.js`, `studio/simulation-workbench.js` | MACE / MDsim / BioEmu Simulation Workbench: 5 potentials × 5 MLIP surrogates, symplectic integrators, vibrational spectra, 2D Ramachandran & Müller–Brown maps, WT-Metadynamics, and 3D protein breathing |
| `studio/research.html`, `studio/practical.html`, `studio/language.html`, `studio/workspace.html` | Calibration benchmark (`#res-import-colab`), Enzyme practical (`#prac-colab-import`), Bilingual EN/ES Language & Physics (`#lang-colab-import`), Stateful Permalinks, and SHA-256 Evidence Workspace |
| `studio/training.html`, `studio/training.js`, `studio/ai-training-data.js` | BioAI Training & RL Foundry showcasing 12 heavyweight ML, DL, and Deep RL trainings with trajectory scrubbers, ablations, self-checks, and Colab bridges |
| `studio/molecular.html`, `studio/molecular-scene.js` | Enzyme simulator controls and rendering |
| `ml/DeepLearning_BioStructures_Physics_Suite.ipynb`, `ml/ReinforcementLearning_ActiveBioAI_Suite.ipynb`, `ml/ClassicalML_Calibration_Omics_Suite.ipynb`, `ml/BioAI_PyTorch_ML_RL_Suite.ipynb` | Reproduce all 12 heavyweight PyTorch DL, Deep RL (Dueling PER DQN, Dyna-Q Ensemble, SAC, Shielded A2C) & calibrated ML training runs plus CPU starter baselines |

After editing a page, reload the browser. Checkpoint progress and Evidence Workspace records are stored locally per browser and site address. Browser restrictions can affect progress when opening files directly. Run `node studio/test-fit.cjs`, `node studio/test-simulation.cjs`, `node studio/test-tomography.cjs`, `node studio/test-transport.cjs`, `node studio/test-audit.cjs`, `node studio/test-expression.cjs`, `node studio/test-evidence-records.cjs`, `node studio/test-studio-config.cjs`, `node studio/test-studio-pages.cjs`, `node studio/test-studio-dom.cjs`, and `node scripts/verify_live_chrome.cjs` from the repository root to verify solver parity, simulation physics, workspace SHA-256 integrity, customizer config, and desktop + mobile responsive layout across all 19 Studio HTML pages.

For training, create a Python environment and install `ml/requirements.txt` plus SciPy. Open notebooks from the `ml` directory. Running `python ml/molecular.py` from the project folder regenerates the molecular benchmark data consumed by the UI. The complete GitHub project also includes the primary assay fits, research scripts, tests, and teaching guides. See the in-app methods page for dataset and model provenance.

[Complete project on GitHub](https://github.com/tun539/assay-evidence-lab)

To rebuild the downloadable package from the complete source, run `python scripts/package_studio.py assay-evidence-studio.zip` from the repository root.
