// verdict.mjs — THE CONTROLS AND THE RULING. The controls are declared here, in the kernel, before anything is measured;
// a measure is ruled on by one rule, written here, and the rule cannot be talked round.
//   MEASURED  the circuit beat EVERY control named for that measure, by the sealed margin, in the sealed share of seeds
//   VOID      it did not: the measure says nothing in the circuit's favour, and the page says VOID
// A control is not a strawman: the SCRIPT is the rule every ant simulation uses, and it is allowed to win.
const num = (x) => typeof x === 'number' && Number.isFinite(x);
const list = (x) => (Array.isArray(x) ? x.filter(num) : []);

export const CONTROLS = Object.freeze({
  random: { name: 'RANDOM', what: 'identical ants, every synaptic weight drawn at random, no learning', asks: 'is the wiring doing anything at all' },
  scripted: { name: 'SCRIPTED', what: 'the ordinary rule: turn toward the antenna that smells more of what you are looking for', asks: 'does a measured circuit beat a hand-written heuristic' },
  'ablate-cx': { name: 'NO COMPASS', what: 'the ring attractor silenced; everything else intact', asks: 'is the compass what gets the ant home', mustBreak: 'home vector', mustSpare: 'odour learning' },
  'ablate-mb': { name: 'NO MUSHROOM BODY', what: 'the Kenyon cells silenced; everything else intact', asks: 'is the mushroom body what learns the odour', mustBreak: 'odour learning', mustSpare: 'home vector' },
  frozen: { name: 'NO LEARNING', what: 'the whole circuit intact, plasticity off', asks: 'does learning add anything to the wiring' },
  'coord-off': { name: 'NO COORDINATOR', what: 'the entropy coordinator replaced by a constant', asks: 'does the coordinator add anything' },
});
export const MARGIN = 1.25, WINS = 0.75;        // a win is 25 % better on the mean AND better in three seeds of four

/** versus(circuit, control, higherIsBetter) → { n, ratio, wins, beats } for one control: ratio is circuit over control
 *  (or control over circuit when lower is better) on the means; wins is the share of paired seeds the circuit won.
 *  beats needs ratio >= MARGIN and wins >= WINS. Unpaired or empty lists never beat. */
export function versus(circuit, control, higherIsBetter) {
  const a = list(circuit), b = list(control), n = Math.min(a.length, b.length);
  if (n === 0 || a.length !== b.length) return { n: 0, ratio: NaN, wins: NaN, beats: false };
  const ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
  const up = higherIsBetter === true;
  let won = 0;
  for (let i = 0; i !== n; i++) if (up ? a[i] > b[i] : a[i] < b[i]) won += 1;
  const ratio = up ? ma / mb : mb / ma;                                  // a control that scored nothing gives Infinity, or NaN when both did
  const wins = won / n;
  return { n, ratio, wins, beats: ratio >= MARGIN && wins >= WINS };
}

/** rule(results) → 'MEASURED' when every comparison beats, else 'VOID'. No comparisons at all is VOID. */
export function rule(results) {
  const r = Array.isArray(results) ? results : [];
  if (r.length === 0) return 'VOID';
  return r.every((x) => x && x.beats === true) ? 'MEASURED' : 'VOID';
}

/** band(value, lo, hi) → 'MET' when lo <= value <= hi, else 'RED': for a prediction that is a bar and not a contest. */
export function band(value, lo, hi) {
  if (!num(value) || !num(lo) || !num(hi)) return 'RED';
  return value >= lo && value <= hi ? 'MET' : 'RED';
}

/** dissociation(broke, spared) → 'HELD' when an ablation broke what its circuit is for AND spared the other's job;
 *  'DECORATION' when it broke nothing; 'UNSPARING' when it broke both. */
export function dissociation(broke, spared) {
  if (broke !== true) return 'DECORATION';
  return spared === true ? 'HELD' : 'UNSPARING';
}

// ---------------------------------------------------------------------------------------------------------------------
// THE PLAN: which control answers which question, written down before a single sealed number existed. A measure is ruled
// MEASURED only when the circuit beats every control named for it. `higher` says which way is better. The arm 'night' is
// the circuit with no daylight.
export const PLAN = Object.freeze([
  { id: 'home-vector', stat: 'hvRatio', higher: false, controls: ['ablate-cx', 'random'], asks: 'does the ring attractor hold the way home' },
  { id: 'food', stat: 'ratePerK', higher: true, controls: ['random', 'scripted'], asks: 'does the circuit bring home more food than random wiring, and than the ordinary rule' },
  { id: 'food-without-compass', stat: 'ratePerK', higher: true, controls: ['ablate-cx'], asks: 'is the compass worth food' },
  { id: 'food-without-mushroom-body', stat: 'ratePerK', higher: true, controls: ['ablate-mb'], asks: 'is the mushroom body worth food' },
  { id: 'food-without-learning', stat: 'ratePerK', higher: true, controls: ['frozen'], asks: 'is learning worth food' },
  { id: 'food-without-coordinator', stat: 'ratePerK', higher: true, controls: ['coord-off'], asks: 'is the coordinator worth food' },
  { id: 'first-trail', stat: 'firstTrail', higher: false, controls: ['random', 'scripted', 'ablate-cx'], asks: 'does a straight trail from food to nest appear sooner' },
  { id: 'odour-choice', stat: 'choiceShare', higher: true, controls: ['frozen', 'ablate-mb'], asks: 'do ants that were rewarded choose the rewarded odour' },
  { id: 'compass-by-day', stat: 'hvRatio', higher: false, controls: ['night'], asks: 'is the home vector better with the sky than on turns alone' },
]);
// bars that are not contests: the circuit's own number must fall inside them
export const BANDS = Object.freeze([
  { id: 'sparsity', stat: 'sparsityPct', lo: 5, hi: 10, asks: 'do 5 to 10 per cent of Kenyon cells fire, as measured in the fly' },
  { id: 'home-vector-size', stat: 'hvRatio', lo: 0, hi: 0.25, asks: 'is the home vector within a quarter of the distance' },
]);
// each ablation must break what its circuit is for and spare what the other is for
export const DISSOCIATIONS = Object.freeze([
  { id: 'no-compass', arm: 'ablate-cx', breaks: 'home-vector', spares: 'odour-choice' },
  { id: 'no-mushroom-body', arm: 'ablate-mb', breaks: 'odour-choice', spares: 'home-vector' },
]);

const column = (table, arm, stat) => { const a = table instanceof Object ? table[arm] : null; return a instanceof Object ? a[stat] : null; };
const average = (values) => { const v = list(values); return v.length === 0 ? NaN : v.reduce((s, x) => s + x, 0) / v.length; };

/** judge(table) → { measures, bands, dissociations }: every ruling the plan calls for. table: { arm: { stat: [one
 *  value per seed] } }, the circuit under 'circuit'. A measure's ruling is rule() over the circuit versus each of its
 *  controls; a band's is band() on the circuit's mean; a dissociation is HELD when the circuit beats the ablated arm on
 *  the measure it must break AND the ablated arm still beats that other measure's own controls. Total: a table with
 *  holes in it rules VOID, RED and DECORATION, never a throw. */
export function judge(table) {
  const measures = PLAN.map((m) => {
    const comparisons = m.controls.map((c) => ({ control: c, ...versus(column(table, 'circuit', m.stat), column(table, c, m.stat), m.higher) }));
    return { id: m.id, stat: m.stat, asks: m.asks, ruling: rule(comparisons), comparisons };
  });
  const bands = BANDS.map((b) => { const value = average(column(table, 'circuit', b.stat)); return { id: b.id, stat: b.stat, asks: b.asks, lo: b.lo, hi: b.hi, value, ruling: band(value, b.lo, b.hi) }; });
  const dissociations = DISSOCIATIONS.map((d) => {
    const broken = PLAN.find((m) => m.id === d.breaks), kept = PLAN.find((m) => m.id === d.spares);
    const broke = versus(column(table, 'circuit', broken.stat), column(table, d.arm, broken.stat), broken.higher);
    const spared = kept.controls.filter((c) => c !== d.arm).map((c) => ({ control: c, ...versus(column(table, d.arm, kept.stat), column(table, c, kept.stat), kept.higher) }));
    return { id: d.id, arm: d.arm, breaks: d.breaks, spares: d.spares, broke, spared, ruling: dissociation(broke.beats, rule(spared) === 'MEASURED') };
  });
  return { measures, bands, dissociations };
}
