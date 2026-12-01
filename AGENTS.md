# Assay Evidence Studio — Engineering Guide (`AGENTS.md`)

- **Default branch**: `main` · **CI**: `.github/workflows/deploy-pages.yml`
- **Token-saving rule**: Never load static data files listed in `.aiignore` (`studio/*-data.js`, `folds/*.js`, `experimental.js`, `ml/*.ipynb`). Read `docs/ARCHITECTURE.md` or search symbols first (`rg -n`).
- **Shared Studio Layer**: Reuse `studio/studio-ui.css`, `studio/studio-ui.js`, `studio/studio-nav.js`, `studio/studio-prefs.js`, `studio/evidence-records.js`.
- **Never edit data snapshots**: Keep `studio/research-data.js`, `studio/expression-data.js`, `studio/language-model.js`, `evidence/fixtures/1UBQ.pdb` unmodified.
- **Verification commands** (all run from repo root):
  1. `node studio/test-studio-pages.cjs && node studio/test-studio-dom.cjs && node studio/test-studio-config.cjs`
  2. `node studio/test-fit.cjs && node studio/test-simulation.cjs && node studio/test-tomography.cjs && node studio/test-transport.cjs && node studio/test-audit.cjs && node studio/test-expression.cjs && node studio/test-evidence-records.cjs`
  3. `python evidence/verify_1ubq_biopython.py && python evidence/check_ase_argon.py && python -m unittest discover -s evidence`
  4. `python -m unittest discover -s kinetics && python NucleusAudit/verify.py && python research/verify.py && python ml/verify_notebooks.py`
  5. `python scripts/build_site.py --out _site && node scripts/verify_live_chrome.cjs --studio-dir _site`
