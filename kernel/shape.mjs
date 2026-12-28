// shape.mjs — IS IT THE SAME FORM? Two bodies are compared as two points in one coordinate space, by the estate's one
// metric: the cosine of their fold-coordinates (vendor/fold-coords/fold.mjs, foldCoord and kappa, used as they are).
// A body's signature is where its cells are, seen from its own centre: eight shells outward, each split into the 26
// directions of a cube, 208 counts in all. The same body gives the same point (cosine 1); a body with a lobe missing,
// or grown the wrong size, gives a point further round. The signature is taken from the body's own centre and scaled
// to its own spread, so moving a body does not change its form, and nor does growing all of it by one factor.
// The distance in body lengths is chamfer.mjs; this file answers the other question, form.
// Pure and total: nothing here throws.
import { foldCoord, kappa, consensus } from '../vendor/fold-coords/fold.mjs';
import { DIRS } from './genome.mjs';
import { isMask } from './chamfer.mjs';

export const SHELLS = 8, BINS = SHELLS * DIRS.length;

/** signature(mask, G) → the 208 counts of a body: for each cell, the shell it is in (its distance from the body's
 *  centre, in halves of the body's spread, the last shell taking everything further out) and the cube direction it
 *  lies nearest to. The spread is the root-mean-square distance of the cells from the centre, so one stray cell does
 *  not move the shells. A cell at the very centre counts for the first direction. No body gives 208 zeros. */
export function signature(mask, G) {
  const out = new Array(BINS).fill(0);
  if (!isMask(mask, G)) return out;
  let n = 0, cx = 0, cy = 0, cz = 0;
  for (let z = 0; z !== G; z++) for (let y = 0; y !== G; y++) for (let x = 0; x !== G; x++) if (mask[x + G * (y + G * z)] === 1) { n++; cx += x; cy += y; cz += z; }
  if (n === 0) return out;
  cx /= n; cy /= n; cz /= n;
  let sq = 0;
  for (let z = 0; z !== G; z++) for (let y = 0; y !== G; y++) for (let x = 0; x !== G; x++) if (mask[x + G * (y + G * z)] === 1) sq += (x - cx) * (x - cx) + (y - cy) * (y - cy) + (z - cz) * (z - cz);
  const spread = Math.sqrt(sq / n);
  for (let z = 0; z !== G; z++) for (let y = 0; y !== G; y++) for (let x = 0; x !== G; x++) {
    if (mask[x + G * (y + G * z)] !== 1) continue;
    const dx = x - cx, dy = y - cy, dz = z - cz, r = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const shell = spread === 0 ? 0 : Math.min(SHELLS - 1, Math.floor((r * 2) / spread));
    let best = 0, dot = -Infinity;
    for (let k = 0; k !== DIRS.length; k++) { const d = DIRS[k], v = (dx * d[0] + dy * d[1] + dz * d[2]) / Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]); if (v > dot) { dot = v; best = k; } }
    out[shell * DIRS.length + best] += 1;
  }
  return out;
}

/** sameForm(a, b, G) → the cosine of the two bodies' fold-coordinates: 1 is the same form, 0 is nothing in common.
 *  A body with no cells has no form: 0. */
export function sameForm(a, b, G) { return kappa(foldCoord(signature(a, G)), foldCoord(signature(b, G))); }

export const MOST = 256;                                  // the common form is taken over at most this many bodies
/** commonForm(masks, G) → the consensus form of several bodies (their mean direction) and how well each agrees with it:
 *  { form, agreement: [one cosine a body] }. The consensus is worked out once; a body's agreement is its cosine with
 *  it. More than MOST bodies are not compared: the first MOST are. */
export function commonForm(masks, G) {
  const pts = (Array.isArray(masks) ? masks.slice(0, MOST) : []).map((m) => foldCoord(signature(m, G)));
  const form = consensus(pts);
  return { form, agreement: pts.map((p) => kappa(p, form)) };
}
