// engine.mjs — ONE TICK OF THE TANK, AND THE RUN AROUND IT. A tick is: the organisers listen and spawn, the lobes fill,
// (after a cut) the wound wave moves, the awake cells regrow and starve, and then the field takes its substeps.
//   levels(tree, r1sq, blind)   the squared lobe radius for every level of a ladder
//   loudness(tree, blind)       the signal strength for every level: its share of full strength, a whole number
//   start(o)                    a tank with the root organiser planted in the middle
//   step(b)                     one tick  =  stepBody(b), the cells' half  +  the field's half  +  tock(b), the clock
//   growTo(b, max)              tick until the body is whole
//   cutWith(b, cut)             a cut from its record, with what the arm does at a cut      wound(b, pct)  the sealed cut
//   ledger(b)                   the worst |density x survival − 1| over the living organisers, this tick
//   census(b)                   what the readout shows: cells, organisers a rung, whether each rung adds up to one
// Pure given the body; nothing throws.
import { MODEL, ARMS } from './params.mjs';
import { ORG, newBody, siteOf, birth, living, restOf, isBody } from './body.mjs';
import { fieldTick } from './field.mjs';
import { fill, spawn, whole, enthrone } from './grow.mjs';
import { wave, regrow, starve } from './heal.mjs';
import { planeFor, taken, excise, flatten } from './cut.mjs';
import { keep, restore } from './blueprint.mjs';
import { build, sized, radius2Golden, radius2Ratio, loudnessGolden, loudnessRatio } from './ladder.mjs';
import { conserved, drift, share, part } from './phi.mjs';
import { traits } from './genome.mjs';

const int = (x) => Number.isInteger(x);

/** levels(tree, r1sq, blind) → [squared lobe radius of level 0, of level 1, ...]. On the golden ladder a level is the
 *  exponent of the share (0 to the number of rungs); on the others it is the rung. A blind body has one size. */
export function levels(tree, r1sq, blind) {
  const t = tree instanceof Object && Array.isArray(tree.nodes) ? tree : { kind: 'golden', rungs: 0, counts: [], nodes: [] };
  const top = t.kind === 'golden' ? t.rungs : t.rungs - 1, out = [];
  for (let l = 0; l <= top; l++) out.push(blind === true ? radius2Ratio(t.rungs, t.nodes.length, r1sq) : t.kind === 'golden' ? radius2Golden(l, r1sq) : radius2Ratio(1, t.counts[l], r1sq));
  return out;
}

/** loudness(tree, blind) → [signal strength of level 0, of level 1, ...]: each level's share of AMP, in whole numbers.
 *  A blind body tracks no survival: every organiser speaks at full strength. */
export function loudness(tree, blind) {
  const t = tree instanceof Object && Array.isArray(tree.nodes) ? tree : { kind: 'golden', rungs: 0, counts: [], nodes: [] };
  const top = t.kind === 'golden' ? t.rungs : t.rungs - 1, out = [];
  for (let l = 0; l <= top; l++) out.push(blind === true ? MODEL.AMP : t.kind === 'golden' ? loudnessGolden(l, MODEL.AMP) : loudnessRatio(t.counts[l], MODEL.AMP));
  return out;
}

/** start(o) → a tank holding one cell: the root organiser, in the middle. o: { arm, genome (a foldsig: its traits and
 *  its dice key are read off it), key (a dice key, when there is no genome), G, stages, rungs, r1sq }. */
export function start(o) {
  const q = o instanceof Object ? o : {}, arm = ARMS[q.arm] || ARMS.law;
  const rungs = int(q.rungs) ? q.rungs : MODEL.RUNGS, r1sq = int(q.r1sq) ? q.r1sq : MODEL.R1SQ;
  const t = q.genome === undefined ? null : traits(q.genome), key = t !== null ? t.key : q.key;
  const tree = sized(build(arm.ladder, rungs, key), r1sq, arm.blind), r2ByLevel = levels(tree, r1sq, arm.blind);
  const b = newBody({ G: q.G, stages: q.stages, tree, key, junctions: arm.junctions, blind: arm.blind, r2ByLevel, loudByLevel: loudness(tree, arm.blind), shapes: t !== null ? t.shapes : [], pulls: t !== null ? t.pulls : [], lean: t !== null ? t.lean : null });
  b.arm = ARMS[q.arm] ? q.arm : 'law';
  b.genome = t !== null && t.valid ? t.name : null;
  const mid = b.G >> 1, at = siteOf(b, mid, mid, mid);
  birth(b, at, { lobe: 0, ox: 0, oy: 0, oz: 0, flag: ORG, rest: 0, V: restOf(0) });
  enthrone(b, at, 0, 0);
  return b;
}

/** stepBody(b) → the cells' half of a tick: the organisers listen and spawn, the lobes fill, and after a cut the wave
 *  moves and the woken cells regrow and starve (or, in the arm that kept a copy, the copy is restored). The field's
 *  half is fieldTick, which a graphics card can take over. Returns what happened. */
export function stepBody(b) {
  if (!isBody(b)) return { made: 0, filled: 0, fired: 0, regrown: 0, starved: 0, copied: 0 };
  const made = spawn(b), filled = fill(b);
  let fired = 0, regrown = 0, starved = 0, copied = 0;
  if (b.cut) { if (b.copy) copied = restore(b); else { fired = wave(b); regrown = regrow(b); starved = starve(b); } }
  return { made: made.length, filled, fired, regrown, starved, copied };
}

/** tock(b) → the tick is over: the clock moves on by one. Returns the new tick. */
export function tock(b) {
  if (!isBody(b)) return 0;
  b.tick += 1;
  return b.tick;
}

/** step(b) → one tick: the cells' half, the field's half, the clock. Returns what happened in it. */
export function step(b) {
  const did = stepBody(b);
  if (!isBody(b)) return did;
  fieldTick(b, living(b));
  tock(b);
  return did;
}

/** growTo(b, max) → tick until the body is whole, or for max ticks. Returns the number of ticks taken. */
export function growTo(b, max) {
  if (!isBody(b)) return 0;
  const budget = int(max) && max > 0 ? max : MODEL.GROW_MAX;
  let t = 0;
  while (t < budget && !whole(b)) { step(b); t++; }
  return t;
}

/** cutWith(b, cut) → make the cut a record describes (see cut.mjs), with what the body's arm does at a cut: the arm
 *  that is handed the answer keeps its copy first, once, of the body as it was before its first cut; the flat-voltage
 *  arm is flattened after every cut. A record that takes no cell changes nothing. { removed, flatLevel }. */
export function cutWith(b, cut) {
  if (!isBody(b)) return { removed: 0, flatLevel: -1 };
  const sites = taken(b, cut), arm = ARMS[b.arm] || ARMS.law;
  if (sites.length === 0) return { removed: 0, flatLevel: -1 };
  if (arm.blueprint && b.copy === null) keep(b);
  const removed = excise(b, sites);
  return { removed, flatLevel: arm.flat ? flatten(b) : -1 };
}

/** wound(b, pct) → the sealed cut: the far end of the body, by share of its cells. { x, removed, flatLevel }. */
export function wound(b, pct) {
  if (!isBody(b)) return { x: 0, removed: 0, flatLevel: -1 };
  const x = planeFor(b, pct).x, c = cutWith(b, { kind: 'share', pct });
  return { x, removed: c.removed, flatLevel: c.flatLevel };
}

/** ledger(b) → the worst |density x survival − 1| over every living organiser's own tracked numbers, this tick. An
 *  organiser whose ledger is not a number counts as infinitely far, so a broken ledger can never pass a bound. */
export function ledger(b) {
  if (!isBody(b)) return Infinity;
  let worst = 0;
  for (const o of b.org) if (o.site !== -1) worst = Math.max(worst, drift(o.density, o.survival));
  return worst;
}

/** census(b) → { cells, organisers, rungs: [{ rung, alive, of, whole }], whole, drift }: how many organisers each rung
 *  holds of those the ladder names, and whether the shares of the organisers that are THERE, each at the level it holds
 *  NOW, add up to exactly one. A rung is whole only then; the body is whole when every rung is. After a cut the sums
 *  fall short; a body healed at the wrong levels adds up to the wrong number, and is reported as wrong. */
export function census(b) {
  if (!isBody(b)) return { cells: 0, organisers: 0, rungs: [], whole: false, drift: Infinity };
  const nodes = b.tree.nodes, golden = b.tree.kind === 'golden';
  const shares = Array.from({ length: b.tree.rungs }, () => []);
  let organisers = 0;
  for (const o of b.org) if (o.site !== -1) { organisers += 1; const n = nodes[o.ord]; if (shares[n.rung]) shares[n.rung].push(golden ? share(o.level) : part(b.tree.counts[o.level] || 1)); }
  const rungs = shares.map((s, n) => ({ rung: n, alive: s.length, of: b.tree.counts[n], whole: conserved(s).exact }));
  return { cells: b.cells, organisers, rungs, whole: rungs.every((r) => r.whole), drift: ledger(b) };
}
