'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const studioDir = __dirname;
const htmlFiles = fs.readdirSync(studioDir).filter(f => f.endsWith('.html')).sort();
assert.equal(htmlFiles.length, 24, `Expected 24 Studio HTML pages, found ${htmlFiles.length}`);
const BASELINE_23_PAGES = [
  'atlas.html', 'atomistic.html', 'audit.html', 'cellgemma.html', 'condensates.html',
  'customize.html', 'dna.html', 'expression.html', 'index.html', 'kinetics.html',
  'language.html', 'linked.html', 'llps.html', 'methods.html', 'molecular.html',
  'practical.html', 'research.html', 'simulation.html', 'structure.html',
  'tomography.html', 'training.html', 'transport.html', 'workspace.html',
];
for (const basePage of BASELINE_23_PAGES) {
  assert.ok(htmlFiles.includes(basePage), `Missing baseline Studio HTML page: ${basePage}`);
}
assert.ok(htmlFiles.includes('llps-grammar.html'), 'Missing new Sequence-Level LLPS page: llps-grammar.html');

for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(studioDir, file), 'utf8');
  assert.ok(html.includes('Assay Evidence Studio'), `${file}: must reference Assay Evidence Studio`);
  assert.ok(!html.includes('Assay Evidence Lab'), `${file}: contains legacy "Assay Evidence Lab" string`);
  assert.ok(html.includes('studio-nav.css'), `${file}: missing studio-nav.css`);
  assert.ok(html.includes('studio-nav.js'), `${file}: missing studio-nav.js`);
  assert.ok(html.includes('favicon.svg'), `${file}: missing favicon.svg`);
  assert.ok(html.includes('class="studio-header"'), `${file}: missing unified .studio-header`);
  assert.ok(!html.includes('%3B'), `${file}: contains malformed encoded semicolon URL (%3B)`);

  const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m => m[1]);
  for (const ref of refs) {
    if (/^(?:https?:|#|mailto:)/.test(ref)) continue;
    const clean = ref.split('#')[0].split('?')[0];
    if (!clean || clean === 'assay-evidence-studio.zip') continue;
    assert.ok(
      fs.existsSync(path.join(studioDir, clean)),
      `${file}: broken local asset reference "${ref}"`
    );
  }
}

const jsFiles = fs.readdirSync(studioDir).filter(f => f.endsWith('.js')).sort();
for (const file of jsFiles) {
  const code = fs.readFileSync(path.join(studioDir, file), 'utf8');
  assert.doesNotThrow(() => new vm.Script(code, { filename: file }), `${file}: JS syntax error`);
}

// Verify doubled 10-gene catalog, sequences, AlphaFold DB v6 folds (with pLDDT & PAE), and 8 experimental PDBs
const ctx = vm.createContext({ window: {}, globalThis: {} });
const loadInVm = relPath => {
  const code = fs.readFileSync(path.join(studioDir, relPath), 'utf8');
  // Expose top-level const bindings on the sandbox by converting const -> var for inspection
  const script = code.replace(/^\s*const\s+(dnaRecords|codingDNA|foldIds|bundledFolds|experimental|residues|Mol3D|Mol3DWebGL|StudioPrefs|ExpressionEngine)\s*=/gm, 'var $1 =');
  vm.runInContext(script, ctx, { filename: relPath });
};

loadInVm('dna-data.js');
loadInVm('gene-sequences.js');
loadInVm('fold-catalog.js');
loadInVm('experimental.js');
loadInVm('ubiquitin.js');
loadInVm('mol3d-webgl.js');
loadInVm('mol3d-engine.js');
loadInVm('studio-prefs.js');
loadInVm('expression-engine.js');

assert.equal(ctx.dnaRecords.length, 10, `Expected 10 KEGG dnaRecords, got ${ctx.dnaRecords.length}`);
assert.equal(ctx.foldIds.length, 10, `Expected 10 AlphaFold foldIds, got ${ctx.foldIds.length}`);
assert.equal(Object.keys(ctx.codingDNA).length, 10, `Expected 10 codingDNA sequences, got ${Object.keys(ctx.codingDNA).length}`);

for (let i = 0; i < 10; i++) {
  const rec = ctx.dnaRecords[i];
  const acc = ctx.foldIds[i];
  const seq = ctx.codingDNA[rec.id];
  assert.ok(seq && seq.length >= 300 && /^[ACGT]+$/.test(seq), `${rec.id}: invalid coding DNA sequence`);
  assert.ok(seq.startsWith(rec.seq), `${rec.id}: dnaRecords 60 bp excerpt must prefix full codingDNA`);

  const foldPath = `folds/${acc}.js`;
  assert.ok(fs.existsSync(path.join(studioDir, foldPath)), `Missing AlphaFold bundle ${foldPath}`);
  loadInVm(foldPath);
  const fold = ctx.bundledFolds[acc];
  assert.ok(fold, `${acc}: failed to register in bundledFolds`);
  assert.ok(Array.isArray(fold.rows) && fold.rows.length >= 90, `${acc}: expected >= 90 Cα rows`);
  assert.ok(typeof fold.plddtMean === 'number' && fold.plddtMean > 30 && fold.plddtMean <= 100, `${acc}: missing valid plddtMean`);
  assert.ok(typeof fold.rows[0][5] === 'number', `${acc}: missing per-residue pLDDT column`);
  assert.ok(fold.paeSize === 48 && Array.isArray(fold.pae) && fold.pae.length === 48 * 48, `${acc}: expected flat 48x48 PAE matrix`);
}

// Verify 8 experimental PDB structures (7 in experimental + 1UBQ in ubiquitin.js)
const expectedExp = ['8AW3', '1GFL', '1MBO', '1BNA', '1GCN', '1CRN', '2RBG'];
for (const pdb of expectedExp) {
  assert.ok(ctx.experimental[pdb], `Missing experimental PDB model ${pdb}`);
}
assert.ok(Array.isArray(ctx.residues) && ctx.residues.length === 76, '1UBQ ubiquitin must have 76 residues');

// Verify flagship PDB 8AW3 multi-entity integrity
const m8aw3 = ctx.experimental['8AW3'];
assert.equal(m8aw3.chains.length, 3, '8AW3 must include 3 chains (2 proteins + 1 tRNA)');
assert.equal(m8aw3.ligands.length, 2, '8AW3 must include 2 Zn2+ ion ligands');
assert.equal(m8aw3.iptm, 0.78, '8AW3 must preserve AlphaFold Server reference ipTM = 0.78');
assert.equal(m8aw3.ptm, 0.75, '8AW3 must preserve AlphaFold Server reference pTM = 0.75');

// Verify 1MBO ligand atoms and 1BNA duplex chains
assert.ok(ctx.experimental['1MBO'].ligands.length >= 40, '1MBO must include Heme + O2 ligand atoms');
assert.equal(ctx.experimental['1BNA'].chains.length, 2, '1BNA must include 2 antiparallel DNA strands');

// Verify Mol3D & WebGL2 engine exports, mmCIF/PDB parsers, and thumbnail renderer
assert.ok(ctx.Mol3DWebGL && typeof ctx.Mol3DWebGL.renderToTarget === 'function', 'Mol3DWebGL.renderToTarget must be exported');
assert.ok(ctx.Mol3D && typeof ctx.Mol3D.createViewer === 'function', 'Mol3D.createViewer must be exported');
assert.ok(typeof ctx.Mol3D.parsePDB === 'function', 'Mol3D.parsePDB must be exported');
assert.ok(typeof ctx.Mol3D.parseCIF === 'function', 'Mol3D.parseCIF must be exported');
assert.ok(typeof ctx.Mol3D.renderThumbnail === 'function', 'Mol3D.renderThumbnail must be exported');
assert.ok(ctx.ExpressionEngine && typeof ctx.ExpressionEngine.computeCohortSummary === 'function', 'ExpressionEngine.computeCohortSummary must be exported');

// Verify auto-orbit spin state synchronization & reducedMotion guard on Mol3D.createViewer
{
  const spinEvents = [];
  let rafCounter = 0;
  const spinCtx = {
    innerWidth: 1200,
    Math,
    performance: { now: () => 100 },
    requestAnimationFrame: () => ++rafCounter,
    cancelAnimationFrame: () => {},
    window: {},
    globalThis: {},
  };
  spinCtx.window = spinCtx;
  spinCtx.globalThis = spinCtx;
  vm.createContext(spinCtx);
  vm.runInContext(fs.readFileSync(path.join(studioDir, 'mol3d-webgl.js'), 'utf8').replace(/^const Mol3DWebGL\b/m, 'var Mol3DWebGL'), spinCtx);
  vm.runInContext(fs.readFileSync(path.join(studioDir, 'mol3d-engine.js'), 'utf8').replace(/^const Mol3D\b/m, 'var Mol3D'), spinCtx);
  const mockCanvas = {
    width: 400, height: 300, clientWidth: 400, clientHeight: 300, style: {},
    getContext: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 300 }),
    addEventListener: () => {},
  };
  const v = spinCtx.Mol3D.createViewer(mockCanvas, { onSpinChange: s => spinEvents.push(s) });
  assert.equal(v.setAutoRotate(true), true, 'setAutoRotate(true) must return true when motion allowed');
  v.setReducedMotion(true);
  assert.equal(v.state.autoRotate, false, 'setReducedMotion(true) must stop active spin');
  assert.equal(v.setAutoRotate(true), false, 'setAutoRotate(true) must return false while reducedMotion active');
  assert.deepEqual(spinEvents, [true, false], 'onSpinChange must fire symmetrically on start and reducedMotion cancel');
}

// Verify StudioPrefs global accessibility, EN/VI i18n, and glossary contracts
assert.ok(ctx.StudioPrefs && Array.isArray(ctx.StudioPrefs.GLOSSARY) && ctx.StudioPrefs.GLOSSARY.length === 14, `StudioPrefs.GLOSSARY must include 14 terms, found ${ctx.StudioPrefs?.GLOSSARY?.length}`);
assert.equal(ctx.StudioPrefs.get().lang, 'en', 'StudioPrefs default language must be English');
ctx.StudioPrefs.save({ lang: 'vi' });
assert.ok(typeof ctx.StudioPrefs.t().glossaryTitle === 'string' && ctx.StudioPrefs.t().glossaryTitle.includes('Từ điển'), 'StudioPrefs Vietnamese dictionary missing');

// Verify page-specific WebGL2, AlphaFold fold bundles, and StudioPrefs hooks
for (const page of ['structure.html', 'linked.html', 'tomography.html', 'transport.html', 'audit.html']) {
  const html = fs.readFileSync(path.join(studioDir, page), 'utf8');
  for (const acc of ctx.foldIds) {
    assert.ok(html.includes(`folds/${acc}.js`), `${page}: missing script tag for folds/${acc}.js`);
  }
}
for (const page of ['structure.html', 'molecular.html', 'linked.html', 'simulation.html', 'index.html', 'expression.html']) {
  const html = fs.readFileSync(path.join(studioDir, page), 'utf8');
  assert.ok(html.includes('mol3d-webgl.js'), `${page}: missing WebGL2 engine script mol3d-webgl.js`);
}
for (const page of ['structure.html', 'molecular.html', 'linked.html', 'simulation.html', 'atlas.html', 'dna.html', 'index.html', 'expression.html', 'condensates.html', 'atomistic.html']) {
  const html = fs.readFileSync(path.join(studioDir, page), 'utf8');
  assert.ok(html.includes('studio-prefs.js'), `${page}: missing global StudioPrefs integration`);
}
assert.ok(fs.readFileSync(path.join(studioDir, 'molecular.html'), 'utf8').includes('folds/P00359.js'), 'molecular.html must bundle GAPDH P00359 fold');
assert.ok(fs.readFileSync(path.join(studioDir, 'expression.html'), 'utf8').includes('expression-engine.js'), 'expression.html must include expression-engine.js');
assert.ok(fs.existsSync(path.join(studioDir, 'training.html')) && fs.readFileSync(path.join(studioDir, 'training.html'), 'utf8').includes('ai-training-data.js'), 'training.html must include ai-training-data.js');

// Verify shared StudioUI + Unicorn Declarative PRD SDK + compiled scientific-verifiers & multiscale-verifiers specs
for (const page of ['structure.html', 'kinetics.html', 'simulation.html', 'tomography.html', 'llps.html', 'transport.html', 'audit.html', 'condensates.html', 'atomistic.html', 'cellgemma.html', 'methods.html']) {
  assert.ok(fs.readFileSync(path.join(studioDir, page), 'utf8').includes('studio-ui.js'), `${page}: missing shared studio-ui.js runtime`);
}
const StudioUI = require('./studio-ui.js');
for (const fn of ['byId', 'esc', 'setText', 'fmtNum', 'svgEl', 'bindTooltip', 'downloadBlob', 'downloadSvg', 'palette', 'renderKpis', 'renderChallenge']) {
  assert.equal(typeof StudioUI[fn], 'function', `StudioUI.${fn} must be a function`);
}
const StudioPrdEngine = require('./studio-prd-engine.js');
for (const prdName of ['scientific-verifiers.prd.json', 'multiscale-verifiers.prd.json', 'cellular-switches.prd.json']) {
  const prdJson = JSON.parse(fs.readFileSync(path.join(studioDir, 'prds', prdName), 'utf8'));
  assert.equal(StudioPrdEngine.validatePrd(prdJson).ok, true, `${prdName} failed validation`);
  assert.ok(fs.readFileSync(path.join(studioDir, 'prds', prdName), 'utf8').split(/\r?\n/).length <= 30, `${prdName} must stay <= 30 lines`);
}
const methodsHtml = fs.readFileSync(path.join(studioDir, 'methods.html'), 'utf8');
assert.ok(methodsHtml.includes('scientific-verifiers-prd.js'), 'methods.html must mount scientific-verifiers-prd.js');
assert.ok(methodsHtml.includes('multiscale-verifiers-prd.js'), 'methods.html must mount multiscale-verifiers-prd.js');
assert.ok(methodsHtml.includes('cellular-switches-prd.js'), 'methods.html must mount cellular-switches-prd.js');

// Verify all 24 trains in ai-training-data.js reference real notebooks in ml/
const aiCode = fs.readFileSync(path.join(studioDir, 'ai-training-data.js'), 'utf8').replace('const aiTrainingSuite', 'var aiTrainingSuite');
const aiCtx = vm.createContext({});
vm.runInContext(aiCode, aiCtx);
assert.equal(aiCtx.aiTrainingSuite.trains.length, 24, 'ai-training-data.js must define 24 heavyweight ML/DL/RL trains');
const mlDir = path.join(studioDir, '..', 'ml');
const nbCount = fs.readdirSync(mlDir).filter(f => f.endsWith('.ipynb')).length;
assert.ok(nbCount >= 16, `Expected at least 16 Jupyter notebooks in ml/, found ${nbCount}`);
for (const tr of aiCtx.aiTrainingSuite.trains) {
  assert.ok(fs.existsSync(path.join(mlDir, tr.notebook)), `${tr.id}: missing referenced notebook ml/${tr.notebook}`);
  assert.ok(fs.existsSync(path.join(studioDir, tr.targetLab)), `${tr.id}: missing target lab studio/${tr.targetLab}`);
}

console.log(
  `Verified ${htmlFiles.length} Studio HTML pages, ${jsFiles.length} JS scripts, ` +
  `ExpressionEngine + WebGL2 + StudioPrefs EN/VI modules, 10 KEGG + AlphaFold DB v6 gene folds, and 8 experimental PDB complexes.`
);
