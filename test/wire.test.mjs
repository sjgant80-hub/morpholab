// wire.test.mjs — the body laid out for a graphics card, and taken back: the numbers are the same numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALIVE, SPEAKS, wiring, absorb } from '../kernel/wire.mjs';
import { ORG, living, fieldAt, restOf, death } from '../kernel/body.mjs';
import { fieldTick, substep, readings, mix, pull } from '../kernel/field.mjs';
import { MODEL } from '../kernel/params.mjs';
import { grown, state } from './_tank.mjs';

// the field step worked out from the wiring alone, the way a graphics card must: nothing of the body but the rows
function card(b, w, substeps) {
  const C = b.C, used = w.used;
  let S = b.S.slice(0, used * C), V = w.v.slice();
  for (let t = 0; t !== substeps; t++) {
    const S2 = new Int32Array(used * C), V2 = new Int32Array(used);
    for (let i = 0; i !== used; i++) {
      if ((w.meta[i * 4] & ALIVE) === 0) continue;
      const nbs = [0, 1, 2, 3, 4, 5].map((d) => w.nb[i * 6 + d]).filter((n) => n !== 0);
      for (let c = 0; c !== C; c++) { let v = mix(S[i * C + c], nbs.reduce((s, n) => s + S[n * C + c], 0), nbs.length); if ((w.meta[i * 4] & SPEAKS) !== 0 && b.sign[w.meta[i * 4 + 1] * C + c] === 1) v += w.meta[i * 4 + 2]; S2[i * C + c] = v; }
      V2[i] = pull(V[i], nbs.reduce((s, n) => s + V[n], 0), nbs.length, w.meta[i * 4 + 3]);
    }
    S = S2; V = V2;
  }
  const E = new Int32Array(used), amp = new Int32Array(used);
  for (let i = 0; i !== used; i++) { if ((w.meta[i * 4] & ALIVE) === 0) continue; let e = 0, a = 0; for (let c = 0; c !== C; c++) { e += S[i * C + c] >> MODEL.ESH; a += S[i * C + c] * b.sign[w.meta[i * 4 + 1] * C + c]; } E[i] = e; amp[i] = a >> (b.stages - 1); }
  return { used, S, V, E, amp };
}

test('the wiring: one row a cell, in the field\'s own order, and nothing in a place no cell is in', () => {
  const b = grown({}), w = wiring(b);
  assert.equal(w.used, b.used); assert.equal(w.nb.length, b.used * 6); assert.equal(w.meta.length, b.used * 4); assert.equal(w.v.length, b.used);
  assert.deepEqual([...w.nb.subarray(0, 6)], [0, 0, 0, 0, 0, 0]); assert.deepEqual([...w.meta.subarray(0, 4)], [0, 0, 0, 0]);       // the silent place
  for (const i of living(b)) {
    const s = b.slot[i], o = b.org[b.lobe[i]], org = (b.flag[i] & ORG) !== 0;
    assert.equal(w.meta[s * 4], org ? ALIVE | SPEAKS : ALIVE); assert.equal(w.meta[s * 4 + 1], b.lobe[i] % b.C); assert.equal(w.meta[s * 4 + 2], org ? b.loudByLevel[o.level] : 0); assert.equal(w.meta[s * 4 + 3], restOf(b.rest[i])); assert.equal(w.v[s], b.V[i]);
    for (let d = 0; d !== 6; d++) assert.equal(w.nb[s * 6 + d], (b.jm[i] >> d) & 1 ? b.slot[b.nb[i * 6 + d]] : 0);
  }
  assert.equal([...w.meta].filter((_, k) => k % 4 === 0 && w.meta[k] !== 0).length, b.cells);
  assert.deepEqual([ALIVE, SPEAKS], [1, 2]);
});

test('a place a dead cell left is all zeros; a blind body speaks at full strength; a flat body rests at one voltage', () => {
  const b = grown({}), i = living(b)[20], s = b.slot[i]; death(b, i);
  const w = wiring(b);
  assert.deepEqual([...w.meta.subarray(s * 4, s * 4 + 4)], [0, 0, 0, 0]); assert.deepEqual([...w.nb.subarray(s * 6, s * 6 + 6)], [0, 0, 0, 0, 0, 0]); assert.equal(w.v[s], 0);
  assert.ok([...w.nb].every((n) => n !== s));                                                          // nobody is wired to it any more
  const blind = grown({ arm: 'blind' }), wb = wiring(blind);
  for (const o of blind.org) assert.equal(wb.meta[blind.slot[o.site] * 4 + 2], MODEL.AMP);
  const flat = grown({}); flat.flat = true; flat.flatRest = 4321; const wf = wiring(flat);
  for (const j of living(flat)) assert.equal(wf.meta[flat.slot[j] * 4 + 3], 4321);
  const odd = grown({}); const k = living(odd)[3]; odd.lobe[k] = -1; assert.equal(wiring(odd).meta[odd.slot[k] * 4 + 1], odd.C - 1);   // a cell with no lobe listens for the last code
  const mute = grown({ arm: 'nojunction' }); assert.ok([...wiring(mute).nb].every((n) => n === 0));
});

test('a field step worked out from the wiring alone is the kernel\'s field step, to the last bit', () => {
  for (const arm of ['law', 'uniform', 'nojunction']) {
    const a = grown({ arm }), b = grown({ arm });
    for (let t = 0; t !== 3; t++) {
      fieldTick(a, living(a));
      assert.equal(absorb(b, card(b, wiring(b), MODEL.SUB)), true);
      assert.deepEqual(state(a), state(b), arm + ' tick ' + t);
      for (const i of living(a)) assert.deepEqual([...a.S.subarray(fieldAt(a, i), fieldAt(a, i) + a.C)], [...b.S.subarray(fieldAt(b, i), fieldAt(b, i) + b.C)]);
    }
  }
});

test('absorb takes only the places of living cells, and refuses what is not the body\'s size', () => {
  const b = grown({}), w = wiring(b), got = card(b, w, 1), before = state(b);
  const dead = living(b)[20], slot = b.slot[dead]; death(b, dead);
  const junk = { used: got.used, S: got.S.slice().fill(7), V: got.V.slice().fill(8), E: got.E.slice().fill(9), amp: got.amp.slice().fill(10) };
  assert.equal(absorb(b, junk), true);
  assert.ok(b.S.subarray(slot * b.C, slot * b.C + b.C).every((v) => v === 0), 'a place no cell is in keeps nothing');
  assert.ok(b.S.subarray(0, b.C).every((v) => v === 0)); assert.equal(b.V[dead], 0); assert.equal(b.E[dead], 0); assert.equal(b.amp[dead], 0);
  for (const i of living(b)) { assert.equal(b.V[i], 8); assert.equal(b.E[i], 9); assert.equal(b.amp[i], 10); assert.equal(b.S[fieldAt(b, i) + 5], 7); }
  const c = grown({}), sc = state(c);
  for (const bad of [null, 'x', {}, { ...got, used: got.used + 1 }, { ...got, used: got.used - 1 }, { ...got, S: [1, 2] }, { ...got, V: null }, { ...got, E: new Float32Array(got.used) }, { ...got, amp: 'x' }, { ...got, S: got.S.subarray(0, got.S.length - 1) }, { ...got, V: got.V.subarray(1) }, { ...got, E: got.E.subarray(1) }, { ...got, amp: got.amp.subarray(1) }]) assert.equal(absorb(c, bad), false);
  assert.deepEqual(state(c), sc); assert.deepEqual(state(grown({})), before);
  assert.equal(absorb(null, got), false);
  assert.deepEqual(wiring(null), { used: 0, nb: new Uint32Array(0), meta: new Int32Array(0), v: new Int32Array(0) });
  // more than the body's size is taken as far as the body goes
  const d = grown({}), big = { used: got.used, S: new Int32Array(got.S.length + 500), V: new Int32Array(got.used + 9), E: new Int32Array(got.used + 9), amp: new Int32Array(got.used + 9) }; assert.equal(absorb(d, big), true);
});
