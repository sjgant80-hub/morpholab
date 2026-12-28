// field.test.mjs — what crosses a gap junction, in whole numbers, held to the two lines it is made of.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mix, pull, strength, substep, readings, fieldTick } from '../kernel/field.mjs';
import { ORG, newBody, siteOf, birth, crown, living, fieldAt, restOf } from '../kernel/body.mjs';
import { build, sized } from '../kernel/ladder.mjs';
import { hear, lit } from '../kernel/mseq.mjs';
import { MODEL } from '../kernel/params.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';

const tree = () => sized(build('golden', 3, 0), 9, false);
const tank = (o) => newBody({ G: 8, tree: tree(), key: 5, r2ByLevel: [9, 6, 4, 3], loudByLevel: [1000, 600, 400, 200], ...o });
const cell = (o) => ({ lobe: 0, ox: 0, oy: 0, oz: 0, flag: 0, rest: 0, V: restOf(0), ...o });
// a small lump of cells with a noisy field on it, some of the cells at the wall
function lump(o) {
  const b = tank(o), sites = [];
  for (let z = 0; z !== 3; z++) for (let y = 2; y !== 5; y++) for (let x = 5; x !== 8; x++) if (uni(9, x, y, z) < 0.8) sites.push(siteOf(b, x, y, z));
  for (const [n, i] of sites.entries()) birth(b, i, cell({ lobe: n % 6, rest: n % 4, V: 1000 + 37 * n }));
  for (const i of sites) for (let c = 0; c !== b.C; c++) b.S[fieldAt(b, i) + c] = Math.floor(uni(3, i, c, 7) * 5000) - 300;
  return { b, sites };
}
// the field worked out the slow way, cell by cell, straight from mix() and pull()
function slow(b, list) {
  const S = new Map(), V = new Map();
  for (const i of list) {
    const row = [], nbs = [0, 1, 2, 3, 4, 5].filter((d) => (b.jm[i] >> d) & 1).map((d) => b.nb[i * 6 + d]);
    for (let c = 0; c !== b.C; c++) { let v = mix(b.S[fieldAt(b, i) + c], nbs.reduce((s, j) => s + b.S[fieldAt(b, j) + c], 0), nbs.length); if ((b.flag[i] & ORG) !== 0 && lit(b.base, b.lobe[i], c) === 1) v += strength(b, b.org[b.lobe[i]]); row.push(v); }
    S.set(i, row); V.set(i, pull(b.V[i], nbs.reduce((s, j) => s + b.V[j], 0), nbs.length, b.flat ? b.flatRest : restOf(b.rest[i])));
  }
  return { S, V };
}

test('the two lines: what a channel does in one substep, and what the voltage does', () => {
  assert.equal(mix(800, 0, 0), 800 - (800 >> MODEL.LEAK));
  assert.equal(mix(800, 2400, 2), 800 + ((2400 - 1600) >> MODEL.DIFF) - (800 >> MODEL.LEAK));
  assert.equal(mix(800, 100, 6), 800 + ((100 - 4800) >> MODEL.DIFF) - (800 >> MODEL.LEAK));
  assert.equal(mix(0, 7, 1), 0); assert.equal(mix(0, 8, 1), 1); assert.equal(mix(7, 0, 1), 7 + (-7 >> 3)); assert.equal(mix(7, 0, 1), 6);     // it rounds down, both ways
  assert.equal(mix(-64, 0, 0), -63); assert.equal(mix(64, 0, 0), 63); assert.equal(mix(63, 0, 0), 63);
  assert.equal(pull(1000, 0, 0, 2000), 1000 + ((2000 - 1000) >> MODEL.VLEAK));
  assert.equal(pull(1000, 2600, 2, 1000), 1000 + ((2600 - 2000) >> MODEL.VDIFF));
  assert.equal(pull(1000, 400, 2, 3001), 1000 + ((400 - 2000) >> MODEL.VDIFF) + ((3001 - 1000) >> MODEL.VLEAK));
  assert.equal(pull(5, 0, 0, 0), 5 + (-5 >> 1)); assert.equal(pull(5, 0, 0, 0), 2);
  // every one of the numbers must be a number: one that is not, in any place, gives nought
  for (const bad of ['800', null, undefined, 10n, {}, [800]]) {
    assert.equal(mix(bad, 2400, 2), 0); assert.equal(mix(800, bad, 2), 0); assert.equal(mix(800, 2400, bad), 0);
    assert.equal(pull(bad, 2600, 2, 900), 0); assert.equal(pull(1000, bad, 2, 900), 0); assert.equal(pull(1000, 2600, bad, 900), 0); assert.equal(pull(1000, 2600, 2, bad), 0);
  }
});

test('an organiser speaks at its level\'s share of full strength; in a blind body, at full strength', () => {
  const b = tank();
  assert.equal(strength(b, { level: 0 }), 1000); assert.equal(strength(b, { level: 3 }), 200); assert.equal(strength(b, { level: 9 }), 0);
  assert.equal(strength(tank({ blind: true }), { level: 3 }), MODEL.AMP);
  for (const none of [null, undefined, 7, 'x']) { assert.equal(strength(b, none), 0); assert.equal(strength(tank({ blind: true }), none), 0); assert.equal(strength(none, { level: 0 }), 0); }
  assert.equal(strength({}, { level: 0 }), 0);
});

test('one substep is mix() on every channel of every cell and pull() on its voltage, to the last bit', () => {
  for (const o of [{}, { stages: 6 }, { stages: 8 }, { junctions: false }]) {
    const { b, sites } = lump(o), list = living(b);
    crown(b, sites[0], 1, 1, 6); crown(b, sites[4], 4, 3, 3);
    const want = slow(b, list), S0 = b.S, V0 = b.V;
    assert.equal(substep(b, list), b);
    assert.ok(b.S !== S0 && b.S2 === S0 && b.V !== V0 && b.V2 === V0);                       // the buffers have swapped
    for (const i of list) { assert.deepEqual([...b.S.subarray(fieldAt(b, i), fieldAt(b, i) + b.C)], want.S.get(i), 'site ' + i); assert.equal(b.V[i], want.V.get(i), 'voltage at ' + i); }
    assert.ok(b.S.subarray(0, b.C).every((v) => v === 0));                                    // the silent place stays silent
    if (o.junctions === false) assert.ok(list.every((i) => b.jm[i] === 0));
  }
});

test('a second substep starts from the first: two substeps are the slow way done twice', () => {
  const { b, sites } = lump(), list = living(b); crown(b, sites[2], 0, 0, 9);
  const first = slow(b, list); substep(b, list); const second = slow(b, list); substep(b, list);
  for (const i of list) { assert.deepEqual([...b.S.subarray(fieldAt(b, i), fieldAt(b, i) + b.C)], second.S.get(i)); assert.equal(b.V[i], second.V.get(i)); }
  assert.notDeepEqual(first.S.get(list[0]), second.S.get(list[0]));
});

test('a source adds and never overwrites: every organiser can still be heard exactly beside another', () => {
  const b = tank(), a = siteOf(b, 3, 3, 3), c = siteOf(b, 4, 3, 3);
  birth(b, a, cell()); birth(b, c, cell()); crown(b, a, 0, 0, 9); crown(b, c, 1, 1, 6);
  const list = living(b); for (let t = 0; t !== 40; t++) substep(b, list);
  // each organiser's own voice at its own cell, heard through the other's
  const own0 = hear(b.S, fieldAt(b, a), b.base, 0), own1 = hear(b.S, fieldAt(b, c), b.base, 1), there0 = hear(b.S, fieldAt(b, c), b.base, 0), there1 = hear(b.S, fieldAt(b, a), b.base, 1);
  assert.ok(own0 > 1000 && own1 > 600 && there0 > 100 && there1 > 60 && there0 < own0 && there1 < own1);
  assert.equal(hear(b.S, fieldAt(b, a), b.base, 2), 0); assert.equal(hear(b.S, fieldAt(b, c), b.base, 5), 0);       // nobody speaks code 2 or 5
  // alone, organiser 0 reads the same at its own cell as it does beside organiser 1, up to what leaks across
  const alone = tank(); birth(alone, a, cell()); birth(alone, c, cell()); crown(alone, a, 0, 0, 9); const l2 = living(alone); for (let t = 0; t !== 40; t++) substep(alone, l2);
  assert.ok(Math.abs(hear(alone.S, fieldAt(alone, a), alone.base, 0) - own0) <= 2);          // to within the rounding of whole numbers
  assert.ok(Math.abs(hear(alone.S, fieldAt(alone, c), alone.base, 0) - there0) <= 2);
});

test('a flattened body is pulled to one voltage, whatever its cells\' levels', () => {
  const { b } = lump(), list = living(b); b.flat = true; b.flatRest = 4321;
  const want = slow(b, list); substep(b, list);
  for (const i of list) assert.equal(b.V[i], want.V.get(i));
  for (let t = 0; t !== 60; t++) substep(b, list);
  assert.ok(list.every((i) => Math.abs(b.V[i] - 4321) <= 2), String(Math.max(...[...list].map((i) => Math.abs(b.V[i] - 4321)))));
});

test('the readings: the inhibitor is the sum of every channel shifted down; amp is how loud a cell hears its own lobe', () => {
  for (const o of [{}, { stages: 6 }, { stages: 8 }]) {
    const { b, sites } = lump(o), list = living(b); b.lobe[sites[1]] = b.C + 3;                // a lobe number past the period is taken round it
    assert.equal(readings(b, list), b);
    for (const i of list) {
      let e = 0; for (let c = 0; c !== b.C; c++) e += b.S[fieldAt(b, i) + c] >> MODEL.ESH;
      assert.equal(b.E[i], e, 'E at ' + i); assert.equal(b.amp[i], hear(b.S, fieldAt(b, i), b.base, b.lobe[i]), 'amp at ' + i);
    }
    assert.equal(b.E[siteOf(b, 0, 0, 0)], 0);
  }
  const b = tank(), a = siteOf(b, 3, 3, 3); birth(b, a, cell({ lobe: -1 })); b.S[fieldAt(b, a) + 0] = 640; readings(b, living(b));
  assert.equal(b.amp[a], hear(b.S, fieldAt(b, a), b.base, 126)); assert.equal(b.E[a], 10);     // a cell with no lobe reads the last code, and nothing throws
});

test('a tick of the field is SUB substeps and then the readings', () => {
  const { b: one, sites } = lump(), { b: two } = lump(), list = living(one);
  crown(one, sites[0], 1, 1, 6); crown(two, sites[0], 1, 1, 6);
  assert.equal(fieldTick(one, list), one);
  for (let s = 0; s !== MODEL.SUB; s++) substep(two, list); readings(two, list);
  assert.deepEqual(one.S, two.S); assert.deepEqual(one.V, two.V); assert.deepEqual(one.E, two.E); assert.deepEqual(one.amp, two.amp);
  assert.ok(one.E.some((v) => v !== 0) && one.amp.some((v) => v !== 0));
});
