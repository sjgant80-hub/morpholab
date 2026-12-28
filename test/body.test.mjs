// body.test.mjs — the tank and what is in it: cells, their junctions, and nothing that remembers a shape.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ORG, NAIVE, ACT, FIRE, DX, DY, DZ, restOf, levelOf, shapeOf, signs, faces, newBody, isBody, siteOf, next, xyz, box, room, fieldAt, birth, death, crown, frontier, living } from '../kernel/body.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';
import { build, sized } from '../kernel/ladder.mjs';
import { sequence, lit } from '../kernel/mseq.mjs';
import { MODEL } from '../kernel/params.mjs';

const tree = () => sized(build('golden', 3, 0), 9, false);
const tank = (o) => newBody({ G: 8, tree: tree(), key: 5, r2ByLevel: [9, 6, 4, 3], loudByLevel: [100, 60, 40, 20], ...o });
const cell = (o) => ({ lobe: 0, ox: 0, oy: 0, oz: 0, flag: 0, rest: 0, V: 0, ...o });

test('the flags are four different bits, and the six faces come in opposite pairs', () => {
  assert.deepEqual([ORG, NAIVE, ACT, FIRE], [1, 2, 4, 8]);
  assert.deepEqual([DX, DY, DZ].map((a) => [...a]), [[1, -1, 0, 0, 0, 0], [0, 0, 1, -1, 0, 0], [0, 0, 0, 0, 1, -1]]);
  for (let d = 0; d !== 6; d++) assert.deepEqual([DX[d ^ 1], DY[d ^ 1], DZ[d ^ 1]], [-DX[d] + 0, -DY[d] + 0, -DZ[d] + 0].map((v) => v + 0));
});

test('the voltage ladder: a level rests at VTOP minus a step a level, and a voltage reads as the nearest level', () => {
  assert.equal(restOf(0), MODEL.VTOP); assert.equal(restOf(3), MODEL.VTOP - 3 * MODEL.VSTEP); assert.equal(restOf('x'), MODEL.VTOP); assert.equal(restOf(1.5), MODEL.VTOP);
  for (let l = 0; l <= 7; l++) assert.equal(levelOf(restOf(l), 7), l);
  const half = MODEL.VSTEP >> 1;
  assert.equal(levelOf(restOf(2) + half, 7), 2); assert.equal(levelOf(restOf(2) + half + 1, 7), 1);     // half a step up still reads as 2
  assert.equal(levelOf(restOf(2) - half + 1, 7), 2); assert.equal(levelOf(restOf(2) - half, 7), 3);
  assert.equal(levelOf(MODEL.VTOP + 5 * MODEL.VSTEP, 7), 0); assert.equal(levelOf(restOf(9), 7), 7); assert.equal(levelOf(restOf(7), 7), 7); assert.equal(levelOf(restOf(3), 2), 2);
  assert.equal(levelOf(restOf(3), 3), 3); assert.equal(levelOf(restOf(3), 0), 0); assert.equal(levelOf(restOf(3), -1), 0); assert.equal(levelOf(restOf(3), 'x'), 0); assert.equal(levelOf(restOf(3), 1.5), 0);
  assert.equal(levelOf('x', 7), 0); assert.equal(levelOf(null, 7), 0); assert.equal(levelOf(1.5, 7), 0);
});

test('the table of signs is mseq.lit written out: +1 where a shift speaks on a channel, -1 where it does not', () => {
  for (const stages of [6, 7, 8]) {
    const t = signs(stages), base = sequence(stages), C = base.length;
    assert.equal(t.length, C * C); assert.equal(signs(stages), t);
    for (const s of [0, 1, 5, C - 1]) for (let c = 0; c !== C; c++) assert.equal(t[s * C + c], lit(base, s, c) === 1 ? 1 : -1);
  }
});

test('the faces of a cube: the six sites touching each site, and -1 at the wall', () => {
  const t = faces(3);
  assert.equal(t.length, 27 * 6); assert.equal(faces(3), t);
  assert.deepEqual([...t.subarray(13 * 6, 14 * 6)], [14, 12, 16, 10, 22, 4]);          // the middle site
  assert.deepEqual([...t.subarray(0, 6)], [1, -1, 3, -1, 9, -1]);                        // a corner
  assert.deepEqual([...t.subarray(26 * 6, 27 * 6)], [-1, 25, -1, 23, -1, 17]);           // the far corner
  assert.equal(faces(1).length, 6); assert.deepEqual([...faces(1)], [-1, -1, -1, -1, -1, -1]);
  for (const bad of [0, -2, 129, 2.5, '3', null]) assert.equal(faces(bad).length, 0);
  assert.equal(faces(128).length, 128 ** 3 * 6);
});

test('an empty tank: the right size, nothing alive, every organiser of the tree with nowhere to be', () => {
  const b = tank();
  assert.equal(b.G, 8); assert.equal(b.N, 512); assert.equal(b.C, 127); assert.equal(b.stages, 7); assert.equal(b.key, 5); assert.equal(b.tick, 0);
  assert.equal(b.junctions, true); assert.equal(b.blind, false); assert.equal(b.flat, false); assert.equal(b.cut, false); assert.equal(b.copy, null);
  assert.equal(b.cells, 0); assert.equal(b.births, 0); assert.equal(b.deaths, 0); assert.equal(b.used, 1); assert.deepEqual(b.spare, []);
  assert.ok(b.alive.every((v) => v === 0) && b.lobe.every((v) => v === -1) && b.slot.every((v) => v === -1));
  assert.equal(b.org.length, 6); assert.deepEqual(b.org.map((o) => o.site), [-1, -1, -1, -1, -1, -1]); assert.deepEqual(b.org.map((o) => o.kids), [[1, 2], [3, 4], [5], [], [], []]);
  assert.deepEqual(b.org[0].made, [false, false]); assert.deepEqual(b.org[0].loud, [0, 0]); assert.deepEqual(b.org.map((o) => o.level), [0, 1, 2, 2, 3, 2]); assert.deepEqual(b.org.map((o) => o.r2), tree().nodes.map((n) => n.r2));
  assert.deepEqual(b.r2ByLevel, [9, 6, 4, 3]); assert.deepEqual(b.loudByLevel, [100, 60, 40, 20]); assert.deepEqual(b.lo, [8, 8, 8]); assert.deepEqual(b.hi, [-1, -1, -1]); assert.deepEqual(box(b), [0, -1, 0, -1, 0, -1]);
  assert.equal(b.base.length, 127); assert.equal(b.nb, faces(8)); assert.equal(b.sign, signs(7));
});

test('what a tank is not told, it takes from the model; what it is told wrongly, likewise', () => {
  const d = newBody();
  assert.equal(d.G, MODEL.G); assert.equal(d.stages, MODEL.STAGES); assert.equal(d.key, 0); assert.deepEqual(d.org, []); assert.deepEqual(d.r2ByLevel, []); assert.deepEqual(d.shapes, []); assert.deepEqual(d.pulls, []); assert.deepEqual(d.lean, { x: 0, y: 0, z: 0, gain: 0 }); assert.equal(d.tree.rungs, 0);
  for (const bad of [3, 129, 6.5, '8']) assert.equal(newBody({ G: bad }).G, MODEL.G);
  assert.equal(newBody({ G: 4 }).G, 4); assert.equal(newBody({ G: 128, stages: 6 }).N, 128 ** 3);
  assert.equal(newBody({ G: 4, stages: 6 }).C, 63); assert.equal(newBody({ G: 4, stages: 8 }).C, 255); assert.equal(newBody({ G: 4, stages: 5 }).C, 127);
  assert.equal(newBody({ G: 4, key: 2 ** 32 + 7 }).key, 7); assert.equal(newBody({ G: 4, key: 1.5 }).key, 0);
  assert.equal(newBody({ G: 4, junctions: false }).junctions, false); assert.equal(newBody({ G: 4, junctions: 0 }).junctions, true); assert.equal(newBody({ G: 4, blind: true }).blind, true); assert.equal(newBody({ G: 4, blind: 1 }).blind, false);
  const s = newBody({ G: 4, shapes: [[2, 4, 8], [1, 2], 'x', [0, 4, 4], [4, 4, 1.5]], pulls: [{ x: 1, y: 0, z: -1, gain: 3 }, null, { x: 1 }], lean: { x: 0, y: 1, z: 0, gain: 2 } });
  assert.deepEqual(s.shapes, [[2, 4, 8], [4, 4, 4], [4, 4, 4], [4, 4, 4], [4, 4, 4]]); assert.deepEqual(s.pulls, [{ x: 1, y: 0, z: -1, gain: 3 }, { x: 0, y: 0, z: 0, gain: 0 }, { x: 0, y: 0, z: 0, gain: 0 }]); assert.deepEqual(s.lean, { x: 0, y: 1, z: 0, gain: 2 });
  assert.deepEqual(shapeOf(s, 0), [2, 4, 8]); assert.deepEqual(shapeOf(s, 9), [4, 4, 4]); assert.deepEqual(shapeOf(s, 1), [4, 4, 4]);
  const kept = [[2, 4, 8]], k = newBody({ G: 4, shapes: kept }); k.shapes[0][0] = 9; assert.equal(kept[0][0], 2);
});

test('sites, neighbours and places', () => {
  const b = tank();
  assert.equal(siteOf(b, 0, 0, 0), 0); assert.equal(siteOf(b, 3, 2, 1), 3 + 8 * (2 + 8 * 1)); assert.equal(siteOf(b, 7, 7, 7), 511);
  for (const bad of [[-1, 0, 0], [0, -1, 0], [0, 0, -1], [8, 0, 0], [0, 8, 0], [0, 0, 8], [1.5, 0, 0], [0, 1.5, 0], [0, 0, 1.5], ['1', 0, 0]]) assert.equal(siteOf(b, bad[0], bad[1], bad[2]), -1);
  assert.deepEqual(xyz(b, 3 + 8 * (2 + 8 * 1)), [3, 2, 1]); assert.deepEqual(xyz(b, 511), [7, 7, 7]); assert.deepEqual(xyz(b, 0), [0, 0, 0]);
  const i = siteOf(b, 3, 2, 1);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((d) => xyz(b, next(b, i, d))), [[4, 2, 1], [2, 2, 1], [3, 3, 1], [3, 1, 1], [3, 2, 2], [3, 2, 0]]);
  assert.equal(next(b, 0, 1), -1); assert.equal(next(b, 511, 0), -1); assert.equal(next(b, 511, 5), 511 - 64);
  for (const bad of [[-1, 0], [512, 0], [1.5, 0], [0, -1], [0, 6], [0, 1.5], ['0', 0], [0, '0']]) assert.equal(next(b, bad[0], bad[1]), -1);
  assert.equal(next(b, 0, 0), 1); assert.equal(next(b, 0, 5), -1);
});

test('a birth: a cell with its lobe, its place and its voltage, a junction to every living cell touching it, and room in the field', () => {
  const b = tank(), a = siteOf(b, 3, 3, 3), c = siteOf(b, 4, 3, 3), e = siteOf(b, 3, 4, 3);
  assert.equal(birth(b, a, cell({ lobe: 2, ox: 1, oy: -2, oz: 3, flag: ACT, rest: 2, V: 77 })), true);
  assert.deepEqual([b.alive[a], b.lobe[a], b.ox[a], b.oy[a], b.oz[a], b.flag[a], b.rest[a], b.V[a], b.jm[a], b.slot[a]], [1, 2, 1, -2, 3, ACT, 2, 77, 0, 1]);
  assert.equal(b.cells, 1); assert.equal(b.births, 1); assert.equal(b.used, 2); assert.equal(fieldAt(b, a), 127);
  assert.equal(birth(b, a, cell()), false); assert.equal(b.cells, 1);                                  // the site is taken
  assert.equal(birth(b, c, cell()), true); assert.equal(b.jm[a], 1); assert.equal(b.jm[c], 2);          // +x on one side, -x on the other
  assert.equal(birth(b, e, cell()), true); assert.equal(b.jm[a], 1 | 4); assert.equal(b.jm[e], 8); assert.equal(b.jm[c], 2);
  assert.deepEqual(b.lo, [3, 3, 3]); assert.deepEqual(b.hi, [4, 4, 3]); assert.deepEqual(box(b), [2, 5, 2, 5, 2, 4]);
  assert.deepEqual([...living(b)], [a, c, e].sort((x, y) => x - y)); assert.equal(b.cells, 3);
  for (const bad of [-1, 512, 1.5, '3', null]) assert.equal(birth(b, bad, cell()), false);
  hungerIsZero(b, a);
  const corner = siteOf(b, 0, 0, 0); birth(b, corner, cell()); assert.deepEqual(box(b), [0, 5, 0, 5, 0, 5]); assert.equal(b.jm[corner], 0);
  const far = siteOf(b, 7, 7, 7); birth(b, far, cell()); assert.deepEqual(box(b), [0, 7, 0, 7, 0, 7]);
});
function hungerIsZero(b, a) { b.hunger[a] = 9; const n = a + 64; birth(b, n, { lobe: 0, ox: 0, oy: 0, oz: 0, flag: 0, rest: 0, V: 0 }); assert.equal(b.hunger[n], 0); assert.equal((b.jm[n] >> 5) & 1, 1); assert.equal((b.jm[a] >> 4) & 1, 1); }

test('with junctions off, cells are born with none', () => {
  const b = tank({ junctions: false }), a = siteOf(b, 3, 3, 3), c = siteOf(b, 4, 3, 3);
  birth(b, a, cell()); birth(b, c, cell());
  assert.equal(b.jm[a], 0); assert.equal(b.jm[c], 0);
});

test('the field has room for every cell, a dead cell\'s room is used again, and the silent place is never given out', () => {
  const b = newBody({ G: 12, tree: tree() }), sites = Array.from({ length: 1100 }, (_, k) => k);
  for (const i of sites) birth(b, i, cell());
  assert.equal(b.used, 1101); assert.ok(b.S.length >= 1101 * 127 && b.S2.length === b.S.length);
  assert.equal(new Set(sites.map((i) => b.slot[i])).size, 1100); assert.ok(sites.every((i) => b.slot[i] >= 1));
  b.S[fieldAt(b, 5) + 3] = 42; b.S2[fieldAt(b, 5) + 3] = 43; const was = b.slot[5];
  death(b, 5);
  assert.deepEqual(b.spare, [was]); assert.equal(b.slot[5], -1); assert.equal(fieldAt(b, 5), -1); assert.equal(b.S[was * 127 + 3], 0); assert.equal(b.S2[was * 127 + 3], 0);
  birth(b, 1500, cell()); assert.equal(b.slot[1500], was); assert.deepEqual(b.spare, []); assert.equal(b.used, 1101);
  for (const bad of [-1, 1728, 1.5, '3', 1600]) assert.equal(fieldAt(b, bad), -1);
  const kept = newBody({ G: 4, tree: tree() }); kept.S[5] = 9; birth(kept, 0, cell()); assert.equal(kept.S[5], 9);   // growing the field keeps what is in it
  const grow = newBody({ G: 12, tree: tree() }); grow.S[127 + 4] = 11; for (let k = 0; k !== 1024; k++) room(grow); assert.equal(grow.S[127 + 4], 11); assert.equal(grow.S.length, 2048 * 127);
});

test('a death: the cell is gone and so is everything it held; its neighbours lose their junction to it', () => {
  const b = tank(), a = siteOf(b, 3, 3, 3), c = siteOf(b, 4, 3, 3), e = siteOf(b, 3, 3, 4);
  birth(b, a, cell({ lobe: 1, ox: 1, oy: 2, oz: 3, flag: ACT | NAIVE, rest: 2, V: 99 })); birth(b, c, cell()); birth(b, e, cell());
  b.hunger[a] = 4; b.E[a] = 5; b.amp[a] = 6; b.V2[a] = 7; b.S[fieldAt(b, a)] = 8;
  assert.equal(death(b, a), true);
  assert.deepEqual([b.alive[a], b.lobe[a], b.ox[a], b.oy[a], b.oz[a], b.flag[a], b.rest[a], b.V[a], b.V2[a], b.jm[a], b.hunger[a], b.E[a], b.amp[a], b.slot[a]], [0, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1]);
  assert.equal(b.jm[c], 0); assert.equal(b.jm[e], 0); assert.equal(b.cells, 2); assert.equal(b.deaths, 1);
  assert.equal(death(b, a), false); assert.equal(b.deaths, 1);
  for (const bad of [-1, 512, 1.5, '3', null]) assert.equal(death(b, bad), false);
  const n = siteOf(b, 5, 3, 3); birth(b, n, cell()); assert.equal(b.jm[c], 1); death(b, c); assert.equal(b.jm[n], 0);
  const w = siteOf(b, 0, 0, 0); birth(b, w, cell()); assert.equal(death(b, w), true);                  // a cell at the wall
});

test('a crown, and the death of an organiser: its row forgets where it was', () => {
  const b = tank(), a = siteOf(b, 3, 3, 3);
  birth(b, a, cell({ lobe: 0, ox: 2, oy: 1, oz: 1, flag: ACT | NAIVE, rest: 0, V: 5 }));
  b.tick = 17; b.org[1].made = [true, true]; b.org[1].loud = [5, 6]; b.org[1].last = [1, 2]; b.org[1].steady = [3, 4]; b.org[1].done = true; b.org[1].lastSpawn = 3;
  assert.equal(crown(b, a, 1, 2, 4), true);
  assert.deepEqual([b.lobe[a], b.ox[a], b.oy[a], b.oz[a], b.flag[a], b.rest[a], b.V[a]], [1, 0, 0, 0, ACT | ORG, 2, restOf(2)]);
  const o = b.org[1];
  assert.deepEqual([o.site, o.born, o.level, o.r2, o.done, o.lastBirth, o.lastSpawn], [a, 17, 2, 4, false, 17, -1e9]); assert.deepEqual([o.made, o.loud, o.last, o.steady], [[false, false], [0, 0], [0, 0], [0, 0]]);
  assert.equal(crown(b, a, 2, 1, 4), true); assert.equal(crown(b, a, 2, 1, 4), false);                 // an organiser has one seat
  for (const bad of [[-1, 3], [512, 3], [1.5, 3], [siteOf(b, 1, 1, 1), 3], [a, 99], [a, -1]]) assert.equal(crown(b, bad[0], bad[1], 0, 9), false);
  const f = tank(); f.flat = true; f.flatRest = 1234; birth(f, a, cell()); crown(f, a, 0, 3, 9); assert.equal(f.V[a], 1234);
  const g = tank(); birth(g, a, cell({ flag: FIRE })); crown(g, a, 0, 0, 9.7); assert.equal(g.flag[a], ORG); assert.equal(g.org[0].r2, 9);
  // death of the organiser at site a (organiser 2 took the seat last)
  b.org[2].made = [true]; b.org[2].loud = [9]; b.org[2].done = true; b.org[2].lastSpawn = 5;
  death(b, a);
  assert.deepEqual([b.org[2].site, b.org[2].born, b.org[2].done, b.org[2].lastBirth, b.org[2].lastSpawn], [-1, -1, false, -1, -1e9]); assert.deepEqual([b.org[2].made, b.org[2].loud, b.org[2].last, b.org[2].steady], [[false], [0], [0], [0]]);
  assert.equal(b.org[1].site, a);                                                                    // organiser 1's row named that site too, but the cell was no longer its own: left as it was
  const h = tank(); birth(h, a, cell({ lobe: 3 })); h.org[3].site = 7; death(h, a); assert.equal(h.org[3].site, 7);   // a plain cell's death touches no row
});

test('living: the sites that hold a cell, in order', () => {
  const b = tank(); for (const i of [300, 5, 77, 511, 0]) birth(b, i, cell());
  assert.deepEqual([...living(b)], [0, 5, 77, 300, 511]); death(b, 77); assert.deepEqual([...living(b)], [0, 5, 300, 511]);
  assert.equal(living(tank()).length, 0);
});

test('isBody: every part a tank is made of is checked, one at a time; what cannot even be read is not a tank', () => {
  const good = () => { const b = tank(); birth(b, siteOf(b, 3, 3, 3), cell()); return b; };
  assert.equal(isBody(good()), true); assert.equal(isBody(newBody()), true);
  for (const bad of [null, undefined, 7, 'tank', true, [], {}, () => {}]) assert.equal(isBody(bad), false, String(bad));
  // one part broken at a time: each is noticed
  const breaks = {
    'G is not whole': (b) => { b.G = 8.5; }, 'G is missing': (b) => { delete b.G; }, 'C is not whole': (b) => { b.C = '127'; }, 'N is not G cubed': (b) => { b.N = 511; }, 'N is missing': (b) => { delete b.N; },
    'nb is the wrong length': (b) => { b.nb = new Int32Array(b.N * 6 - 1); }, 'base is the wrong length': (b) => { b.base = new Uint8Array(b.C + 1); },
    'the tree is missing': (b) => { b.tree = null; }, 'the tree has no nodes': (b) => { b.tree = { counts: [] }; }, 'the tree has no counts': (b) => { b.tree = { nodes: [] }; }, 'the lean is missing': (b) => { b.lean = null; }, 'the lean is a number': (b) => { b.lean = 3; },
  };
  for (const k of ['alive', 'flag', 'rest', 'jm', 'hunger', 'ox', 'oy', 'oz', 'V', 'V2', 'E', 'amp', 'slot', 'lobe']) {
    breaks[`${k} is missing`] = (b) => { delete b[k]; }; breaks[`${k} is a plain array`] = (b) => { b[k] = Array.from(b[k]); }; breaks[`${k} is another kind of array`] = (b) => { b[k] = new Float64Array(b.N); };
    breaks[`${k} is short`] = (b) => { b[k] = b[k].subarray(1); }; breaks[`${k} is long`] = (b) => { b[k] = new b[k].constructor(b.N + 1); };
  }
  for (const k of ['S', 'S2', 'nb', 'sign', 'base']) { breaks[`${k} is missing`] = (b) => { delete b[k]; }; breaks[`${k} is another kind of array`] = (b) => { b[k] = new Float32Array(b[k].length); }; }
  for (const k of ['org', 'spare', 'r2ByLevel', 'loudByLevel', 'shapes', 'pulls', 'lo', 'hi']) { breaks[`${k} is missing`] = (b) => { delete b[k]; }; breaks[`${k} is not a list`] = (b) => { b[k] = { length: 3 }; }; }
  for (const [name, f] of Object.entries(breaks)) { const b = good(); f(b); assert.equal(isBody(b), false, name); }
  assert.ok(Object.keys(breaks).length > 100);
  // a part that throws when it is read
  for (const k of ['G', 'C', 'N', 'alive', 'lobe', 'S', 'nb', 'org', 'hi', 'tree', 'lean']) { const b = good(); Object.defineProperty(b, k, { get() { throw new Error('toxic'); } }); assert.equal(isBody(b), false, k + ' throws'); }
  const deep = good(); deep.tree = { get nodes() { throw new Error('toxic'); }, counts: [] }; assert.equal(isBody(deep), false);
  // every function that takes a tank does nothing to what is not one
  const not = { G: 8 };
  assert.equal(siteOf(not, 1, 1, 1), -1); assert.equal(next(not, 1, 1), -1); assert.deepEqual(xyz(not, 9), [0, 0, 0]); assert.deepEqual(box(not), [0, -1, 0, -1, 0, -1]); assert.equal(room(not), 0); assert.equal(fieldAt(not, 1), -1);
  assert.equal(birth(not, 1, cell()), false); assert.equal(death(not, 1), false); assert.equal(crown(not, 1, 0, 0, 9), false); assert.deepEqual([...living(not)], []); assert.equal(shapeOf(not, 0).join(), '4,4,4');
});

test('the guards of each function, one at a time', () => {
  const b = tank(), a = siteOf(b, 3, 3, 3); birth(b, a, cell());
  // xyz and next: a site is a whole number inside the tank, a face is 0 to 5
  assert.deepEqual(xyz(null, 9), [0, 0, 0]); assert.deepEqual(xyz(b, 2.5), [0, 0, 0]); assert.deepEqual(xyz(b, '9'), [0, 0, 0]); assert.deepEqual(xyz(b, 9), [1, 1, 0]);
  assert.equal(next(b, 0, 0), 1); assert.equal(next(b, 511, 1), 510); assert.equal(next(b, 512, 1), -1); assert.equal(next(b, -1, 0), -1); assert.equal(next(b, 9, 5), -1); assert.equal(next(b, 9, 6), -1); assert.equal(next(b, 9, -1), -1); assert.equal(next(b, 9, 0), 10);
  assert.equal(next(null, 9, 0), -1); assert.equal(next(b, 9.5, 0), -1); assert.equal(next(b, 9, 0.5), -1);
  // a birth needs a tank, a cell and an empty site of the tank; a refused birth changes nothing
  const before = [b.cells, b.births, b.used, b.spare.length];
  for (const [bb, j, c] of [[null, 5, cell()], [b, 5, null], [b, 5, 'cell'], [b, 2.5, cell()], [b, '5', cell()], [b, -1, cell()], [b, 512, cell()], [b, 99999, cell()], [b, a, cell()]]) assert.equal(birth(bb, j, c), false);
  assert.deepEqual([b.cells, b.births, b.used, b.spare.length], before);
  assert.equal(birth(b, 0, cell()), true); assert.equal(birth(b, 511, cell()), true);                    // the first site and the last are sites
  // a death needs a tank and a living site of it
  for (const [bb, i] of [[null, a], [b, 2.5], [b, '3'], [b, -1], [b, 512], [b, 77]]) assert.equal(death(bb, i), false);
  assert.equal(b.cells, 3); assert.equal(b.deaths, 0);
  // a crown needs a tank, a living site, an organiser of the tree with nowhere to be, and a whole level
  const live = siteOf(b, 3, 3, 3);
  for (const [bb, i, ord, level] of [[null, live, 1, 1], [b, 2.5, 1, 1], [b, live, 1.5, 1], [b, live, 1, 1.5], [b, live, '1', 1], [b, live, 1, '1'], [b, live, 99, 1], [b, live, -1, 1], [b, 77, 1, 1], [b, -1, 1, 1], [b, 512, 1, 1]]) assert.equal(crown(bb, i, ord, level, 9), false);
  assert.ok(b.org.every((o) => o.site === -1));
  // the lobe's squared radius is a whole number, or nought
  for (const [r2, want] of [[9.9, 9], [9, 9], [0, 0], [NaN, 0], [Infinity, 0], ['9', 0], [null, 0], [undefined, 0]]) { const t = tank(), s = siteOf(t, 2, 2, 2); birth(t, s, cell()); assert.equal(crown(t, s, 1, 1, r2), true); assert.equal(t.org[1].r2, want, String(r2)); }
  // the level a voltage reads as stays between nought and the top, whatever the top is
  assert.equal(levelOf(restOf(3), 0), 0); assert.equal(levelOf(restOf(0), 5), 0); assert.equal(levelOf(MODEL.VTOP + 99 * MODEL.VSTEP, 5), 0); assert.equal(levelOf(restOf(5), 5), 5); assert.equal(levelOf(restOf(6), 5), 5); assert.equal(levelOf(restOf(1), -3), 0); assert.equal(levelOf(restOf(1), 1), 1);
});

test('a cell that is flagged an organiser but is not the one its row points at dies without unseating anyone', () => {
  const b = tank(), a = siteOf(b, 3, 3, 3), c = siteOf(b, 4, 3, 3), e = siteOf(b, 5, 3, 3);
  birth(b, a, cell()); birth(b, c, cell()); birth(b, e, cell({ lobe: -1, flag: ORG }));
  assert.equal(crown(b, a, 0, 0, 9), true);
  b.flag[c] |= ORG;                                                                                      // an impostor in lobe 0
  assert.equal(death(b, c), true); assert.equal(b.org[0].site, a); assert.equal(b.org[0].born, 0);         // the real one keeps its seat
  assert.equal(death(b, e), true);                                                                       // flagged, and in no lobe at all: it simply dies
  assert.equal(death(b, a), true); assert.equal(b.org[0].site, -1);                                       // the real one: its row forgets
});

test('the box, the field\'s room and the living list hold at the walls of the tank', () => {
  const b = tank(); assert.deepEqual(box(b), [0, -1, 0, -1, 0, -1]); assert.deepEqual([...living(b)], []);
  birth(b, siteOf(b, 0, 5, 5), cell()); assert.deepEqual(box(b), [0, 1, 4, 6, 4, 6]);                     // a cell in the first plane is a cell
  // three cells: the last site of one row, the first of the next, and one further on: each is listed once
  const w = tank(); for (const i of [7, 8, 20]) birth(w, i, cell());
  assert.deepEqual(box(w), [0, 7, 0, 3, 0, 1]); assert.deepEqual([...living(w)], [7, 8, 20]);
  const far = tank(); for (const i of [511, 503, 447]) birth(far, i, cell()); assert.deepEqual(box(far), [6, 7, 5, 7, 5, 7]); assert.deepEqual([...living(far)], [447, 503, 511]);
  // every cell that was ever born is inside the box, even after it has died
  death(w, 20); death(w, 7); death(w, 8); assert.equal(w.cells, 0); assert.deepEqual(box(w), [0, 7, 0, 3, 0, 1]); assert.deepEqual([...living(w)], []);
  // the field doubles exactly when the next cell would not fit: 1,023 cells fit beside the silent place, the 1,024th does not
  const g = newBody({ G: 12, tree: tree() });
  for (let k = 0; k !== 1023; k++) room(g);
  assert.equal(g.used, 1024); assert.equal(g.S.length, 1024 * 127); assert.equal(g.S2.length, 1024 * 127);
  g.S[1023 * 127 + 5] = 77; g.S2[1023 * 127 + 5] = 78; assert.equal(room(g), 1024);
  assert.equal(g.S.length, 2048 * 127); assert.equal(g.S2.length, 2048 * 127); assert.equal(g.S[1023 * 127 + 5], 77); assert.equal(g.S2[1023 * 127 + 5], 78);
  // a tree whose nodes name parents: every child is listed under its parent, and the root under no one
  const t = tank(); assert.deepEqual(t.org.map((o) => o.kids), t.tree.nodes.map((n) => t.tree.nodes.filter((k) => k.parent === n.ord).map((k) => k.ord)));
  assert.equal(t.org[0].kids.length, 2);
});

test('the frontier: the empty sites that touch a living cell, each once, in order', () => {
  const b = tank(); assert.deepEqual([...frontier(b)], []); assert.deepEqual([...frontier(null)], []);
  const a = siteOf(b, 3, 3, 3); birth(b, a, cell());
  assert.deepEqual([...frontier(b)], [siteOf(b, 3, 3, 2), siteOf(b, 3, 2, 3), siteOf(b, 2, 3, 3), siteOf(b, 4, 3, 3), siteOf(b, 3, 4, 3), siteOf(b, 3, 3, 4)]);
  birth(b, siteOf(b, 4, 3, 3), cell());
  const f = [...frontier(b)]; assert.equal(f.length, 10); assert.equal(new Set(f).size, 10); assert.ok(f.every((i) => b.alive[i] === 0)); assert.deepEqual(f, [...f].sort((x, y) => x - y));
  assert.deepEqual([...frontier(b)], f);                                                                   // asking twice is asking once: nothing is left marked
  // the wall is not a site: a cell in the corner has three
  const c = tank(); birth(c, 0, cell()); assert.deepEqual([...frontier(c)], [1, 8, 64]);
  const far = tank(); birth(far, 511, cell()); assert.deepEqual([...frontier(far)], [511 - 64, 511 - 8, 510]);
  // against the slow way, on a scattered body: every empty site with a living cell across one of its faces
  const s = tank(); for (let i = 0; i !== 512; i++) if (uni(4, i, 0, 9) < 0.2) birth(s, i, cell());
  const slow = []; for (let i = 0; i !== 512; i++) if (s.alive[i] === 0 && [0, 1, 2, 3, 4, 5].some((d) => next(s, i, d) !== -1 && s.alive[next(s, i, d)] === 1)) slow.push(i);
  assert.ok(s.cells > 60 && slow.length > 100); assert.deepEqual([...frontier(s)], slow);
  death(s, [...living(s)][0]); const slow2 = []; for (let i = 0; i !== 512; i++) if (s.alive[i] === 0 && [0, 1, 2, 3, 4, 5].some((d) => next(s, i, d) !== -1 && s.alive[next(s, i, d)] === 1)) slow2.push(i);
  assert.deepEqual([...frontier(s)], slow2);
  // a full tank has no frontier
  const full = tank(); for (let i = 0; i !== 512; i++) birth(full, i, cell()); assert.deepEqual([...frontier(full)], []);
});
