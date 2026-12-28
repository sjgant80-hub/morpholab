// disc.test.mjs — the flat disc: organisers rise where the inhibitor is least, are carried outward, and no angle is told.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startDisc, stepOf, circle, calmest, stepDisc, divergences } from '../kernel/disc.mjs';
import { ORG, living, xyz, siteOf } from '../kernel/body.mjs';
import { MODEL } from '../kernel/params.mjs';
import { conserved } from '../kernel/phi.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';

const sheet = (o) => startDisc({ key: 3, G: 24, count: 12, r0: 4, plasto: 6, first: 256, last: 64, hold: 4, ...o });

test('the sheet: one cell thick, round, two sites short of the wall, with no organiser on it yet', () => {
  const b = sheet(), mid = 12, rout = 10;
  let n = 0; for (let y = -rout; y <= rout; y++) for (let x = -rout; x <= rout; x++) if (x * x + y * y <= rout * rout) n++;
  assert.equal(b.cells, n); assert.ok([...living(b)].every((i) => { const p = xyz(b, i); return p[2] === mid && (p[0] - mid) ** 2 + (p[1] - mid) ** 2 <= rout * rout; }));
  assert.ok([...living(b)].every((i) => (b.flag[i] & ORG) === 0 && b.lobe[i] === 0)); assert.equal(b.alive[siteOf(b, mid + rout, mid, mid)], 1); assert.equal(b.alive[siteOf(b, mid + rout + 1, mid, mid)], 0);
  const i = siteOf(b, mid + 3, mid - 2, mid); assert.deepEqual([b.ox[i], b.oy[i], b.oz[i]], [3, -2, 0]);
  assert.deepEqual({ ...b.disc, births: 0, rows: 0 }, { r0: 4, rout: 10, plasto: 6, first: 256, last: 64, hold: 4, count: 12, made: 0, births: 0, rows: 0 });
  assert.deepEqual(b.tree.counts, [1, 12]); assert.equal(b.org.length, 13); assert.equal(conserved(b.tree.nodes.slice(1).map((x) => x.share)).exact, true);
  assert.deepEqual(b.loudByLevel, [0, MODEL.AMP]);                                                      // the centre keeps silent
});

test('what the sheet is not told, or told wrongly, it takes from its defaults', () => {
  const d = startDisc({ G: 24 });
  assert.deepEqual([d.disc.count, d.disc.r0, d.disc.plasto, d.disc.first, d.disc.last, d.disc.hold], [100, 6, 48, 256, 16, 30]);
  assert.equal(startDisc({ G: 24, count: 1 }).disc.count, 100); assert.equal(startDisc({ G: 24, count: 2 }).disc.count, 2); assert.equal(startDisc({ G: 24, count: 120 }).disc.count, 120); assert.equal(startDisc({ G: 24, count: 121 }).disc.count, 100);
  assert.equal(startDisc({ G: 24, r0: 1 }).disc.r0, 6); assert.equal(startDisc({ G: 24, r0: 2 }).disc.r0, 2); assert.equal(startDisc({ G: 24, r0: 8 }).disc.r0, 8); assert.equal(startDisc({ G: 24, r0: 9 }).disc.r0, 6);
  assert.equal(startDisc({ G: 12, r0: 99 }).disc.r0, 2);                                                 // a small sheet's default circle is inside it
  assert.equal(startDisc({ G: 24, plasto: 0 }).disc.plasto, 48); assert.equal(startDisc({ G: 24, plasto: 4096 }).disc.plasto, 4096); assert.equal(startDisc({ G: 24, plasto: 4097 }).disc.plasto, 48);
  assert.equal(startDisc({ G: 24, first: 0 }).disc.first, 256); assert.equal(startDisc({ G: 24, first: 1024 }).disc.first, 1024); assert.equal(startDisc({ G: 24, first: 1025 }).disc.first, 256); assert.equal(startDisc({ G: 24, last: 0 }).disc.last, 16); assert.equal(startDisc({ G: 24, last: 1 }).disc.last, 1);
  assert.equal(startDisc({ G: 24, count: 12, hold: 12 }).disc.hold, 12); assert.equal(startDisc({ G: 24, count: 12, hold: 13 }).disc.hold, 30); assert.equal(startDisc({ G: 24, hold: 0 }).disc.hold, 0); assert.equal(startDisc({ G: 24, hold: -1 }).disc.hold, 30);
  assert.equal(startDisc().G, MODEL.G); assert.equal(startDisc(null).disc.count, 100);
});

test('the outward step falls from the first to the last in eight equal ratios, then holds', () => {
  const d = { r0: 6, first: 256, last: 16, count: 100, hold: 30 };
  assert.equal(stepOf(d, 0), 6); assert.ok(Math.abs(stepOf(d, 69) - 6 * (16 / 256)) < 1e-12); assert.ok(Math.abs(stepOf(d, 99) - 0.375) < 1e-12); assert.ok(Math.abs(stepOf(d, 500) - 0.375) < 1e-12);
  assert.equal(stepOf(d, -5), 6);
  const ratio = Math.sqrt(Math.sqrt(Math.sqrt(1 / 16))); let f = 6;
  for (let k = 0; k <= 8; k++) { const n = Math.ceil((k - 0.5) * 69 / 8) + (k === 0 ? 0 : 0); assert.ok(Math.abs(stepOf(d, Math.round(k * 69 / 8)) - f) < 1e-12, 'eighth ' + k); f *= ratio; }
  for (let n = 1; n !== 100; n++) assert.ok(stepOf(d, n) <= stepOf(d, n - 1));
  assert.equal(new Set(Array.from({ length: 100 }, (_, n) => stepOf(d, n).toFixed(9))).size, 9);
  assert.equal(stepOf({ r0: 4, first: 256, last: 256, count: 5, hold: 5 }, 3), 4);                       // nothing but a hold
  // a dish that is not one steps nothing
  for (const bad of [null, undefined, 'x', 7]) assert.equal(stepOf(bad, 3), 0);
  for (const n of ['3', null, undefined, {}]) assert.equal(stepOf(d, n), 0);
  assert.equal(stepOf({ ...d, last: 0 }, 3), 0); assert.equal(stepOf({ ...d, first: 'x' }, 3), 0); assert.equal(stepOf({ r0: 6, first: 0, last: 16, count: 100, hold: 30 }, 60), 0); assert.equal(stepOf({ ...d, first: -256 }, 60), 0);
  assert.ok(Math.abs(stepOf({ r0: 4, first: 512, last: 128, count: 3, hold: 0 }, 2) - 2) < 1e-12); assert.equal(stepOf({ r0: 4, first: 512, last: 128, count: 3, hold: 0 }, 0), 8);
});

test('the circle: every candidate is read at one distance from the centre, between the four cells around its point', () => {
  const b = sheet(), mid = 12;
  for (const i of living(b)) { const p = xyz(b, i); b.E[i] = 1000 + 7 * (p[0] - mid) - 3 * (p[1] - mid); }           // a plane: reading between cells is exact
  const spots = circle(b);
  assert.ok(spots.length >= 20 && spots.length <= 32);
  for (const s of spots) {
    const p = xyz(b, s.site), x = p[0] - mid, y = p[1] - mid, r = Math.hypot(x, y);
    assert.ok(r >= 3.5 && r < 4.5); assert.ok(Math.abs(s.x - x / r) < 1e-12 && Math.abs(s.y - y / r) < 1e-12);
    assert.ok(Math.abs(s.e - (1000 + 7 * (4 * x / r) - 3 * (4 * y / r))) < 1e-9, 'read on the circle, not at the cell');
  }
  const want = []; for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) { const r = Math.hypot(x, y); if (r >= 3.5 && r < 4.5) want.push(siteOf(b, mid + x, mid + y, mid)); }
  assert.deepEqual(spots.map((s) => s.site), want);
  const on = spots[5].site; b.flag[on] |= ORG; assert.equal(circle(b).some((s) => s.site === on), false); assert.equal(circle(b).length, spots.length - 1);   // an organiser's own cell is no candidate
  assert.deepEqual(circle({ G: 24 }), []); assert.deepEqual(circle(null), []);
  const dead = sheet(), gone = circle(dead)[3].site; dead.alive[gone] = 0; assert.equal(circle(dead).some((s) => s.site === gone), false);   // a hole in the sheet is no candidate
});

test('calmest: the least inhibitor; among equals the dice choose, in the order they were found', () => {
  const b = sheet(), PICK = 0x7069636b;
  assert.equal(calmest(b, []), null); assert.equal(calmest(b, null), null); assert.equal(calmest(null, [{ site: 1, e: 1 }]), null);
  const spots = [{ site: 5, e: 9 }, { site: 6, e: 3 }, { site: 7, e: 4 }, { site: 8, e: 3.5 }];
  assert.equal(calmest(b, spots).site, 6); assert.equal(calmest(b, [...spots].reverse()).site, 6);
  const tie = [10, 11, 12, 13, 14, 15].map((site) => ({ site, e: 2 })), k = Math.floor(uni(b.key, b.tick, 6, PICK) * 6);
  assert.equal(calmest(b, tie).site, tie[k].site); assert.equal(calmest(b, [...tie].reverse()).site, [...tie].reverse()[k].site); assert.equal(k, 5);
  // only the calmest are in the draw, however many others there are
  const some = [{ site: 1, e: 5 }, { site: 2, e: 2 }, { site: 3, e: 9 }, { site: 4, e: 2 }, { site: 5, e: 2 }], j = Math.floor(uni(b.key, b.tick, 3, PICK) * 3);
  assert.equal(calmest(b, some).site, [2, 4, 5][j]);
  // another tick is another throw of the dice
  const picks = new Set(); for (let t = 0; t !== 40; t++) { b.tick = t; picks.add(calmest(b, tie).site); } assert.ok(picks.size >= 4);
  assert.equal(calmest(b, [{ site: 1, e: 5 }]).site, 1);
});

test('a run: one organiser every plastochron, the second opposite the first, each carried outward and retired off the sheet', () => {
  const b = sheet(), mid = 12, born = [];
  for (let t = 0; t !== 12 * 6; t++) { const r = stepDisc(b); if (r.born) { born.push([r.born, t]); assert.equal(t % 6, 0); } }
  assert.deepEqual(born, Array.from({ length: 12 }, (_, n) => [n + 1, 6 * n])); assert.equal(b.disc.made, 12); assert.equal(b.tick, 72);
  const d = divergences(b);
  assert.equal(d.length, 11); assert.ok(d.every((x) => x >= 0 && x <= 180));
  assert.equal(d[0], 180);                                                                              // the second rises straight across the sheet from the first
  // the whole run is pinned: the same sheet gives these angles on every machine
  assert.deepEqual(d.map((x) => +x.toFixed(4)), [180, 78.6901, 168.6901, 59.0362, 75.9638, 123.6901, 56.3099, 116.5651, 167.4712, 70.3462, 168.6901]);
  // every birthplace is on the circle, and the rows have moved outward along their own rays
  for (const [x, y] of b.disc.births) assert.ok(Math.abs(Math.hypot(x, y) - 1) < 1e-12);
  for (const row of b.disc.rows) { assert.ok(row.r >= 4); if (row.site !== -1) { const p = xyz(b, row.site); assert.deepEqual([p[0] - mid, p[1] - mid], [Math.round(row.x * row.r), Math.round(row.y * row.r)]); assert.equal(b.flag[row.site], ORG); assert.equal(b.lobe[row.site], row.ord); assert.equal(b.org[row.ord].site, row.site); } else assert.equal(b.org[row.ord].site, -1); }
  // the five oldest have been carried off the sheet; the seven youngest stand where their rays put them
  assert.deepEqual(b.disc.rows.map((row) => [row.ord, +row.r.toFixed(3), row.site === -1 ? -1 : xyz(b, row.site).slice(0, 2)]), [[1, 12.57, -1], [2, 10.889, -1], [3, 10.664, -1], [4, 11.285, -1], [5, 10.603, -1], [6, 10.189, [2, 12]], [7, 9, [17, 5]], [8, 8, [20, 12]], [9, 7, [9, 6]], [10, 6, [13, 18]], [11, 5, [8, 15]], [12, 4, [15, 9]]]);
  assert.equal([...living(b)].filter((i) => (b.flag[i] & ORG) !== 0).length, 7);
  assert.deepEqual(stepDisc(b), { born: 0 });                                                           // all twelve are made
  for (const bad of [{ G: 24 }, null, undefined, 'x']) assert.deepEqual(stepDisc(bad), { born: 0 });
  const bare = sheet(); delete bare.disc; assert.deepEqual(stepDisc(bare), { born: 0 }); assert.equal(bare.tick, 0); assert.deepEqual(circle(bare), []);   // a body that is not a sheet is not stepped as one
});

test('an organiser carried onto a cell another stands on, or off the sheet, is retired; one carried to the last cell of the sheet stays', () => {
  const mid = 12, place = (b, rows) => { b.disc.made = rows.length; b.disc.rows = rows; b.disc.births = rows.map((r) => [r.x, r.y]); for (const r of rows) { r.site = siteOf(b, mid + Math.round(r.x * r.r), mid + Math.round(r.y * r.r), mid); b.flag[r.site] = ORG; b.lobe[r.site] = r.ord; b.org[r.ord].site = r.site; } b.tick = 12; return b; };
  const step = stepOf(sheet().disc, 2); assert.ok(Math.abs(step - 2 * Math.SQRT2) < 1e-9);                // what two organisers are carried by, on this sheet
  // two on one ray: the inner one is carried first, onto the cell the outer one has not yet left
  const a = place(sheet(), [{ ord: 1, x: 1, y: 0, r: 4 }, { ord: 2, x: 1, y: 0, r: 7 }]); stepDisc(a);
  assert.equal(a.disc.rows[0].site, -1); assert.equal(a.org[1].site, -1); assert.deepEqual(xyz(a, a.disc.rows[1].site).slice(0, 2), [mid + 10, mid]); assert.equal(a.flag[siteOf(a, mid + 7, mid, mid)], 0);
  // the other way round the outer one has moved on before the inner one arrives: both stay
  const c = place(sheet(), [{ ord: 1, x: 1, y: 0, r: 7 }, { ord: 2, x: 1, y: 0, r: 4 }]); stepDisc(c);
  assert.deepEqual(c.disc.rows.slice(0, 2).map((r) => xyz(c, r.site)[0] - mid), [10, 7]); assert.equal(c.flag[siteOf(c, mid + 7, mid, mid)], ORG);
  // off the sheet, and onto its last cell
  const e = place(sheet(), [{ ord: 1, x: 0, y: 1, r: 9 }, { ord: 2, x: -1, y: 0, r: 7.5 }]); stepDisc(e);
  assert.equal(e.disc.rows[0].site, -1); assert.ok(e.disc.rows[0].r > 11.8);
  assert.deepEqual(xyz(e, e.disc.rows[1].site).slice(0, 2), [mid - 10, mid]); assert.equal(e.org[2].site, e.disc.rows[1].site);
  assert.equal(e.disc.made, 3); assert.equal(e.disc.rows.length, 3);                                     // and the third rose as usual
  // an organiser that is already retired is not carried again
  const r0 = e.disc.rows[0].r; e.tick = 18; stepDisc(e); assert.equal(e.disc.rows[0].r, r0);
});

test('the same key gives the same run, another key another, and with no junctions the dice place every one', () => {
  const run = (o) => { const b = sheet(o); for (let t = 0; t !== 72; t++) stepDisc(b); return divergences(b).map((x) => x.toFixed(6)).join(' '); };
  assert.equal(run({}), run({})); assert.notEqual(run({}), run({ key: 4 }));
  const mute = sheet({ junctions: false }); for (let t = 0; t !== 72; t++) stepDisc(mute);
  assert.equal(mute.disc.made, 12); assert.notEqual(divergences(mute).map((x) => x.toFixed(6)).join(' '), run({}));
  // with no junctions a signal never leaves the cell it was spoken in: a cell no organiser has stood on hears nothing
  const fresh = sheet({ junctions: false }); for (let t = 0; t !== 5; t++) stepDisc(fresh);
  const seat = fresh.disc.rows[0].site; assert.ok([...living(fresh)].every((i) => (i === seat) === (fresh.E[i] !== 0)));
});

test('no angle is told: the rule holds no angle, no pi, no sine and no golden number; only the measurement turns a ray into degrees', () => {
  const src = readFileSync('kernel/disc.mjs', 'utf8'), code = src.replace(/\/\*\*[\s\S]*?\*\//g, '').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  const rule = code.slice(0, code.indexOf('export function divergences'));
  for (const word of ['Math.PI', 'Math.sin', 'Math.cos', 'Math.atan', 'Math.acos', '137', '0.618', '1.618', 'KAPPA', 'PHI', 'golden']) assert.equal(rule.includes(word), false, word + ' in the rule');
  assert.ok(code.slice(code.indexOf('export function divergences')).includes('Math.acos'));
  // the measurement: two rays a right angle apart read 90, opposite rays 180, the same ray 0
  const b = sheet(); b.disc.births = [[1, 0], [0, 1], [0, -1], [0, -1], [Math.SQRT1_2, -Math.SQRT1_2]];
  const d = divergences(b); assert.ok(Math.abs(d[0] - 90) < 1e-9 && Math.abs(d[1] - 180) < 1e-9 && Math.abs(d[2]) < 1e-9 && Math.abs(d[3] - 45) < 1e-9);
  b.disc.births = [[1, 0], [1.0000001, 0], [-1.0000001, 0]]; assert.deepEqual(divergences(b), [0, 180]);   // a ray a hair too long is not NaN
  assert.deepEqual(divergences({}), []);
});
