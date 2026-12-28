// verdict.mjs — THE PLAN AND THE RULING. Which arm answers which question is declared here, in the kernel, before
// anything is measured, and each of the thirteen rulings is given by one rule that cannot be talked round. The rules
// themselves are konomi-colony's, cut out of its sealed kernel by name (vendor/konomi-colony/verdict-core.mjs):
//   versus(a, b, higherIsBetter)   beats only when the mean is better by the MARGIN (1.25) AND it is better in at least
//                                  the WINS share (0.75) of paired seeds. Unpaired or empty lists never beat.
//   rule(comparisons)              MEASURED when every comparison beats, else VOID
//   and one rule of this build's own: a contest in which an arm grew no body to measure is UNMEASURABLE, not VOID
//   band(value, lo, hi)            MET inside the bar, else RED
//   dissociation(broke, spared)    HELD when the ablation broke one thing and spared the other; DECORATION when it
//                                  broke nothing; UNSPARING when it broke both
// A control is not a strawman. The stored blueprint is handed the answer and is allowed to win, and it is predicted to.
// Pure and total: a table with holes in it rules UNMEASURABLE, RED and DECORATION, never a throw.
import { MARGIN, WINS, versus, rule, band, dissociation } from '../vendor/konomi-colony/verdict-core.mjs';

export { MARGIN, WINS };
const num = (x) => typeof x === 'number' && Number.isFinite(x);
// own(o, k): a value the object holds under that name, read without running anything: a getter is never called (an
// accessor's descriptor has no value), a name that is not a string is never turned into one
function own(o, k) {
  if (!(o instanceof Object)) return undefined;
  if (typeof k !== 'string') return undefined;
  const d = Object.getOwnPropertyDescriptor(o, k);
  if (d === undefined) return undefined;
  return d.value;
}
const col = (table, arm, stat) => { const v = own(own(table, arm), stat); return Array.isArray(v) ? v : []; };
const mean = (v) => { const f = v.filter(num); return f.length === 0 ? NaN : f.reduce((s, x) => s + x, 0) / f.length; };

// heal fidelity is the Chamfer distance of the healed body from the body before the cut, in body lengths: lower is better
export const MEASURES = Object.freeze([
  { n: 1, id: 'heal-vs-uniform-rungs', stat: 'heal', higher: false, arm: 'law', controls: ['uniform'], predicted: 'MEASURED', asks: 'does the golden spacing of the rungs heal closer than even spacing' },
  { n: 2, id: 'heal-vs-random-rungs', stat: 'heal', higher: false, arm: 'law', controls: ['random'], predicted: 'MEASURED', asks: 'does the golden spacing heal closer than random spacing' },
  { n: 3, id: 'heal-vs-no-junctions', stat: 'heal', higher: false, arm: 'law', controls: ['nojunction'], predicted: 'MEASURED', asks: 'does a body with junctions heal closer than one with none' },
  { n: 5, id: 'heal-vs-stored-blueprint', stat: 'heal', higher: false, arm: 'law', controls: ['blueprint'], predicted: 'VOID', asks: 'does local signalling heal closer than a build that kept a copy of the answer' },
  { n: 10, id: 'channels-127', stat: 'heal', higher: false, arm: 'law', controls: ['channels63', 'channels255'], predicted: 'VOID', asks: 'does a 127-channel field heal closer than 63, and than 255' },
  { n: 12, id: 'floor-predicts-failure', stat: 'failUnder', against: 'failOver', higher: true, arm: 'law', controls: ['law'], predicted: 'MEASURED', asks: 'do the cells under the survival floor fail more often than the cells over it' },
]);
// bars that are not contests: a number must fall inside them
export const BANDS = Object.freeze([
  { n: 7, id: 'product-conserved', stat: 'drift', arm: '*', lo: 0, hi: 1e-12, worst: true, predicted: 'MET', asks: 'does density x survival stay at one, on every tick of every arm' },
  { n: 8, id: 'same-on-every-adapter', stat: 'adaptersAgree', arm: 'adapters', lo: 1, hi: 1, predicted: 'MET', asks: 'is the genome and the body byte-identical on the graphics card, on the software adapter and on the CPU kernel' },
  { n: 9, id: 'distinct-genomes', stat: 'distinctShare', arm: 'genomes', lo: 1, hi: 1, predicted: 'MET', asks: 'does every file of the test set get a genome of its own' },
  { n: 11, id: 'scrambled-differs', stat: 'twinDistance', arm: 'twin', lo: 0.01, hi: 1, predicted: 'MET', asks: 'do the same bytes in a shuffled order grow a measurably different body' },
  { n: 13, id: 'golden-angle', stat: 'divergence', arm: 'disc', lo: 134.5, hi: 140.5, predicted: 'MET', asks: 'does the angle between successive organisers on the flat disc settle at the golden angle, 137.5 degrees' },
]);
// an ablation must break one thing and spare another, as a pattern
export const PATTERNS = Object.freeze([
  { n: 4, id: 'no-junctions-pattern', arm: 'nojunction', breaks: 'heal', spares: 'growth', predicted: 'HELD', asks: 'does closing the junctions break healing and spare growth' },
  { n: 6, id: 'flat-voltage-pattern', arm: 'flat', breaks: 'form', spares: 'regrowth', predicted: 'HELD', asks: 'does flattening the voltage rebuild the wrong form, rather than no form' },
]);
export const SPARED = Object.freeze({ growthShare: 0.5, regrowthShare: 0.5 });    // what counts as growth, and as regrowth, still happening

/** share(list, test) → the share of a list's numbers that pass a test. An empty list has share 0. */
export function share(list, test) {
  const v = (Array.isArray(list) ? list : []).filter(num);
  if (v.length === 0 || typeof test !== 'function') return 0;
  return v.filter(test).length / v.length;
}

/** bodied(table, arm) → the arm grew a body there is something to measure on: whole, within the step budget, in at
 *  least the WINS share of seeds. An arm that did not leaves every contest it is in UNMEASURABLE. */
export function bodied(table, arm) { return share(col(table, arm, 'whole'), (x) => x === 1) >= WINS; }

/** stillGrows(table, arm) → growth is spared in that arm: it grew a body (bodied), and its mean cell count is at least
 *  SPARED.growthShare of the law's. */
export function stillGrows(table, arm) {
  const m = mean(col(table, arm, 'grown')), law = mean(col(table, 'law', 'grown'));
  return bodied(table, arm) && num(m) && num(law) && law > 0 && m / law >= SPARED.growthShare;
}
/** stillRegrows(table, arm) → the arm put back, on the mean and in at least the WINS share of seeds, at least
 *  SPARED.regrowthShare of the cells the cut took: it rebuilt a form, whatever form. */
export function stillRegrows(table, arm) {
  const v = col(table, arm, 'regrownShare');
  return num(mean(v)) && mean(v) >= SPARED.regrowthShare && share(v, (x) => x >= SPARED.regrowthShare) >= WINS;
}

/** judge(table) → { measures, bands, patterns }: all thirteen rulings. table: { arm: { stat: [one value a seed] } }. */
export function judge(table) {
  const measures = MEASURES.map((m) => {
    const comparisons = m.controls.map((c) => ({ control: c, ...versus(col(table, m.arm, m.stat), col(table, c, m.against || m.stat), m.higher) }));
    // a contest is only a contest between bodies: an arm that grew none leaves it unmeasurable, and is named
    const bodiless = [...new Set([m.arm, ...m.controls])].filter((a) => !bodied(table, a));
    return { n: m.n, id: m.id, stat: m.stat, asks: m.asks, predicted: m.predicted, value: mean(col(table, m.arm, m.stat)), ruling: bodiless.length === 0 ? rule(comparisons) : 'UNMEASURABLE', bodiless, comparisons };
  });
  const bands = BANDS.map((b) => {
    const arms = b.arm === '*' ? Object.keys(table instanceof Object ? table : {}) : [b.arm];
    const all = arms.flatMap((a) => col(table, a, b.stat)).filter(num);
    const value = all.length === 0 ? NaN : b.worst ? all.reduce((s, x) => Math.max(s, x), -Infinity) : all.reduce((s, x) => s + x, 0) / all.length;
    return { n: b.n, id: b.id, stat: b.stat, asks: b.asks, predicted: b.predicted, lo: b.lo, hi: b.hi, value, count: all.length, ruling: band(value, b.lo, b.hi) };
  });
  const patterns = PATTERNS.map((p) => {
    const broke = versus(col(table, 'law', 'heal'), col(table, p.arm, 'heal'), false);
    const spared = p.spares === 'growth' ? stillGrows(table, p.arm) : stillRegrows(table, p.arm);
    return { n: p.n, id: p.id, arm: p.arm, breaks: p.breaks, spares: p.spares, asks: p.asks, predicted: p.predicted, broke, spared, ruling: dissociation(broke.beats, spared) };
  });
  return { measures, bands, patterns };
}
