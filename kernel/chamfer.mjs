// chamfer.mjs — HOW FAR A HEALED BODY IS FROM THE BODY THAT WAS CUT. The Chamfer distance: for every cell of one body,
// the straight-line distance to the nearest cell of the other; the mean of that one way, the mean the other way, and
// the mean of the two. It is divided by the body's length (the longest side of the box the uncut body fits in), so it
// reads in body lengths: 0 is the same body, cell for cell.
// The nearest-cell distances are exact: a Euclidean distance transform, one axis at a time, gives the squared distance
// to the nearest cell as a whole number for every site. Along a line it is worked out the plain way, every site against
// every other, with no shortcut: there is no boundary in it to get wrong.
// A body with no cells in it scores the worst score there is, one whole body length: an arm that grows nothing is
// scored, never dropped. Pure and total.
const int = (x) => Number.isInteger(x);
const FAR = 1e12;

/** isMask(mask, G) → is this a mask of the G-cube: something with exactly one entry a site. */
export function isMask(mask, G) {
  if (!int(G)) return false;
  if (G < 1) return false;
  if (mask === null || mask === undefined) return false;
  return mask.length === G * G * G;
}

// along one line of n sites: d[q] = the least, over every site p of the line, of (q − p)² + f[p]; never more than FAR
function line(f, d, n) {
  for (let q = 0; q !== n; q++) {
    let m = FAR;
    for (let p = 0; p !== n; p++) m = Math.min(m, (q - p) * (q - p) + f[p]);
    d[q] = m;
  }
}

/** squared(mask, G) → for every site of the G-cube, the squared distance to the nearest site where mask is 1, as a
 *  Float64Array of whole numbers (FAR when the mask is empty). A mask of the wrong size gives an empty array. */
export function squared(mask, G) {
  if (!isMask(mask, G)) return new Float64Array(0);
  const N = G * G * G, out = new Float64Array(N), f = new Float64Array(G), d = new Float64Array(G);
  for (let i = 0; i !== N; i++) out[i] = mask[i] === 1 ? 0 : FAR;
  for (let axis = 0; axis !== 3; axis++) {
    const stride = axis === 0 ? 1 : axis === 1 ? G : G * G;
    for (let a = 0; a !== G; a++) for (let b = 0; b !== G; b++) {
      const start = axis === 0 ? G * (a + G * b) : axis === 1 ? a + G * G * b : a + G * b;
      for (let q = 0; q !== G; q++) f[q] = out[start + q * stride];
      line(f, d, G);
      for (let q = 0; q !== G; q++) out[start + q * stride] = d[q];
    }
  }
  return out;
}

/** bodyLength(mask, G) → the longest side, in sites, of the box the body fits in. 0 for no body. */
export function bodyLength(mask, G) {
  if (!isMask(mask, G)) return 0;
  let x0 = G, x1 = -1, y0 = G, y1 = -1, z0 = G, z1 = -1;
  for (let z = 0; z !== G; z++) for (let y = 0; y !== G; y++) for (let x = 0; x !== G; x++) if (mask[x + G * (y + G * z)] === 1) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  if (x1 === -1) return 0;
  return Math.max(x1 - x0, y1 - y0, z1 - z0) + 1;
}

/** chamfer(a, b, G) → { ab, ba, mean, worst, na, nb } in sites: ab is the mean distance from a's cells to the nearest
 *  cell of b, ba the other way, mean their mean, worst the largest single distance either way. When either body is
 *  empty every figure is NaN and na or nb is 0. */
export function chamfer(a, b, G) {
  const da = squared(a, G), db = squared(b, G);
  if (da.length !== db.length) return { ab: NaN, ba: NaN, mean: NaN, worst: NaN, na: 0, nb: 0 };
  let na = 0, nb = 0, sab = 0, sba = 0, worst = 0;
  for (let i = 0; i !== da.length; i++) {
    if (a[i] === 1) { na++; const d = Math.sqrt(db[i]); sab += d; worst = Math.max(worst, d); }
    if (b[i] === 1) { nb++; const d = Math.sqrt(da[i]); sba += d; worst = Math.max(worst, d); }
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
