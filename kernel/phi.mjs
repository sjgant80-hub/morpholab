// phi.mjs — THE LAW'S NUMBERS, EXACT. The survival constant comes from the estate's own gated file (vendor/gep/gep-law.mjs:
// KAPPA = 0.6180339887498949); it is never typed here. PHI is 1 + KAPPA. Everything the law claims is checked twice:
// as floats (a ledger with a sealed bound) and EXACTLY, in whole numbers, in the ring Z[phi] where a pair [a, b] stands
// for a + b·phi and phi·phi = phi + 1. In that ring kappa is [-1, 1], phi·kappa is exactly [1, 0], and the shares of one
// rung of a body add up to exactly [1, 0] or the body is wrong. The exact sum is handed to the-seed's axiom floor
// (vendor/the-seed/floor.mjs), which works it out again in exact whole numbers with no rounding.
// Pure and total: nothing here throws, whatever it is given.
import { KAPPA } from '../vendor/gep/gep-law.mjs';
import { arith } from '../vendor/the-seed/floor.mjs';

export { KAPPA };
export const PHI = 1 + KAPPA;
export const ONE = Object.freeze([1, 0]), ZERO = Object.freeze([0, 0]), KAPPA_Z = Object.freeze([-1, 1]), PHI_Z = Object.freeze([0, 1]);
export const MAX_POWER = 30;                       // powers past this leave the whole numbers a double holds exactly

const int = (x) => Number.isSafeInteger(x);
const pair = (p) => Array.isArray(p) && p.length === 2 && int(p[0]) && int(p[1]);

/** zadd(x, y) → x + y in Z[phi]. Anything that is not a pair of whole numbers counts as zero. */
export function zadd(x, y) {
  const a = pair(x) ? x : ZERO, b = pair(y) ? y : ZERO;
  return [a[0] + b[0], a[1] + b[1]];
}
/** zmul(x, y) → x · y in Z[phi]: (a + b·phi)(c + d·phi) = ac + bd + (ad + bc + bd)·phi. */
export function zmul(x, y) {
  const a = pair(x) ? x : ZERO, b = pair(y) ? y : ZERO;
  return [a[0] * b[0] + a[1] * b[1], a[0] * b[1] + a[1] * b[0] + a[1] * b[1]];
}
/** zscale(x, k) → k · x for a whole number k. */
export function zscale(x, k) {
  const a = pair(x) ? x : ZERO, n = int(k) ? k : 0;
  return [a[0] * n, a[1] * n];
}
/** zpow(x, n) → x to the whole power n (0 to MAX_POWER), by repeated multiplication. Out of range gives zero. */
export function zpow(x, n) {
  if (!pair(x) || !int(n) || n < 0 || n > MAX_POWER) return [0, 0];
  let out = [1, 0];
  for (let i = 0; i !== n; i++) out = zmul(out, x);
  return out;
}
/** zeq(x, y) → the two pairs are the same number. */
export function zeq(x, y) { return pair(x) && pair(y) && x[0] === y[0] && x[1] === y[1]; }
/** zval(x) → the pair as a float: a + b·PHI. */
export function zval(x) { return pair(x) ? x[0] + x[1] * PHI : NaN; }
/** fib(n) → the n-th Fibonacci number (fib(0) = 0, fib(1) = 1), for n from 0 to 70. Out of range gives 0. */
export function fib(n) {
  if (!int(n) || n > 70) return 0;
  let a = 0, b = 1;
  for (let i = 0; i < n; i++) { const c = a + b; a = b; b = c; }
  return a;
}

/** share(e) → the exact share of a part at exponent e on the golden ladder: kappa to the e, over 1. */
export function share(e) { return { num: zpow(KAPPA_Z, e), den: 1 }; }
/** part(c) → the exact share of one of c equal parts: 1 over c. Fewer than one part is no share. */
export function part(c) { return int(c) && c >= 1 ? { num: [1, 0], den: c } : { num: [0, 0], den: 1 }; }
/** shareValue(s) → the share as a float. */
export function shareValue(s) {
  const o = s instanceof Object ? s : {};
  return pair(o.num) && int(o.den) && o.den >= 1 ? zval(o.num) / o.den : NaN;
}

const gcd = (a, b) => { let x = a, y = b; while (y !== 0) { const t = x % y; x = y; y = t; } return x; };
// the whole-number sum handed to the axiom floor: "0 + 3 - 2 + ..." is a sum the-seed works out exactly
const ask = (terms) => terms.reduce((s, t) => s + (Math.sign(t) === -1 ? ' - ' : ' + ') + String(Math.abs(t)), '0');

/** conserved(shares) → { exact, sum, den, floor }: do these shares add up to exactly one? sum is the Z[phi] pair of the
 *  numerators over the common denominator den, added here; floor is the axiom floor's own ruling, which works the two
 *  whole-number sums out again by itself and is true only when the first is den and the second is nought. exact is the
 *  floor's ruling. A list that is not a list of shares, or whose numbers leave the whole numbers a double holds, is
 *  not exact. */
export function conserved(shares) {
  const list = Array.isArray(shares) ? shares : [];
  if (!list.every((s) => s instanceof Object && pair(s.num) && int(s.den) && s.den >= 1)) return { exact: false, sum: [0, 0], den: 1, floor: false };
  const den = list.reduce((d, s) => (d * s.den) / gcd(d, s.den), 1);
  if (!int(den)) return { exact: false, sum: [0, 0], den: 1, floor: false };
  const as = list.map((s) => s.num[0] * (den / s.den)), bs = list.map((s) => s.num[1] * (den / s.den));
  if (!as.every(int)) return { exact: false, sum: [0, 0], den, floor: false };
  if (!bs.every(int)) return { exact: false, sum: [0, 0], den, floor: false };
  const sum = [as.reduce((x, y) => x + y, 0), bs.reduce((x, y) => x + y, 0)];
  const first = arith(ask(as)) === BigInt(den), second = arith(ask(bs)) === 0n;
  const floor = first ? second : false;
  return { exact: floor, sum, den, floor };
}

/** drift(density, survival) → how far the tracked product is from one: |density · survival − 1|. Not a number counts as
 *  infinitely far, so a broken ledger can never pass a bound. */
export function drift(density, survival) {
  if (typeof density !== 'number') return Infinity;
  if (typeof survival !== 'number') return Infinity;
  const p = density * survival;
  return Number.isFinite(p) ? Math.abs(p - 1) : Infinity;
}
