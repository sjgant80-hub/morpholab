// receipt.test.mjs — the run, written down: a changed number is a changed id.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { V, bodyDigest, receipt, text, check } from '../kernel/receipt.mjs';
import { genomeOf, write, nameOf } from '../kernel/genome.mjs';
import { bytesOf } from '../kernel/seed.mjs';
import { MODEL } from '../kernel/params.mjs';
import { sha256, hex } from '../vendor/light/sha256.mjs';
import { ORG, NAIVE, ACT } from '../kernel/body.mjs';

const sig = genomeOf(bytesOf('morpholab')), genome = write(sig), EMPTY = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const body = () => { const N = 27; return { G: 3, C: 127, alive: new Uint8Array(N), lobe: new Int16Array(N).fill(-1), ox: new Int8Array(N), oy: new Int8Array(N), oz: new Int8Array(N), flag: new Uint8Array(N), rest: new Uint8Array(N) }; };
const run = () => ({ genome, arm: 'law', G: 64, channels: 127, rungs: 7, r1sq: 36, adapter: 'cpu kernel', ticks: 412, cuts: [{ tick: 180, kind: 'plane', x: 40, removed: 1200 }], numbers: { cells: 3900, whole: true, heal: 0.0042, note: 'ok' }, body: EMPTY });

test('the body digest: two bodies with one digest are the same body', () => {
  const a = body(); a.alive[5] = 1; a.lobe[5] = 0; a.flag[5] = ORG; a.alive[6] = 1; a.lobe[6] = 0; a.ox[6] = 1;
  const d = bodyDigest(a);
  assert.match(d, /^[0-9a-f]{64}$/); assert.equal(bodyDigest(a), d); assert.notEqual(d, EMPTY);
  const change = (f) => { const b = body(); b.alive[5] = 1; b.lobe[5] = 0; b.flag[5] = ORG; b.alive[6] = 1; b.lobe[6] = 0; b.ox[6] = 1; f(b); return bodyDigest(b); };
  assert.equal(change(() => {}), d);
  const others = [change((b) => { b.alive[7] = 1; b.lobe[7] = 0; }), change((b) => { b.lobe[6] = 1; }), change((b) => { b.lobe[6] = 256; }), change((b) => { b.ox[6] = 2; }), change((b) => { b.oy[6] = 1; }), change((b) => { b.oz[6] = 1; }), change((b) => { b.oz[6] = -1; }), change((b) => { b.flag[6] = ORG; }), change((b) => { b.flag[6] = NAIVE; }), change((b) => { b.flag[5] = 0; }), change((b) => { b.rest[6] = 3; }), change((b) => { b.alive[6] = 0; }), change((b) => { b.C = 63; }), change((b) => { b.C = 255; })];
  assert.equal(new Set([d, ...others]).size, others.length + 1);
  assert.equal(change((b) => { b.flag[6] = ACT; }), d);                    // being awake is a moment, not the body
  assert.equal(change((b) => { b.lobe[9] = 4; b.ox[9] = 3; b.rest[9] = 2; }), d);   // an empty site holds nothing
  assert.notEqual(change((b) => { b.alive[5] = 0; b.alive[4] = 1; b.lobe[4] = 0; b.flag[4] = ORG; b.flag[5] = 0; b.lobe[5] = -1; }), d);
});

test('the digest is pinned: this small body has this digest on every machine, and each part of a cell is in it', () => {
  const b = body();
  b.alive[5] = 1; b.lobe[5] = 0; b.flag[5] = ORG; b.alive[6] = 1; b.lobe[6] = 0; b.ox[6] = 1;
  b.alive[7] = 1; b.lobe[7] = 300; b.flag[7] = NAIVE; b.oy[7] = -1; b.oz[7] = 2; b.rest[7] = 3; b.alive[8] = 1; b.lobe[8] = 1; b.flag[8] = ORG | NAIVE | ACT;
  assert.equal(bodyDigest(b), '38457ad6a2e90912b75264bc0c7727700b07cc3e93ea0a3e7268af11dbc679e4');
  // an organiser and a cell that is not one, a regrown cell and one that is not, differ
  const flip = (f) => { const c = body(); c.alive[5] = 1; c.lobe[5] = 0; c.flag[5] = f; return bodyDigest(c); };
  assert.equal(new Set([flip(0), flip(ORG), flip(NAIVE), flip(ORG | NAIVE)]).size, 4); assert.equal(flip(ACT), flip(0));
});

test('what is not a body has the digest of no bytes', () => {
  for (const bad of [null, undefined, 'x', {}, { alive: [1], G: 1 }, { alive: new Uint8Array(26), G: 3 }, { alive: new Uint8Array(27), G: 3.5 }, { alive: new Uint8Array(27) }]) assert.equal(bodyDigest(bad), EMPTY);
});

test('a receipt carries the genome, the arm, every model number, the tank, the adapter, the cuts, the numbers and the body', () => {
  const r = receipt(run());
  assert.deepEqual(Object.keys(r), ['v', 'genome', 'arm', 'model', 'tank', 'adapter', 'ticks', 'cuts', 'numbers', 'body', 'id']);
  assert.equal(r.v, V); assert.equal(V, 'morpholab-receipt/1');
  assert.deepEqual(r.genome, { name: nameOf(sig), text: genome }); assert.equal(r.arm, 'law');
  assert.deepEqual(r.model, { ...MODEL }); assert.deepEqual(r.tank, { sites: 64, channels: 127, rungs: 7, lobe: 36 }); assert.equal(r.adapter, 'cpu kernel'); assert.equal(r.ticks, 412);
  assert.deepEqual(r.cuts, [{ tick: 180, kind: 'plane', x: 40, removed: 1200 }]);
  assert.deepEqual(r.numbers, { cells: 3900, whole: true, heal: 0.0042, note: 'ok' }); assert.equal(r.body, EMPTY);
  assert.match(r.id, /^[0-9a-f]{64}$/); assert.equal(receipt(run()).id, r.id);
});

test('what is missing is written as null, never guessed', () => {
  const r = receipt(null);
  assert.deepEqual(r.genome, { name: null, text: null }); assert.equal(r.arm, null); assert.deepEqual(r.tank, { sites: null, channels: null, rungs: null, lobe: null }); assert.equal(r.adapter, null); assert.equal(r.ticks, null); assert.deepEqual(r.cuts, []); assert.deepEqual(r.numbers, {}); assert.equal(r.body, null);
  const odd = receipt({ ...run(), genome: genome + ' ', G: 6.5, channels: '127', rungs: 6.5, r1sq: '36', ticks: -1.5, cuts: [{ tick: 1 }, { kind: 'plane' }, null, 'x', { tick: 1.5, kind: 'plane' }, { tick: 3, kind: 'ball', r2: 9 }], numbers: { a: NaN, b: Infinity, c: 2, d: null, e: false, f: 'word', g: [1] }, body: 'ABC', arm: 7, adapter: '' });
  assert.deepEqual(odd.genome, { name: null, text: null }); assert.deepEqual(odd.tank, { sites: null, channels: null, rungs: null, lobe: null }); assert.equal(odd.ticks, null); assert.equal(odd.arm, null); assert.equal(odd.adapter, null);
  assert.deepEqual(odd.cuts, [{ tick: 3, kind: 'ball', r2: 9 }]); assert.deepEqual(odd.numbers, { a: null, b: null, c: 2, d: null, e: false, f: 'word', g: null }); assert.equal(odd.body, null);
  assert.equal(receipt({ ...run(), body: EMPTY.toUpperCase() }).body, null); assert.equal(receipt({ ...run(), body: EMPTY + '0' }).body, null); assert.equal(receipt({ ...run(), body: EMPTY.slice(1) }).body, null);
  assert.equal(receipt({ ...run(), ticks: 0 }).ticks, 0); assert.equal(receipt({ ...run(), numbers: 'x' }).numbers.cells, undefined); assert.equal(receipt({ ...run(), cuts: 'x' }).cuts.length, 0);
  const cuts = [{ tick: 3, kind: 'ball' }], made = receipt({ ...run(), cuts }); made.cuts[0].kind = 'changed'; assert.equal(cuts[0].kind, 'ball');
});

test('a receipt file checks: its id is the hash of what it says, and its genome is the one it is named for', () => {
  const file = text(receipt(run()));
  assert.ok(file.endsWith('\n')); assert.deepEqual(check(file), { ok: true, why: '', receipt: JSON.parse(file) });
  assert.match(check(file.replace('"cells": 3900', '"cells": 3901')).why, /changed since it was written/);
  assert.match(check(file.replace('"arm": "law"', '"arm": "flat"')).why, /changed since it was written/);
  assert.equal(check(file.replace('"cells": 3900', '"cells": 3901')).ok, false); assert.equal(check(file.replace('"cells": 3900', '"cells": 3901')).receipt, null);
  for (const bad of ['nope', '', null, 42, '[1,2]', '"x"', 'null']) assert.deepEqual(check(bad), { ok: false, why: 'this is not a receipt: it does not parse', receipt: null });
  assert.deepEqual(check('{"v":"other/1"}'), { ok: false, why: 'this is not a receipt of this version', receipt: null });
  assert.deepEqual(check('{}'), { ok: false, why: 'this is not a receipt of this version', receipt: null });
  assert.equal(check(text(receipt(null))).ok, true);                       // a receipt with no genome in it is still a whole receipt
  assert.equal(text(null), '{}\n'); assert.equal(text('x'), '{}\n');
});

test('a receipt that was re-signed over a false genome is still refused', () => {
  // the forger changes the genome and then makes the id honest again, the way the kernel makes it
  const resign = (change) => { const { id, ...rest } = JSON.parse(text(receipt(run()))); change(rest); return JSON.stringify({ ...rest, id: hex(sha256(bytesOf(JSON.stringify(rest)))) }); };
  assert.equal(check(resign(() => {})).ok, true);                          // the re-signing itself is sound
  const open = '{"seed":"fold-0","spine":[2,3,5,7,11,13,17],"folds":[{"axis":2,"angleK":0,"depth":5}]}';
  assert.deepEqual(check(resign((r) => { r.genome.text = open; })), { ok: false, why: 'the genome in the receipt is not a valid genome: this recipe does not close: it resolves 0 of 5', receipt: null });
  assert.deepEqual(check(resign((r) => { r.genome.name = '0'.repeat(32); })), { ok: false, why: 'the genome in the receipt is not the one it is named for', receipt: null });
  const other = write(genomeOf(bytesOf('another file')));
  assert.equal(check(resign((r) => { r.genome.text = other; })).why, 'the genome in the receipt is not the one it is named for');
  assert.equal(check(resign((r) => { r.genome.text = other; r.genome.name = nameOf(genomeOf(bytesOf('another file'))); })).ok, true);
  assert.equal(check(resign((r) => { r.genome = null; })).ok, true);       // no genome to check
  assert.equal(check(resign((r) => { r.genome.text = 7; })).ok, false);
});
