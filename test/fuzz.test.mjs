// fuzz.test.mjs — A PURE KERNEL NEVER THROWS ON GARBAGE. Every function every kernel exports is called with good
// arguments, and then again with each argument in turn replaced by each of witness's hostile values (null, NaN, a
// BigInt, a circular object, an object whose getters throw, a huge array ...), and once with every argument hostile.
// None may throw. The table below must name every exported function: one that is missing fails the suite.
// (The method is konomi-colony's test/fuzz.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { hostileInputs } from '../vendor/witness/witness.mjs';
import { GOOD } from './_fuzz-table.mjs';

const kernels = readdirSync('kernel').filter((f) => f.endsWith('.mjs')).sort().map((f) => f.replace('.mjs', ''));

test('the table names every kernel, and every function each one exports', async () => {
  assert.deepEqual(Object.keys(GOOD).sort(), kernels);
  for (const k of kernels) {
    const mod = await import(`../kernel/${k}.mjs`), fns = Object.keys(mod).filter((n) => typeof mod[n] === 'function').sort();
    assert.deepEqual(Object.keys(GOOD[k]).sort(), fns, k);
  }
});

for (const k of kernels) test(`${k}: no exported function throws, whatever it is handed`, async () => {
  const mod = await import(`../kernel/${k}.mjs`), hostile = hostileInputs();
  for (const [name, good] of Object.entries(GOOD[k])) {
    const fn = mod[name];
    assert.doesNotThrow(() => fn(...good()), `${k}.${name} with good arguments`);
    const n = good().length;
    for (const [label, value] of hostile) {
      for (let at = 0; at !== n; at++) { const args = good(); args[at] = value; assert.doesNotThrow(() => fn(...args), `${k}.${name}: argument ${at} is ${label}`); }
      assert.doesNotThrow(() => fn(...Array.from({ length: n }, () => value)), `${k}.${name}: every argument is ${label}`);
    }
    assert.doesNotThrow(() => fn(), `${k}.${name} with no arguments`);
  }
});
