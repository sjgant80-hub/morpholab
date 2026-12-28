// measure.mjs — WHAT IS MEASURED, AND HOW. Every number the proof reports is worked out here from what the kernels did.
//   stats(values)                  { n, mean, sd, min, max } of the finite numbers in a list
//   failure(before, after, level, floor)   how often the cells under the survival floor are missing after the heal,
//                                  and how often the cells over it are
//   regrownShare(cut, healed, removed)     the share of what the cut took that was put back
//   spread(angles)                 the mean and spread of a list of angles
// Pure and total.
const num = (x) => typeof x === 'number' && Number.isFinite(x);
const list = (x) => (Array.isArray(x) ? x : []);
const rows = (x) => Array.isArray(x) || ArrayBuffer.isView(x);     // a list of sites: an array or a typed array, nothing else

/** stats(values) → { n, mean, sd, min, max } of the finite numbers in a list. n is 0 and the rest NaN when there are none. */
export function stats(values) {
  const v = list(values).filter(num);
  if (v.length === 0) return { n: 0, mean: NaN, sd: NaN, min: NaN, max: NaN };
  const mean = v.reduce((a, x) => a + x, 0) / v.length;
  const sd = v.length > 1 ? Math.sqrt(v.reduce((a, x) => a + (x - mean) * (x - mean), 0) / (v.length - 1)) : 0;
  return { n: v.length, mean, sd, min: v.reduce((a, x) => Math.min(a, x), Infinity), max: v.reduce((a, x) => Math.max(a, x), -Infinity) };
}

/** failure(before, after, level, floor) → { under, over, failUnder, failOver }: of the cells the body had before the
 *  cut (before[i] === 1), those whose lobe was at level >= floor are UNDER the survival floor (their share of the
 *  signal is the smallest) and the rest are over it. A cell has failed when its site holds no cell after the heal
 *  (after[i] !== 1): it died, or it was cut and never came back. failUnder and failOver are the two failure rates;
 *  a class with no cells in it has rate NaN. The three lists are arrays or typed arrays of one length and the floor is
 *  a number: anything else measures nothing. */
export function failure(before, after, level, floor) {
  const n = typeof floor === 'number' && rows(before) && rows(after) && rows(level) && before.length === after.length && before.length === level.length ? before.length : 0;
  let under = 0, over = 0, fu = 0, fo = 0;
  for (let i = 0; i !== n; i++) {
    if (before[i] !== 1) continue;
    if (level[i] >= floor) { under++; if (after[i] !== 1) fu++; } else { over++; if (after[i] !== 1) fo++; }
  }
  return { under, over, failUnder: under === 0 ? NaN : fu / under, failOver: over === 0 ? NaN : fo / over };
}

/** regrownShare(cutCells, healedCells, removed) → (cells after the heal − cells after the cut) / cells the cut took.
 *  A cut that took nothing has no share: NaN. */
export function regrownShare(cutCells, healedCells, removed) {
  return num(cutCells) && num(healedCells) && num(removed) && removed > 0 ? (healedCells - cutCells) / removed : NaN;
}

/** spread(angles) → { n, mean, sd } of a list of angles in degrees. */
export function spread(angles) { const s = stats(angles); return { n: s.n, mean: s.mean, sd: s.sd }; }
