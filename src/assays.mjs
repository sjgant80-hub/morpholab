// assays.mjs — THE ASSAYS. Each is a harness around the gated kernels: it builds a tank, runs ticks, and hands what
// happened to kernel/measure.mjs and kernel/chamfer.mjs. It decides nothing the kernels do not.
//   heal      a file's body grown to maturity, cut at the sealed plane, healed for the sealed budget, and measured
//   twin      the same file in order and shuffled: how far apart are the two bodies
//   genomes   the first n files of the test set: how many genomes do they make
//   dish      the flat disc: the angle between successive organisers once the outward step has stopped shrinking
//   chains    the chain mode against real structures: how far the ladder's chain, the sequence-blind chain and random
//             walks are from each known C-alpha trace, after the best turn. Reported; nothing is ruled on it.
//   traced    one run written down tick by tick, for the diagrams: the counts, the ladder's sums, the voltage along the
//             body, and the body's outline at five moments
import { MODEL, ARMS } from '../kernel/params.mjs';
import { start, step, wound, census, ledger } from '../kernel/engine.mjs';
import { whole } from '../kernel/grow.mjs';
import { sample, scramble, digestHex } from '../kernel/seed.mjs';
import { genomeOf, nameOf } from '../kernel/genome.mjs';
import { healDistance, bodyLength } from '../kernel/chamfer.mjs';
import { sameForm } from '../kernel/shape.mjs';
import { failure, regrownShare, spread } from '../kernel/measure.mjs';
import { bodyDigest } from '../kernel/receipt.mjs';
import { startDisc, stepDisc, divergences } from '../kernel/disc.mjs';
import { fold, blind, walk } from '../kernel/chain.mjs';
import { rmsd } from '../kernel/kabsch.mjs';
import { stats } from '../kernel/measure.mjs';
import { living, xyz } from '../kernel/body.mjs';

export const TANK = Object.freeze({ G: 64 });
export const FLOOR_LEVEL = 4;                             // a lobe at this level or deeper is under the survival floor
export const DISH = Object.freeze({ G: 48, r0: 6, plasto: 48, count: 100, first: 256, last: 56, hold: 40 });

/** fileOf(seed, scrambled) → the bytes of the seed's file: the seed-th file of the built-in test set, shuffled on the
 *  seed's dice for the scrambled arm. */
export function fileOf(seed, scrambled) { const f = sample(seed); return scrambled === true ? scramble(f.bytes, seed) : f.bytes; }

/** grown(arm, seed, stages) → { b, ticks, drift }: the seed's file grown to maturity in that arm. */
export function grown(arm, seed, stages) {
  const a = ARMS[arm] || ARMS.law, b = start({ arm, genome: genomeOf(fileOf(seed, a.scramble)), G: TANK.G, stages });
  let ticks = 0, worst = 0;
  while (ticks < MODEL.GROW_MAX && !whole(b)) { step(b); ticks++; const d = ledger(b); if (d > worst) worst = d; }
  return { b, ticks, drift: worst };
}

/** heal({ arm, seed, stages }) → the numbers of one run. */
export function heal(o) {
  const t0 = Date.now(), arm = ARMS[o.arm] ? o.arm : 'law', g = grown(arm, o.seed, o.stages), b = g.b;
  const c0 = census(b), before = b.alive.slice(), digestBefore = bodyDigest(b), wasWhole = whole(b);
  const level = new Uint8Array(b.N);
  for (let i = 0; i !== b.N; i++) if (b.alive[i] === 1) level[i] = b.org[b.lobe[i]].level;
  const w = wound(b, MODEL.CUT_PCT), cutMask = b.alive.slice(), cutCells = b.cells;
  let worst = g.drift, regrown = 0, starved = 0, respawned = 0, copied = 0;
  for (let t = 0; t !== MODEL.HEAL_MAX; t++) { const r = step(b); regrown += r.regrown; starved += r.starved; respawned += r.made; copied += r.copied; const d = ledger(b); if (d > worst) worst = d; }
  // which cells fail: of the cells the cut took away, how often those under the survival floor are still missing after
  // the heal, and how often those over it are. Only the cut cells are counted, so where the cut fell cannot decide it.
  const taken = before.map((v, i) => (v === 1 && cutMask[i] !== 1 ? 1 : 0));
  const c1 = census(b), f = failure(taken, b.alive, level, FLOOR_LEVEL), file = sample(o.seed);
  return {
    arm, seed: o.seed, stages: b.stages, channels: b.C,
    file: { name: file.name, bytes: file.bytes.length, sha256: digestHex(fileOf(o.seed, ARMS[arm].scramble)) }, genome: b.genome,
    config: { G: b.G, rungs: b.tree.rungs, r1sq: MODEL.R1SQ, organisers: b.tree.nodes.length, counts: b.tree.counts, growMax: MODEL.GROW_MAX, healMax: MODEL.HEAL_MAX, cutPct: MODEL.CUT_PCT, floorLevel: FLOOR_LEVEL },
    cut: { x: w.x, removed: w.removed, share: w.removed / c0.cells, organisersLeft: c0.organisers - (c0.organisers - b.org.filter((r) => r.site !== -1).length), flatLevel: w.flatLevel },
    numbers: {
      heal: healDistance(b.alive, before, b.G), cutDist: healDistance(cutMask, before, b.G), form: sameForm(b.alive, before, b.G),
      grown: c0.cells, whole: wasWhole ? 1 : 0, growTicks: g.ticks, exactAtMaturity: c0.whole ? 1 : 0, bodyLength: bodyLength(before, b.G),
      regrownShare: regrownShare(cutCells, b.cells, w.removed), healCells: b.cells, healOrganisers: c1.organisers, healWhole: c1.whole ? 1 : 0,
      drift: worst, failUnder: f.failUnder, failOver: f.failOver, cutUnder: f.under, cutOver: f.over, regrown, starved, respawned, copied,
    },
    digests: { before: digestBefore, healed: bodyDigest(b) },
    seconds: Math.round((Date.now() - t0) / 1000),
  };
}

/** twin(seed) → how far the body of a file is from the body of the same bytes shuffled: { twinDistance, twinForm }. */
export function twin(seed) {
  const t0 = Date.now(), a = grown('law', seed).b, s = grown('scrambled', seed).b;
  return { arm: 'twin', seed, numbers: { twinDistance: healDistance(s.alive, a.alive, a.G), twinForm: sameForm(s.alive, a.alive, a.G), sameGenome: a.genome === s.genome ? 1 : 0 }, genomes: [a.genome, s.genome], seconds: Math.round((Date.now() - t0) / 1000) };
}

/** genomes(n) → of the first n files of the test set, how many distinct genomes: { files, distinct, distinctShare }. */
export function genomes(n) {
  const names = new Set();
  for (let i = 0; i !== n; i++) names.add(nameOf(genomeOf(sample(i).bytes)));
  return { arm: 'genomes', seed: n, numbers: { files: n, distinct: names.size, distinctShare: names.size / n }, seconds: 0 };
}

/** dish(seed, junctions) → the flat disc under that dice key: the angles between successive organisers, and the mean
 *  and spread of those born while the outward step was held. */
export function dish(seed, junctions) {
  const t0 = Date.now(), b = startDisc({ key: seed, G: DISH.G, junctions, count: DISH.count, r0: DISH.r0, plasto: DISH.plasto, first: DISH.first, last: DISH.last, hold: DISH.hold });
  while (b.disc.made < DISH.count && b.tick < DISH.count * DISH.plasto + 1) stepDisc(b);
  const all = divergences(b), held = all.slice(-DISH.hold), s = spread(held);
  return { arm: junctions === false ? 'discOff' : 'disc', seed, config: { ...DISH }, numbers: { divergence: s.mean, divergenceSd: s.sd, held: s.n, born: b.disc.made }, angles: all.map((x) => Math.round(x * 100) / 100), seconds: Math.round((Date.now() - t0) / 1000) };
}

export const WALKS = 8;                                   // random walks a structure, on dice keys 1 to 8
/** chains(set) → the chain mode against a set of known structures ({ id, name, letters, points }): for each, the RMSD
 *  in angstroms of the ladder's chain, of the sequence-blind chain, and the mean over WALKS random walks; and the means
 *  over the set. A walk that boxed itself in before the end has no RMSD and is left out of its mean. */
export function chains(set) {
  const t0 = Date.now(), list = Array.isArray(set) ? set : [];
  const rows = list.map((p) => {
    const f = fold(p.letters), b = blind(p.letters);
    const walks = Array.from({ length: WALKS }, (_, k) => rmsd(walk(p.letters, k + 1).points, p.points));
    return { id: p.id, name: p.name, residues: p.points.length, ladder: rmsd(f.points, p.points), blind: rmsd(b.points, p.points), walk: stats(walks).mean, walks, walksWhole: stats(walks).n, score: f.score, explored: f.explored, rungs: f.rungs.length };
  });
  const col = (k) => stats(rows.map((r) => r[k]));
  return { arm: 'chain', seed: list.length, numbers: { structures: rows.length, ladder: col('ladder').mean, blind: col('blind').mean, walk: col('walk').mean, ladderBeatsBlind: rows.filter((r) => r.ladder < r.blind).length, ladderBeatsWalk: rows.filter((r) => r.ladder < r.walk).length }, rows, seconds: Math.round((Date.now() - t0) / 1000) };
}

// the outline of a body seen down the z axis: for every (x, y), how many cells stand there (as one character, 0-9 then
// a-z, capped), a row a line; and the level of the nearest one, the same way
function outline(b) {
  const G = b.G, n = new Uint8Array(G * G), lv = new Uint8Array(G * G).fill(255), CH = '0123456789abcdefghijklmnopqrstuvwxyz';
  for (const i of living(b)) { const [x, y] = xyz(b, i), at = x + G * y, o = b.org[b.lobe[i]]; n[at] += n[at] < 35 ? 1 : 0; if (o && o.level < lv[at]) lv[at] = o.level; }
  const rows = (a, f) => Array.from({ length: G }, (_, y) => Array.from({ length: G }, (_, x) => f(a[x + G * y])).join(''));
  return { cells: b.cells, depth: rows(n, (v) => CH[v]), level: rows(lv, (v) => (v === 255 ? '.' : CH[Math.min(v, 35)])) };
}
// the mean voltage of the cells in each plane across the body's long axis (x), and how many cells are in the plane
function voltageAlong(b) {
  const G = b.G, sum = new Array(G).fill(0), n = new Array(G).fill(0);
  for (const i of living(b)) { const x = i % G; sum[x] += b.V[i]; n[x] += 1; }
  return sum.map((s, x) => (n[x] === 0 ? null : Math.round(s / n[x])));
}

/** traced({ arm, seed }) → one run, tick by tick: growth (cells, organisers, how many rungs add up to one, the worst
 *  tracked product), the cut, the heal (cells, the wave, regrowth, deaths at the floor, the distance to the body
 *  before the cut every fifth tick), the voltage along the body at three moments, and the outline at five. */
export function traced(o) {
  const t0 = Date.now(), arm = ARMS[o.arm] ? o.arm : 'law', b = start({ arm, genome: genomeOf(fileOf(o.seed, ARMS[arm].scramble)), G: TANK.G });
  const growth = [], shots = [], row = () => { const c = census(b); return [b.tick, c.cells, c.organisers, c.rungs.filter((r) => r.whole).length, c.drift]; };
  while (b.tick < MODEL.GROW_MAX && !whole(b)) { step(b); growth.push(row()); if (b.tick === 40 || b.tick === 100) shots.push({ at: 'tick ' + b.tick, tick: b.tick, ...outline(b) }); }
  const before = b.alive.slice(), mature = b.tick, voltage = [{ at: 'grown', v: voltageAlong(b) }];
  shots.push({ at: 'grown', tick: b.tick, ...outline(b) });
  const rungs = census(b).rungs, w = wound(b, MODEL.CUT_PCT), cutDistance = healDistance(b.alive, before, b.G);
  shots.push({ at: 'cut', tick: b.tick, ...outline(b) }); voltage.push({ at: 'cut', v: voltageAlong(b) });
  const healing = [];
  for (let t = 0; t !== MODEL.HEAL_MAX; t++) { const r = step(b), c = census(b); healing.push([b.tick - mature, c.cells, c.organisers, c.rungs.filter((x) => x.whole).length, r.fired, r.regrown, r.starved, r.made, (t + 1) % 5 === 0 || t === 0 ? healDistance(b.alive, before, b.G) : null]); }
  shots.push({ at: 'healed', tick: b.tick, ...outline(b) }); voltage.push({ at: 'healed', v: voltageAlong(b) });
  return { arm: 'trace', of: arm, seed: o.seed, genome: b.genome, config: { G: b.G, rungs: b.tree.rungs, counts: b.tree.counts, organisers: b.tree.nodes.length }, mature, rungs, cut: { x: w.x, removed: w.removed, distance: cutDistance },
    numbers: { heal: healDistance(b.alive, before, b.G), grown: growth.length ? growth[growth.length - 1][1] : 0, healCells: b.cells },
    columns: { growth: ['tick', 'cells', 'organisers', 'rungs adding up to one', 'worst product gap'], healing: ['ticks since the cut', 'cells', 'organisers', 'rungs adding up to one', 'fired', 'regrown', 'died at the floor', 'organisers re-induced', 'distance to the body before the cut, body lengths'] },
    growth, healing, voltage, shots, seconds: Math.round((Date.now() - t0) / 1000) };
}
