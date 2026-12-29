// replay.test.mjs — a run made again from its receipt: the same genome, the same cuts on the same ticks, the same body.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOST, open, turn, verdict, replay } from '../kernel/replay.mjs';
import { start, step, cutWith } from '../kernel/engine.mjs';
import { receipt, bodyDigest } from '../kernel/receipt.mjs';
import { genomeOf, write } from '../kernel/genome.mjs';
import { bytesOf } from '../kernel/seed.mjs';
import { MODEL, ARMS } from '../kernel/params.mjs';
import { state } from './_tank.mjs';

const sig = genomeOf(bytesOf('morpholab')), genome = write(sig);
const TANK = { G: 20, channels: 127, rungs: 4, r1sq: 9 };
const HALF = { kind: 'half', px: 12, py: 10, pz: 10, nx: 1, ny: 0, nz: 0 }, BALL = { kind: 'ball', x: 9, y: 10, z: 10, r2: 6 }, SHARE = { kind: 'share', pct: 30 };
// a run by hand: tick to each cut, make it, tick on to the end. Returns the body and its receipt.
function made(arm, ticks, cuts, tank) {
  const t = tank || TANK, b = start({ arm, genome: sig, G: t.G, stages: t.channels === 63 ? 6 : 7, rungs: t.rungs, r1sq: t.r1sq });
  for (let k = 0; k <= ticks; k++) { for (const c of cuts) if (c.tick === k) cutWith(b, c); if (k < ticks) step(b); }
  return { b, r: receipt({ genome, arm, G: t.G, channels: t.channels, rungs: t.rungs, r1sq: t.r1sq, adapter: 'test', ticks, cuts, body: bodyDigest(b) }) };
}
const RUN = made('law', 64, [{ tick: 40, ...HALF }, { tick: 50, ...BALL }]);
const NONE = { done: false, same: false, digest: null, expected: null, tick: 0, ticks: 0 };

test('a run of every arm is made again from its receipt, the arm that tracks no survival among them', () => {
  for (const arm of Object.keys(ARMS)) {
    const run = made(arm, 60, [{ tick: 44, ...SHARE }]), v = replay(run.r);
    assert.equal(v.ok, true, `${arm}: ${v.why}`); assert.equal(v.same, true, `${arm} was made again as another body`);
    assert.ok(run.b.cells > 40, arm);
  }
  // in that arm every lobe has one size, so the root's own lobe is not the lobe the receipt names: the receipt names
  // what the body was started from, and that is what it is made again from
  const blind = made('blind', 10, []);
  assert.equal(blind.b.blind, true); assert.notEqual(blind.b.org[0].r2, TANK.r1sq); assert.equal(blind.r.tank.lobe, TANK.r1sq);
  assert.equal(open(blind.r).ok, true);
});

test('a run made again from its receipt ends with the same body, site for site', () => {
  const v = replay(RUN.r);
  assert.deepEqual(v, { ok: true, why: '', done: true, same: true, digest: bodyDigest(RUN.b), expected: RUN.r.body, tick: 64, ticks: 64 });
  const o = open(RUN.r); turn(o.run, MOST); assert.deepEqual(state(o.run.b), state(RUN.b));
  assert.ok(RUN.b.cells > 100 && RUN.b.cut === true);
  // from the receipt as a file would hold it
  assert.equal(replay(JSON.parse(JSON.stringify(RUN.r))).same, true);
});

test('every arm, and every kind of cut, is made again as it was', () => {
  for (const [arm, cuts, tank] of [['flat', [{ tick: 40, ...SHARE }]], ['blueprint', [{ tick: 40, ...HALF }, { tick: 45, ...BALL }]], ['nojunction', [{ tick: 40, ...BALL }]], ['law', [{ tick: 30, ...HALF }], { G: 16, channels: 63, rungs: 3, r1sq: 9 }]]) {
    const m = made(arm, 56, cuts, tank), v = replay(m.r);
    assert.deepEqual([v.ok, v.done, v.same, v.digest], [true, true, true, bodyDigest(m.b)], arm);
  }
});

test('a cut lands on its own tick: on tick 0, in the middle, and on the last tick with nothing after it', () => {
  const first = made('law', 12, [{ tick: 0, kind: 'ball', x: 10, y: 10, z: 10, r2: 0 }]);
  assert.equal(first.b.cells, 0); assert.equal(replay(first.r).same, true);                       // the one cell there was, cut before anything grew
  const o = open(first.r); assert.equal(o.run.b.cells, 0); assert.equal(o.run.next, 1);           // a cut on tick 0 is made as the run opens
  const last = made('law', 44, [{ tick: 44, ...HALF }]), whole = made('law', 44, []);
  assert.ok(last.b.cells < whole.b.cells - 20); assert.equal(replay(last.r).same, true); assert.equal(replay(last.r).digest, bodyDigest(last.b));
  // one tick out is another body
  for (const tick of [39, 41]) { const moved = { ...RUN.r, cuts: [{ tick, ...HALF }, RUN.r.cuts[1]] }, v = replay(moved); assert.deepEqual([v.ok, v.done, v.same], [true, true, false], String(tick)); assert.notEqual(v.digest, RUN.r.body); }
  // cuts listed for one tick are made in the order they are listed
  const two = made('law', 50, [{ tick: 40, ...HALF }, { tick: 40, ...BALL }]); assert.equal(replay(two.r).same, true);
});

test('a receipt that says something else is another run', () => {
  const v = (change) => replay({ ...RUN.r, ...change });
  assert.equal(v({ cuts: [RUN.r.cuts[0]] }).same, false); assert.equal(v({ cuts: [] }).same, false);
  const early = v({ ticks: 45 }); assert.deepEqual([early.done, early.same, early.tick, early.ticks], [true, false, 45, 45]);      // stopped before the second cut
  assert.equal(v({ arm: 'uniform' }).same, false); assert.equal(v({ tank: { ...RUN.r.tank, sites: 22 } }).same, false);
  assert.equal(v({ genome: { name: 'x', text: write(genomeOf(bytesOf('another file'))) } }).same, false);
  const blank = v({ body: null }); assert.deepEqual([blank.done, blank.same, blank.expected, blank.digest], [true, false, null, RUN.r.body]);
  assert.equal(v({ body: 7 }).expected, null); assert.equal(v({ body: RUN.r.body.toUpperCase() }).same, false);
});

test('cut records that are not cuts are passed over; a cut after the end is never made', () => {
  const junk = { ...RUN.r, cuts: [null, 'x', 7, { kind: 'half' }, { tick: 2.5, ...BALL }, RUN.r.cuts[0], { tick: 45, kind: 'nothing' }, RUN.r.cuts[1], { tick: 400, ...SHARE }] };
  const v = replay(junk); assert.deepEqual([v.done, v.same], [true, true]);
  const o = open(junk); assert.equal(o.run.cuts.length, 4); turn(o.run, MOST); assert.equal(o.run.next, 3);
  assert.equal(replay({ ...RUN.r, cuts: 'x' }).done, true); assert.equal(replay({ ...RUN.r, cuts: 'x' }).same, false);
});

test('turn: a few ticks at a time is the same run; nothing is done until every tick is made', () => {
  const o = open(RUN.r); assert.equal(o.ok, true); assert.equal(o.why, '');
  assert.deepEqual(verdict(o.run), { done: false, same: false, digest: null, expected: RUN.r.body, tick: 0, ticks: 64 });
  assert.equal(turn(o.run, 5), 59); assert.equal(o.run.b.tick, 5);
  for (const idle of [0, -3, 2.5, '4', null, undefined, NaN]) { assert.equal(turn(o.run, idle), 59, String(idle)); assert.equal(o.run.b.tick, 5); }
  assert.equal(turn(o.run, 35), 24); assert.equal(o.run.next, 1); assert.equal(turn(o.run, 23), 1); assert.equal(verdict(o.run).done, false); assert.equal(verdict(o.run).digest, null);
  assert.equal(turn(o.run, 1), 0); assert.deepEqual(verdict(o.run), { done: true, same: true, digest: RUN.r.body, expected: RUN.r.body, tick: 64, ticks: 64 });
  assert.equal(turn(o.run, 50), 0); assert.equal(o.run.b.tick, 64);                                 // the run is over: it goes no further
  // not done and no digest to compare against: nothing is the same as nothing
  const blank = open({ ...RUN.r, body: null }); assert.deepEqual(verdict(blank.run), { done: false, same: false, digest: null, expected: null, tick: 0, ticks: 64 });
  const still = open({ ...RUN.r, ticks: 0, cuts: [], body: null }); assert.equal(verdict(still.run).done, true); assert.equal(verdict(still.run).same, false); assert.match(verdict(still.run).digest, /^[0-9a-f]{64}$/);
});

test('what is not a run is not turned and has no verdict', () => {
  const o = open(RUN.r);
  for (const bad of [null, undefined, 'x', 7, {}, { ...o.run, b: {} }, { ...o.run, cuts: 'x' }, { ...o.run, ticks: 64.5 }, { ...o.run, next: 'x' }]) { assert.equal(turn(bad, 3), 0); assert.deepEqual(verdict(bad), NONE); }
  assert.equal(o.run.b.tick, 0);
});

test('a receipt that cannot be made again is refused, in words', () => {
  const why = (change) => { const o = open({ ...RUN.r, ...change }); assert.equal(o.ok, false); assert.equal(o.run, null); return o.why; };
  for (const bad of [null, undefined, 'x', 7]) assert.deepEqual(open(bad), { ok: false, why: 'there is no receipt here to make again', run: null });
  assert.equal(why({ genome: null }), 'the receipt carries no genome to grow from'); assert.equal(why({ genome: { text: 'nope' } }), 'the receipt carries no genome to grow from'); assert.equal(why({ genome: 'x' }), 'the receipt carries no genome to grow from');
  let asked = 0; const toxic = { toString() { asked++; throw new Error('toxic'); } };
  assert.equal(why({ arm: toxic }), 'the receipt names no arm'); assert.equal(asked, 0); assert.equal(why({ arm: null }), 'the receipt names no arm'); assert.equal(why({ arm: 7 }), 'the receipt names no arm');
  for (const arm of ['nonsense', '', 'toString', 'constructor']) assert.equal(why({ arm }), 'the receipt names an arm this build does not have');
  assert.equal(why({ model: { ...MODEL, GROW_P: 0.6 } }), 'the receipt was written with other model numbers: this build would grow another body');
  assert.equal(why({ model: null }), 'the receipt was written with other model numbers: this build would grow another body');
  const loop = {}; loop.self = loop; assert.equal(why({ model: loop }), 'the receipt was written with other model numbers: this build would grow another body');
  for (const ticks of [null, -1, 2.5, '64', undefined]) assert.equal(why({ ticks }), 'the receipt does not say how many ticks the run took');
  assert.equal(why({ ticks: MOST + 1 }), `the run is ${MOST + 1} ticks long: this makes again runs of up to ${MOST}`); assert.equal(MOST, 20000);
  assert.equal(open({ ...RUN.r, ticks: MOST }).ok, true); assert.equal(open({ ...RUN.r, ticks: 0 }).ok, true);
  assert.equal(why({ tank: { ...RUN.r.tank, sites: 3 } }), 'the receipt names a tank this build does not make'); assert.equal(why({ tank: null }), 'the receipt names a tank this build does not make');
  assert.equal(why({ tank: { ...RUN.r.tank, channels: 100 } }), 'the receipt names a field this build does not carry');
  assert.equal(why({ tank: { ...RUN.r.tank, rungs: 99 } }), 'the receipt names a ladder this build does not climb');
  assert.equal(why({ tank: { ...RUN.r.tank, lobe: -4 } }), 'the receipt names a root lobe this build does not grow'); assert.equal(why({ tank: { ...RUN.r.tank, lobe: 'x' } }), 'the receipt names a root lobe this build does not grow');
  const r = replay({ ...RUN.r, arm: 'nonsense' }); assert.deepEqual(r, { ok: false, why: 'the receipt names an arm this build does not have', ...NONE });
});
