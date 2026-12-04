'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const studioDir = __dirname;
const engine = require('./atomistic-engine.js');

const ctx = vm.createContext({ window: {}, globalThis: {} });
vm.runInContext(fs.readFileSync(path.join(studioDir, 'atomistic-catalog.js'), 'utf8'), ctx);
const cat = ctx.ATOMISTIC_CATALOG;

assert.ok(cat && Array.isArray(cat.entries) && cat.entries.length >= 140, 'Expected >=140 Eipgen catalog entries');
assert.ok(cat.benchmark.neighbor_list_scaling.some(r => r.speedup_vs_naive >= 30), 'Expected >=30x neighbor list speedup recorded');
assert.ok(cat.benchmark.verlet_cache_25step.speedup >= 5, 'Expected >=5x Verlet cache speedup recorded');

const env = engine.evaluateCutoffAndDescriptors(2.87, 4.8);
assert.equal(env.atoms.length, 6);
assert.ok(env.edges >= 12);
assert.ok(env.emlePolKcal < -0.02 && env.emlePolKcal > -5.0, `Expected negative physical EMLE induction energy, got ${env.emlePolKcal}`);
assert.ok(env.maceNu3Gap > 0.3 && env.twoBodyGap === 0.0);

console.log(`Verified AtomisticEngine & ${cat.entries.length} reorganized Eipgen Atomistic-ML catalog models.`);
