// engine.test.mjs — one tick of the tank, and the run around it.
// A body's copy is thousands of numbers. It is only ever asked whether it is there (=== null), never handed to an
// assertion whole: an assertion that fails on a value that size would try to print it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levels, loudness, start, step, stepBody, tock, growTo, cutWith, wound, ledger, census } from '../kernel/engine.mjs';
import { ORG, ACT, living, xyz, restOf, siteOf } from '../kernel/body.mjs';
import { fill, spawn, whole } from '../kernel/grow.mjs';
import { wave, regrow, starve } from '../kernel/heal.mjs';
import { restore } from '../kernel/blueprint.mjs';
import { fieldTick } from '../kernel/field.mjs';
import { planeFor, taken, cutHalf } from '../kernel/cut.mjs';
import { build, sized, radius2Golden, radius2Ratio, loudnessGolden, loudnessRatio } from '../kernel/ladder.mjs';
import { genomeOf, traits } from '../kernel/genome.mjs';
import { bytesOf } from '../kernel/seed.mjs';
import { bodyDigest } from '../kernel/receipt.mjs';
import { MODEL, ARMS, ARM_IDS } from '../kernel/params.mjs';
import { small, grown, state } from './_tank.mjs';

test('levels and loudness: a size and a signal strength for every level of a ladder', () => {
  const g = sized(build('golden', 7, 0), 36, false), u = sized(build('uniform', 7, 0), 36, false);
  assert.deepEqual(levels(g, 36, false), [0, 1, 2, 3, 4, 5, 6, 7].map((e) => radius2Golden(e, 36)));         // a golden ladder has one level more than rungs
  assert.deepEqual(levels(u, 36, false), u.counts.map((c) => radius2Ratio(1, c, 36)));
  assert.deepEqual(levels(g, 36, true), new Array(8).fill(radius2Ratio(7, 53, 36))); assert.deepEqual(levels(u, 36, true), new Array(7).fill(radius2Ratio(7, 77, 36)));
  assert.deepEqual(levels(g, 36), levels(g, 36, false)); assert.deepEqual(levels(g, 36, 1), levels(g, 36, false));
  assert.deepEqual(loudness(g, false), [0, 1, 2, 3, 4, 5, 6, 7].map((e) => loudnessGolden(e, MODEL.AMP)));
  assert.deepEqual(loudness(u, false), u.counts.map((c) => loudnessRatio(c, MODEL.AMP)));
  assert.deepEqual(loudness(g, true), new Array(8).fill(MODEL.AMP)); assert.deepEqual(loudness(u, true), new Array(7).fill(MODEL.AMP)); assert.deepEqual(loudness(g, 1), loudness(g, false));
  for (const bad of [null, undefined, 'x', {}, { nodes: 'x' }]) { assert.deepEqual(levels(bad, 36, false), [36]); assert.deepEqual(loudness(bad, false), [MODEL.AMP]); }
});

test('start: a tank holding one cell, the root organiser, in the middle, at level 0', () => {
  const b = small({});
  assert.equal(b.cells, 1); assert.equal(b.tick, 0); assert.equal(b.arm, 'law'); assert.equal(b.genome, null);
  const at = b.org[0].site; assert.deepEqual(xyz(b, at), [10, 10, 10]); assert.equal(b.flag[at], ORG); assert.equal(b.lobe[at], 0); assert.equal(b.rest[at], 0); assert.equal(b.V[at], restOf(0));
  assert.deepEqual([b.org[0].level, b.org[0].r2, b.org[0].density, b.org[0].survival], [0, 9, 1, 1]);
  assert.equal(b.tree.kind, 'golden'); assert.equal(b.tree.rungs, 4); assert.deepEqual(b.r2ByLevel, levels(b.tree, 9, false)); assert.deepEqual(b.loudByLevel, loudness(b.tree, false));
  const d = start(); assert.equal(d.G, MODEL.G); assert.equal(d.tree.rungs, MODEL.RUNGS); assert.equal(d.org[0].r2, MODEL.R1SQ); assert.equal(d.arm, 'law'); assert.deepEqual(xyz(d, d.org[0].site), [24, 24, 24]);
  assert.equal(start({ arm: 'nonsense', G: 8, rungs: 2 }).arm, 'law'); assert.equal(start({ G: 8, rungs: 2.5 }).tree.rungs, MODEL.RUNGS); assert.equal(start({ G: 8, r1sq: 'x', rungs: 2 }).org[0].r2, MODEL.R1SQ);
  assert.equal(start({ G: 9, rungs: 2 }).org[0].site, siteOf(start({ G: 9, rungs: 2 }), 4, 4, 4));
});

test('start: each arm is the law with its one thing taken out', () => {
  for (const id of ARM_IDS) {
    const b = small({ arm: id }), a = ARMS[id];
    assert.equal(b.arm, id); assert.equal(b.tree.kind, a.ladder); assert.equal(b.blind, a.blind); assert.equal(b.junctions, a.junctions); assert.equal(b.flat, false); assert.equal(b.copy === null, true);
    assert.deepEqual(b.r2ByLevel, levels(b.tree, 9, a.blind)); assert.deepEqual(b.loudByLevel, loudness(b.tree, a.blind));
  }
});

test('start from a genome: the dice key, the shapes, the pulls and the lean are read off the foldsig', () => {
  const sig = genomeOf(bytesOf('morpholab')), t = traits(sig), b = start({ genome: sig, G: 12, rungs: 3, key: 999 });
  assert.equal(b.key, t.key); assert.equal(b.genome, t.name); assert.deepEqual(b.shapes, t.shapes.map((w) => [...w])); assert.deepEqual(b.pulls, t.pulls); assert.deepEqual(b.lean, t.lean);
  const bad = start({ genome: { seed: 'nope' }, G: 12, rungs: 3, key: 999 }); assert.equal(bad.key, 0); assert.equal(bad.genome, null); assert.ok(bad.shapes.every((w) => String(w) === '4,4,4'));
  const keyed = start({ G: 12, rungs: 3, key: 999 }); assert.equal(keyed.key, 999); assert.deepEqual(keyed.shapes, []); assert.equal(keyed.genome, null);
  assert.deepEqual(start({ arm: 'random', genome: sig, G: 12, rungs: 5 }).tree.counts, build('random', 5, t.key).counts);    // the random ladder is dealt on the genome's key
});

test('a tick is: organisers, lobes, then (after a cut) the wave, regrowth and the floor, then the field', () => {
  const a = small({}), b = small({});
  for (let t = 0; t !== 60; t++) {
    const r = step(a), made = spawn(b), filled = fill(b); fieldTick(b, living(b)); b.tick += 1;
    assert.deepEqual(r, { made: made.length, filled, fired: 0, regrown: 0, starved: 0, copied: 0 });
  }
  assert.deepEqual(state(a), state(b)); assert.equal(a.tick, 60);
  // after a cut: the wave, regrowth and the floor join in, in that order
  const c = grown({}), d = grown({}); wound(c, 30); wound(d, 30);
  let fired = 0, regrown = 0;
  for (let t = 0; t !== 40; t++) {
    const r = step(c), made = spawn(d), filled = fill(d), f = wave(d), g = regrow(d), s = starve(d); fieldTick(d, living(d)); d.tick += 1;
    assert.deepEqual(r, { made: made.length, filled, fired: f, regrown: g, starved: s, copied: 0 }); fired += f; regrown += g;
  }
  assert.deepEqual(state(c), state(d)); assert.ok(fired > 50 && regrown > 20);
});

test('a tick in two halves: the cells\' half, then any field step that gives the kernel\'s numbers, then the clock', () => {
  const a = small({}), b = small({});
  for (let t = 0; t !== 50; t++) {
    const r = step(a), tick = b.tick, before = state(b), did = stepBody(b);
    assert.deepEqual(did, r); assert.equal(b.tick, tick);                                               // the cells' half does not move the clock
    fieldTick(b, living(b)); assert.equal(b.tick, tick); assert.equal(tock(b), tick + 1); assert.equal(b.tick, tick + 1);
    assert.notDeepEqual(state(b), before);
  }
  assert.deepEqual(state(a), state(b));
  // after a cut the cells' half carries the wave, the regrowth and the floor
  const c = grown({}), d = grown({}); wound(c, 30); wound(d, 30);
  for (let t = 0; t !== 30; t++) { const r = step(c); assert.deepEqual(stepBody(d), r); fieldTick(d, living(d)); tock(d); }
  assert.deepEqual(state(c), state(d));
  const none = { made: 0, filled: 0, fired: 0, regrown: 0, starved: 0, copied: 0 };
  for (const bad of [null, undefined, {}, 'x', 7]) { assert.deepEqual(stepBody(bad), none); assert.deepEqual(step(bad), none); assert.equal(tock(bad), 0); }
});

test('the arm that kept a copy only copies: no wave, no regrowth, no floor', () => {
  const b = grown({ arm: 'blueprint' }), d = grown({ arm: 'blueprint' }), digest = bodyDigest(b);
  const w = wound(b, 30); wound(d, 30); assert.ok(b.copy !== null && w.removed > 20);
  let copied = 0;
  for (let t = 0; t !== 30; t++) { const r = step(b), made = spawn(d), filled = fill(d), c = restore(d); fieldTick(d, living(d)); d.tick += 1; assert.deepEqual(r, { made: made.length, filled, fired: 0, regrown: 0, starved: 0, copied: c }); copied += c; }
  assert.equal(copied, w.removed); assert.deepEqual(state(b), state(d));
  for (const i of living(b)) b.flag[i] &= ~ACT;
  assert.equal(bodyDigest(b), digest);
});

test('growTo ticks until the body is whole, and no further; or for the budget it is given', () => {
  const b = small({}), n = growTo(b);
  assert.equal(whole(b), true); assert.equal(b.tick, n); assert.ok(n > 30 && n < 200);
  assert.equal(growTo(b), 0);                                                                           // already whole
  const c = small({}); assert.equal(growTo(c, 7), 7); assert.equal(c.tick, 7); assert.equal(whole(c), false);
  const d = small({}); for (const bad of [0, -1, 1.5, 'x']) assert.equal(growTo(small({}), bad), n); assert.equal(growTo(d, null), n);
  const again = small({}); growTo(again); assert.deepEqual(state(again), state(b));                      // the same key, the same body
});

test('wound: the sealed cut, and what each arm does at the cut', () => {
  const b = grown({}), p = planeFor(b, 30), cells = b.cells;
  assert.deepEqual(wound(b, 30), { x: p.x, removed: p.removed, flatLevel: -1 });
  assert.equal(b.cells, cells - p.removed); assert.equal(b.cut, true); assert.equal(b.flat, false); assert.equal(b.copy === null, true);
  assert.ok(Math.abs(p.removed / cells - 0.3) < 0.08);
  const f = grown({}); f.arm = 'flat'; const wf = wound(f, 30);
  assert.equal(f.flat, true); assert.ok(wf.flatLevel >= 0 && f.flatRest === restOf(wf.flatLevel)); assert.ok([...living(f)].every((i) => f.V[i] === f.flatRest)); assert.equal(f.copy === null, true);
  const k = grown({}); k.arm = 'blueprint'; const cellsBefore = k.cells; wound(k, 30);
  assert.ok(k.copy !== null); assert.equal(k.copy.alive.reduce((a, v) => a + v, 0), cellsBefore); assert.equal(k.flat, false);   // the copy is of the body BEFORE the cut
  const odd = grown({}); odd.arm = 'nonsense'; assert.equal(wound(odd, 30).flatLevel, -1); assert.equal(odd.copy === null, true);
});

test('cutWith: any cut from its record, and what each arm does at it', () => {
  const half = { kind: 'half', px: 12, py: 10, pz: 10, nx: 1, ny: 0, nz: 0 }, ball = { kind: 'ball', x: 10, y: 10, z: 10, r2: 5 };
  for (const cut of [{ kind: 'share', pct: 30 }, half, ball]) {
    const b = grown({}), want = taken(b, cut), cells = b.cells, r = cutWith(b, cut);
    assert.ok(want.length > 5); assert.deepEqual(r, { removed: want.length, flatLevel: -1 }); assert.equal(b.cells, cells - want.length); assert.equal(b.cut, true); assert.equal(b.copy === null, true); assert.equal(b.flat, false);
    assert.ok(want.every((i) => b.alive[i] === 0));
  }
  const same = grown({}), other = grown({}); cutWith(same, half); cutHalf(other, 12, 10, 10, 1, 0, 0); assert.deepEqual(state(same), state(other));
  // a record that takes no cell changes nothing: no cut, no copy, no flattening
  for (const arm of ['law', 'flat', 'blueprint']) for (const miss of [{ kind: 'ball', x: 0, y: 0, z: 0, r2: 1 }, { kind: 'half', px: 19, py: 0, pz: 0, nx: 1, ny: 0, nz: 0 }, { kind: 'nothing' }, null, 7]) {
    const b = grown({}); b.arm = arm; const before = state(b);
    assert.deepEqual(cutWith(b, miss), { removed: 0, flatLevel: -1 }); assert.deepEqual(state(b), before); assert.equal(b.cut, false); assert.equal(b.copy === null, true); assert.equal(b.flat, false);
  }
  // the flat arm is flattened at every cut; the level it is flattened to is the middle level of the cells left
  const f = grown({}); f.arm = 'flat'; const r1 = cutWith(f, half);
  assert.ok(r1.flatLevel >= 0); assert.equal(f.flat, true); assert.equal(f.flatRest, restOf(r1.flatLevel)); assert.ok([...living(f)].every((i) => f.V[i] === f.flatRest));
  for (const i of living(f)) f.V[i] += 3; const r2 = cutWith(f, ball); assert.ok(r2.removed > 5 && r2.flatLevel >= 0); assert.ok([...living(f)].every((i) => f.V[i] === restOf(r2.flatLevel)));
  // the arm that is handed the answer keeps its copy once: of the body before its FIRST cut
  const k = grown({}); k.arm = 'blueprint'; const whole = k.cells; cutWith(k, half);
  assert.ok(k.copy !== null); assert.equal(k.copy.alive.reduce((a, v) => a + v, 0), whole);
  const copy = k.copy; cutWith(k, ball); assert.equal(k.copy === copy, true); assert.equal(k.copy.alive.reduce((a, v) => a + v, 0), whole);
  for (let t = 0; t !== 40; t++) step(k); assert.equal(k.cells, whole);                                 // and regrows into it
  assert.deepEqual(cutWith(null, half), { removed: 0, flatLevel: -1 }); assert.deepEqual(cutWith({}, half), { removed: 0, flatLevel: -1 });
});

test('the ledger: the worst |density x survival - 1| over the living organisers; a broken ledger can never pass', () => {
  const b = grown({});
  assert.ok(ledger(b) >= 0 && ledger(b) < 1e-13);
  b.org[3].density *= 1.5; assert.ok(Math.abs(ledger(b) - 0.5) < 1e-12);
  b.org[4].density *= 3; assert.ok(Math.abs(ledger(b) - 2) < 1e-12);
  b.org[4].site = -1; assert.ok(Math.abs(ledger(b) - 0.5) < 1e-12);                                      // an organiser that is not there has no ledger
  b.org[3].survival = NaN; assert.equal(ledger(b), Infinity);
  assert.equal(ledger(small({})), 0);
});

test('the census: every rung of a whole body adds up to exactly one; a cut rung falls short; a wrong level adds up wrong', () => {
  for (const arm of ['law', 'uniform', 'random']) {
    const b = grown({ arm }), c = census(b);
    assert.equal(c.cells, b.cells); assert.equal(c.organisers, b.org.length); assert.equal(c.whole, true); assert.ok(c.drift < 1e-13);
    assert.deepEqual(c.rungs, b.tree.counts.map((of, rung) => ({ rung, alive: of, of, whole: true })));
    const last = b.org[b.org.length - 1], at = last.site; last.site = -1;
    const d = census(b); assert.equal(d.whole, false); assert.equal(d.organisers, b.org.length - 1); assert.deepEqual(d.rungs.map((r) => r.whole), b.tree.counts.map((_, n) => n !== b.tree.rungs - 1));
    assert.equal(d.rungs[b.tree.rungs - 1].alive, b.tree.counts[b.tree.rungs - 1] - 1);
    last.site = at; last.level = last.level === 0 ? 1 : last.level - 1;                                  // there, but at the wrong level
    const e = census(b); assert.equal(e.organisers, b.org.length); assert.equal(e.whole, false); assert.equal(e.rungs[b.tree.rungs - 1].whole, false); assert.equal(e.rungs[0].whole, true);
  }
  const one = census(small({})); assert.deepEqual(one.rungs.map((r) => [r.alive, r.whole]), [[1, true], [0, false], [0, false], [0, false]]); assert.equal(one.whole, false);
});

test('a body is the same body wherever it is grown: its digest is pinned', () => {
  const pins = { law: grown({ arm: 'law' }), word: grown({ word: 'morpholab' }) };
  assert.equal(bodyDigest(pins.law), bodyDigest(grown({ arm: 'law' })));
  assert.deepEqual([pins.law.cells, pins.law.tick, pins.word.cells, pins.word.tick], [311, 72, 305, 74]);
  assert.notEqual(bodyDigest(pins.law), bodyDigest(pins.word)); assert.notEqual(bodyDigest(grown({ arm: 'uniform' })), bodyDigest(pins.law));
});
