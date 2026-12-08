'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const studioDir = __dirname;
const dataPath = path.join(studioDir, 'llps-grammar-data.js');
if (fs.existsSync(dataPath)) {
  globalThis.LLPS_GRAMMAR_DATA = require(dataPath);
}

const E = require('./llps-grammar-engine.js');
const MM = require('./llps-multimodel-engine.js');
const MT = require('./llps-mechanism-theater.js');
const CG = require('./cellgemma-engine.js');

// 1. Multi-model & CellGemma perturbation coupling parity checks
{
  const couplingKeys = Object.keys(MM.CELLGEMMA_LLPS_COUPLINGS);
  assert.ok(couplingKeys.length >= 20, `Expected >= 20 CellGemma couplings, got ${couplingKeys.length}`);
  for (const p of CG.PERTURBATIONS) {
    assert.ok(MM.CELLGEMMA_LLPS_COUPLINGS[p.id], `Missing CellGemma->LLPS coupling for ${p.id}`);
  }

  const fus = E.getConstructById('FUS_G156E').sequence;
  const npm1 = E.getConstructById('NPM1_WT').sequence;
  const ensBase = MM.evaluateSixModelEnsemble(fus, { rawSeqB: npm1, atpMM: 4.0, mutationTag: 'G156E', cellgemmaId: 'baseline_untreated' });
  const ens104 = MM.evaluateSixModelEnsemble(fus, { rawSeqB: npm1, atpMM: 4.0, mutationTag: 'G156E', cellgemmaId: 'hsp104_a503v_disagg' });
  const ensRos = MM.evaluateSixModelEnsemble(fus, { rawSeqB: npm1, atpMM: 4.0, mutationTag: 'G156E', cellgemmaId: 'hocl_oxidative_stress' });

  assert.equal(ens104.models.proteostasis_aging.force_pN, 32.0);
  assert.ok(ens104.models.proteostasis_aging.F48 < ensBase.models.proteostasis_aging.F48);
  assert.ok(ensRos.consensus.effective_atp_mM < ensBase.consensus.effective_atp_mM);
  assert.ok(ensRos.consensus.effective_ros_load >= 0.7);
  assert.equal(ensBase.contact_map.grid_n, 32);
  assert.equal(ensBase.radial_profiles.r_norm.length, 48);
  assert.ok(ensBase.chain_mechanics.segments.length >= 6);

  // Continuous state progression across tau in [0, 1]
  const st0 = MM.simulateContinuousLlpsState(ensBase, 0.05, 28);
  const st1 = MM.simulateContinuousLlpsState(ensBase, 0.92, 28);
  assert.equal(st0.stage, 1);
  assert.equal(st1.stage, 5);
  assert.ok(st1.droplet_radius_um > st0.droplet_radius_um);
  assert.ok(st1.p_bond_t > st0.p_bond_t);
  assert.ok(Math.abs((st1.L_tau + st1.G_tau + st1.F_tau) - 1.0) < 1e-3);
}

// 2. Full synchronized 4-pane DOM + theater interactive harness in Node VM
{
  const html = fs.readFileSync(path.join(studioDir, 'llps-grammar.html'), 'utf8');
  const elementsById = new Map();
  const makeEl = (tag) => {
    const el = {
      tagName: String(tag).toUpperCase(),
      attributes: {},
      style: {},
      dataset: {},
      className: '',
      classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c, v) { if (v === undefined ? !this._s.has(c) : v) this._s.add(c); else this._s.delete(c); }, contains(c) { return this._s.has(c); } },
      children: [],
      options: [],
      hidden: false,
      value: '',
      _text: '',
      _html: '',
      _listeners: new Map(),
      _draws: 0,
      _drawColors: new Set(),
      _texts: [],
      width: 540,
      height: 300,
      setAttribute(k, v) { this.attributes[k] = String(v); if (k === 'id') elementsById.set(String(v), this); if (k === 'hidden') this.hidden = true; },
      getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; },
      appendChild(c) { this.children.push(c); if (c.tagName === 'OPTION') this.options.push(c); if (c.tagName === 'OPTGROUP') this.options.push(...c.children); return c; },
      append(...nodes) { nodes.forEach(n => { if (typeof n === 'object' && n) this.appendChild(n); }); },
      replaceChildren(...nodes) { this.children = []; this.options = []; this.append(...nodes); },
      querySelectorAll() { return []; },
      addEventListener(type, fn) { if (!this._listeners.has(type)) this._listeners.set(type, []); this._listeners.get(type).push(fn); },
      dispatchEvent(evt) { for (const fn of this._listeners.get(evt.type) || []) fn(evt); },
      click() { this.dispatchEvent({ type: 'click', target: this }); },
      getBoundingClientRect() { return { left: 0, top: 0, width: 320, height: 300 }; },
      get textContent() { return this._text || this._html.replace(/<[^>]+>/g, ''); },
      set textContent(v) { this._text = String(v); },
      get innerHTML() { return this._html || this.children.map(c => c._html || c.textContent || '').join(''); },
      set innerHTML(v) { this._html = String(v); },
      getContext() {
        let curFill = '#000', curStroke = '#000';
        return {
          clearRect() {},
          fillRect() { el._draws++; if (typeof curFill === 'string') el._drawColors.add(curFill); },
          strokeRect() { el._draws++; },
          beginPath() {}, arc() {},
          fill() { el._draws++; if (typeof curFill === 'string') el._drawColors.add(curFill); },
          stroke() { el._draws++; if (typeof curStroke === 'string') el._drawColors.add(curStroke); },
          moveTo() {}, lineTo() {}, fillText(s) { el._texts.push(String(s)); }, save() {}, restore() {}, setLineDash() {},
          measureText: s => ({ width: String(s || '').length * 6.5 }),
          createRadialGradient() { return { addColorStop() {} }; },
          set fillStyle(v) { curFill = v; }, set strokeStyle(v) { curStroke = v; },
          set lineWidth(_) {}, set globalAlpha(_) {}, set font(_) {}, set textAlign(_) {}, set textBaseline(_) {},
        };
      },
    };
    return el;
  };

  const mechTabs = [];
  const leftTabs = [];
  const chemModBtns = [];
  for (const m of html.matchAll(/<([a-z0-9]+)\b([^>]*)>/gi)) {
    const el = makeEl(m[1]);
    const idm = m[2].match(/\bid="([^"]+)"/);
    if (idm) el.setAttribute('id', idm[1]);
    if (/\bhidden\b/.test(m[2])) el.hidden = true;
    const vm2 = m[2].match(/\bvalue="([^"]*)"/);
    if (vm2) el.value = vm2[1];
    const wm = m[2].match(/\bwidth="(\d+)"/);
    const hm = m[2].match(/\bheight="(\d+)"/);
    if (wm) el.width = Number(wm[1]);
    if (hm) el.height = Number(hm[1]);
    const tm = m[2].match(/\bdata-([a-z-]+)="([^"]+)"/g) || [];
    for (const pair of tm) {
      const pm = pair.match(/^data-([a-z-]+)="([^"]+)"$/);
      if (pm) {
        const camel = pm[1].replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        el.dataset[camel] = pm[2];
        el.setAttribute('data-' + pm[1], pm[2]);
      }
    }
    if (el.dataset.mechStep) mechTabs.push(el);
    if (el.dataset.ltab) leftTabs.push(el);
    if (el.dataset.chemMod) chemModBtns.push(el);
  }

  const ctx = {
    console,
    Math, Number, String, Array, Object, Set, Map, JSON, RegExp, URLSearchParams,
    setTimeout, clearTimeout, setInterval, clearInterval,
    AbortController: class { abort() {} },
    fetch: async () => { throw new Error('offline'); },
    localStorage: { _m: new Map(), getItem(k) { return this._m.get(k) || null; }, setItem(k, v) { this._m.set(k, String(v)); } },
    document: {
      readyState: 'complete',
      body: makeEl('body'),
      createElement: t => makeEl(t),
      createElementNS: (_n, t) => makeEl(t),
      createDocumentFragment: () => ({ appendChild() {} }),
      getElementById: id => elementsById.get(id) || null,
      querySelectorAll: sel => (
        sel === '[data-mech-step]' ? mechTabs
        : (sel === '[data-ltab]' ? leftTabs
        : (sel === '[data-chem-mod]' ? chemModBtns : []))
      ),
      querySelector: () => null,
      addEventListener() {},
    },
    window: null,
    globalThis: null,
    LLPS_GRAMMAR_DATA: globalThis.LLPS_GRAMMAR_DATA,
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['evidence-records.js', 'studio-ui.js', 'llps-grammar-engine.js', 'llps-multimodel-engine.js', 'cellgemma-engine.js', 'llps-mechanism-theater.js', 'llps-grammar-workbench.js']) {
    vm.runInContext(fs.readFileSync(path.join(studioDir, f), 'utf8'), ctx);
  }

  for (const cid of ['mechanism-canvas', 'mech-field-canvas', 'mech-contact-canvas', 'mech-profile-canvas', 'layering-canvas']) {
    const c = elementsById.get(cid);
    assert.ok(c && c._draws > 0, `Expected canvas #${cid} to draw synchronously on boot`);
    assert.ok(c._drawColors.size >= 3, `Expected canvas #${cid} to render >= 3 colors`);
  }
  assert.ok(elementsById.get('multimodel-ensemble-grid').innerHTML.includes('M1') && elementsById.get('multimodel-ensemble-grid').innerHTML.includes('M6'), 'Missing 6-model ensemble cards');
  assert.ok(elementsById.get('aa-segment-body').children.length >= 4, 'Expected >= 4 AA segment breakdown rows');
  assert.ok(elementsById.get('cellgemma-coupling-select').options.length >= 20, 'Expected >= 20 CellGemma couplings in selector');

  // Interactive scrubber tau 0.10 -> 0.90 updates Stage tab & readout
  const tauSlider = elementsById.get('mech-tau-slider');
  tauSlider.value = '900';
  tauSlider.dispatchEvent({ type: 'input', target: tauSlider });
  assert.equal(mechTabs[4].getAttribute('aria-selected'), 'true', 'Scrubbing tau=0.90 must activate Stage 5 tab');
  assert.ok(elementsById.get('mech-tau-out').textContent.includes('0.90'), 'Tau output label must reflect 0.90');

  // Switch CellGemma pathway to Hsp104 32 pN disaggregase and check M6 readout updates
  const cgSel = elementsById.get('cellgemma-coupling-select');
  cgSel.value = 'hsp104_a503v_disagg';
  cgSel.dispatchEvent({ type: 'change', target: cgSel });
  assert.ok(elementsById.get('multimodel-ensemble-grid').innerHTML.includes('32 pN'), 'Hsp104 CellGemma coupling must update M6 force_pN to 32 pN');

  // Interactive click on Pane 3 contact matrix updates #mech-hover-readout
  const contactCvs = elementsById.get('mech-contact-canvas');
  contactCvs.dispatchEvent({ type: 'click', clientX: 85, clientY: 120 });
  assert.ok(elementsById.get('mech-hover-readout').textContent.includes('Contact Matrix'), 'Contact map click must inspect residue block E_ij');

  // Interactive FRAP Laser Pulse button test
  const frapBtn = elementsById.get('mech-frap-btn');
  if (frapBtn) {
    frapBtn.click();
    assert.equal(frapBtn.getAttribute('aria-pressed'), 'true');
    assert.ok(elementsById.get('mech-hover-readout').textContent.includes('FRAP Bleach Pulse'), 'FRAP pulse must update telemetry readout');
  }

  // Synchronizing proteostasis-select to hsp70_hsp104 updates CellGemma coupling chip (never leaves Steady-state cytoplasm)
  const protSel = elementsById.get('proteostasis-select');
  protSel.value = 'hsp70_hsp104';
  protSel.dispatchEvent({ type: 'change', target: protSel });
  assert.ok(!elementsById.get('mech-cg-chip').textContent.includes('Baseline Homeostatic'), 'Selecting hsp70_hsp104 must sync CellGemma coupling chip');

  // AlphaGenome Atlas external cross-link present
  const linksHtml = elementsById.get('construct-links').children.map(a => a.href || '').join(' ');
  assert.ok(linksHtml.includes('deepmind.google.com/science/alphagenome/atlas'), 'Expected AlphaGenome Atlas link on construct');

  // Verify Pane 2 draws live 1D Scanline inset & Pane 3 prints heterotypic Partner B len_b (294) != Chain A len_a (441)
  assert.ok(elementsById.get('mech-field-canvas')._texts.some(t => t.includes('1D y0=')), 'Pane 2 must render 1D scanline waveform inset');
  assert.ok(elementsById.get('mech-contact-canvas')._texts.some(t => t.includes('Partner B (294 aa)')), 'Pane 3 must render Partner B length len_b=294 on heterotypic X-axis');
  assert.ok(elementsById.get('mech-contact-canvas')._texts.some(t => t.includes('441')), 'Pane 3 must render Chain A length len_a=441 on Y-axis');

  // Switch Left Plot to Free-Energy Funnel G(xi) & 20x20 AA Pair Matrix tabs
  const landscapeTab = leftTabs.find(t => t.dataset.ltab === 'landscape');
  const pairTab = leftTabs.find(t => t.dataset.ltab === 'pairmatrix');
  assert.ok(landscapeTab && pairTab, 'Expected landscape and pairmatrix tabs in DOM');
  landscapeTab.click();
  assert.ok(elementsById.get('left-plot-title').textContent.includes('Free-Energy Funnel'), 'Landscape tab must update plot title');
  assert.ok(elementsById.get('left-svg').children.length >= 12, 'Landscape SVG must render curves and waypoints');
  pairTab.click();
  assert.ok(elementsById.get('left-plot-title').textContent.includes('Pair Interaction Matrix'), 'PairMatrix tab must update plot title');
  assert.ok(elementsById.get('left-svg').children.length >= 440, 'PairMatrix SVG must render 21x21 interaction cells');

  // Chemical Modulator & SMILES Lipinski strip syncs sliders, SMILES box, and CellGemma coupling
  const lipoBtn = chemModBtns.find(b => b.dataset.chemMod === 'lipoamide');
  const hexBtn = chemModBtns.find(b => b.dataset.chemMod === 'hexanediol');
  const rosBtn = chemModBtns.find(b => b.dataset.chemMod === 'arsenite_ros');
  assert.ok(lipoBtn && hexBtn && rosBtn, 'Expected curated chemical modulator preset buttons');
  lipoBtn.click();
  assert.equal(lipoBtn.getAttribute('aria-pressed'), 'true');
  assert.ok(elementsById.get('chem-mod-info').innerHTML.includes('NC(=O)CCCCC1CCSS1'), 'Lipoamide card must display verified SMILES');
  hexBtn.click();
  assert.equal(elementsById.get('env-hex-out').textContent, '5.0 %');
  assert.ok(elementsById.get('chem-mod-info').innerHTML.includes('OCCCCCCCO'), 'Hexanediol card must display verified SMILES');
  rosBtn.click();
  assert.equal(elementsById.get('env-ros-out').textContent, '80 %');

  console.log('All Multi-Model LLPS Engine, 4-Pane Theater, Segment Decomposition & CellGemma Coupling tests PASSED.');
}
