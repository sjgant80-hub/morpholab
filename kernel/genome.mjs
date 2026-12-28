// genome.mjs — THE GENOME IS A FOLDSIG. The exported recipe is a fold-signature (vendor/foldsig/foldsig.mjs: canonical
// form, byte-exact round trip, content hash, the closing witness): a few hundred bytes that regrow the same body
// anywhere. This file does not invent a format. It says what the folds of a foldsig MEAN to the tank, and makes the
// recipe a file's 32 hash bytes spell.
//   A generative fold { axis, angleK, depth } is one level of the body, in order (the first fold is level 0, the root):
//     axis    which way that level's lobes are drawn out: the six generative primes are the six ways to lay the
//             weights 2, 4, 8 on x, y, z (the volume of the lobe is the same for all six)
//     depth   1 or 2: the level's lobes are round. 3, 4 or 5: they are drawn out, and its organisers PULL their
//             children by depth − 1 toward the direction angleK names
//     angleK  one of 26 lattice directions (angleK modulo 26). It is a direction index, never an angle.
//   The ninth fold is the body's lean: one pull for every level. The tenth only salts the dice.
//   The resolver folds (axis 17) close the recipe: their depth is the least that makes the foldsig witness stable,
//   worked out in whole numbers. The dice key is the first 32 bits of the foldsig's own content hash, so every fold,
//   the closing ones included, reaches the body.
// Pure and total: nothing here throws, whatever it is given.
import { SPINE, RESOLVER, canonical, parse, hash, validate } from '../vendor/foldsig/foldsig.mjs';
import { digest } from './seed.mjs';

export const LEVELS = 8, GENERATIVE = 10;
export const WEIGHTS = Object.freeze([[2, 4, 8], [2, 8, 4], [4, 2, 8], [4, 8, 2], [8, 2, 4], [8, 4, 2]].map((w) => Object.freeze(w)));
export const ROUND = Object.freeze([4, 4, 4]);
// the 26 directions to a neighbouring site of a cube, in a fixed order
export const DIRS = Object.freeze((() => { const out = []; for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x !== 0 || y !== 0 || z !== 0) out.push(Object.freeze([x, y, z])); return out; })());
const int = (x) => Number.isInteger(x);
const mod = (a, n) => ((a % n) + n) % n;

/** closing(forge) → the least resolver depth that closes a recipe whose generative depth is `forge`: the least whole m
 *  with m >= phi · forge. */
export function closing(forge) {
  if (!int(forge)) return 0;
  if (forge < 1) return 0;
  if (forge >= 1e6) return 0;
  // phi · g = (g + g · root 5) / 2 is never a whole number, so the least whole m at or above it is its whole part and one.
  // The whole part of g · root 5 is exact here: 5 g^2 is far inside what a double holds, and is never a square.
  return Math.floor((forge + Math.floor(Math.sqrt(5 * forge * forge))) / 2) + 1;
}

/** genomeOf(bytes) → the foldsig a file's bytes spell: ten generative folds from the first 30 bytes of the file's
 *  hash, and two resolver folds, angled by the last two bytes, that close it. */
export function genomeOf(bytes) {
  const d = digest(bytes), folds = [];
  for (let i = 0; i !== GENERATIVE; i++) folds.push({ axis: SPINE[d[3 * i] % 6], angleK: d[3 * i + 1] - 128, depth: 1 + (d[3 * i + 2] % 5) });
  const m = closing(folds.reduce((s, f) => s + f.depth, 0));
  folds.push({ axis: RESOLVER, angleK: d[30] - 128, depth: m - (m >> 1) }, { axis: RESOLVER, angleK: d[31] - 128, depth: m >> 1 });
  return { seed: 'fold-0', spine: SPINE.slice(), folds };
}

const pullOf = (f) => { const dir = DIRS[mod(f.angleK, DIRS.length)]; return { x: dir[0], y: dir[1], z: dir[2], gain: f.depth >= 3 ? f.depth - 1 : 0 }; };
const NONE = Object.freeze({ x: 0, y: 0, z: 0, gain: 0 });

/** traits(sig) → { valid, name, key, shapes, pulls, lean }: what the tank reads off a foldsig. shapes[level] is the
 *  three weights of that level's lobes, pulls[level] the pull its organisers give their children, lean the pull every
 *  organiser gives. A foldsig that is not valid (bad shape, no round trip, or it does not close) gives valid: false
 *  and the plain body: round lobes, no pulls, key 0. Folds the recipe does not have are plain too. */
export function traits(sig) {
  const v = validate(sig), plain = { valid: false, name: null, key: 0, shapes: Array.from({ length: LEVELS }, () => ROUND), pulls: Array.from({ length: LEVELS }, () => NONE), lean: NONE };
  if (v.valid !== true) return plain;
  const gen = sig.folds.filter((f) => f.axis !== RESOLVER);
  const shapes = [], pulls = [];
  for (let l = 0; l !== LEVELS; l++) {
    const f = gen[l];
    shapes.push(f && f.depth >= 3 ? WEIGHTS[SPINE.indexOf(f.axis)] : ROUND);
    pulls.push(f ? pullOf(f) : NONE);
  }
  return { valid: true, name: v.hash, key: parseInt(v.hash.slice(0, 8), 16) | 0, shapes, pulls, lean: gen[LEVELS] ? pullOf(gen[LEVELS]) : NONE };
}

/** write(sig) → the genome file: the foldsig's canonical text. */
export function write(sig) { return canonical(sig); }
/** read(text) → { ok, sig, why }: a genome file read back. It is refused, in words, when it is not a foldsig, when it
 *  does not round-trip to the same bytes, or when it does not close. */
export function read(text) {
  const sig = typeof text === 'string' ? parse(text) : null;
  if (sig === null) return { ok: false, sig: null, why: 'this is not a foldsig: it does not parse' };
  const v = validate(sig);
  if (!v.shape) return { ok: false, sig: null, why: 'this is not a foldsig: a fold has an axis off the spine, an angle that is not a whole number, or a depth below one' };
  if (canonical(sig) !== text) return { ok: false, sig: null, why: 'this foldsig is not in its canonical form: written out again it is not the same bytes' };
  if (!v.witness.stable) return { ok: false, sig: null, why: `this recipe does not close: it resolves ${v.witness.resolve} of ${v.witness.forge}` };
  return { ok: true, sig, why: '' };
}
/** nameOf(sig) → the genome's content address: the foldsig hash, 32 hex characters. */
export function nameOf(sig) { return hash(sig); }
