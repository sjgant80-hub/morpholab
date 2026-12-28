// genome.test.mjs — the genome is a foldsig, and this is what its folds mean to the tank.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, GENERATIVE, WEIGHTS, ROUND, DIRS, closing, genomeOf, traits, write, read, nameOf } from '../kernel/genome.mjs';
import { validate, witness, hash, canonical, KAPPA as FOLD_KAPPA } from '../vendor/foldsig/foldsig.mjs';
import { bytesOf, digest, sample, scramble } from '../kernel/seed.mjs';
import { PHI } from '../kernel/phi.mjs';

test('the tables: six ways to lay 2, 4, 8 on three axes, all of one volume; 26 directions', () => {
  assert.equal(LEVELS, 8); assert.equal(GENERATIVE, 10);
  assert.deepEqual(WEIGHTS, [[2, 4, 8], [2, 8, 4], [4, 2, 8], [4, 8, 2], [8, 2, 4], [8, 4, 2]]);
  assert.ok(WEIGHTS.every((w) => w[0] * w[1] * w[2] === 64)); assert.deepEqual(ROUND, [4, 4, 4]);
  assert.equal(DIRS.length, 26); assert.equal(new Set(DIRS.map(String)).size, 26);
  assert.ok(DIRS.every((d) => d.every((v) => v === -1 || v === 0 || v === 1) && d.some((v) => v !== 0)));
  assert.deepEqual(DIRS[0], [-1, -1, -1]); assert.deepEqual(DIRS[12], [-1, 0, 0]); assert.deepEqual(DIRS[13], [1, 0, 0]); assert.deepEqual(DIRS[25], [1, 1, 1]);
});

test('closing: the least whole depth that is at least phi times the generative depth', () => {
  assert.deepEqual([1, 2, 3, 5, 8, 13, 20, 30].map(closing), [2, 4, 5, 9, 13, 22, 33, 49]);
  for (let g = 1; g !== 400; g++) { const m = closing(g); assert.ok(m >= PHI * g && m - 1 < PHI * g, 'forge ' + g); assert.equal(witness({ seed: 'fold-0', folds: [{ axis: 2, angleK: 0, depth: g }, { axis: 17, angleK: 0, depth: m }] }).stable, true); assert.equal(witness({ seed: 'fold-0', folds: [{ axis: 2, angleK: 0, depth: g }, { axis: 17, angleK: 0, depth: m - 1 }] }).stable, false); }
  for (const bad of [0, -3, 1.5, 1e6, '4', null, NaN]) assert.equal(closing(bad), 0);
  assert.equal(closing(999999), Math.ceil(PHI * 999999));
  // held to the whole-number test itself, the long way: the least m with (2m - g)^2 >= 5 g^2
  for (const g of [1, 2, 3, 17, 89, 305, 1000, 4181, 99999, 832040, 999999]) { let m = g; while (BigInt(2 * m - g) ** 2n < 5n * BigInt(g) ** 2n) m++; assert.equal(closing(g), m, 'forge ' + g); }
  assert.ok(Math.abs(FOLD_KAPPA - 1 / PHI) < 1e-15);
});

test('a file\'s genome: ten generative folds from its hash and two resolver folds that close it', () => {
  const sig = genomeOf(bytesOf('morpholab')), d = digest('morpholab');
  assert.equal(sig.seed, 'fold-0'); assert.deepEqual(sig.spine, [2, 3, 5, 7, 11, 13, 17]); assert.equal(sig.folds.length, 12);
  for (let i = 0; i !== 10; i++) assert.deepEqual(sig.folds[i], { axis: [2, 3, 5, 7, 11, 13][d[3 * i] % 6], angleK: d[3 * i + 1] - 128, depth: 1 + (d[3 * i + 2] % 5) });
  const forge = sig.folds.slice(0, 10).reduce((s, f) => s + f.depth, 0), m = closing(forge);
  assert.deepEqual(sig.folds[10], { axis: 17, angleK: d[30] - 128, depth: m - (m >> 1) });
  assert.deepEqual(sig.folds[11], { axis: 17, angleK: d[31] - 128, depth: m >> 1 });
  const v = validate(sig);
  assert.equal(v.valid, true); assert.equal(v.witness.forge, forge + m); assert.equal(v.witness.resolve, m);
  assert.equal(write(sig), '{"seed":"fold-0","spine":[2,3,5,7,11,13,17],"folds":[{"axis":13,"angleK":30,"depth":4},{"axis":2,"angleK":83,"depth":5},{"axis":11,"angleK":12,"depth":3},{"axis":11,"angleK":94,"depth":5},{"axis":3,"angleK":43,"depth":1},{"axis":2,"angleK":3,"depth":1},{"axis":3,"angleK":-25,"depth":2},{"axis":13,"angleK":-13,"depth":1},{"axis":5,"angleK":-18,"depth":1},{"axis":11,"angleK":36,"depth":3},{"axis":17,"angleK":24,"depth":22},{"axis":17,"angleK":-17,"depth":21}]}');
  assert.equal(nameOf(sig), '4589bd77a6b786b41fff925ce6e04e72'); assert.equal(nameOf(sig), hash(sig));
  assert.ok(write(sig).length < 520);
  assert.equal(validate(genomeOf(null)).valid, true);
});

test('every genome closes and round-trips, every file gets its own, and a shuffled file gets another', () => {
  const names = new Set();
  for (let i = 0; i !== 300; i++) {
    const sig = genomeOf(sample(i).bytes), text = write(sig), back = read(text);
    assert.equal(validate(sig).valid, true); assert.equal(back.ok, true); assert.equal(write(back.sig), text); assert.equal(nameOf(back.sig), nameOf(sig));
    names.add(nameOf(sig));
  }
  assert.equal(names.size, 300);
  assert.notEqual(nameOf(genomeOf(scramble(sample(3).bytes, 3))), nameOf(genomeOf(sample(3).bytes)));
});

test('traits: the shapes, the pulls, the lean and the dice key, read off the folds', () => {
  const t = traits(genomeOf(bytesOf('morpholab')));
  assert.equal(t.valid, true); assert.equal(t.name, '4589bd77a6b786b41fff925ce6e04e72'); assert.equal(t.key, 0x4589bd77);
  assert.deepEqual(t.shapes, [[8, 4, 2], [2, 4, 8], [8, 2, 4], [8, 2, 4], [4, 4, 4], [4, 4, 4], [4, 4, 4], [4, 4, 4]]);
  assert.deepEqual(t.pulls.map((p) => p.gain), [3, 4, 2, 4, 0, 0, 0, 0]);
  assert.deepEqual([t.pulls[0].x, t.pulls[0].y, t.pulls[0].z], DIRS[30 % 26]);
  assert.deepEqual([t.pulls[6].x, t.pulls[6].y, t.pulls[6].z], DIRS[1]);             // angleK −25 is direction 1, counted round
  assert.deepEqual(t.lean, { x: DIRS[8][0], y: DIRS[8][1], z: DIRS[8][2], gain: 0 });  // the ninth fold: angleK −18, depth 1
  const sig = { seed: 'fold-0', folds: [{ axis: 2, angleK: 0, depth: 3 }, { axis: 3, angleK: 13, depth: 2 }, { axis: 17, angleK: 0, depth: 9 }] }, s = traits(sig);
  assert.equal(s.valid, true); assert.deepEqual(s.shapes[0], [2, 4, 8]); assert.deepEqual(s.shapes[1], [4, 4, 4]); assert.deepEqual(s.shapes[2], [4, 4, 4]);
  assert.deepEqual(s.pulls[0], { x: -1, y: -1, z: -1, gain: 2 }); assert.deepEqual(s.pulls[1], { x: 1, y: 0, z: 0, gain: 0 }); assert.deepEqual(s.pulls[2], { x: 0, y: 0, z: 0, gain: 0 });
  assert.deepEqual(s.lean, { x: 0, y: 0, z: 0, gain: 0 }); assert.equal(s.key, parseInt(hash(sig).slice(0, 8), 16) | 0);
  // a resolver fold in the middle is skipped when the levels are counted
  const mixed = traits({ seed: 'fold-0', folds: [{ axis: 17, angleK: 0, depth: 20 }, { axis: 5, angleK: 1, depth: 5 }] });
  assert.deepEqual(mixed.shapes[0], [4, 2, 8]); assert.deepEqual(mixed.pulls[0], { x: 0, y: -1, z: -1, gain: 4 });
  // depth 3 is drawn out and pulls by 2; depth 2 is round and does not pull
  for (const [axis, w] of [[2, [2, 4, 8]], [3, [2, 8, 4]], [5, [4, 2, 8]], [7, [4, 8, 2]], [11, [8, 2, 4]], [13, [8, 4, 2]]]) assert.deepEqual(traits({ seed: 'fold-0', folds: [{ axis, angleK: 0, depth: 4 }, { axis: 17, angleK: 0, depth: 7 }] }).shapes[0], w);
  const nine = { seed: 'fold-0', folds: [...Array.from({ length: 8 }, () => ({ axis: 2, angleK: 0, depth: 1 })), { axis: 3, angleK: 25, depth: 5 }, { axis: 17, angleK: 0, depth: 40 }] };
  assert.deepEqual(traits(nine).lean, { x: 1, y: 1, z: 1, gain: 4 });
});

test('a foldsig that is not valid gives the plain body, and nothing throws', () => {
  const plain = traits(null);
  assert.equal(plain.valid, false); assert.equal(plain.name, null); assert.equal(plain.key, 0); assert.equal(plain.shapes.length, 8); assert.equal(plain.pulls.length, 8);
  assert.ok(plain.shapes.every((w) => String(w) === '4,4,4') && plain.pulls.every((p) => p.gain === 0)); assert.deepEqual(plain.lean, { x: 0, y: 0, z: 0, gain: 0 });
  for (const bad of [undefined, 'x', 3, {}, { seed: 'fold-0' }, { seed: 'fold-1', folds: [] }, { seed: 'fold-0', folds: [{ axis: 4, angleK: 0, depth: 1 }] }, { seed: 'fold-0', folds: [{ axis: 2, angleK: 0, depth: 5 }] }, { seed: 'fold-0', folds: [{ axis: 2, angleK: 0.5, depth: 1 }, { axis: 17, angleK: 0, depth: 9 }] }]) assert.equal(traits(bad).valid, false);
  assert.equal(traits({ seed: 'fold-0', folds: [] }).valid, true);                    // the empty recipe closes
});

test('read: a genome file is taken back only when it is a foldsig, canonical, and closed', () => {
  const text = write(genomeOf(bytesOf('morpholab')));
  assert.deepEqual(Object.keys(read(text)), ['ok', 'sig', 'why']); assert.equal(read(text).ok, true); assert.equal(read(text).why, '');
  assert.match(read('nope').why, /does not parse/); assert.equal(read('nope').sig, null); assert.equal(read('nope').ok, false);
  assert.match(read(null).why, /does not parse/); assert.match(read(42).why, /does not parse/);
  assert.match(read('{"folds":[{"axis":4,"angleK":0,"depth":1}]}').why, /off the spine/);
  assert.match(read('{"folds":[{"axis":2,"angleK":0,"depth":0}]}').why, /depth below one/);
  assert.match(read(text + ' ').why, /canonical form/); assert.match(read(text.replace('"depth":', '"depth": ')).why, /canonical form/);
  const open = canonical({ seed: 'fold-0', folds: [{ axis: 2, angleK: 0, depth: 5 }, { axis: 17, angleK: 0, depth: 8 }] });
  assert.equal(read(open).ok, false); assert.equal(read(open).why, 'this recipe does not close: it resolves 8 of 13');
  assert.equal(read(canonical({ seed: 'fold-0', folds: [{ axis: 2, angleK: 0, depth: 5 }, { axis: 17, angleK: 0, depth: 9 }] })).ok, true);
});
