// identity.test.mjs — THE HARNESS, HELD BY REPRODUCTION. src/assays.mjs and src/run.mjs are not mutation-gated: they
// build a tank, call the gated kernels and hand what happened to the gated measures. They are held another way: a
// sealed run, made again here from nothing but its seed, must come out identical to the run on file, number for
// number and digest for digest. Before the sealed run exists there is nothing to reproduce, and the test says so.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { one, assemble, SEALED, KINDS, SINGLES } from '../src/run.mjs';
import { judge } from '../kernel/verdict.mjs';

const on = (f) => existsSync(new URL('../' + f, import.meta.url)), read = (f) => JSON.parse(readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const strip = (r) => { const { seconds, seal, v, ...rest } = r; return rest; };

test('a sealed run made again from its seed is the run on file: every number, every digest', { skip: on('data/runs/law-9101.json') ? false : 'the sealed run is not on file yet' }, () => {
  for (const [kind, seed] of [['law', 9101], ['disc', 9102], ['genomes', SEALED.genomeFiles]]) {
    const was = read(`data/runs/${kind}-${seed}.json`), again = one(kind, seed);
    assert.deepEqual(JSON.parse(JSON.stringify(strip(again))), strip(was), `${kind} ${seed}`);
  }
});

test('the record on file is exactly what the runs on file assemble to, and its rulings are the kernel\'s', { skip: on('data/run.json') ? false : 'the sealed record is not on file yet' }, () => {
  const rec = read('data/run.json'), runs = [...KINDS.flatMap((k) => SEALED.seeds.map((s) => `data/runs/${k}-${s}.json`)), ...SINGLES.map(([k, n]) => `data/runs/${k}-${n}.json`)].filter(on).map(read);
  const adapters = on('data/adapters.json') ? read('data/adapters.json') : null, again = assemble(runs, SEALED.seeds, { adapters });
  assert.deepEqual(JSON.parse(JSON.stringify(again.table)), rec.table); assert.deepEqual(JSON.parse(JSON.stringify(again.rulings)), rec.rulings); assert.deepEqual(again.missing, rec.missing);
  assert.deepEqual(JSON.parse(JSON.stringify(judge(rec.table))), rec.rulings);
  assert.equal(new Set(runs.map((r) => r.seal)).size, 1, 'every run on file was made under one seal'); assert.equal(rec.seal, runs[0].seal);
});

test('the sealed seeds are eight, fresh, and nowhere among the development seeds', async () => {
  const { DEV_SEEDS } = await import('../src/run.mjs');
  assert.deepEqual(SEALED.seeds, [9101, 9102, 9103, 9104, 9105, 9106, 9107, 9108]); assert.equal(SEALED.seeds.some((s) => DEV_SEEDS.includes(s)), false);
  assert.equal(KINDS.length, 13); assert.deepEqual(SINGLES.map((x) => x[0]), ['genomes', 'chain', 'trace']);
});
