// grow.test.mjs — how a body grows: a lobe fills by descent, a child rises where the inhibitor is least.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chance, ledgerOf, enthrone, fill, exposed, quietest, cradle, spawn, whole } from '../kernel/grow.mjs';
import { createHash } from 'node:crypto';
import { ORG, NAIVE, ACT, newBody, siteOf, xyz, birth, death, living, fieldAt, restOf, levelOf } from '../kernel/body.mjs';
import { fieldTick } from '../kernel/field.mjs';
import { build, sized } from '../kernel/ladder.mjs';
import { MODEL } from '../kernel/params.mjs';
import { PHI, KAPPA, drift } from '../kernel/phi.mjs';
import { hear } from '../kernel/mseq.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';
import { small, grown, state } from './_tank.mjs';

const tank = (o) => { const q = o || {}, tree = sized(build(q.kind || 'golden', q.rungs || 4, 3), 9, q.blind === true); return newBody({ G: 16, tree, key: 5, r2ByLevel: q.blind ? [3, 3, 3, 3, 3] : [9, 6, 4, 3, 2], loudByLevel: [1000, 600, 400, 200, 100], ...q }); };
const cell = (o) => ({ lobe: 0, ox: 0, oy: 0, oz: 0, flag: 0, rest: 0, V: restOf(0), ...o });
const root = (o) => { const b = tank(o), at = siteOf(b, 8, 8, 8); birth(b, at, cell({ flag: ORG })); enthrone(b, at, 0, 0); return { b, at }; };
const fillAll = (b, n) => { for (let t = 0; t !== (n || 60); t++) { fill(b); b.tick++; } };
const inside = (w, r2) => { let n = 0; for (let z = -9; z <= 9; z++) for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) if (w[0] * x * x + w[1] * y * y + w[2] * z * z <= 4 * r2) n++; return n; };

test('the ledger: density by PHI a level and survival by KAPPA a level, each by its own multiplications', () => {
  const g = tank();
  assert.deepEqual(ledgerOf(g, 0), { density: 1, survival: 1 }); assert.deepEqual(ledgerOf(g, 1), { density: PHI, survival: KAPPA }); assert.deepEqual(ledgerOf(g, 3), { density: PHI * PHI * PHI, survival: KAPPA * KAPPA * KAPPA });
  for (let l = 0; l <= 12; l++) { const x = ledgerOf(g, l); assert.ok(drift(x.density, x.survival) < 1e-13); assert.ok(Math.abs(x.survival - KAPPA ** l) < 1e-12); }
  const u = tank({ kind: 'uniform' });
  assert.deepEqual(u.tree.counts, [1, 2, 4, 5]); assert.deepEqual(ledgerOf(u, 2), { density: 4, survival: 0.25 }); assert.deepEqual(ledgerOf(u, 3), { density: 5, survival: 0.2 }); assert.deepEqual(ledgerOf(u, 9), { density: 1, survival: 1 });
});

test('a crowned organiser takes its level\'s radius and starts its level\'s ledger; in a blind body every lobe is one size', () => {
  const { b, at } = root();
  assert.deepEqual([b.org[0].site, b.org[0].level, b.org[0].r2, b.org[0].density, b.org[0].survival], [at, 0, 9, 1, 1]);
  const c = siteOf(b, 9, 8, 8); birth(b, c, cell());
  assert.equal(enthrone(b, c, 1, 2), true); assert.deepEqual([b.org[1].level, b.org[1].r2, b.org[1].density, b.org[1].survival], [2, 4, PHI * PHI, KAPPA * KAPPA]); assert.equal(b.rest[c], 2);
  assert.equal(enthrone(b, c, 1, 3), false); assert.equal(b.org[1].level, 2);                              // already seated
  assert.equal(enthrone(b, siteOf(b, 1, 1, 1), 2, 1), false); assert.ok(Number.isNaN(b.org[2].density));   // nobody there to crown
  const blind = root({ blind: true }).b, d = siteOf(blind, 9, 8, 8); birth(blind, d, cell()); enthrone(blind, d, 1, 3); assert.equal(blind.org[1].r2, 3); assert.equal(blind.org[1].level, 3);
});

test('a lobe fills every site inside its shape and none outside it', () => {
  for (const [shape, r2] of [[[4, 4, 4], 9], [[2, 4, 8], 9], [[8, 2, 4], 6], [[4, 8, 2], 4]]) {
    const { b, at } = root({ shapes: [shape] }); b.org[0].r2 = r2;
    fillAll(b);
    assert.equal(b.cells, inside(shape, r2), `${shape} r2 ${r2}`);
    const [cx, cy, cz] = xyz(b, at);
    for (const i of living(b)) { const [x, y, z] = xyz(b, i); assert.deepEqual([b.ox[i], b.oy[i], b.oz[i]], [x - cx, y - cy, z - cz]); assert.ok(shape[0] * b.ox[i] ** 2 + shape[1] * b.oy[i] ** 2 + shape[2] * b.oz[i] ** 2 <= 4 * r2); }
    assert.ok(living(b).every((i) => b.lobe[i] === 0 && b.rest[i] === 0 && b.V[i] === restOf(0)));
  }
  assert.equal(inside([4, 4, 4], 9), 123); assert.equal(inside([2, 4, 8], 9), 123 - 123 + inside([8, 4, 2], 9));
});

test('growth is cell by cell: a site inside the radius is filled with chance GROW_P, by the dice of (key, tick, site)', () => {
  const { b, at } = root();
  const due = [0, 1, 2, 3, 4, 5].map((d) => b.nb[at * 6 + d]).filter((j) => uni(b.key, 0, j, 0x66696c6c) < MODEL.GROW_P);
  assert.equal(fill(b), due.length); assert.deepEqual([...living(b)].filter((i) => i !== at).sort((x, y) => x - y), due.sort((x, y) => x - y));
  assert.ok(due.length > 0 && due.length < 6);
  assert.equal(b.org[0].lastBirth, 0);
  let counts = 0; const two = root().b; two.key = 99; for (let t = 0; t !== 30; t++) { counts += fill(two); two.tick++; } assert.equal(counts, 122);
  const other = root().b; other.key = 6; assert.notDeepEqual((fill(other), [...other.alive]), [...b.alive]);
});

test('a finished lobe does not fill, a regrown cell runs no program of descent, and a dead organiser grows nothing', () => {
  const { b } = root(); b.org[0].done = true; fillAll(b, 10); assert.equal(b.cells, 1);
  const n = root(); n.b.flag[n.at] |= NAIVE; fillAll(n.b, 10); assert.equal(n.b.cells, 1);
  const d = root(); d.b.org[0].site = -1; fillAll(d.b, 10); assert.equal(d.b.cells, 1);
  const lost = root(); lost.b.lobe[lost.at] = 99; fillAll(lost.b, 10); assert.equal(lost.b.cells, 1);    // a lobe no organiser answers for
});

test('a site two lobes could fill goes to the older organiser, whichever side it lies on', () => {
  for (const flip of [false, true]) {
    const b = tank(), left = siteOf(b, 7, 8, 8), right = siteOf(b, 9, 8, 8), mid = siteOf(b, 8, 8, 8);
    birth(b, left, cell({ flag: ORG })); birth(b, right, cell({ flag: ORG }));
    enthrone(b, left, flip ? 2 : 1, 1); enthrone(b, right, flip ? 1 : 2, 1);
    for (let t = 0; t !== 40 && b.alive[mid] === 0; t++) { fill(b); b.tick++; }
    assert.equal(b.lobe[mid], 1); assert.equal(b.ox[mid], flip ? -1 : 1);
  }
});

test('a daughter keeps that the wave has passed, and nothing else of its mother\'s flags; a flattened body gives it the flat voltage', () => {
  const { b, at } = root(); b.flag[at] = ORG | ACT; fillAll(b, 4);
  assert.ok(living(b).filter((i) => i !== at).every((i) => b.flag[i] === ACT));
  const f = root(); f.b.flat = true; f.b.flatRest = 777; fillAll(f.b, 4); assert.ok(living(f.b).filter((i) => i !== f.at).every((i) => f.b.V[i] === 777));
  const lv = root(); lv.b.org[0].level = 2; fillAll(lv.b, 4); assert.ok(living(lv.b).filter((i) => i !== lv.at).every((i) => lv.b.rest[i] === 2 && lv.b.V[i] === restOf(2)));
});

test('the skin: every living cell that is not an organiser and touches an empty site', () => {
  const { b, at } = root(); fillAll(b);
  const skin = exposed(b), want = [...living(b)].filter((i) => i !== at && [0, 1, 2, 3, 4, 5].some((d) => b.alive[b.nb[i * 6 + d]] === 0));
  assert.deepEqual(skin, want); assert.ok(skin.length > 40 && skin.length < b.cells);
  const one = root(); assert.deepEqual(exposed(one.b), []);                                              // the lone organiser is not skin
  const wall = tank(), w = siteOf(wall, 0, 0, 0); birth(wall, w, cell()); assert.deepEqual(exposed(wall), [w]);
  const full = newBody({ G: 4, tree: sized(build('golden', 2, 0), 9, false) }); for (let i = 0; i !== 64; i++) birth(full, i, cell()); assert.deepEqual(exposed(full), []);   // no empty site anywhere: the wall is not one
});

test('quietest: the least inhibitor, the dice on a tie, and the genome\'s pulls when an organiser is choosing', () => {
  const { b } = root(); fillAll(b);
  const skin = exposed(b); for (const i of skin) b.E[i] = 1000 + (i % 17);
  const least = skin.reduce((m, i) => (b.E[i] < b.E[m] ? i : m), skin[0]); b.E[least] = 5;
  assert.equal(quietest(b, skin), least); assert.equal(quietest(b, [...skin].reverse()), least);
  for (const i of skin) b.E[i] = 7;
  const byDice = skin.reduce((m, i) => (uni(b.key, b.tick, i, 0x7069636b) < uni(b.key, b.tick, m, 0x7069636b) ? i : m), skin[0]);
  assert.equal(quietest(b, skin), byDice); b.tick += 1; assert.notEqual(skin.reduce((m, i) => (uni(b.key, b.tick, i, 0x7069636b) < uni(b.key, b.tick, m, 0x7069636b) ? i : m), skin[0]), byDice);
  assert.equal(quietest(b, []), -1); assert.equal(quietest(b, null), -1); assert.equal(quietest(b, [skin[3]]), skin[3]);
  // a pull along +x: with every inhibitor equal, the furthest cell along +x wins; the lean adds to it
  b.pulls = [{ x: 1, y: 0, z: 0, gain: 2 }]; b.lean = { x: 0, y: 0, z: 0, gain: 0 };
  assert.equal(b.ox[quietest(b, skin, b.org[0])], 3); assert.equal(b.ox[quietest(b, skin)], b.ox[quietest(b, skin)]);
  b.pulls = [{ x: 0, y: 0, z: 0, gain: 0 }]; b.lean = { x: 0, y: -1, z: 0, gain: 1 }; assert.equal(b.oy[quietest(b, skin, b.org[0])], -3);
  b.pulls = [{ x: 1, y: 0, z: 0, gain: 1 }]; b.lean = { x: 0, y: 0, z: 1, gain: 1 }; const both = quietest(b, skin, b.org[0]); assert.equal(b.ox[both] + b.oz[both], Math.max(...skin.map((i) => b.ox[i] + b.oz[i])));
  // one site along the pull is worth PULL of inhibitor, and no more
  b.pulls = [{ x: 1, y: 0, z: 0, gain: 1 }]; b.lean = { x: 0, y: 0, z: 0, gain: 0 };
  const far = skin.find((i) => b.ox[i] === 3 && b.oy[i] === 0 && b.oz[i] === 0), near = skin.find((i) => b.ox[i] === 2 && b.oy[i] === 2 && b.oz[i] === 1);
  for (const i of skin) b.E[i] = 1e9; b.E[far] = MODEL.PULL - 1; b.E[near] = 0; assert.equal(quietest(b, skin, b.org[0]), far);
  b.E[far] = MODEL.PULL + 1; assert.equal(quietest(b, skin, b.org[0]), near);
  b.org[0].level = 3; assert.equal(quietest(b, skin, b.org[0]), near);                                  // a level with no pull is not pulled
});

test('the cradle: the quietest skin of its own lobe; a lobe grown over hears for its child instead', () => {
  const b = grown({ key: 11 }), skin = exposed(b), o = b.org[1];
  const own = skin.filter((i) => b.lobe[i] === 1);
  assert.ok(own.length > 0); assert.equal(cradle(b, skin, o), quietest(b, own, o));
  const others = skin.filter((i) => b.lobe[i] !== 1), loudest = others.reduce((m, i) => (hear(b.S, fieldAt(b, i), b.base, 1) > hear(b.S, fieldAt(b, m), b.base, 1) ? i : m), others[0]);
  assert.equal(cradle(b, others, o), loudest);                                                           // no skin of its own: whoever hears it loudest
  assert.equal(cradle(b, [], o), -1);
  const mute = grown({ arm: 'nojunction', key: 11 }), ms = exposed(mute).filter((i) => mute.lobe[i] !== 1);
  assert.equal(cradle(mute, ms, mute.org[1]), ms.reduce((m, i) => (uni(mute.key, mute.tick, i, 0x7069636b) < uni(mute.key, mute.tick, m, 0x7069636b) ? i : m), ms[0]));   // nothing is heard: the dice
});

test('a body grows whole: every organiser the ladder names, in slot order, each at the level the ladder gives it', () => {
  for (const arm of ['law', 'uniform', 'random', 'blind', 'nojunction']) {
    const b = grown({ arm });
    assert.equal(whole(b), true, arm);
    for (const o of b.org) { const n = b.tree.nodes[o.ord]; assert.ok(o.site !== -1 && o.done); assert.equal(o.level, n.level); assert.equal(o.r2, b.r2ByLevel[b.blind ? 0 : n.level]); assert.ok(o.made.every((m) => m === true)); assert.equal((b.flag[o.site] & ORG), ORG); assert.equal(b.lobe[o.site], o.ord); }
    for (const o of b.org) for (let q = 1; q < o.kids.length; q++) assert.ok(b.org[o.kids[q]].born >= b.org[o.kids[q - 1]].born + MODEL.PLASTO, 'children a plastochron apart');
    for (const o of b.org.slice(1)) assert.ok(o.born >= b.org[b.tree.nodes[o.ord].parent].born + MODEL.QUIET, 'a child rises only from a finished lobe');
  }
});

test('whole: not while an organiser is missing, unfinished, or owes a child; and an empty tree is no body', () => {
  const b = grown({});
  assert.equal(whole(b), true);
  b.org[3].done = false; assert.equal(whole(b), false); b.org[3].done = true;
  b.org[1].made[0] = false; assert.equal(whole(b), false); b.org[1].made[0] = true;
  const at = b.org[b.org.length - 1].site; b.org[b.org.length - 1].site = -1; assert.equal(whole(b), false); b.org[b.org.length - 1].site = at; assert.equal(whole(b), true);
  assert.equal(whole(newBody({ G: 4 })), false);
});

// one tick of growing, by hand: the organisers, the lobes, the field
const tick = (b) => { const made = spawn(b); fill(b); fieldTick(b, living(b)); b.tick += 1; return made; };
const wake = (b) => { for (const i of living(b)) b.flag[i] |= ACT; };
const leafOf = (b) => { const kid = b.org.find((o) => o.kids.length === 0 && b.tree.nodes[o.ord].rung === b.tree.rungs - 1), parent = b.org[b.tree.nodes[kid.ord].parent]; return { kid, parent, q: parent.kids.indexOf(kid.ord) }; };
const kill = (b, ord) => { for (const i of living(b)) if (b.lobe[i] === ord) death(b, i); };

test('every organiser listens for its children: it remembers the loudest it has heard each, and what it heard last', () => {
  const b = grown({});
  for (const o of b.org) for (let q = 0; q !== o.kids.length; q++) {
    const a = hear(b.S, fieldAt(b, o.site), b.base, o.kids[q]);
    assert.ok(o.loud[q] >= MODEL.HEAR_MIN, 'a child is heard'); assert.ok(o.loud[q] >= o.last[q]);
    tick(b); assert.equal(o.last[q], a);                                    // what it heard this tick is the field as it stood
  }
  const mute = grown({ arm: 'nojunction' });
  assert.ok(mute.org.every((o) => o.loud.every((v) => v === 0) && o.last.every((v) => v === 0) && o.steady.every((v) => v === 0)));   // with no junctions nothing is heard
});

test('an organiser that is not awake never misses a child: a lost child stays lost', () => {
  const b = grown({}), { kid, parent, q } = leafOf(b);
  kill(b, kid.ord); assert.equal(kid.site, -1);
  for (let t = 0; t !== 120; t++) tick(b);
  assert.equal(parent.made[q], true); assert.equal(kid.site, -1);
});

test('an awake organiser that hears a child at an eighth of what it used to counts it lost and induces it again, with the same code', () => {
  const b = grown({}), { kid, parent, q } = leafOf(b), before = parent.loud[q];
  kill(b, kid.ord); wake(b);
  let lostAt = -1, backAt = -1;
  for (let t = 0; t !== 200 && backAt === -1; t++) {
    const heard = hear(b.S, fieldAt(b, parent.site), b.base, kid.ord), stillMade = parent.made[q];
    const made = tick(b);
    if (lostAt === -1 && stillMade && (parent.made[q] === false || made.includes(kid.ord))) { lostAt = t; assert.ok(heard < (before >> MODEL.LOST_SH) || heard < MODEL.HEAR_MIN, 'counted lost only once it has faded'); }
    if (lostAt === -1) assert.ok(heard >= (before >> MODEL.LOST_SH), 'not counted lost before it has faded');
    if (made.includes(kid.ord)) backAt = t;
  }
  assert.ok(lostAt > 2 && backAt >= lostAt); assert.ok(kid.site !== -1); assert.equal(b.lobe[kid.site], kid.ord); assert.equal(parent.made[q], true);
  assert.equal(b.flag[kid.site] & (ORG | ACT), ORG | ACT);                                               // it rises awake, and so will its own lobe
  assert.equal(kid.level, b.tree.nodes[kid.ord].level);                                                 // the voltage where it rose read as its parent's level
});

test('a child induced by an awake organiser takes its level from the voltage where it rises, plus the step its slot takes', () => {
  const run = (arm, flatLevel, pick) => {
    const b = grown({ arm }), kid = pick(b), parent = b.org[b.tree.nodes[kid.ord].parent], q = parent.kids.indexOf(kid.ord);
    kill(b, kid.ord); wake(b); b.flat = true; b.flatRest = restOf(flatLevel); for (const i of living(b)) b.V[i] = b.flatRest;
    for (let t = 0; t !== 300 && kid.site === -1; t++) tick(b);
    assert.ok(kid.site !== -1, 'it came back');
    return { b, kid, parent, q };
  };
  const ripeFirst = (b) => b.org.find((o) => o.kids.length === 0 && !b.tree.nodes[b.tree.nodes[o.ord].parent].young && b.tree.nodes[o.ord].slot === 0);
  const ripeSecond = (b) => b.org.find((o) => o.kids.length === 0 && !b.tree.nodes[b.tree.nodes[o.ord].parent].young && b.tree.nodes[o.ord].slot === 1);
  const ofYoung = (b) => b.org.find((o) => o.kids.length === 0 && b.tree.nodes[b.tree.nodes[o.ord].parent].young);
  let r = run('law', 0, ripeFirst); assert.equal(r.kid.level, 1); assert.equal(r.kid.r2, r.b.r2ByLevel[1]);     // ripe parent, first slot: one level down
  r = run('law', 0, ripeSecond); assert.equal(r.kid.level, 2);                                                  // second slot: two levels down
  r = run('law', 2, ofYoung); assert.equal(r.kid.level, 2);                                                     // a young parent's only child keeps the level it reads
  r = run('law', 3, ripeSecond); assert.equal(r.kid.level, r.b.r2ByLevel.length - 1); assert.equal(r.kid.level, 4);   // never past the last level
  r = run('uniform', 1, (b) => b.org.find((o) => o.kids.length === 0 && b.tree.nodes[o.ord].slot === 1)); assert.equal(r.kid.level, 2);   // the other ladders: one rung down, whatever the slot
  r = run('blind', 2, ripeFirst); assert.equal(r.kid.level, 3); assert.equal(r.kid.r2, r.b.r2ByLevel[0]);        // a blind body reads the level and keeps one size
});

test('a child an awake organiser did not make but hears, steadily, is counted and not made twice', () => {
  const b = grown({}), { kid, parent, q } = leafOf(b), seat = kid.site;
  wake(b); parent.made[q] = false; parent.steady[q] = 0;
  const made = [tick(b), tick(b)];
  assert.equal(parent.made[q], false);                                     // heard twice is not yet steady
  made.push(tick(b));
  assert.equal(parent.made[q], true); assert.deepEqual(made.flat(), []); assert.equal(kid.site, seat);
  // asleep, the same organiser counts nothing: it simply waits, and its child is not made twice
  const c = grown({}), x = leafOf(c), s2 = x.kid.site; x.parent.made[x.q] = false;
  for (let t = 0; t !== 12; t++) assert.deepEqual(tick(c), []);
  assert.equal(x.parent.made[x.q], false); assert.equal(x.kid.site, s2);
});

test('one organiser to a code: a child that lives unheard is waited for, never made again', () => {
  const b = grown({ arm: 'nojunction' }), { kid, parent, q } = leafOf(b), seat = kid.site;
  wake(b); parent.made[q] = false;
  for (let t = 0; t !== 40; t++) assert.deepEqual(tick(b), []);
  assert.equal(kid.site, seat); assert.equal(parent.made[q], false); assert.equal(b.org.filter((o) => o.site !== -1).length, b.org.length);
});

test('two children of one organiser rise a plastochron apart, and no organiser spawns from an unfinished lobe', () => {
  const b = small({});
  const births = [];
  for (let t = 0; t !== 200 && !whole(b); t++) for (const ord of tick(b)) births.push([ord, b.tick - 1]);
  const at = Object.fromEntries(births);
  for (const o of b.org) { if (o.kids.length === 2) assert.ok(at[o.kids[1]] - at[o.kids[0]] >= MODEL.PLASTO); }
  assert.equal(births.length, b.org.length - 1); assert.deepEqual(births.map((x) => x[0]).sort((x, y) => x - y), b.org.slice(1).map((o) => o.ord));
  const first = at[1]; assert.ok(first >= MODEL.QUIET);                                                 // the root's lobe was finished first
  // the same key grows the same body, to the last cell and the last reading
  const again = small({}); for (let t = 0; t !== 200 && !whole(again); t++) tick(again);
  assert.deepEqual(state(again), state(b));
});

// the field at an organiser's own cell, set by hand so that it hears child q at exactly the loudness `a`
const hearAt = (b, o, q, a) => { const C = b.C, at = b.slot[o.site] * C, code = o.kids[q] % C; let c0 = 0; while (b.sign[code * C + c0] !== 1) c0++; b.S.fill(0, at, at + C); b.S[at + c0] = a * (1 << (b.stages - 1)); assert.equal(hear(b.S, at, b.base, o.kids[q]), a); };
const fp = (b) => createHash('sha256').update(JSON.stringify(state(b))).digest('hex').slice(0, 16);

test('chance: a throw falls under a chance when it is less than it, and never when it is equal', () => {
  assert.equal(chance(0, 0.5), true); assert.equal(chance(0.4999999, 0.5), true); assert.equal(chance(0.5, 0.5), false); assert.equal(chance(0.999, 0.5), false);
  assert.equal(chance(0.2499, 0.25), true); assert.equal(chance(0.25, 0.25), false); assert.equal(chance(0.999999, 1), true); assert.equal(chance(0, 0.001), true);
  for (const bad of ['0.3', null, undefined, 3n, {}, [0.3]]) { assert.equal(chance(bad, 0.5), false); assert.equal(chance(0.3, bad), false); }   // a throw and a chance are numbers
  let under = 0; for (let k = 0; k !== 4000; k++) { const u = uni(9, k, 0, 1); assert.equal(chance(u, MODEL.GROW_P), u < MODEL.GROW_P); if (chance(u, MODEL.GROW_P)) under++; }
  assert.ok(under > 1850 && under < 2150);
});

test('the ledger and the crown, at their edges', () => {
  const { b } = root();
  assert.ok(Number.isFinite(ledgerOf(b, 64).density) && ledgerOf(b, 64).density > 1e13); assert.ok(Number.isNaN(ledgerOf(b, 65).density) && Number.isNaN(ledgerOf(b, 65).survival));
  for (const bad of [[null, 1], [{}, 1], [b, 1.5], [b, '1'], [b, null]]) { const l = ledgerOf(bad[0], bad[1]); assert.ok(Number.isNaN(l.density) && Number.isNaN(l.survival)); }
  assert.deepEqual(ledgerOf(b, 0), { density: 1, survival: 1 });
  const u = root({ kind: 'uniform' }).b; assert.deepEqual(ledgerOf(u, 2), { density: u.tree.counts[2], survival: 1 / u.tree.counts[2] }); assert.deepEqual(ledgerOf(u, 64), { density: 1, survival: 1 });
  // a crown needs a tank and a whole level; a refused one crowns nobody
  const t = tank(), at = siteOf(t, 8, 8, 8); birth(t, at, cell());
  assert.equal(enthrone(null, at, 0, 0), false); assert.equal(enthrone({}, at, 0, 0), false); assert.equal(enthrone(t, at, 0, 1.5), false); assert.equal(enthrone(t, at, 0, '0'), false);
  assert.equal(t.org[0].site, -1); assert.equal(t.flag[at] & ORG, 0);
  assert.equal(enthrone(t, at, 0, 0), true); assert.equal(t.org[0].site, at);
});

test('the cradle and the quietest site refuse what is not a tank, a skin or an organiser', () => {
  const b = grown({}), skin = exposed(b), o = b.org[1];
  assert.ok(cradle(b, skin, o) >= 0);
  assert.equal(cradle(null, skin, o), -1); assert.equal(cradle({}, skin, o), -1); assert.equal(cradle(b, 'skin', o), -1); assert.equal(cradle(b, null, o), -1); assert.equal(cradle(b, skin, null), -1); assert.equal(cradle(b, skin, 7), -1);
  assert.equal(cradle(b, [], o), -1); assert.equal(quietest(b, [], o), -1); assert.equal(quietest(null, skin, o), -1); assert.equal(quietest(b, 'skin', o), -1);
  assert.equal(whole(null), false); assert.equal(whole({}), false); assert.equal(whole('body'), false);
  // among sites that are equally quiet the dice of (key, tick, site) choose: the smallest throw
  const flat = grown({}), sites = exposed(flat).slice(0, 12); for (const i of sites) flat.E[i] = 500;
  const want = sites.reduce((m, i) => (uni(flat.key, flat.tick, i, 0x7069636b) < uni(flat.key, flat.tick, m, 0x7069636b) ? i : m), sites[0]);
  assert.equal(quietest(flat, sites, null), want); assert.equal(quietest(flat, [...sites].reverse(), null), want);
  flat.E[sites[7]] = 499; assert.equal(quietest(flat, sites, null), sites[7]);                             // one site quieter than the rest needs no dice
  // a lobe grown over has no skin of its own: its child rises where the organiser is heard loudest
  const lobe = b.org[0], others = skin.filter((i) => b.lobe[i] !== 0), loudest = others.reduce((m, i) => Math.max(m, hear(b.S, fieldAt(b, i), b.base, 0)), -Infinity);
  const at = cradle(b, others, lobe); assert.equal(hear(b.S, fieldAt(b, at), b.base, 0), loudest);
});

test('a lobe is finished after QUIET ticks with no birth: on the tick, not one before', () => {
  const b = grown({}), o = b.org[2];
  o.done = false; o.lastBirth = b.tick - MODEL.QUIET + 1; spawn(b); assert.equal(o.done, false);
  o.lastBirth = b.tick - MODEL.QUIET; spawn(b); assert.equal(o.done, true);
});

test('listening, to the number: what counts as heard, as steady, as the loudest, and as lost', () => {
  const pick = () => { const b = grown({}), o = b.org.find((x) => x.kids.length > 0 && b.tree.nodes[x.ord].rung === b.tree.rungs - 2); return { b, o }; };
  // heard: at the floor it counts, one under it does not
  let { b, o } = pick(); o.steady[0] = 4; o.last[0] = 0; hearAt(b, o, 0, MODEL.HEAR_MIN); spawn(b); assert.equal(o.steady[0], 5); assert.equal(o.last[0], MODEL.HEAR_MIN);
  ({ b, o } = pick()); o.steady[0] = 4; o.last[0] = 0; hearAt(b, o, 0, MODEL.HEAR_MIN - 1); spawn(b); assert.equal(o.steady[0], 0);
  // steady: as loud as last time counts, quieter does not
  ({ b, o } = pick()); o.steady[0] = 4; o.last[0] = 900; hearAt(b, o, 0, 900); spawn(b); assert.equal(o.steady[0], 5);
  ({ b, o } = pick()); o.steady[0] = 4; o.last[0] = 901; hearAt(b, o, 0, 900); spawn(b); assert.equal(o.steady[0], 0); assert.equal(o.last[0], 900);
  // the loudest it has heard is kept, and only raised
  ({ b, o } = pick()); o.loud[0] = 700; hearAt(b, o, 0, 900); spawn(b); assert.equal(o.loud[0], 900);
  ({ b, o } = pick()); o.loud[0] = 950; hearAt(b, o, 0, 900); spawn(b); assert.equal(o.loud[0], 950);
  // lost: only an awake organiser loses a child, only one it made and once heard at the floor or louder, and only when
  // it now hears it under the floor or under an eighth of the loudest
  const lost = (loud, a, o2) => { const p = pick(); p.b.flag[p.o.site] |= ACT; p.o.made[0] = true; p.o.loud[0] = loud; p.o.steady[0] = 0; p.o.last[0] = 1e9; Object.assign(p, o2 || {}); if (p.asleep) p.b.flag[p.o.site] &= ~ACT; hearAt(p.b, p.o, 0, a); spawn(p.b); return p.o.made[0] === false; };
  assert.equal(lost(MODEL.HEAR_MIN, 0), true); assert.equal(lost(MODEL.HEAR_MIN - 1, 0), false);            // never heard at the floor: never counted lost
  assert.equal(lost(8 * MODEL.HEAR_MIN, MODEL.HEAR_MIN), false);                                            // at the floor, and at exactly an eighth: still heard
  assert.equal(lost(8 * MODEL.HEAR_MIN, MODEL.HEAR_MIN - 1), true);                                         // under the floor
  assert.equal(lost(1024, 127), true); assert.equal(lost(1024, 128), false); assert.equal(lost(800, 100), false); assert.equal(lost(808, 100), true);
  assert.equal(lost(1024, 0, { asleep: true }), false);                                                    // asleep it misses nothing
  const { b: c, o: p } = pick(); c.flag[p.site] |= ACT; p.made[0] = true; p.loud[0] = 1024; hearAt(c, p, 0, 10); spawn(c); assert.equal(p.loud[0], 0);   // a lost child's loudness is forgotten with it
});

test('a child rises a whole plastochron after the one before it: on the tick, not one before', () => {
  const make = (since) => { const b = grown({}), { kid, parent, q } = leafOf(b); kill(b, kid.ord); parent.made[q] = false; parent.lastSpawn = b.tick - since; return { b, kid, made: spawn(b) }; };
  const early = make(MODEL.PLASTO - 1); assert.deepEqual(early.made, []); assert.equal(early.kid.site, -1);
  const due = make(MODEL.PLASTO); assert.deepEqual(due.made, [due.kid.ord]); assert.ok(due.kid.site !== -1);
});

test('growth is pinned: each arm grows this body, in this many ticks, on every machine', () => {
  const got = Object.fromEntries(['law', 'uniform', 'random', 'blind', 'nojunction'].map((arm) => { const b = grown({ arm }); return [arm, [b.cells, b.tick, fp(b)]]; }));
  assert.deepEqual(got, { law: [311, 72, 'c3b7b657a7f2d6b6'], uniform: [340, 89, '19e82e2f142104fa'], random: [328, 88, '7139c43bcf7db3be'], blind: [181, 69, '09323292d9418adf'], nojunction: [275, 76, '3599dd047d16d261'] });
  const w = grown({ word: 'morpholab' }); assert.deepEqual([w.cells, w.tick, fp(w)], [305, 74, 'bcccbef8c337b84c']);
});
