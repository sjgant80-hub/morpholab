// shape.mjs — IS IT THE SAME FORM? Two bodies are compared as two points in one coordinate space, by the estate's one
// metric: the cosine of their fold-coordinates (vendor/fold-coords/fold.mjs, foldCoord and kappa, used as they are).
// A body's signature is where its cells are, seen from its own centre: eight shells outward, each split into the 26
// directions of a cube, 208 counts in all. The same body gives the same point (cosine 1); a body with a lobe missing,
// or grown the wrong size, gives a point further round. The signature is taken from the body's own centre and scaled
// to its own length, so moving a body does not change its form, and nor does growing all of it by one factor.
// The distance in body lengths is chamfer.mjs; this file answers the other question, form.
// Pure and total: nothing here throws.
import { foldCoord, kappa, consensus, agreement } from '../vendor/fold-coords/fold.mjs';
import { bodyLength } from './chamfer.mjs';
import { DIRS } from './genome.mjs';

export const SHELLS = 8, BINS = SHELLS * DIRS.length;
const int = (x) => Number.isInteger(x);

/** signature(mask, G) → the 208 counts of a body: for each cell, the shell it is in (its distance from the body's
 *  centre, in sixteenths of the body's length, the last shell taking everything further out) and the cube direction
 *  it lies nearest to. A cell at the very centre counts for the first direction. No body gives 208 zeros. */
export function signature(mask, G) {
  const out = new Array(BINS).fill(0);
  if (!int(G) || G < 1 || G > 256 || !mask || mask.length !== G * G * G) return out;
  const len = bodyLength(mask, G);
  if (len === 0) return out;
  let n = 0, cx = 0, cy = 0, cz = 0;
  for (let z = 0; z !== G; z++) for (let y = 0; y !== G; y++) for (let x = 0; x !== G; x++) if (mask[x + G * (y + G * z)] === 1) { n++; cx += x; cy += y; cz += z; }
  cx /= n; cy /= n; cz /= n;
  for (let z = 0; z !== G; z++) for (let y = 0; y !== G; y++) for (let x = 0; x !== G; x++) {
    if (mask[x + G * (y + G * z)] !== 1) continue;
    const dx = x - cx, dy = y - cy, dz = z - cz, r = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const shell = Math.min(SHELLS - 1, Math.floor((r * 16) / len));
    let best = 0, dot = -Infinity;
    for (let k = 0; k !== DIRS.length; k++) { const d = DIRS[k], v = (dx * d[0] + dy * d[1] + dz * d[2]) / Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]); if (v > dot) { dot = v; best = k; } }
    out[shell * DIRS.length + best] += 1;
  }
  return out;
}

/** sameForm(a, b, G) → the cosine of the two bodies' fold-coordinates: 1 is the same form, 0 is nothing in common.
 *  A body with no cells has no form: 0. */
export function sameForm(a, b, G) { return kappa(foldCoord(signature(a, G)), foldCoord(signature(b, G))); }

/** commonForm(masks, G) → the consensus form of several bodies (their mean direction) and how well each agrees with it:
 *  { form, agreement: [one cosine a body] }. */
export function commonForm(masks, G) {
  const pts = (Array.isArray(masks) ? masks : []).map((m) => foldCoord(signature(m, G)));
  return { form: consensus(pts), agreement: pts.map((p) => agreement(p, pts)) };
}
