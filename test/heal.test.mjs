// heal.test.mjs — how a body heals: a wave, cells told their place across a junction, and a floor under which they die.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wave, inside, regrow, starve } from '../kernel/heal.mjs';
import { ORG, NAIVE, ACT, FIRE, siteOf, xyz, living, birth, death, crown, newBody, restOf, levelOf, shapeOf } from '../kernel/body.mjs';
import { build, sized } from '../kernel/ladder.mjs';
import { wound, step } from '../kernel/engine.mjs';
import { bodyDigest } from '../kernel/receipt.mjs';
import { createHash } from 'node:crypto';
import { excise, cutHalf, flatten } from '../kernel/cut.mjs';
import { fieldTick } from '../kernel/field.mjs';
import { spawn, fill, whole } from '../kernel/grow.mjs';
import { MODEL } from '../kernel/params.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';
import { grown, small, state } from './_tank.mjs';

const tick = (b) => { spawn(b); fill(b); const f = wave(b), r = regrow(b), s = starve(b); fieldTick(b, living(b)); b.tick += 1; return { fired: f, regrown: r, starved: s }; };
const awake = (b) => [...living(b)].filter((i) => (b.flag[i] & ACT) !== 0).length;

test('the wave moves one junction a tick from the cells that lost a neighbour, and wakes every cell it passes, once', () => {
  const b = grown({});
  cutHalf(b, 13, 0, 0, 1, 0, 0);
  const seeds = [...living(b)].filter((i) => (b.flag[i] & FIRE) !== 0);
  assert.ok(seeds.length > 3 && seeds.every((i) => xyz(b, i)[0] === 12)); assert.equal(awake(b), seeds.length);
  // hop distance from the seeds, through junctions, worked out the slow way
  const dist = new Map(seeds.map((i) => [i, 0])); let front = seeds;
  while (front.length) { const nextFront = []; for (const i of front) for (let d = 0; d !== 6; d++) if ((b.jm[i] >> d) & 1) { const n = b.nb[i * 6 + d]; if (!dist.has(n)) { dist.set(n, dist.get(i) + 1); nextFront.push(n); } } front = nextFront; }
  assert.equal(dist.size, b.cells);
  for (let t = 1; t <= Math.max(...dist.values()) + 1; t++) {
    const due = [...dist].filter(([, d]) => d === t).map(([i]) => i);
    assert.equal(wave(b), due.length, 'tick ' + t);
    for (const i of living(b)) assert.equal(b.flag[i] & (ACT | FIRE), dist.get(i) < t ? ACT : dist.get(i) === t ? ACT | FIRE : 0, `site ${i} at tick ${t}`);
  }
  assert.equal(wave(b), 0); assert.equal(awake(b), b.cells); assert.ok(Math.max(...dist.values()) > 4);
  assert.ok([...living(b)].every((i) => (b.flag[i] & FIRE) === 0));
});

test('the wave needs a junction: a cell with none is never woken, and a body with none has no wave', () => {
  const b = grown({}), lone = siteOf(b, 1, 1, 1);
  birth(b, lone, { lobe: 0, ox: 0, oy: 0, oz: 0, flag: 0, rest: 0, V: 0 });
  cutHalf(b, 13, 0, 0, 1, 0, 0); for (let t = 0; t !== 40; t++) wave(b);
  assert.equal(b.flag[lone] & ACT, 0); assert.equal(awake(b), b.cells - 1);
  const mute = grown({ arm: 'nojunction' }); cutHalf(mute, 12, 0, 0, 1, 0, 0);
  assert.equal(wave(mute), 0); assert.equal(awake(mute), 0);
  // a firing neighbour that is not joined by a junction wakes nobody
  const c = grown({}), i = living(c)[20]; c.flag[i] |= FIRE; for (let d = 0; d !== 6; d++) { const n = c.nb[i * 6 + d]; if (n !== -1) c.jm[n] &= ~(1 << (d ^ 1)); }
  assert.equal(wave(c), 0); assert.equal(c.flag[i] & FIRE, 0);
});

test('inside: a cell reads its lobe\'s size and shape off its own voltage', () => {
  const b = grown({}), i = b.org[0].site;
  b.V[i] = restOf(0); assert.equal(inside(b, i, 3, 0, 0), true); assert.equal(inside(b, i, 2, 2, 1), true); assert.equal(inside(b, i, 3, 1, 0), false);     // r2 9
  b.V[i] = restOf(1); assert.equal(inside(b, i, 2, 1, 1), true); assert.equal(inside(b, i, 3, 0, 0), false);                                               // r2 6
  b.V[i] = restOf(3); assert.equal(inside(b, i, 1, 1, 1), true); assert.equal(inside(b, i, 2, 0, 0), false);                                               // r2 3
  b.V[i] = restOf(99); assert.equal(inside(b, i, 1, 1, 0), true); assert.equal(inside(b, i, 1, 1, 1), false);                                              // the last level, r2 2
  b.shapes[0] = [2, 4, 8]; b.V[i] = restOf(0); assert.equal(inside(b, i, 4, 0, 0), true); assert.equal(inside(b, i, 0, 0, 2), true); assert.equal(inside(b, i, 0, 0, 3), false); assert.equal(inside(b, i, 0, 3, 0), true); assert.equal(inside(b, i, 0, 4, 0), false);
  assert.deepEqual(shapeOf(b, 0), [2, 4, 8]);
  const blind = grown({ arm: 'blind' }), j = blind.org[0].site, r2 = blind.r2ByLevel[0];
  for (const l of [0, 2, 4]) { blind.V[j] = restOf(l); assert.equal(inside(blind, j, 1, 1, 1), 3 <= r2); assert.equal(inside(blind, j, 3, 0, 0), 9 <= r2); }  // one size, whatever it reads
  assert.equal(levelOf(restOf(99), b.r2ByLevel.length - 1), 4);
});

test('a cut lobe grows back exactly: every cell it lost returns to its own site, told its place across a junction', () => {
  const b = grown({}), before = [...b.alive], cells = b.cells, lobes = [...b.lobe], places = [...b.ox].map((x, i) => [x, b.oy[i], b.oz[i]]);
  // a ball cut out of the root lobe, away from its organiser and from every other lobe
  const root = xyz(b, b.org[0].site), hole = [...living(b)].filter((i) => b.lobe[i] === 0 && (b.flag[i] & ORG) === 0 && [0, 1, 2, 3, 4, 5].every((d) => b.nb[i * 6 + d] === -1 || b.alive[b.nb[i * 6 + d]] === 0 || b.lobe[b.nb[i * 6 + d]] === 0)).slice(0, 12);
  assert.ok(hole.length === 12); excise(b, hole); assert.equal(b.cells, cells - 12);
  let regrown = 0; for (let t = 0; t !== 60; t++) regrown += tick(b).regrown;
  assert.equal(regrown, 12); assert.deepEqual([...b.alive], before); assert.equal(b.cells, cells);
  for (const i of hole) { assert.equal(b.lobe[i], 0); assert.deepEqual([b.ox[i], b.oy[i], b.oz[i]], places[i]); assert.equal(b.flag[i], NAIVE | ACT); assert.equal(b.rest[i], 0); const p = xyz(b, i); assert.deepEqual([p[0] - root[0], p[1] - root[1], p[2] - root[2]], places[i]); }
  assert.deepEqual([...b.lobe], lobes); assert.equal(whole(b), true);
});

test('regrowth is cell by cell: an eligible site is filled with chance GROW_P, by the dice of (key, tick, site)', () => {
  const b = grown({}), hole = [...living(b)].filter((i) => b.lobe[i] === 0 && (b.flag[i] & ORG) === 0).slice(0, 30);
  excise(b, hole); for (const i of living(b)) b.flag[i] |= ACT;
  const eligible = hole.filter((j) => [0, 1, 2, 3, 4, 5].some((d) => { const n = b.nb[j * 6 + d]; return n !== -1 && b.alive[n] === 1; }));
  const due = eligible.filter((j) => uni(b.key, b.tick, j, 0x72656772) < MODEL.GROW_P);
  assert.equal(regrow(b), due.length); assert.ok(due.length > 0 && due.length < eligible.length);
  assert.deepEqual(hole.filter((j) => b.alive[j] === 1).sort((x, y) => x - y), due.sort((x, y) => x - y));
});

test('nothing regrows from a cell that is not awake, in a body with no junctions, or beyond the lobe\'s radius', () => {
  const asleep = grown({}), hole = [...living(asleep)].filter((i) => asleep.lobe[i] === 0 && (asleep.flag[i] & ORG) === 0).slice(0, 12);
  for (const i of hole) death(asleep, i); asleep.cut = true;                                           // died quietly: no wave
  for (let t = 0; t !== 30; t++) assert.equal(regrow(asleep), 0);
  const mute = grown({ arm: 'nojunction' }); cutHalf(mute, 12, 0, 0, 1, 0, 0); for (const i of living(mute)) mute.flag[i] |= ACT;
  assert.equal(regrow(mute), 0);
  const b = grown({}); for (const i of living(b)) b.flag[i] |= ACT; const cells = b.cells;
  for (let t = 0; t !== 20; t++) { regrow(b); b.tick++; }
  assert.equal(b.cells, cells);                                                                        // a whole body has nowhere inside a lobe left to fill
});

// a lone root lobe, every site of it filled, with its signal settled: the cell at its tip touches one other cell
const lobeAlone = () => { const b = small({}); for (let t = 0; t !== 40; t++) { fill(b); fieldTick(b, living(b)); b.tick += 1; } b.org[0].done = true; return b; };

test('a regrown cell reads its level off its neighbour\'s voltage in the tick it is born, and keeps it', () => {
  for (const [reads, born] of [[0, true], [1, false], [2, false]]) {
    const b = lobeAlone(), root = b.org[0].site, tip = root + 3, mother = root + 2;          // three sites out along +x: 9 <= 9
    assert.equal(b.cells, 123); assert.equal(b.alive[tip], 1); assert.deepEqual([b.ox[tip], b.oy[tip], b.oz[tip]], [3, 0, 0]);
    excise(b, [tip]); assert.equal(b.flag[mother] & ACT, ACT);
    for (let t = 0; t !== 30 && b.alive[tip] === 0; t++) { b.V[mother] = restOf(reads) + 3; regrow(b); b.tick++; }
    assert.equal(b.alive[tip] === 1, born, 'a mother reading level ' + reads);               // born only if the site is inside the radius its mother READS
    if (born) { assert.equal(b.rest[tip], reads); assert.equal(b.V[tip], restOf(reads) + 3); assert.deepEqual([b.ox[tip], b.oy[tip], b.oz[tip]], [3, 0, 0]); assert.equal(b.flag[tip], NAIVE | ACT); assert.equal(b.lobe[tip], 0); }
  }
  // told across the junction in every direction: the six tips of the lobe each come back at their own place
  for (const [d, place] of [[1, [3, 0, 0]], [-1, [-3, 0, 0]], [20, [0, 3, 0]], [-20, [0, -3, 0]], [400, [0, 0, 3]], [-400, [0, 0, -3]]]) {
    const b = lobeAlone(), tip = b.org[0].site + 3 * d; excise(b, [tip]);
    for (let t = 0; t !== 30 && b.alive[tip] === 0; t++) { regrow(b); b.tick++; }
    assert.deepEqual([b.alive[tip], b.ox[tip], b.oy[tip], b.oz[tip]], [1, ...place]);
  }
});

test('a regrown cell that finds itself at the centre of a lobe with no organiser becomes its organiser, at the level its voltage reads', () => {
  const b = grown({}), o = b.org.find((x) => x.kids.length === 0 && [...living(b)].filter((i) => b.lobe[i] === x.ord).length > 3), seat = o.site, level = o.level;
  excise(b, [seat]); assert.equal(o.site, -1);
  for (let t = 0; t !== 40 && o.site === -1; t++) tick(b);
  assert.equal(o.site, seat); assert.equal(b.flag[seat], ORG | ACT); assert.equal(b.lobe[seat], o.ord); assert.equal(o.level, level); assert.equal(o.r2, b.r2ByLevel[level]); assert.ok(Number.isFinite(o.density));
  // the same loss under a flattened voltage: the organiser comes back at the level the flat voltage reads as
  const f = grown({}), p = f.org[o.ord]; const flat = flatten(f); excise(f, [p.site]);
  for (let t = 0; t !== 40 && p.site === -1; t++) tick(f);
  assert.equal(p.site, seat); assert.equal(p.level, flat); assert.equal(p.r2, f.r2ByLevel[flat]); assert.notEqual(flat, level);
  // a centre cell regrown while the organiser still lives stays a plain cell
  const c = grown({}), r = c.org[0], hole = [...living(c)].filter((i) => c.lobe[i] === 0 && i !== r.site).slice(0, 5); excise(c, hole);
  for (let t = 0; t !== 40; t++) tick(c); assert.equal(c.org[0].site, r.site); assert.ok(hole.every((i) => c.alive[i] === 1 && (c.flag[i] & ORG) === 0));
});

test('the floor: an awake cell that cannot hear its own lobe for STARVE ticks dies; an organiser, a sleeping cell and a blind body do not', () => {
  const b = grown({}), o = b.org.find((x) => x.kids.length === 0), mine = [...living(b)].filter((i) => b.lobe[i] === o.ord && i !== o.site);
  assert.ok(mine.length > 0);
  for (const i of living(b)) b.flag[i] |= ACT;
  for (const i of mine) b.amp[i] = MODEL.HEAR_MIN - 1;
  for (let t = 1; t !== MODEL.STARVE; t++) { assert.equal(starve(b), 0); assert.ok(mine.every((i) => b.hunger[i] === t)); }
  b.amp[mine[0]] = MODEL.HEAR_MIN;                                                                     // one of them hears its lobe again, at the floor exactly
  assert.equal(starve(b), mine.length - 1); assert.equal(b.alive[mine[0]], 1); assert.equal(b.hunger[mine[0]], 0); assert.ok(mine.slice(1).every((i) => b.alive[i] === 0));
  const s = grown({}), cells = s.cells; for (const i of living(s)) s.amp[i] = 0;                         // nobody is awake
  for (let t = 0; t !== MODEL.STARVE + 5; t++) assert.equal(starve(s), 0); assert.equal(s.cells, cells);
  const k = grown({}); for (const i of living(k)) { k.flag[i] |= ACT; k.amp[i] = 0; }
  for (let t = 0; t !== MODEL.STARVE + 5; t++) starve(k); assert.equal(k.cells, k.org.length); assert.ok(k.org.every((x) => x.site !== -1));   // every organiser is left, and only they
  const blind = grown({ arm: 'blind' }), n = blind.cells; for (const i of living(blind)) { blind.flag[i] |= ACT; blind.amp[i] = 0; }
  for (let t = 0; t !== MODEL.STARVE + 5; t++) assert.equal(starve(blind), 0); assert.equal(blind.cells, n);
});

test('a whole heal: cut a third away and the body is whole again, every rung of it', () => {
  for (const arm of ['law', 'uniform']) {
    const b = grown({ arm }), cells = b.cells; cutHalf(b, 12, 0, 0, 1, 0, 0);
    const left = b.org.filter((o) => o.site !== -1).length; assert.ok(left < b.org.length && b.cells < cells);
    let t = 0; while (t < 400 && !whole(b)) { tick(b); t++; }
    assert.equal(whole(b), true, arm); assert.ok(b.cells > cells * 0.9);
  }
});

// two lobes side by side, made by hand: lobe 0 with its organiser, and lobe 1 whose organiser is gone. The empty site X
// touches an awake cell of each. `place` is where X would be in lobe 1.
function contest(place) {
  const b = newBody({ G: 12, tree: sized(build('golden', 3, 0), 9, false), key: 5, r2ByLevel: [9, 6, 4, 3], loudByLevel: [1000, 600, 400, 200] });
  const X = siteOf(b, 6, 6, 6), king = siteOf(b, 3, 6, 6), p = siteOf(b, 5, 6, 6), q = siteOf(b, 7, 6, 6);
  birth(b, king, { lobe: 0, ox: 0, oy: 0, oz: 0, flag: 0, rest: 0, V: restOf(0) }); crown(b, king, 0, 0, 9);
  birth(b, p, { lobe: 0, ox: 2, oy: 0, oz: 0, flag: ACT, rest: 0, V: restOf(0) });                           // X is (3, 0, 0) in lobe 0: inside it
  birth(b, q, { lobe: 1, ox: place[0] + 1, oy: place[1], oz: place[2], flag: ACT, rest: 1, V: restOf(1) });  // X is `place` in lobe 1
  assert.equal(b.org[1].site, -1); assert.equal(inside(b, p, 3, 0, 0), true); assert.equal(inside(b, q, place[0], place[1], place[2]), true);
  for (let t = 0; t !== 40 && b.alive[X] === 0; t++) { regrow(b); b.tick += 1; }
  assert.equal(b.alive[X], 1, 'the site was filled');
  return { b, X };
}

test('the empty centre of a lobe that has lost its organiser goes to that lobe, before an older lobe, and its cell is crowned', () => {
  const { b, X } = contest([0, 0, 0]);
  assert.equal(b.lobe[X], 1); assert.deepEqual([b.ox[X], b.oy[X], b.oz[X]], [0, 0, 0]); assert.equal(b.flag[X], ORG | ACT); assert.equal(b.org[1].site, X);
  assert.equal(b.org[1].level, 1); assert.equal(b.org[1].r2, 6); assert.equal(b.rest[X], 1);               // at the level the voltage it was born into reads
});

test('any other site two lobes could fill goes to the older lobe, and nobody is crowned there', () => {
  for (const place of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [1, 1, 0]]) {
    const { b, X } = contest(place);
    assert.equal(b.lobe[X], 0, String(place)); assert.deepEqual([b.ox[X], b.oy[X], b.oz[X]], [3, 0, 0]); assert.equal(b.flag[X], NAIVE | ACT); assert.notEqual(b.org[1].site, X, 'not crowned at ' + place);
  }
  // with the older lobe's cell asleep, the site is the younger lobe's after all, and still no crown off the centre
  for (const place of [[1, 0, 0], [0, 0, 1]]) {
    const b = newBody({ G: 12, tree: sized(build('golden', 3, 0), 9, false), key: 5, r2ByLevel: [9, 6, 4, 3], loudByLevel: [1000, 600, 400, 200] }), X = siteOf(b, 6, 6, 6);
    birth(b, siteOf(b, 5, 6, 6), { lobe: 0, ox: 2, oy: 0, oz: 0, flag: 0, rest: 0, V: restOf(0) });
    birth(b, siteOf(b, 7, 6, 6), { lobe: 1, ox: place[0] + 1, oy: place[1], oz: place[2], flag: ACT, rest: 1, V: restOf(1) });
    for (let t = 0; t !== 40 && b.alive[X] === 0; t++) { regrow(b); b.tick += 1; }
    assert.equal(b.lobe[X], 1); assert.deepEqual([b.ox[X], b.oy[X], b.oz[X]], place); assert.equal(b.flag[X], NAIVE | ACT); assert.equal(b.org[1].site, -1);
  }
});

test('a lobe whose organiser lives keeps its centre for the organiser: a cell regrown there is not crowned over it', () => {
  // the centre of lobe 1 is empty but its row says the organiser is seated elsewhere: no claim, no crown
  const b = newBody({ G: 12, tree: sized(build('golden', 3, 0), 9, false), key: 5, r2ByLevel: [9, 6, 4, 3], loudByLevel: [1000, 600, 400, 200] }), X = siteOf(b, 6, 6, 6);
  const seat = siteOf(b, 9, 6, 6); birth(b, seat, { lobe: 1, ox: 3, oy: 0, oz: 0, flag: 0, rest: 1, V: restOf(1) }); b.flag[seat] |= ORG; b.org[1].site = seat;
  birth(b, siteOf(b, 5, 6, 6), { lobe: 0, ox: 2, oy: 0, oz: 0, flag: ACT, rest: 0, V: restOf(0) });
  birth(b, siteOf(b, 7, 6, 6), { lobe: 1, ox: 1, oy: 0, oz: 0, flag: ACT, rest: 1, V: restOf(1) });
  for (let t = 0; t !== 40 && b.alive[X] === 0; t++) { regrow(b); b.tick += 1; }
  assert.equal(b.lobe[X], 0); assert.equal(b.flag[X], NAIVE | ACT); assert.equal(b.org[1].site, seat);
});

test('a woken cell that is in no lobe tells nothing: no cell is born from it', () => {
  const b = newBody({ G: 12, tree: sized(build('golden', 3, 0), 9, false), key: 5, r2ByLevel: [9, 6, 4, 3], loudByLevel: [1000, 600, 400, 200] });
  const stray = siteOf(b, 6, 6, 6); birth(b, stray, { lobe: -1, ox: 0, oy: 0, oz: 0, flag: ACT, rest: 0, V: restOf(0) });
  for (let t = 0; t !== 30; t++) { assert.equal(regrow(b), 0); b.tick += 1; }
  assert.equal(b.cells, 1);
  // beside a cell that is in a lobe, the site between them is filled from that one
  const p = siteOf(b, 8, 6, 6); birth(b, p, { lobe: 0, ox: 2, oy: 0, oz: 0, flag: ACT, rest: 0, V: restOf(0) });
  const X = siteOf(b, 7, 6, 6); for (let t = 0; t !== 40 && b.alive[X] === 0; t++) { regrow(b); b.tick += 1; }
  assert.equal(b.alive[X], 1); assert.equal(b.lobe[X], 0); assert.deepEqual([b.ox[X], b.oy[X], b.oz[X]], [1, 0, 0]);
});

test('inside needs a tank, a site and three whole numbers; a voltage under the last level reads as the last level', () => {
  const b = grown({}), i = b.org[0].site; b.V[i] = restOf(0);
  assert.equal(inside(b, i, 1, 1, 1), true);
  for (const bad of [[null, i, 1, 1, 1], [{}, i, 1, 1, 1], [b, 1.5, 1, 1, 1], [b, '5', 1, 1, 1], [b, i, 1.5, 1, 1], [b, i, 1, 1.5, 1], [b, i, 1, 1, 1.5], [b, i, '1', 1, 1], [b, i, 1, '1', 1], [b, i, 1, 1, '1']]) assert.equal(inside(bad[0], bad[1], bad[2], bad[3], bad[4]), false);
  // a cell regrown beside a mother whose voltage is far under the ladder rests at the last level, not past it
  const c = lobeAlone(), root = c.org[0].site, tip = root + 1; excise(c, [tip]);
  c.r2ByLevel[c.r2ByLevel.length - 1] = 9;                                                                // so that the last level still reaches the tip
  for (let t = 0; t !== 30 && c.alive[tip] === 0; t++) { for (const j of living(c)) c.V[j] = restOf(40); regrow(c); c.tick++; }
  assert.equal(c.alive[tip], 1); assert.equal(c.rest[tip], c.r2ByLevel.length - 1);
});

test('the wave and the floor reach every living cell, at the walls of the body too', () => {
  const b = grown({}), all = [...living(b)], hi = Math.max(...all), lo = Math.min(...all);
  // every cell on fire at once: the next tick each has gone out, and none is lit twice
  for (const i of all) b.flag[i] |= ACT | FIRE;
  assert.equal(wave(b), 0); assert.ok(all.every((i) => (b.flag[i] & FIRE) === 0));
  // the first and the last cell of the body starve like any other
  const c = grown({}), cells = c.cells; for (const i of [lo, hi]) { c.flag[i] |= ACT; c.flag[i] &= ~ORG; c.amp[i] = 0; c.hunger[i] = MODEL.STARVE - 1; }
  assert.equal(starve(c), 2); assert.equal(c.cells, cells - 2); assert.equal(c.alive[lo], 0); assert.equal(c.alive[hi], 0);
  // one tick short of the floor's patience it lives
  const d = grown({}); d.flag[hi] |= ACT; d.flag[hi] &= ~ORG; d.amp[hi] = MODEL.HEAR_MIN - 1; d.hunger[hi] = MODEL.STARVE - 2; assert.equal(starve(d), 0); assert.equal(d.hunger[hi], MODEL.STARVE - 1);
  d.amp[hi] = MODEL.HEAR_MIN; assert.equal(starve(d), 0); assert.equal(d.hunger[hi], 0);                   // hearing its lobe at the floor is hearing it
});

test('a heal is pinned: each arm, cut by a third and left 120 ticks, is this body on every machine', () => {
  const fp = (b) => createHash('sha256').update(JSON.stringify(state(b))).digest('hex').slice(0, 16);
  const run = (arm) => { const b = grown({ arm: arm === 'flat' ? 'law' : arm }); if (arm === 'flat') b.arm = 'flat'; wound(b, 30); const cut = b.cells; for (let t = 0; t !== 120; t++) step(b); return [cut, b.cells, b.tick, fp(b), bodyDigest(b).slice(0, 16)]; };
  assert.deepEqual(Object.fromEntries(['law', 'uniform', 'blind', 'flat'].map((arm) => [arm, run(arm)])), {
    law: [199, 319, 192, '1a1af9a86a500dbb', '749dc3736d8d1208'], uniform: [258, 364, 209, '673c63b46f29482a', '29b695eb58bfdbd2'],
    blind: [126, 196, 189, 'e46865940e4ad092', 'd47e55d059c4a6c8'], flat: [199, 522, 192, '7e863dcb189f48bb', '1769feac7c81203f'],
  });
});
