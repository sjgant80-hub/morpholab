// shape.test.mjs — is it the same form: two bodies as two points, compared by the estate's cosine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHELLS, BINS, MOST, signature, sameForm, commonForm } from '../kernel/shape.mjs';
import { kappa, foldCoord, agreement } from '../vendor/fold-coords/fold.mjs';
import { DIRS } from '../kernel/genome.mjs';

const mask = (G, pts) => { const m = new Uint8Array(G * G * G); for (const [x, y, z] of pts) m[x + G * (y + G * z)] = 1; return m; };
const ball = (G, c, r2, more) => { const pts = []; for (let z = 0; z !== G; z++) for (let y = 0; y !== G; y++) for (let x = 0; x !== G; x++) if ((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2 <= r2) pts.push([x, y, z]); return mask(G, [...pts, ...(more || [])]); };
const bin = (shell, dir) => shell * 26 + DIRS.findIndex((d) => String(d) === String(dir));

test('a signature is 208 counts: eight shells by 26 directions, one count a cell', () => {
  assert.equal(SHELLS, 8); assert.equal(BINS, 208);
  const s = signature(ball(16, [8, 8, 8], 16), 16);
  assert.equal(s.length, 208); assert.equal(s.reduce((a, x) => a + x, 0), ball(16, [8, 8, 8], 16).reduce((a, x) => a + x, 0));
  assert.ok(s.every((x) => Number.isInteger(x) && x >= 0));
});

test('each cell is counted in the shell of its distance and the direction it lies nearest to', () => {
  // five cells in a row along x: the centre is the middle one and the spread is root 2
  const row = mask(9, [[2, 4, 4], [3, 4, 4], [4, 4, 4], [5, 4, 4], [6, 4, 4]]), s = signature(row, 9), want = new Array(208).fill(0);
  want[bin(0, DIRS[0])] += 1;                                                 // the centre cell: distance 0, the first direction
  want[bin(1, [1, 0, 0])] += 1; want[bin(1, [-1, 0, 0])] += 1;                // distance 1: 2 / root 2 = 1.41, shell 1
  want[bin(2, [1, 0, 0])] += 1; want[bin(2, [-1, 0, 0])] += 1;                // distance 2: 4 / root 2 = 2.83, shell 2
  assert.deepEqual(s, want);
  // two cells eight apart: the spread is 4, each is at distance 4, shell 2
  const pair = signature(mask(9, [[0, 4, 4], [8, 4, 4]]), 9);
  assert.equal(pair[bin(2, [1, 0, 0])], 1); assert.equal(pair[bin(2, [-1, 0, 0])], 1);
  // a cell far beyond the body lands in the last shell, and never past it
  const stray = signature(ball(24, [6, 6, 6], 9, [[23, 6, 6]]), 24);
  assert.equal(stray[bin(7, [1, 0, 0])], 1); assert.equal(stray.slice(26 * 5).reduce((a, x) => a + x, 0), 1);
  // a diagonal cell is counted on the diagonal
  const diag = signature(mask(9, [[1, 1, 1], [7, 7, 7], [4, 4, 4]]), 9);
  assert.equal(diag[bin(2, [1, 1, 1])], 1); assert.equal(diag[bin(2, [-1, -1, -1])], 1);
  const yz = signature(mask(9, [[4, 1, 1], [4, 7, 7], [4, 4, 4]]), 9);
  assert.equal(yz[bin(2, [0, 1, 1])], 1); assert.equal(yz[bin(2, [0, -1, -1])], 1);
  // a single cell has no spread: it is the first shell
  assert.equal(signature(mask(9, [[3, 3, 3]]), 9)[0], 1);
});

test('the same body is the same form; moving it or growing all of it changes nothing; losing a lobe does', () => {
  const a = ball(24, [10, 10, 10], 25, [[16, 10, 10], [17, 10, 10], [16, 11, 10]]);
  assert.equal(sameForm(a, a, 24), 1);
  const moved = ball(24, [12, 13, 11], 25, [[18, 13, 11], [19, 13, 11], [18, 14, 11]]);
  assert.ok(sameForm(a, moved, 24) > 0.999999);
  const noLobe = ball(24, [10, 10, 10], 25);
  assert.ok(sameForm(a, noLobe, 24) < 0.9999 && sameForm(a, noLobe, 24) > 0.99);
  const half = a.slice(); for (let i = 0; i !== half.length; i++) if (i % 24 >= 11) half[i] = 0;
  assert.ok(sameForm(a, half, 24) < 0.9 && sameForm(a, half, 24) > 0.5);
  assert.ok(sameForm(ball(24, [12, 12, 12], 25), ball(24, [12, 12, 12], 100), 24) > 0.97);     // twice the size, the same form
  assert.equal(sameForm(a, moved, 24), kappa(foldCoord(signature(a, 24)), foldCoord(signature(moved, 24))));
});

test('no body has no form, and a mask of the wrong size is no body', () => {
  const a = ball(8, [4, 4, 4], 4);
  assert.equal(sameForm(a, new Uint8Array(512), 8), 0); assert.equal(sameForm(new Uint8Array(512), new Uint8Array(512), 8), 0);
  assert.deepEqual(signature(new Uint8Array(512), 8), new Array(208).fill(0));
  for (const bad of [[null, 8], [new Uint8Array(5), 8], [a, 0], [a, 8.5], [a, '8'], [new Uint8Array(1), 257]]) assert.deepEqual(signature(bad[0], bad[1]), new Array(208).fill(0));
  assert.equal(signature(Uint8Array.from([1]), 1)[0], 1);
});

test('the common form of several bodies, and how well each agrees with it', () => {
  const a = ball(16, [8, 8, 8], 16), b = ball(16, [8, 8, 8], 16, [[13, 8, 8]]), odd = mask(16, [[0, 0, 0], [15, 15, 15], [0, 15, 0]]);
  const c = commonForm([a, b, odd], 16);
  assert.equal(c.form.length, 208); assert.equal(c.agreement.length, 3);
  assert.ok(c.agreement[0] > 0.9 && c.agreement[1] > 0.9 && c.agreement[2] < 0.6 && c.agreement[2] > 0.3);
  assert.deepEqual(commonForm(null, 16), { form: [], agreement: [] }); assert.deepEqual(commonForm([], 16), { form: [], agreement: [] });
  assert.ok(Math.abs(commonForm([a], 16).agreement[0] - 1) < 1e-12);
  // each agreement is the body's cosine with the consensus, the estate's own measure of it
  const pts = [a, b, odd].map((m) => foldCoord(signature(m, 16))); for (let k = 0; k !== 3; k++) assert.equal(c.agreement[k], agreement(pts[k], pts));
  assert.equal(MOST, 256); assert.equal(commonForm(Array.from({ length: 300 }, () => a), 16).agreement.length, 256);
});

test('what is not a mask of the tank has no signature: every count is nought', () => {
  const none = new Array(BINS).fill(0), m = mask(4, [[1, 1, 1], [2, 1, 1]]);
  assert.notDeepEqual(signature(m, 4), none); assert.notDeepEqual(signature(mask(1, [[0, 0, 0]]), 1), none);        // the smallest tank there is holds a body
  for (const [x, g] of [[null, 4], [undefined, 4], [m.subarray(1), 4], [new Uint8Array(65), 4], [m, 0], [m, -4], [m, 4.5], [m, '4'], [7, 4]]) assert.deepEqual(signature(x, g), none);
  assert.equal(sameForm(m, m, 4), 1);
});
