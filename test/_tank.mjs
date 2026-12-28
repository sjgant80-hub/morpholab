// _tank.mjs — small tanks for the tests: a body that grows whole in a fraction of a second.
import { start, step } from '../kernel/engine.mjs';
import { whole } from '../kernel/grow.mjs';
import { genomeOf } from '../kernel/genome.mjs';
import { bytesOf } from '../kernel/seed.mjs';
import { createHash } from 'node:crypto';

export const SMALL = Object.freeze({ G: 20, rungs: 4, r1sq: 9 });
/** small(o) → a tank started small: { arm, key | word, rungs, r1sq, G, stages }. */
export function small(o) {
  const q = o || {};
  return start({ arm: q.arm || 'law', ...(q.word !== undefined ? { genome: genomeOf(bytesOf(q.word)) } : { key: q.key === undefined ? 11 : q.key }), G: q.G || SMALL.G, rungs: q.rungs || SMALL.rungs, r1sq: q.r1sq || SMALL.r1sq, stages: q.stages });
}
const GROWN = new Map();
/** grown(o) → that tank, stepped until the body is whole (or for `max` ticks). Each distinct tank is grown once and
 *  handed out as a fresh copy, so a test may do what it likes to it. */
export function grown(o) {
  const q = o || {}, key = JSON.stringify(q);
  if (!GROWN.has(key)) {
    const b = small(q), max = q.max !== undefined ? q.max : 400;
    let t = 0;
    while (t < max && !whole(b)) { step(b); t++; }
    GROWN.set(key, b);
  }
  const b = GROWN.get(key), copy = structuredClone({ ...b, nb: null, sign: null, base: null });
  copy.nb = b.nb; copy.sign = b.sign; copy.base = b.base;                    // the tables are shared: they never change
  return copy;
}
const sum = (a) => createHash('sha256').update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)).digest('hex').slice(0, 16);
/** state(b) → everything a body is, as one short fingerprint a part, for comparing two bodies to the last bit. */
export function state(b) {
  return { alive: sum(b.alive), lobe: sum(b.lobe), ox: sum(b.ox), oy: sum(b.oy), oz: sum(b.oz), flag: sum(b.flag), rest: sum(b.rest), jm: sum(b.jm), V: sum(b.V), E: sum(b.E), amp: sum(b.amp), cells: b.cells, tick: b.tick, org: b.org.map((o) => [o.site, o.level, o.r2, o.made.join(''), o.done].join(':')).join(' ') };
}
