// chamfer.test.mjs — how far a healed body is from the body that was cut, in body lengths, held to a brute-force count.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isMask, squared, bodyLength, chamfer, healDistance } from '../kernel/chamfer.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';

const mask = (G, pts) => { const m = new Uint8Array(G * G * G); for (const [x, y, z] of pts) m[x + G * (y + G * z)] = 1; return m; };
const random = (G, n, key) => mask(G, Array.from({ length: n }, (_, i) => [Math.floor(uni(key, i, 0, 1) * G), Math.floor(uni(key, i, 1, 1) * G), Math.floor(uni(key, i, 2, 1) * G)]));
// the slow, obvious way: for every site, the nearest set site
function brute(m, G) {
  const out = new Float64Array(G * G * G), pts = [];
  for (let i = 0; i !== m.length; i++) if (m[i] === 1) pts.push([i % G, Math.floor(i / G) % G, Math.floor(i / (G * G))]);
  for (let z = 0; z !== G; z++) for (let y = 0; y !== G; y++) for (let x = 0; x !== G; x++) { let best = 1e12; for (const p of pts) { const d = (x - p[0]) ** 2 + (y - p[1]) ** 2 + (z - p[2]) ** 2; if (d < best) best = d; } out[x + G * (y + G * z)] = best; }
  return out;
}

test('the squared distance to the nearest cell is exact, at every site, against the brute-force count', () => {
  for (const [G, n, key] of [[7, 1, 1], [7, 5, 2], [9, 40, 3], [8, 3, 4], [6, 200, 5], [5, 2, 6]]) {
    const m = random(G, n, key);
    assert.deepEqual([...squared(m, G)], [...brute(m, G)], `G ${G} n ${n}`);
  }
  const one = mask(4, [[0, 0, 0]]), d = squared(one, 4);
  assert.equal(d[0], 0); assert.equal(d[1], 1); assert.equal(d[3], 9); assert.equal(d[3 + 4 * (3 + 4 * 3)], 27); assert.equal(d[1 + 4 * (2 + 4 * 3)], 14);
  const far = mask(4, [[3, 3, 3]]); assert.equal(squared(far, 4)[0], 27); assert.equal(squared(far, 4)[3 + 4 * (3 + 4 * 3)], 0);
});

test('an empty body is far from everywhere, and a mask of the wrong size is no answer', () => {
  assert.ok([...squared(new Uint8Array(27), 3)].every((v) => v >= 1e12));
  assert.equal(squared(new Uint8Array(27), 3).length, 27);
  for (const bad of [[null, 3], [new Uint8Array(26), 3], [new Uint8Array(28), 3], [new Uint8Array(27), 0], [new Uint8Array(27), -3], [new Uint8Array(27), 3.5], [new Uint8Array(27), '3'], [new Uint8Array(1), 257], [undefined, 1], [null, 1], [7, 3], [new Uint8Array(0), 0]]) assert.equal(squared(bad[0], bad[1]).length, 0);
  assert.ok([...squared(new Uint8Array(27), 3)].every((v) => v === 1e12));                                 // far is one number, not far-and-a-bit
  assert.equal(squared([0, 1, 0, 0, 0, 0, 0, 0], 2)[0], 1);                                              // a plain array is a mask too
  assert.deepEqual([...squared(Uint8Array.from([1]), 1)], [0]);
  assert.deepEqual([...squared(Uint8Array.from([0]), 1)].map((v) => v >= 1e12), [true]);
});

test('the body length is the longest side of the box the body fits in', () => {
  assert.equal(bodyLength(mask(8, [[1, 1, 1]]), 8), 1);
  assert.equal(bodyLength(mask(8, [[1, 1, 1], [4, 1, 1]]), 8), 4);
  assert.equal(bodyLength(mask(8, [[1, 1, 1], [1, 6, 1]]), 8), 6);
  assert.equal(bodyLength(mask(8, [[1, 1, 0], [1, 1, 7]]), 8), 8);
  assert.equal(bodyLength(mask(8, [[0, 2, 3], [7, 3, 5], [2, 0, 0]]), 8), 8);
  assert.equal(bodyLength(mask(8, [[2, 2, 2], [3, 5, 4]]), 8), 4);
  assert.equal(bodyLength(mask(8, [[7, 7, 7]]), 8), 1); assert.equal(bodyLength(mask(8, [[0, 0, 0]]), 8), 1);
  assert.equal(bodyLength(new Uint8Array(512), 8), 0);
  assert.equal(bodyLength(Uint8Array.from([1]), 1), 1); assert.equal(bodyLength(Uint8Array.from([0]), 1), 0);                      // the smallest tank there is
  assert.equal(bodyLength(mask(8, [[3, 0, 0], [3, 7, 0]]), 8), 8); assert.equal(bodyLength(mask(8, [[3, 2, 0], [3, 2, 7]]), 8), 8); assert.equal(bodyLength(mask(8, [[0, 2, 5], [7, 2, 5]]), 8), 8);   // each axis on its own
  for (const bad of [[null, 8], [undefined, 8], [new Uint8Array(5), 8], [new Uint8Array(512), 0], [new Uint8Array(512), -8], [new Uint8Array(512), 8.5], [new Uint8Array(1), 257], [null, 1], [undefined, 1]]) assert.equal(bodyLength(bad[0], bad[1]), 0);
});

test('chamfer: the mean nearest distance each way, their mean, and the worst single distance', () => {
  const a = mask(8, [[1, 1, 1], [2, 1, 1]]), b = mask(8, [[1, 1, 1], [2, 1, 1], [2, 5, 1]]);
  assert.deepEqual(chamfer(a, a, 8), { ab: 0, ba: 0, mean: 0, worst: 0, na: 2, nb: 2 });
  assert.deepEqual(chamfer(a, b, 8), { ab: 0, ba: 4 / 3, mean: 2 / 3, worst: 4, na: 2, nb: 3 });
  assert.deepEqual(chamfer(b, a, 8), { ab: 4 / 3, ba: 0, mean: 2 / 3, worst: 4, na: 3, nb: 2 });
  const c = mask(8, [[0, 0, 0]]), e = mask(8, [[3, 4, 0]]);
  assert.deepEqual(chamfer(c, e, 8), { ab: 5, ba: 5, mean: 5, worst: 5, na: 1, nb: 1 });
  const f = mask(8, [[0, 0, 0], [7, 0, 0]]), g = mask(8, [[1, 0, 0]]);
  assert.deepEqual(chamfer(f, g, 8), { ab: 3.5, ba: 1, mean: 2.25, worst: 6, na: 2, nb: 1 });
  for (const [x, y] of [[c, new Uint8Array(512)], [new Uint8Array(512), c]]) { const r = chamfer(x, y, 8); assert.ok(Number.isNaN(r.mean) && Number.isNaN(r.ab) && Number.isNaN(r.ba) && Number.isNaN(r.worst)); assert.equal(r.na * r.nb, 0); assert.equal(r.na + r.nb, 1); }
  assert.equal(chamfer(null, null, 8).na, 0);
  for (const [x, y] of [[null, c], [c, null], [c, new Uint8Array(5)], [new Uint8Array(5), c]]) { const r = chamfer(x, y, 8); assert.ok(Number.isNaN(r.mean)); assert.equal(r.na, 0); assert.equal(r.nb, 0); }
});

test('the heal distance is the Chamfer distance over the length of the body before the cut; no body scores the worst', () => {
  const before = mask(8, [[1, 1, 1], [2, 1, 1], [3, 1, 1], [4, 1, 1]]), healed = mask(8, [[1, 1, 1], [2, 1, 1], [3, 1, 1], [3, 2, 1]]);
  assert.equal(healDistance(before, before, 8), 0);
  assert.equal(healDistance(healed, before, 8), ((1 / 4 + 1 / 4) / 2) / 4);
  assert.equal(healDistance(new Uint8Array(512), before, 8), 1);
  assert.equal(healDistance(before, new Uint8Array(512), 8), 1);
  assert.equal(healDistance(null, before, 8), 1); assert.equal(healDistance(before, null, 8), 1); assert.equal(healDistance(before, before, 9), 1);
  const big = random(16, 300, 9), hole = big.slice(); for (let i = 0; i !== hole.length; i++) if (i % 16 >= 9) hole[i] = 0;
  assert.ok(healDistance(hole, big, 16) > 0.02 && healDistance(hole, big, 16) < 0.3);
});

test('isMask: something with exactly one entry a site of the cube', () => {
  assert.equal(isMask(new Uint8Array(27), 3), true); assert.equal(isMask(new Array(8).fill(0), 2), true); assert.equal(isMask(Uint8Array.from([1]), 1), true); assert.equal(isMask('x'.repeat(8), 2), true);
  for (const [m, G] of [[new Uint8Array(26), 3], [new Uint8Array(28), 3], [new Uint8Array(27), 0], [new Uint8Array(0), 0], [new Uint8Array(27), -3], [new Uint8Array(27), 3.5], [new Uint8Array(27), '3'], [null, 3], [undefined, 3], [null, 0], [undefined, 0], [7, 3], [{}, 3], [true, 1]]) assert.equal(isMask(m, G), false, `${m} ${G}`);
});
