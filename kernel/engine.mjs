// engine.mjs — ONE TICK OF THE TANK, AND THE RUN AROUND IT. A tick is: the organisers listen and spawn, the lobes fill,
// (after a cut) the wound wave moves, the awake cells regrow and starve, and then the field takes its substeps.
//   levels(tree, r1sq, blind)   the squared lobe radius for every level of a ladder
//   loudness(tree, blind)       the signal strength for every level: its share of full strength, a whole number
//   start(o)                    a tank with the root organiser planted in the middle
//   step(b)                     one tick                         growTo(b, max)  tick until the body is whole
//   wound(b, arm, pct)          the sealed cut, with what the arm does at the cut
//   census(b)                   what the readout shows: cells, organisers a rung, the ledger's worst drift
// Pure given the body; nothing throws.
import { MODEL, ARMS } from './params.mjs';
import { ORG, newBody, siteOf, birth, crown, living, restOf } from './body.mjs';
import { fieldTick } from './field.mjs';
import { fill, spawn, whole } from './grow.mjs';
import { wave, regrow, starve } from './heal.mjs';
import { cutPlane, flatten } from './cut.mjs';
import { keep, restore } from './blueprint.mjs';
import { build, sized, radius2Golden, radius2Ratio, loudnessGolden, loudnessRatio, rungShares } from './ladder.mjs';
import { conserved, drift } from './phi.mjs';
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
  crown(b, at, 0, 0, r2ByLevel[0]);
  return b;
}

/** step(b) → one tick. Returns what happened in it. */
export function step(b) {
  const made = spawn(b), filled = fill(b);
  let fired = 0, regrown = 0, starved = 0, copied = 0;
  if (b.cut) { if (b.copy) copied = restore(b); else { fired = wave(b); regrown = regrow(b); starved = starve(b); } }
  fieldTick(b, living(b));
  b.tick += 1;
  return { made: made.length, filled, fired, regrown, starved, copied };
}

/** growTo(b, max) → tick until the body is whole, or for max ticks. Returns the number of ticks taken. */
export function growTo(b, max) {
  const budget = int(max) && max > 0 ? max : MODEL.GROW_MAX;
  let t = 0;
  while (t < budget && !whole(b)) { step(b); t++; }
  return t;
}

/** wound(b, pct) → the sealed cut: the blueprint arm keeps its copy first, the body is cut at the plane, and the
 *  flat-voltage arm is flattened. { x, removed, flatLevel }. */
export function wound(b, pct) {
  const arm = ARMS[b.arm] || ARMS.law;
  if (arm.blueprint) keep(b);
  const c = cutPlane(b, pct);
  return { x: c.x, removed: c.removed, flatLevel: arm.flat ? flatten(b) : -1 };
}

/** census(b) → { cells, organisers, rungs: [{ rung, alive, of, whole }], drift }: how many organisers each rung holds
 *  of those the ladder names, whether each rung's shares add up to exactly one, and the worst |density x survival − 1|
 *  over every living organiser's ledger. */
export function census(b) {
  const here = b.org.filter((o) => o.site !== -1).map((o) => o.ord), nodes = b.tree.nodes;
  const shares = rungShares(b.tree, here);
  const rungs = shares.map((s, n) => ({ rung: n, alive: s.length, of: b.tree.counts[n], whole: conserved(s).exact }));
  let worst = 0;
  for (const ord of here) { const d = drift(nodes[ord].density, nodes[ord].survival); if (d > worst) worst = d; }
  return { cells: b.cells, organisers: here.length, rungs, drift: worst };
}
