// ladder.mjs — THE RUNGS. A body is a tree of organisers, rung by rung, and the ladder says how many organisers each
// rung holds and what share of the body's signal each one carries.
//   golden   the law. Every organiser is ripe (two children: one ripe, taking kappa of its share, and one young, taking
//            kappa squared) or young (one child, ripe, taking its whole share). Rung n then holds fib(n+1) ripe
//            organisers at kappa^n and fib(n) young ones at kappa^(n+1): fib(n+2) organisers whose shares add up to
//            exactly one. The density of the rung is phi^n and the survival is kappa^n.
//   uniform  the same number of rungs between the same two ends, evenly spaced: 1, 4, 8, 11, 14, 18, 21 for seven rungs.
//   random   the same ends, the rungs between them at seeded random places, in order.
// On the two re-spaced ladders the children are dealt to the parents in turn and every organiser of a rung carries an
// equal part of it, so every rung of every ladder adds up to one and every ladder spends the same volume.
// The tree is the same wherever it is computed: whole numbers only, and a radius is an exact inequality (no root, no
// power). Pure and total.
import { PHI, KAPPA, PHI_Z, zpow, fib, share, part } from './phi.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';

export const KINDS = Object.freeze(['golden', 'uniform', 'random']);
export const MAX_RUNGS = 12;
const STREAM = 0x1add;
const int = (x) => Number.isInteger(x);
const div = (a, b) => (a - (a % b)) / b;                    // whole division of whole numbers, no rounding anywhere

// how many rungs: a whole number from 1 to MAX_RUNGS, or 1
function rungsOf(rungs) {
  if (!int(rungs)) return 1;
  if (rungs > MAX_RUNGS) return 1;
  return Math.max(1, rungs);
}
/** counts(kind, rungs, key) → how many organisers each rung holds. rungs is 1 to MAX_RUNGS; an unknown kind is golden.
 *  Every ladder starts at one organiser and ends at the golden ladder's last count; the rungs between are the golden
 *  ladder's, or evenly spaced, or at seeded random places put in order. */
export function counts(kind, rungs, key) {
  const R = rungsOf(rungs), last = fib(R + 1), out = Array.from({ length: R }, (_, n) => fib(n + 2));
  const between = out.slice(1, -1);                              // the rungs that are neither the first nor the last
  if (kind === 'uniform') out.splice(1, between.length, ...between.map((_, k) => div(2 * (R - 1) + 2 * (k + 1) * (last - 1) + (R - 1), 2 * (R - 1))));
  if (kind === 'random') out.splice(1, between.length, ...between.map((_, k) => 1 + Math.floor(uni(key, k + 1, R, STREAM) * last)).sort((a, b) => a - b));
  return out;
}

/** build(kind, rungs, key) → { kind, rungs, counts, nodes }: the tree in its one canonical order (rung by rung, parents
 *  in order, children in slot order). Each node: ord (its place in that order, which is also its code), rung, parent
 *  (an ord, −1 for the root), slot, young, kids, level (the exponent of its share on the golden ladder, its rung on the
 *  others), share (exact), and the two float ledgers density and survival, each carried forward by its own
 *  multiplications from the parent's. */
export function build(kind, rungs, key) {
  const k = KINDS.includes(kind) ? kind : 'golden', c = counts(k, rungs, key), R = c.length;
  const nodes = [{ ord: 0, rung: 0, parent: -1, slot: 0, young: false, kids: 0, level: 0, share: part(1), density: 1, survival: 1 }];
  let from = 0;
  for (let n = 0; n + 1 < R; n++) {
    const to = nodes.length;
    for (let j = from; j !== to; j++) {
      const p = nodes[j], jr = j - from;
      const kids = k === 'golden' ? (p.young ? 1 : 2) : div((jr + 1) * c[n + 1], c[n]) - div(jr * c[n + 1], c[n]);
      p.kids = kids;
      for (let q = 0; q !== kids; q++) {
        const node = { ord: nodes.length, rung: n + 1, parent: p.ord, slot: q, young: false, kids: 0, level: n + 1, share: part(c[n + 1]), density: (p.density * c[n + 1]) / c[n], survival: (p.survival * c[n]) / c[n + 1] };
        if (k === 'golden') {
          node.young = !p.young && q === 1;
          node.level = p.young ? p.level : p.level + 1 + q;
          node.share = share(node.level);
          node.density = p.young ? p.density : q === 0 ? p.density * PHI : p.density * PHI * PHI;
          node.survival = p.young ? p.survival : q === 0 ? p.survival * KAPPA : p.survival * KAPPA * KAPPA;
        }
        nodes.push(node);
      }
    }
    from = to;
  }
  return { kind: k, rungs: R, counts: c, nodes };
}

// a size this file works in exactly: a whole number from 1 to 4,096
function size(x) {
  if (!int(x)) return false;
  if (x < 1) return false;
  return x <= 4096;
}
// a signal strength: a whole number from 1 to 2^30
function strength(x) {
  if (!int(x)) return false;
  if (x < 1) return false;
  return x <= 2 ** 30;
}
// m^3 · q^2 <= r^3 · p^2, in exact whole numbers
const fitsRatio = (m, p, q, r) => BigInt(m) ** 3n * BigInt(q) ** 2n <= BigInt(r) ** 3n * BigInt(p) ** 2n;
// m^3 · phi^(2e) <= r^3, exactly: with phi^(2e) = a + b·phi and phi = (1 + root 5) / 2 it reads
// m^3 · b · root5 <= 2 r^3 − m^3 (2a + b), which is settled by squaring both sides when the right side is not negative
function fitsGolden(m, e, r) {
  const [a, b] = zpow(PHI_Z, 2 * e), m3 = BigInt(m) ** 3n;
  const right = 2n * BigInt(r) ** 3n - m3 * (2n * BigInt(a) + BigInt(b)), left = m3 * BigInt(b);
  return right >= 0n && 5n * left * left <= right * right;
}
const largest = (fits, cap) => { let m = 0; while (m < cap && fits(m + 1)) m++; return m; };

/** radius2Ratio(p, q, r1sq) → the squared radius of a lobe holding p/q of the volume of the root lobe (whose squared
 *  radius is r1sq): the largest whole m with m^3 q^2 <= r1sq^3 p^2. Nothing sensible in gives 0. */
export function radius2Ratio(p, q, r1sq) {
  if (!size(p)) return 0;
  if (!size(q)) return 0;
  if (!size(r1sq)) return 0;
  return largest((m) => fitsRatio(m, p, q, r1sq), 4 * r1sq);
}
/** radius2Golden(e, r1sq) → the squared radius of a lobe holding kappa^e of the root lobe's volume: the largest whole m
 *  with m^3 phi^(2e) <= r1sq^3, settled exactly. */
export function radius2Golden(e, r1sq) {
  if (!int(e)) return 0;
  if (e < 0) return 0;
  if (e > 15) return 0;
  if (!size(r1sq)) return 0;
  return largest((m) => fitsGolden(m, e, r1sq), r1sq);
}

/** loudnessGolden(e, amp) → the whole-number signal strength of an organiser holding kappa^e of the body: the largest
 *  whole m with m · phi^e <= amp, settled exactly (m · b · root5 <= 2 amp − m (2a + b), squared). */
export function loudnessGolden(e, amp) {
  if (!int(e)) return 0;
  if (e < 0) return 0;
  if (e > 30) return 0;
  if (!strength(amp)) return 0;
  const [a, b] = zpow(PHI_Z, e).map(BigInt), A = BigInt(amp);
  const fits = (m) => { const right = 2n * A - m * (2n * a + b), left = m * b; return right >= 0n && 5n * left * left <= right * right; };
  let lo = 0n, hi = A;
  while (lo < hi) { const mid = (lo + hi + 1n) >> 1n; if (fits(mid)) lo = mid; else hi = mid - 1n; }
  return Number(lo);
}
/** loudnessRatio(c, amp) → the signal strength of one of c equal organisers: amp over c, rounded down. */
export function loudnessRatio(c, amp) {
  if (!int(c)) return 0;
  if (c < 1) return 0;
  if (!strength(amp)) return 0;
  return div(amp, c);
}

/** sized(tree, r1sq, blind) → the tree with r2 (the squared lobe radius, a whole number) on every node. With blind, the
 *  ladder's shares are ignored: every lobe gets the same volume, the whole budget (one root volume a rung) split evenly. */
export function sized(tree, r1sq, blind) {
  const t = tree instanceof Object && Array.isArray(tree.nodes) ? tree : { kind: 'golden', rungs: 0, counts: [], nodes: [] };
  const flat = blind === true ? radius2Ratio(t.rungs, t.nodes.length, r1sq) : 0;
  const nodes = t.nodes.map((n) => ({ ...n, r2: blind === true ? flat : t.kind === 'golden' ? radius2Golden(n.level, r1sq) : radius2Ratio(1, t.counts[n.rung], r1sq) }));
  return { kind: t.kind, rungs: t.rungs, counts: t.counts, nodes };
}

/** rungShares(tree, present) → for each rung, the exact shares of the organisers that are present (present is a list
 *  or a set of ords; leave it out for all of them). conserved() of a rung's list says whether that rung is whole. */
export function rungShares(tree, present) {
  const t = tree instanceof Object && Array.isArray(tree.nodes) ? tree : { rungs: 0, nodes: [] };
  const has = present === undefined ? null : new Set(present instanceof Set ? present : Array.isArray(present) ? present : []);
  const out = Array.from({ length: t.rungs }, () => []);
  for (const n of t.nodes) if ((has === null || has.has(n.ord)) && out[n.rung]) out[n.rung].push(n.share);
  return out;
}
