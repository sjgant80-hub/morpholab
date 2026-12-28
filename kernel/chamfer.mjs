// chamfer.mjs — HOW FAR A HEALED BODY IS FROM THE BODY THAT WAS CUT. The Chamfer distance: for every cell of one body,
// the straight-line distance to the nearest cell of the other; the mean of that one way, the mean the other way, and
// the mean of the two. It is divided by the body's length (the longest side of the box the uncut body fits in), so it
// reads in body lengths: 0 is the same body, cell for cell.
// The nearest-cell distances are exact: a Euclidean distance transform (Felzenszwalb and Huttenlocher's lower envelope
// of parabolas, one axis at a time) gives the squared distance to the nearest cell as a whole number for every site.
// A body with no cells in it scores the worst score there is, one whole body length: an arm that grows nothing is
// scored, never dropped. Pure and total.
const int = (x) => Number.isInteger(x);
const FAR = 1e12;

// 1-D squared-distance transform of f (length n) into d, using the lower envelope of the parabolas rooted at each site
function line(f, d, n, v, z) {
  let k = 0;
  v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}

/** squared(mask, G) → for every site of the G-cube, the squared distance to the nearest site where mask is 1, as a
 *  Float64Array of whole numbers (FAR-sized when the mask is empty). A mask of the wrong size gives an empty array. */
export function squared(mask, G) {
  if (!int(G) || G < 1 || G > 256 || !mask || mask.length !== G * G * G) return new Float64Array(0);
  const N = G * G * G, out = new Float64Array(N), f = new Float64Array(G), d = new Float64Array(G), v = new Int32Array(G), z = new Float64Array(G + 1);
  for (let i = 0; i !== N; i++) out[i] = mask[i] === 1 ? 0 : FAR;
  for (let axis = 0; axis !== 3; axis++) {
    const stride = axis === 0 ? 1 : axis === 1 ? G : G * G;
    for (let a = 0; a !== G; a++) for (let b = 0; b !== G; b++) {
      const start = axis === 0 ? G * (a + G * b) : axis === 1 ? a + G * G * b : a + G * b;
      for (let q = 0; q !== G; q++) f[q] = out[start + q * stride];
      line(f, d, G, v, z);
      for (let q = 0; q !== G; q++) out[start + q * stride] = d[q];
    }
  }
  return out;
}

/** bodyLength(mask, G) → the longest side, in sites, of the box the body fits in. 0 for no body. */
export function bodyLength(mask, G) {
  if (!int(G) || G < 1 || G > 256 || !mask || mask.length !== G * G * G) return 0;
  const lo = [G, G, G], hi = [-1, -1, -1];
  for (let z = 0; z !== G; z++) for (let y = 0; y !== G; y++) for (let x = 0; x !== G; x++) if (mask[x + G * (y + G * z)] === 1) {
    if (x < lo[0]) lo[0] = x; if (x > hi[0]) hi[0] = x; if (y < lo[1]) lo[1] = y; if (y > hi[1]) hi[1] = y; if (z < lo[2]) lo[2] = z; if (z > hi[2]) hi[2] = z;
  }
  return hi[0] < 0 ? 0 : Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) + 1;
}

/** chamfer(a, b, G) → { ab, ba, mean, worst, na, nb } in sites: ab is the mean distance from a's cells to the nearest
 *  cell of b, ba the other way, mean their mean, worst the largest single distance either way. When either body is
 *  empty every figure is NaN and na or nb is 0. */
export function chamfer(a, b, G) {
  const da = squared(a, G), db = squared(b, G);
  let na = 0, nb = 0, sab = 0, sba = 0, worst = 0;
  for (let i = 0; i !== da.length; i++) {
    if (a[i] === 1) { na++; const d = Math.sqrt(db[i]); sab += d; if (d > worst) worst = d; }
    if (b[i] === 1) { nb++; const d = Math.sqrt(da[i]); sba += d; if (d > worst) worst = d; }
  }
  if (na === 0 || nb === 0) return { ab: NaN, ba: NaN, mean: NaN, worst: NaN, na, nb };
  return { ab: sab / na, ba: sba / nb, mean: (sab / na + sba / nb) / 2, worst, na, nb };
}

/** healDistance(healed, before, G) → the Chamfer distance of the healed body from the body before the cut, in body
 *  lengths of that body. A healed body with no cells, or no body to compare with, scores 1: the worst score. */
export function healDistance(healed, before, G) {
  const len = bodyLength(before, G), c = chamfer(healed, before, G);
  if (len === 0 || c.na === 0 || c.nb === 0) return 1;
  return c.mean / len;
}
