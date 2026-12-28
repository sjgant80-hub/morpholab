// cut.test.mjs — the cut: cells die, the hole is real, and what is left knows only that a junction it had is gone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planeFor, excise, taken, cutPlane, cutHalf, cutBall, flatten } from '../kernel/cut.mjs';
import { ORG, ACT, FIRE, siteOf, xyz, living, restOf, levelOf } from '../kernel/body.mjs';
import { grown } from './_tank.mjs';

const count = (b, test) => [...living(b)].filter(test).length;

test('the plane: the x at which cutting everything beyond removes the share of cells nearest to the one asked for', () => {
  const b = grown({}), col = new Array(b.G).fill(0); for (const i of living(b)) col[i % b.G]++;
  for (const pct of [10, 30, 50, 75]) {
    const p = planeFor(b, pct), want = (b.cells * pct) / 100;
    assert.equal(p.cells, b.cells); assert.equal(p.removed, col.slice(p.x).reduce((a, v) => a + v, 0));
    for (let x = 0; x <= b.G; x++) assert.ok(Math.abs(col.slice(x).reduce((a, v) => a + v, 0) - want) >= Math.abs(p.removed - want), `pct ${pct} x ${x}`);
  }
  assert.ok(planeFor(b, 30).x > planeFor(b, 50).x); assert.ok(planeFor(b, 30).removed < planeFor(b, 50).removed);
  for (const bad of [0, 100, -5, 150, NaN, '30', null, undefined]) assert.deepEqual(planeFor(b, bad), planeFor(b, 30));
  assert.deepEqual(planeFor(grown({ max: 0 }), 99.9), { x: 10, removed: 1, cells: 1 });               // one cell, in the middle of a 20-cube
  const empty = grown({ max: 0 }); excise(empty, [...living(empty)]); assert.deepEqual(planeFor(empty, 30), { x: 20, removed: 0, cells: 0 });
});

test('a tie between two planes goes to the one that cuts less', () => {
  const b = grown({ max: 0 }), at = living(b)[0];
  // two cells side by side in x: half is asked for of two cells; cutting at x of the far one removes exactly one
  b.alive[at + 1] = 1; b.cells = 2;
  assert.deepEqual(planeFor(b, 50), { x: 11, removed: 1, cells: 2 });
  assert.deepEqual(planeFor(b, 25), { x: 20, removed: 0, cells: 2 });                                  // a quarter of two cells is nearer none than one... both half a cell away: the lesser cut
  assert.deepEqual(planeFor(b, 75), { x: 11, removed: 1, cells: 2 });
  assert.deepEqual(planeFor(b, 76), { x: 10, removed: 2, cells: 2 });
});

test('excise: the cells die, their junction partners fire and wake, and nobody else does', () => {
  const b = grown({}), sites = [...living(b)].filter((i) => xyz(b, i)[0] >= 12), keep = [...living(b)].filter((i) => xyz(b, i)[0] < 12);
  const gone = new Set(sites), edge = keep.filter((i) => [0, 1, 2, 3, 4, 5].some((d) => gone.has(b.nb[i * 6 + d])));
  assert.ok(sites.length > 10 && edge.length > 5);
  assert.equal(excise(b, sites), sites.length);
  assert.equal(b.cut, true); assert.equal(b.cells, keep.length); assert.deepEqual([...living(b)], keep);
  for (const i of keep) assert.equal(b.flag[i] & (ACT | FIRE), edge.includes(i) ? ACT | FIRE : 0, 'site ' + i);
  for (const i of edge) for (let d = 0; d !== 6; d++) if (gone.has(b.nb[i * 6 + d])) assert.equal((b.jm[i] >> d) & 1, 0);   // the junction is gone
  for (const i of sites) assert.deepEqual([b.alive[i], b.lobe[i], b.slot[i], b.jm[i], b.V[i], b.flag[i], b.ox[i], b.rest[i]], [0, -1, -1, 0, 0, 0, 0, 0]);
});

test('excise takes a list or a typed list, skips what is not a living site, and counts a site once', () => {
  const b = grown({}), a = living(b)[5], c = living(b)[9];
  assert.equal(excise(b, [a, a, -1, 99999, 1.5, 'x', null, 0]), 1);                                     // site 0 is empty
  assert.equal(excise(b, Int32Array.from([c])), 1); assert.equal(excise(b, [a, c]), 0);
  for (const bad of [null, undefined, 'x', 5, {}]) assert.equal(excise(b, bad), 0);
  const d = grown({}); assert.equal(excise(d, []), 0); assert.equal(d.cut, true);
});

test('with no junctions a cut wakes nobody', () => {
  const b = grown({ arm: 'nojunction' }), sites = [...living(b)].filter((i) => xyz(b, i)[0] >= 11);
  excise(b, sites);
  assert.ok(sites.length > 10); assert.equal(count(b, (i) => (b.flag[i] & (ACT | FIRE)) !== 0), 0);
});

test('an organiser that is cut away is forgotten by its own row', () => {
  const b = grown({}), o = b.org[b.org.length - 1], at = o.site;
  excise(b, [at]);
  assert.deepEqual([o.site, o.born, o.done], [-1, -1, false]); assert.ok(o.made.every((m) => m === false));
  assert.ok(b.org.slice(0, -1).every((x) => x.site !== -1));
});

test('cutPlane cuts at the plane planeFor finds; cutHalf cuts the side of any plane its normal points to; cutBall cuts a ball', () => {
  const b = grown({}), p = planeFor(b, 30), before = b.cells;
  assert.deepEqual(cutPlane(b, 30), { x: p.x, removed: p.removed }); assert.equal(b.cells, before - p.removed); assert.equal(count(b, (i) => xyz(b, i)[0] >= p.x), 0);
  assert.equal(count(b, (i) => xyz(b, i)[0] === p.x - 1) > 0, true);                                       // the plane itself is cut, the layer before it is not
  // a plane square to each axis, either side of it: the cells ON the plane go with the side the normal points to
  for (const [axis, sign] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
    const c = grown({}), on = (i) => (xyz(c, i)[axis] - 10) * sign >= 0, n = count(c, on), n3 = [0, 0, 0]; n3[axis] = sign;
    assert.ok(n > 20 && count(c, (i) => xyz(c, i)[axis] === 10) > 5);
    assert.equal(cutHalf(c, 10, 10, 10, n3[0], n3[1], n3[2]), n); assert.equal(count(c, on), 0); assert.ok(c.cells > 20); assert.equal(c.cut, true);
  }
  // a slanted plane, through a point that is not the middle
  for (const [px, py, pz, nx, ny, nz] of [[10, 10, 10, 1, 1, 0], [9, 11, 10, 2, -1, 3], [12, 8, 9, -1, -4, 2], [10, 10, 10, 0, 1, 1], [10, 10, 10, 1, 0, -1]]) {
    const c = grown({}), on = (i) => { const q = xyz(c, i); return (q[0] - px) * nx + (q[1] - py) * ny + (q[2] - pz) * nz >= 0; }, n = count(c, on);
    assert.ok(n > 20 && n < c.cells - 20, `${nx},${ny},${nz}`);
    assert.ok(count(c, (i) => { const q = xyz(c, i); return (q[0] - px) * nx + (q[1] - py) * ny + (q[2] - pz) * nz === 0; }) > 0, 'cells lie on the plane');
    assert.equal(cutHalf(c, px, py, pz, nx, ny, nz), n); assert.equal(count(c, on), 0);
  }
  const all = grown({}).cells;
  assert.equal(cutHalf(grown({}), 10, 10, 10, 0, 0, 0), 0);                                                // a plane with no direction is no plane
  for (const bad of [[1.5, 10, 10, 1, 0, 0], [10, 1.5, 10, 0, 1, 0], [10, 10, 1.5, 0, 0, 1], [10, 10, 10, 1.5, 0, 0], [10, 10, 10, 0, 1.5, 0], [10, 10, 10, 0, 0, 1.5], ['10', 10, 10, 1, 0, 0], [10, 10, 10, '1', 0, 0]]) {
    const c = grown({}); assert.equal(cutHalf(c, ...bad), 0, String(bad)); assert.equal(c.cells, all);
  }
  // the numbers of a cut are whole and no further than 2^20 from nought: at the limit it is a cut, past it it is not
  const L = 1 << 20;
  assert.equal(cutHalf(grown({}), -L, 0, 0, 1, 0, 0), all); assert.equal(cutHalf(grown({}), -L - 1, 0, 0, 1, 0, 0), 0);
  assert.equal(cutHalf(grown({}), L, 0, 0, -1, 0, 0), all); assert.equal(cutHalf(grown({}), L + 1, 0, 0, -1, 0, 0), 0);
  assert.equal(cutHalf(grown({}), 0, 0, 0, L, 0, 0), all); assert.equal(cutHalf(grown({}), 0, 0, 0, L + 1, 0, 0), 0);
  const e = grown({}), mid = xyz(e, e.org[0].site), inBall = (i) => { const q = xyz(e, i); return (q[0] - mid[0]) ** 2 + (q[1] - mid[1]) ** 2 + (q[2] - mid[2]) ** 2 <= 5; }, n = count(e, inBall);
  assert.equal(n, 57); assert.equal(cutBall(e, mid[0], mid[1], mid[2], 5), 57); assert.equal(count(e, inBall), 0); assert.equal(e.org[0].site, -1);
  assert.equal(cutBall(grown({}), mid[0], mid[1], mid[2], 0), 1); assert.equal(cutBall(grown({}), mid[0], mid[1], mid[2], 1), 7); assert.equal(cutBall(grown({}), mid[0], mid[1], mid[2], 4), 33);
  assert.equal(cutBall(grown({}), 0, 0, 0, 4), 0);                                                         // nothing there, and the ball reaches past the wall
  assert.equal(cutBall(grown({}), 19, 19, 19, 4000), all); assert.equal(cutBall(grown({}), -40, 10, 10, L), all); assert.equal(cutBall(grown({}), 10, 10, 10, L + 1), 0);
  for (const bad of [[1.5, 10, 10, 4], [10, 1.5, 10, 4], [10, 10, 1.5, 4], [10, 10, 10, -1], [10, 10, 10, 1.5], ['10', 10, 10, 4], [10, '10', 10, 4], [10, 10, '10', 4], [10, 10, 10, '4']]) assert.equal(cutBall(grown({}), bad[0], bad[1], bad[2], bad[3]), 0);
});

test('taken: the cells a cut record takes, in site order, without touching the body', () => {
  const b = grown({}), before = b.cells, p = planeFor(b, 30), mid = xyz(b, b.org[0].site);
  const share = taken(b, { kind: 'share', pct: 30 });
  assert.equal(share.length, p.removed); assert.ok(share.every((i) => xyz(b, i)[0] >= p.x && b.alive[i] === 1));
  assert.deepEqual(share, [...share].sort((x, y) => x - y)); assert.deepEqual(share, [...living(b)].filter((i) => xyz(b, i)[0] >= p.x));
  assert.deepEqual(taken(b, { kind: 'share' }), share);                                                    // no share named: the sealed 30 per cent
  const half = taken(b, { kind: 'half', px: 10, py: 10, pz: 10, nx: 0, ny: 0, nz: 1 });
  assert.deepEqual(half, [...living(b)].filter((i) => xyz(b, i)[2] >= 10));
  const ball = taken(b, { kind: 'ball', x: mid[0], y: mid[1], z: mid[2], r2: 5 }); assert.equal(ball.length, 57);
  assert.equal(b.cells, before); assert.equal(b.cut, false);                                               // asking is not cutting
  for (const bad of [null, undefined, 'share', 7, {}, { kind: 'slice' }, { kind: 'half' }, { kind: 'ball' }, { kind: 'half', px: 10, py: 10, pz: 10, nx: 0, ny: 0, nz: 0 }, []]) assert.deepEqual(taken(b, bad), [], JSON.stringify(bad));
  assert.deepEqual(taken(null, { kind: 'share', pct: 30 }), []); assert.deepEqual(taken({}, { kind: 'share', pct: 30 }), []);
  // what taken names is what the cut removes
  for (const cut of [{ kind: 'share', pct: 50 }, { kind: 'half', px: 9, py: 11, pz: 10, nx: 2, ny: -1, nz: 3 }, { kind: 'ball', x: 12, y: 9, z: 10, r2: 9 }]) {
    const c = grown({}), sites = taken(c, cut), n = excise(c, sites);
    assert.ok(n > 5); assert.equal(n, sites.length); assert.ok(sites.every((i) => c.alive[i] === 0)); assert.equal(c.cells, before - n);
  }
});

test('flatten: every cell is put at one voltage, the rest of the body\'s middle level, and rests there from then on', () => {
  const b = grown({}), levels = [...living(b)].map((i) => b.org[b.lobe[i]].level), mean = levels.reduce((a, v) => a + v, 0) / levels.length;
  const level = flatten(b);
  assert.equal(level, Math.round(mean)); assert.equal(b.flat, true); assert.equal(b.flatRest, restOf(level));
  assert.ok([...living(b)].every((i) => b.V[i] === restOf(level) && levelOf(b.V[i], 7) === level));
  assert.ok(level >= 1 && level <= 3);
  const one = grown({ max: 0 }); assert.equal(flatten(one), 0);
  const empty = grown({ max: 0 }); excise(empty, [...living(empty)]); assert.equal(flatten(empty), 0); assert.equal(empty.flatRest, restOf(0));
  const half = grown({ max: 0 }); half.org[0].level = 1; const at = living(half)[0]; half.alive[at + 1] = 1; half.lobe[at + 1] = 1; half.org[1].level = 2; assert.equal(flatten(half), 2);   // a mean of 1.5 rounds up
});
