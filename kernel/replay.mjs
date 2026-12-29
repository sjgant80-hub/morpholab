// replay.mjs — A RUN, MADE AGAIN FROM ITS RECEIPT. A receipt names the genome, the arm, the tank, every cut with the
// tick it was made on, and the tick the run stopped at. That is enough. The same kernel, started from the same genome
// and given the same cuts on the same ticks, ends with the same body, site for site, on any machine: so the digest of
// the body made again must be the digest the receipt carries. This file makes the run again and says whether it is.
//   open(r)        { ok, why, run }: the run of a receipt, ready to be made again (cuts made on tick 0 are already made)
//   turn(run, n)   make up to n more ticks of it, each cut landing on its own tick; returns how many ticks are left
//   verdict(run)   { done, same, digest, expected, tick, ticks }
//   replay(r)      open, every tick, verdict: { ok, why, done, same, digest, expected, tick, ticks }
// Pure given the receipt; nothing throws.
import { start, step, cutWith, levels } from './engine.mjs';
import { read as readGenome } from './genome.mjs';
import { bodyDigest } from './receipt.mjs';
import { stagesOf } from './mseq.mjs';
import { isBody } from './body.mjs';
import { MODEL, ARMS } from './params.mjs';

export const MOST = 20000;                       // the longest run this makes again, in ticks
const int = (x) => Number.isInteger(x);
const no = (why) => ({ ok: false, why, run: null });
const json = (x) => { try { return JSON.stringify(x) || ''; } catch { return ''; } };
const isRun = (run) => run instanceof Object && isBody(run.b) && Array.isArray(run.cuts) && int(run.ticks) && int(run.next);

// every cut whose tick has come is made, in the order the receipt lists them
function cutsDue(run) {
  while (run.next < run.cuts.length && run.cuts[run.next].tick <= run.b.tick) { cutWith(run.b, run.cuts[run.next]); run.next += 1; }
}

/** open(r) → { ok, why, run }. r is a receipt object (kernel/receipt.mjs). It is refused, in words, when it carries no
 *  genome, names an arm or a tank this build does not make, was written with other model numbers, or runs for longer
 *  than MOST ticks. */
export function open(r) {
  if (!(r instanceof Object)) return no('there is no receipt here to make again');
  const g = readGenome(r.genome instanceof Object ? r.genome.text : null);
  if (!g.ok) return no('the receipt carries no genome to grow from');
  if (typeof r.arm !== 'string') return no('the receipt names no arm');
  if (!Object.prototype.hasOwnProperty.call(ARMS, r.arm)) return no('the receipt names an arm this build does not have');
  if (json(r.model) !== json(MODEL)) return no('the receipt was written with other model numbers: this build would grow another body');
  if (!int(r.ticks) || r.ticks < 0) return no('the receipt does not say how many ticks the run took');
  if (r.ticks > MOST) return no(`the run is ${r.ticks} ticks long: this makes again runs of up to ${MOST}`);
  const t = r.tank instanceof Object ? r.tank : {};
  const b = start({ arm: r.arm, genome: g.sig, G: t.sites, stages: stagesOf(t.channels), rungs: t.rungs, r1sq: t.lobe });
  // the engine falls back to its own numbers when it is handed one it cannot use: a receipt must not be made again
  // in another tank than the one it names
  if (b.G !== t.sites) return no('the receipt names a tank this build does not make');
  if (b.C !== t.channels) return no('the receipt names a field this build does not carry');
  if (b.tree.rungs !== t.rungs) return no('the receipt names a ladder this build does not climb');
  // the lobe the receipt names must be one the ladder grows as it is. It is asked of the ladder and not of the body:
  // a body that tracks no survival gives every lobe one size, so its root's own lobe is not the lobe it was started from
  if (levels(b.tree, t.lobe, false)[0] !== t.lobe) return no('the receipt names a root lobe this build does not grow');
  const cuts = (Array.isArray(r.cuts) ? r.cuts : []).filter((c) => c instanceof Object && int(c.tick));
  const run = { b, cuts, ticks: r.ticks, expected: typeof r.body === 'string' ? r.body : null, next: 0 };
  cutsDue(run);
  return { ok: true, why: '', run };
}

/** turn(run, n) → make up to n more ticks of the run. Returns the ticks still to make. */
export function turn(run, n) {
  if (!isRun(run)) return 0;
  let left = int(n) ? n : 0;
  while (left > 0 && run.b.tick < run.ticks) { step(run.b); cutsDue(run); left -= 1; }
  return run.ticks - run.b.tick;
}

/** verdict(run) → { done, same, digest, expected, tick, ticks }: done when every tick has been made; same when the body
 *  made again has the digest the receipt carries. Until it is done there is no digest and nothing is the same. */
export function verdict(run) {
  if (!isRun(run)) return { done: false, same: false, digest: null, expected: null, tick: 0, ticks: 0 };
  const done = run.b.tick === run.ticks, digest = done ? bodyDigest(run.b) : null;
  return { done, same: done && digest === run.expected, digest, expected: run.expected, tick: run.b.tick, ticks: run.ticks };
}

/** replay(r) → the whole of it: { ok, why, done, same, digest, expected, tick, ticks }. */
export function replay(r) {
  const o = open(r);
  if (!o.ok) return { ok: false, why: o.why, ...verdict(null) };
  turn(o.run, MOST);
  return { ok: true, why: '', ...verdict(o.run) };
}
