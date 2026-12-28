// stl.test.mjs — the body as a solid: the skin and nothing inside it, wound outward, enclosing exactly its own volume.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { faces, toStl, volumeOf } from '../kernel/stl.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';

const mask = (G, pts) => { const m = new Uint8Array(G * G * G); for (const [x, y, z] of pts) m[x + G * (y + G * z)] = 1; return m; };

test('a lone cell has six faces, two that share a face have ten, and a cell at the wall still shows its wall faces', () => {
  assert.equal(faces(mask(4, [[1, 1, 1]]), 4), 6);
  assert.equal(faces(mask(4, [[1, 1, 1], [2, 1, 1]]), 4), 10);
  assert.equal(faces(mask(4, [[1, 1, 1], [1, 2, 1]]), 4), 10);
  assert.equal(faces(mask(4, [[1, 1, 1], [1, 1, 2]]), 4), 10);
  assert.equal(faces(mask(4, [[1, 1, 1], [2, 2, 1]]), 4), 12);
  assert.equal(faces(mask(4, [[0, 0, 0]]), 4), 6); assert.equal(faces(mask(4, [[3, 3, 3]]), 4), 6);
  assert.equal(faces(mask(2, [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]), 2), 24);
  assert.equal(faces(new Uint8Array(64), 4), 0);
  for (const bad of [[null, 4], [new Uint8Array(63), 4], [new Uint8Array(64), 0], [new Uint8Array(64), 4.5], [new Uint8Array(1), 257]]) assert.equal(faces(bad[0], bad[1]), 0);
});

test('the file: an 80-byte header with the name, the triangle count, 50 bytes a triangle', () => {
  const s = toStl(mask(4, [[1, 2, 3]]), 4, 2, 'a body');
  assert.equal(s.length, 84 + 50 * 12);
  assert.equal(String.fromCharCode(...s.subarray(0, 6)), 'a body'); assert.equal(s[6], 0); assert.equal(s[79], 0);
  assert.equal(new DataView(s.buffer).getUint32(80, true), 12);
  const v = new DataView(s.buffer), tri = (t) => Array.from({ length: 12 }, (_, k) => v.getFloat32(84 + 50 * t + 4 * k, true));
  assert.deepEqual(tri(0), [1, 0, 0, 4, 4, 6, 4, 6, 6, 4, 6, 8]);          // the +x face of the cell at (1,2,3), cell size 2
  assert.deepEqual(tri(1), [1, 0, 0, 4, 4, 6, 4, 6, 8, 4, 4, 8]);
  assert.deepEqual(tri(2).slice(0, 3), [-1, 0, 0]); assert.deepEqual(tri(4).slice(0, 3), [0, 1, 0]); assert.deepEqual(tri(6).slice(0, 3), [0, -1, 0]); assert.deepEqual(tri(8).slice(0, 3), [0, 0, 1]); assert.deepEqual(tri(10).slice(0, 3), [0, 0, -1]);
  assert.equal(v.getUint16(84 + 48, true), 0);
  const long = toStl(mask(4, [[1, 2, 3]]), 4, 1, 'x'.repeat(200) + '\u00e9');
  assert.equal(String.fromCharCode(...long.subarray(0, 80)), 'x'.repeat(79) + '\0');
  assert.equal(String.fromCharCode(...toStl(mask(4, [[1, 2, 3]]), 4, 1, 'caf\u00e9 \u0001').subarray(0, 6)), 'caf? ?');
  assert.equal(String.fromCharCode(...toStl(mask(4, [[1, 2, 3]]), 4, 1, ' ~').subarray(0, 2)), ' ~');
  assert.equal(String.fromCharCode(...toStl(mask(4, [[1, 2, 3]]), 4, 1).subarray(0, 9)), 'morpholab'); assert.equal(String.fromCharCode(...toStl(mask(4, [[1, 2, 3]]), 4, 1, 7).subarray(0, 9)), 'morpholab');
});

test('every triangle is wound so that its normal points out of the body', () => {
  for (const key of [1, 2, 3]) {
    const G = 6, pts = Array.from({ length: 30 }, (_, i) => [Math.floor(uni(key, i, 0, 2) * G), Math.floor(uni(key, i, 1, 2) * G), Math.floor(uni(key, i, 2, 2) * G)]);
    const s = toStl(mask(G, pts), G, 1, 't'), v = new DataView(s.buffer), n = v.getUint32(80, true);
    for (let t = 0; t !== n; t++) {
      const f = Array.from({ length: 12 }, (_, k) => v.getFloat32(84 + 50 * t + 4 * k, true));
      const u = [f[6] - f[3], f[7] - f[4], f[8] - f[5]], w = [f[9] - f[3], f[10] - f[4], f[11] - f[5]];
      const cross = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      assert.deepEqual(cross, [f[0], f[1], f[2]], 'triangle ' + t);
    }
  }
});

test('the surface closes: the volume it encloses is the number of cells times the cube of the cell size', () => {
  for (const [key, size] of [[1, 1], [2, 2], [3, 0.5]]) {
    const G = 8, pts = Array.from({ length: 90 }, (_, i) => [Math.floor(uni(key, i, 0, 3) * G), Math.floor(uni(key, i, 1, 3) * G), Math.floor(uni(key, i, 2, 3) * G)]);
    const m = mask(G, pts), cells = m.reduce((a, x) => a + x, 0), r = volumeOf(toStl(m, G, size, 't'));
    assert.equal(r.ok, true); assert.equal(r.triangles, faces(m, G) * 2);
    assert.ok(Math.abs(r.volume - cells * size ** 3) < 1e-6, `${r.volume} against ${cells * size ** 3}`);
  }
  const lone = volumeOf(toStl(mask(3, [[1, 1, 1]]), 3, 1, 't'));
  assert.equal(lone.triangles, 12); assert.equal(lone.ok, true); assert.ok(Math.abs(lone.volume - 1) < 1e-12);
  assert.ok(Math.abs(volumeOf(toStl(mask(3, [[0, 0, 0]]), 3, 3, 't')).volume - 27) < 1e-9);
});

test('a body with no cells is a whole file with no triangles; a bad size is one; what is not an STL is refused', () => {
  const empty = toStl(new Uint8Array(27), 3, 1, 'none');
  assert.equal(empty.length, 84); assert.deepEqual(volumeOf(empty), { triangles: 0, volume: 0, ok: true });
  assert.equal(toStl(null, 3, 1, 'none').length, 84);
  for (const bad of [0, -1, NaN, Infinity, '2', null]) { const r = volumeOf(toStl(mask(3, [[1, 1, 1]]), 3, bad, 't')); assert.equal(r.triangles, 12); assert.ok(Math.abs(r.volume - 1) < 1e-12, String(bad)); }
  const no = { triangles: 0, volume: 0, ok: false };
  for (const bad of [null, 'x', new Uint8Array(83), new Uint8Array(85), [1, 2, 3], new Uint8Array(84 + 49)]) assert.deepEqual(volumeOf(bad), no);
  const cut = toStl(mask(3, [[1, 1, 1]]), 3, 1, 't').subarray(0, 84 + 50 * 11); assert.deepEqual(volumeOf(cut), no);
  const whole = new Uint8Array(200); whole.set(toStl(new Uint8Array(27), 3, 1, 't'), 50); assert.deepEqual(volumeOf(whole.subarray(50, 134)), { triangles: 0, volume: 0, ok: true });
});

test('a face at the edge of a row looks onto the wall, not onto the first cell of the next row', () => {
  // the last cell of one row and the first of the next sit side by side in the mask's own order, and do not touch
  const G = 4, a = mask(G, [[3, 0, 0], [0, 1, 0]]); assert.equal(faces(a, G), 12);
  const b = mask(G, [[0, 1, 1], [3, 0, 1]]); assert.equal(faces(b, G), 12);
  // the last cell of one plane and the first of the next
  const c = mask(G, [[3, 3, 0], [0, 0, 1]]); assert.equal(faces(c, G), 12);
  // the same along y: the top row of a plane and the bottom row of the plane above
  const d = mask(G, [[1, 3, 0], [1, 0, 1]]); assert.equal(faces(d, G), 12);
  // cells that do touch share a face, wherever they are: at the low walls and at the high ones
  for (const pair of [[[0, 0, 0], [1, 0, 0]], [[0, 0, 0], [0, 1, 0]], [[0, 0, 0], [0, 0, 1]], [[3, 3, 3], [2, 3, 3]], [[3, 3, 3], [3, 2, 3]], [[3, 3, 3], [3, 3, 2]]]) assert.equal(faces(mask(G, pair), G), 10, JSON.stringify(pair));
  assert.equal(faces(mask(G, [[0, 0, 0]]), G), 6); assert.equal(faces(mask(G, [[3, 3, 3]]), G), 6); assert.equal(faces(Uint8Array.from([1]), 1), 6);
  // a full tank shows only its walls
  assert.equal(faces(new Uint8Array(64).fill(1), 4), 6 * 16);
  // what is not a mask of the tank has no faces and no triangles
  for (const [m, g] of [[null, 4], [new Uint8Array(63), 4], [new Uint8Array(64), 0], [new Uint8Array(64), 4.5], [undefined, 4]]) { assert.equal(faces(m, g), 0); assert.equal(volumeOf(toStl(m, g, 1, 'x')).triangles, 0); }
  const v = volumeOf(toStl(a, G, 1, 'x')); assert.equal(v.triangles, 24); assert.ok(Math.abs(v.volume - 2) < 1e-9);
});
