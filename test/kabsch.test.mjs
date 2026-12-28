// kabsch.test.mjs — how far one chain is from another, after the best turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { centred, largest, rmsd } from '../kernel/kabsch.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';

const chain = (n, key) => { const p = [[0, 0, 0]]; for (let i = 1; i !== n; i++) { const l = p[i - 1]; p.push([l[0] + uni(key, i, 0, 1) * 4 - 2, l[1] + uni(key, i, 1, 1) * 4 - 2, l[2] + uni(key, i, 2, 1) * 4 - 2]); } return p; };
// a turn by a quaternion (w, x, y, z), and a shift
const turn = (pts, q, shift) => { const [w, x, y, z] = q, n = Math.hypot(w, x, y, z), a = w / n, b = x / n, c = y / n, d = z / n; return pts.map(([px, py, pz]) => [(a * a + b * b - c * c - d * d) * px + 2 * (b * c - a * d) * py + 2 * (b * d + a * c) * pz + shift[0], 2 * (b * c + a * d) * px + (a * a - b * b + c * c - d * d) * py + 2 * (c * d - a * b) * pz + shift[1], 2 * (b * d - a * c) * px + 2 * (c * d + a * b) * py + (a * a - b * b - c * c + d * d) * pz + shift[2]]); };

test('centred: the mean becomes the origin, and what is not a point is left out', () => {
  assert.deepEqual(centred([[1, 2, 3], [3, 4, 5]]), [[-1, -1, -1], [1, 1, 1]]);
  assert.deepEqual(centred([[1, 2, 3], 'x', [1, 2], [1, NaN, 3], null, [3, 4, 5]]), [[-1, -1, -1], [1, 1, 1]]);
  assert.deepEqual(centred([[5, 5, 5]]), [[0, 0, 0]]); assert.deepEqual(centred([]), []); assert.deepEqual(centred(null), []);
});

test('the largest eigenvalue of a symmetric 4 x 4', () => {
  assert.ok(Math.abs(largest([4, 0, 0, 0, 0, 3, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1]) - 4) < 1e-12);
  assert.ok(Math.abs(largest([1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 9]) - 9) < 1e-12);
  assert.ok(Math.abs(largest([2, 1, 0, 0, 1, 2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]) - 3) < 1e-10);
  assert.ok(Math.abs(largest([0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0, 0]) - 5) < 1e-10);
  assert.ok(Math.abs(largest([-1, 0, 0, 0, 0, -2, 0, 0, 0, 0, -3, 0, 0, 0, 0, -4]) + 1) < 1e-12);
  const m = [4, 1, 2, 0.5, 1, 3, 0, 1, 2, 0, 5, 2, 0.5, 1, 2, 1], l = largest(m);
  // it is an eigenvalue: det(m - l) is nought, checked by the characteristic sum over a power iteration
  let v = [1, 1, 1, 1]; for (let t = 0; t !== 400; t++) { const w = [0, 1, 2, 3].map((i) => m[i * 4] * v[0] + m[i * 4 + 1] * v[1] + m[i * 4 + 2] * v[2] + m[i * 4 + 3] * v[3]), n = Math.hypot(...w); v = w.map((x) => x / n); }
  const mv = [0, 1, 2, 3].map((i) => m[i * 4] * v[0] + m[i * 4 + 1] * v[1] + m[i * 4 + 2] * v[2] + m[i * 4 + 3] * v[3]);
  assert.ok(Math.abs(mv[0] / v[0] - l) < 1e-8, `${mv[0] / v[0]} against ${l}`);
  for (const bad of [null, [], [1, 2, 3], new Array(16).fill(NaN), new Array(15).fill(1), 'x']) assert.ok(Number.isNaN(largest(bad)));
});

test('a chain turned and moved is the same chain; a stretched one is not; a mirror image is not', () => {
  for (const [n, key] of [[5, 1], [20, 2], [76, 3]]) {
    const p = chain(n, key);
    assert.ok(rmsd(p, p) < 1e-6);
    for (const q of [[1, 0, 0, 0], [0, 1, 0, 0], [1, 1, 0, 0], [0.3, -0.8, 0.4, 0.2], [1, 2, 3, 4]]) assert.ok(rmsd(p, turn(p, q, [7, -3, 11])) < 1e-6, `n ${n} turn ${q}`);
    const mirror = p.map(([x, y, z]) => [-x, y, z]);
    assert.ok(rmsd(p, mirror) > 0.3, 'a reflection is another chain');
    assert.ok(Math.abs(rmsd(p, mirror) - rmsd(mirror, p)) < 1e-9);
  }
  // a known distance: two points 2 apart against two points 4 apart, centred and aligned, are 1 off each
  assert.ok(Math.abs(rmsd([[0, 0, 0], [2, 0, 0]], [[0, 0, 0], [4, 0, 0]]) - 1) < 1e-9);
  assert.ok(Math.abs(rmsd([[0, 0, 0], [2, 0, 0]], [[0, 0, 0], [0, 4, 0]]) - 1) < 1e-9);
  assert.ok(Math.abs(rmsd([[0, 0, 0], [3, 0, 0], [0, 4, 0]], [[0, 0, 0], [3, 0, 0], [0, 4, 0]].map(([x, y, z]) => [x + 1, y, z + 2])) - 0) < 1e-7);
  assert.equal(rmsd([[1, 1, 1]], [[9, 9, 9]]), 0);
});

test('chains of different lengths, or with a point that is not one, have no distance', () => {
  const p = chain(6, 4);
  for (const bad of [[p, p.slice(1)], [p.slice(1), p], [[], []], [null, p], [p, null], [p, 'x'], [[...p.slice(0, 5), 'x'], p], [p, [...p.slice(0, 5), [1, NaN, 2]]]]) assert.ok(Number.isNaN(rmsd(bad[0], bad[1])));
});
