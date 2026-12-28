// chain.mjs — THE CHAIN MODE. A sequence grows as a chain on a cubic lattice, one residue a step, 3.8 angstroms a step,
// never crossing itself. It is the oldest honest model of folding there is (Lau and Dill's two-letter lattice chain):
// residues that shun water score when they touch, and nothing else scores. What the tank adds is the ladder. A chain
// of N residues has more shapes than could ever be tried (Levinthal); the ladder never tries them. It climbs seven
// rungs, each covering 0.618 of the chain that is left; on rung n it holds 1.618^n times as many candidate shapes as it
// started with, and at the top of the rung it keeps 0.618^n of them: the same number every time. The search is
// discrete, bounded, and the same on every machine.
// THIS IS NOT A STRUCTURE PREDICTOR. It is measured against real structures and its error is reported as it is.
//   hydropathy(letter)        the Kyte-Doolittle value of a residue, times ten, a whole number
//   fold(seq, o)              the chain: its lattice path, its points in angstroms, its score, what each rung explored
//   blind(seq, o)             the same search with the sequence hidden: every residue alike. The sequence-blind control.
//   walk(seq, key)            a self-avoiding walk by the dice. The random control.
// Pure and total: nothing here throws.
import { PHI, KAPPA } from './phi.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';

export const STEP = 3.8, RUNGS = 7, KEPT = 24, MOST = 512;
// Kyte and Doolittle 1982, J Mol Biol 157:105, Table 2: hydropathy index, times ten
export const KD = Object.freeze({ A: 18, R: -45, N: -35, D: -35, C: 25, Q: -35, E: -35, G: -4, H: -32, I: 45, L: 38, K: -39, M: 19, F: 28, P: -16, S: -8, T: -7, W: -9, Y: -13, V: 42 });
const DIRS = Object.freeze([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]);
const WALK = 0x77616c6b;
// a lattice site as one whole number: a chain of at most 400 residues never leaves the 1,024-cube around its start
const key3 = (x, y, z) => ((x + 512) << 20) | ((y + 512) << 10) | (z + 512);

/** hydropathy(letter) → the Kyte-Doolittle hydropathy of a residue times ten; 0 for a letter that is not a residue. */
export function hydropathy(letter) { return typeof letter === 'string' && Object.prototype.hasOwnProperty.call(KD, letter) ? KD[letter] : 0; }
/** shuns(letter) → does this residue shun water: a positive hydropathy. */
export function shuns(letter) { return hydropathy(letter) > 0; }

/** rungOf(i, n) → which rung residue i of a chain of n falls on: each rung covers 0.618 of what is left, and the
 *  seventh takes whatever remains. A short chain is used up before the seventh rung. */
export function rungOf(i, n) {
  if (!Number.isInteger(i) || !Number.isInteger(n)) return 0;
  let left = n, start = 0;
  for (let r = 0; r !== RUNGS - 1; r++) { const take = Math.max(1, Math.round(left * KAPPA)); if (i < start + take) return r; start += take; left -= take; if (left < 1) return r; }
  return RUNGS - 1;
}
// how many candidate shapes the search holds on each rung: KEPT times 1.618 to the rung, never more than MOST
const WIDTHS = Object.freeze(Array.from({ length: RUNGS }, (_, r) => Math.min(MOST, Math.round(KEPT * PHI ** r))));
/** widthOf(rung) → how many candidate shapes the search holds on that rung (0 to 6). Anything else is not a rung and
 *  holds the number kept. */
export function widthOf(rung) { return Number.isInteger(rung) ? WIDTHS[rung] || KEPT : KEPT; }

const clean = (seq) => (typeof seq === 'string' ? seq : '').toUpperCase().split('').filter((c) => Object.prototype.hasOwnProperty.call(KD, c)).slice(0, 400).join('');

// search(seq, see) → the ladder search. see(letter) says whether a residue scores on touching: the chain's own
// hydropathy for fold(), the same answer for every residue for blind().
function search(seqIn, see) {
  const seq = clean(seqIn), n = seq.length;
  if (n === 0) return { letters: '', path: [], points: [], score: 0, rungs: [], explored: 0 };
  const H = seq.split('').map(see);
  // a candidate: its path so far, the sites it fills, its score (touching pairs), and how spread out it is
  let beam = [{ path: [[0, 0, 0]], at: new Map([[key3(0, 0, 0), 0]]), score: 0, spread: 0, sum: [0, 0, 0] }];
  const rungs = Array.from({ length: RUNGS }, (_, r) => ({ rung: r, residues: 0, explored: 0, kept: 0 }));
  let explored = 0;
  for (let i = 1; i < n; i++) {
    const rung = rungOf(i, n), next = [];
    for (const c of beam) {
      const last = c.path[c.path.length - 1];
      for (let d = 0; d !== 6; d++) {
        if (i === 1 && d !== 0) continue;                              // the first step is +x: a turn of the whole chain is not a new shape
        const x = last[0] + DIRS[d][0], y = last[1] + DIRS[d][1], z = last[2] + DIRS[d][2], k = key3(x, y, z);
        if (c.at.has(k)) continue;
        let gain = 0;
        if (H[i]) for (let e = 0; e !== 6; e++) { const j = c.at.get(key3(x + DIRS[e][0], y + DIRS[e][1], z + DIRS[e][2])); if (j !== undefined && j !== i - 1 && H[j]) gain++; }
        const sum = [c.sum[0] + x, c.sum[1] + y, c.sum[2] + z];
        next.push({ from: c, step: [x, y, z], k, score: c.score + gain, sum, sq: (c.sq || 0) + x * x + y * y + z * z, order: next.length });
      }
    }
    explored += next.length; rungs[rung].explored += next.length; rungs[rung].residues += 1;
    if (next.length === 0) break;                                      // every candidate has walked into a dead end
    // spread: the summed squared distance from the candidate's own centre, times the count (kept in whole numbers)
    for (const c of next) c.spread = (i + 1) * c.sq - (c.sum[0] * c.sum[0] + c.sum[1] * c.sum[1] + c.sum[2] * c.sum[2]);
    next.sort((a, b) => b.score - a.score || a.spread - b.spread || a.order - b.order);
    const lastOfRung = i === n - 1 || rungOf(i + 1, n) !== rung, keep = lastOfRung ? KEPT : widthOf(rung);
    beam = next.slice(0, keep).map((c) => { const at = new Map(c.from.at); at.set(c.k, i); return { path: [...c.from.path, c.step], at, score: c.score, spread: c.spread, sum: c.sum, sq: c.sq }; });
    if (lastOfRung) rungs[rung].kept = beam.length;
  }
  const best = beam[0];
  return { letters: seq.slice(0, best.path.length), path: best.path, points: best.path.map((p) => [p[0] * STEP, p[1] * STEP, p[2] * STEP]), score: best.score, rungs: rungs.filter((r) => r.residues > 0), explored };
}

/** fold(seq) → { letters, path, points, score, rungs, explored }: the sequence grown as a lattice chain by the ladder.
 *  path is in lattice steps, points in angstroms, score the number of touching pairs of water-shunning residues, rungs
 *  what each rung explored and kept. Letters that are not residues are left out; at most 400 residues are grown. */
export function fold(seq) { return search(seq, shuns); }
/** blind(seq) → the same search with every residue scored alike: what compactness alone gives, the sequence unseen. */
export function blind(seq) { return search(seq, () => true); }

/** walk(seq, key) → a self-avoiding walk of the sequence's length by the dice of the key: { letters, path, points }.
 *  A walk that boxes itself in stops short. */
export function walk(seq, key) {
  const s = clean(seq), n = s.length, path = n === 0 ? [] : [[0, 0, 0]], at = new Set(n === 0 ? [] : [key3(0, 0, 0)]), kk = Number.isInteger(key) ? key : 0;
  for (let i = 1; i < n; i++) {
    const last = path[path.length - 1], free = DIRS.filter((d) => !at.has(key3(last[0] + d[0], last[1] + d[1], last[2] + d[2])));
    if (free.length === 0) break;
    const d = i === 1 ? DIRS[0] : free[Math.floor(uni(kk, i, n, WALK) * free.length)], p = [last[0] + d[0], last[1] + d[1], last[2] + d[2]];
    path.push(p); at.add(key3(p[0], p[1], p[2]));
  }
  return { letters: s.slice(0, path.length), path, points: path.map((p) => [p[0] * STEP, p[1] * STEP, p[2] * STEP]) };
}
