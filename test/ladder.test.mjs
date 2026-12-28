// ladder.test.mjs — the rungs: how many organisers, what share each carries, how big its lobe is, how loud it speaks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, MAX_RUNGS, counts, build, radius2Ratio, radius2Golden, loudnessGolden, loudnessRatio, sized, rungShares } from '../kernel/ladder.mjs';
import { conserved, drift, fib, shareValue, KAPPA, PHI } from '../kernel/phi.mjs';

test('the three ladders, by name', () => { assert.deepEqual(KINDS, ['golden', 'uniform', 'random']); assert.equal(MAX_RUNGS, 12); });

test('golden counts are Fibonacci numbers; uniform counts are evenly spaced between the same two ends', () => {
  assert.deepEqual(counts('golden', 7, 1), [1, 2, 3, 5, 8, 13, 21]);
  assert.deepEqual(counts('uniform', 7, 1), [1, 4, 8, 11, 14, 18, 21]);
  assert.deepEqual(counts('uniform', 5, 1), [1, 3, 5, 6, 8]);
  assert.deepEqual(counts('uniform', 3, 1), [1, 2, 3]);
  assert.deepEqual(counts('golden', 1, 1), [1]);
  assert.deepEqual(counts('uniform', 2, 1), [1, 2]);
  assert.deepEqual(counts('random', 2, 1), [1, 2]);
  assert.deepEqual(counts('golden', 12, 1).length, 12);
  assert.deepEqual(counts('nonsense', 4, 1), [1, 2, 3, 5]);
  for (const bad of [0, -3, 13, 2.5, '7', null, NaN]) assert.deepEqual(counts('golden', bad, 1), [1]);
});

test('random counts keep the two ends, stay inside them, come in order, and follow the dice key', () => {
  const seen = new Set();
  for (let key = 1; key !== 40; key++) {
    const c = counts('random', 7, key);
    assert.equal(c.length, 7); assert.equal(c[0], 1); assert.equal(c[6], 21);
    for (let n = 1; n !== 6; n++) { assert.ok(Number.isInteger(c[n]) && c[n] >= 1 && c[n] <= 21); if (n > 1) assert.ok(c[n] >= c[n - 1]); }
    seen.add(c.join(','));
    assert.deepEqual(counts('random', 7, key), c);
  }
  assert.ok(seen.size > 30);
  assert.deepEqual(counts('random', 7, 12345), [1, 5, 6, 8, 12, 18, 21]);
  assert.deepEqual(counts('random', 3, 2), [1, 2, 3]);
});

test('the golden tree: ripe organisers have two children, young ones one, and the shares are powers of kappa', () => {
  const t = build('golden', 5, 0);
  assert.equal(t.kind, 'golden'); assert.equal(t.rungs, 5); assert.deepEqual(t.counts, [1, 2, 3, 5, 8]);
  assert.equal(t.nodes.length, 19);
  assert.deepEqual(t.nodes.map((n) => n.ord), Array.from({ length: 19 }, (_, i) => i));
  assert.deepEqual(t.nodes.map((n) => n.rung), [0, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4]);
  assert.deepEqual(t.nodes.map((n) => n.parent), [-1, 0, 0, 1, 1, 2, 3, 3, 4, 5, 5, 6, 6, 7, 8, 8, 9, 9, 10]);
  assert.deepEqual(t.nodes.map((n) => n.slot), [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0]);
  assert.deepEqual(t.nodes.map((n) => (n.young ? 'B' : 'A')).join(''), 'AABABAABAABABAABABA');
  assert.deepEqual(t.nodes.map((n) => n.level), [0, 1, 2, 2, 3, 2, 3, 4, 3, 3, 4, 4, 5, 4, 4, 5, 4, 5, 4]);
  assert.deepEqual(t.nodes.map((n) => n.kids), [2, 2, 1, 2, 1, 2, 2, 1, 2, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
  for (const n of t.nodes) { assert.ok(Math.abs(shareValue(n.share) - KAPPA ** n.level) < 1e-12); assert.ok(drift(n.density, n.survival) < 1e-13); }
  assert.equal(t.nodes[1].density, PHI); assert.equal(t.nodes[1].survival, KAPPA);
  assert.equal(t.nodes[2].density, PHI * PHI); assert.equal(t.nodes[2].survival, KAPPA * KAPPA);
  assert.equal(t.nodes[5].density, t.nodes[2].density); assert.equal(t.nodes[5].survival, t.nodes[2].survival);   // a young organiser passes its whole share on
});

test('the re-spaced trees: children dealt to the parents in turn, equal parts of each rung', () => {
  const t = build('uniform', 4, 0);
  assert.deepEqual(t.counts, [1, 2, 4, 5]);
  assert.deepEqual(t.nodes.map((n) => n.rung), [0, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3]);
  assert.deepEqual(t.nodes.map((n) => n.parent), [-1, 0, 0, 1, 1, 2, 2, 3, 4, 5, 6, 6]);
  assert.deepEqual(t.nodes.map((n) => n.kids), [2, 2, 2, 1, 1, 1, 2, 0, 0, 0, 0, 0]);
  assert.deepEqual(t.nodes.map((n) => n.slot), [0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 1]);
  assert.ok(t.nodes.every((n) => n.young === false && n.level === n.rung));
  assert.deepEqual(t.nodes[3].share, { num: [1, 0], den: 4 });
  assert.equal(t.nodes[3].density, 4); assert.equal(t.nodes[3].survival, 0.25);
  assert.equal(t.nodes[7].density, 5); assert.ok(Math.abs(t.nodes[7].survival - 0.2) < 1e-15);
  const r = build('random', 7, 12345);
  assert.deepEqual(r.counts, [1, 5, 6, 8, 12, 18, 21]); assert.equal(r.nodes.length, 71);
  assert.equal(build('other', 3, 0).kind, 'golden');
});

test('every rung of every ladder adds up to exactly one', () => {
  for (const kind of KINDS) for (const rungs of [1, 2, 3, 7, 9]) {
    const t = build(kind, rungs, 77);
    const shares = rungShares(t);
    assert.equal(shares.length, rungs);
    for (const [n, s] of shares.entries()) { assert.equal(s.length, t.counts[n]); assert.equal(conserved(s).exact, true, `${kind} rung ${n}`); }
    assert.equal(t.nodes.length, t.counts.reduce((a, b) => a + b, 0));
  }
});

test('rungShares counts only the organisers that are present', () => {
  const t = build('golden', 4, 0);
  assert.deepEqual(rungShares(t, [0, 1, 3]).map((s) => s.length), [1, 1, 1, 0]);
  assert.deepEqual(rungShares(t, new Set([2])).map((s) => s.length), [0, 1, 0, 0]);
  assert.deepEqual(rungShares(t, []).map((s) => s.length), [0, 0, 0, 0]);
  assert.deepEqual(rungShares(t, 'x').map((s) => s.length), [0, 0, 0, 0]);
  assert.equal(conserved(rungShares(t, [0, 1, 2])[1]).exact, true);
  assert.equal(conserved(rungShares(t, [0, 1])[1]).exact, false);
  assert.deepEqual(rungShares(null), []);
  assert.deepEqual(rungShares({ rungs: 2, nodes: [{ ord: 0, rung: 5, share: 1 }] }), [[], []]);
});

test('a radius is an exact inequality: the largest whole m with m^3 q^2 <= r^3 p^2', () => {
  assert.equal(radius2Ratio(1, 1, 36), 36);
  assert.equal(radius2Ratio(1, 8, 36), 9);                          // an eighth of the volume: half the radius
  assert.equal(radius2Ratio(1, 4, 49), 19);                         // 19^3 * 16 = 109744 <= 117649, 20^3 * 16 = 128000 > it
  assert.equal(radius2Ratio(7, 53, 49), 12);
  assert.equal(radius2Ratio(2, 1, 9), 14);                          // 14^3 = 2744 <= 729 * 4 = 2916, 15^3 = 3375 > it
  assert.equal(radius2Ratio(1, 1000, 1), 0);
  for (const bad of [[0, 1, 9], [1, 0, 9], [1, 1, 0], [1.5, 1, 9], [1, 1, 4097], [4097, 1, 9], [1, 4097, 9], ['1', 1, 9], [1, 1, null]]) assert.equal(radius2Ratio(bad[0], bad[1], bad[2]), 0);
  assert.equal(radius2Ratio(4096, 1, 1), 4);                        // capped at four times the root's
});

test('golden radii: kappa^e of the volume, settled exactly', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((e) => radius2Golden(e, 36)), [36, 26, 18, 13, 9, 7, 5, 3]);
  assert.deepEqual([0, 1, 2, 3].map((e) => radius2Golden(e, 49)), [49, 35, 25, 18]);
  for (let e = 0; e <= 15; e++) { const m = radius2Golden(e, 100), exact = 100 * KAPPA ** ((2 * e) / 3); assert.ok(m <= exact + 1e-9 && m + 1 > exact - 1e-9, `e ${e}`); }
  for (const bad of [[-1, 36], [16, 36], [1.5, 36], [1, 0], [1, 4097], ['1', 36], [1, null]]) assert.equal(radius2Golden(bad[0], bad[1]), 0);
  assert.equal(radius2Golden(15, 4096), Math.floor(4096 * KAPPA ** 10));
});

test('loudness: a share of full strength, a whole number, settled exactly', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((e) => loudnessGolden(e, 1 << 20)), [1048576, 648055, 400520, 247535, 152985, 94550, 58435, 36114]);
  for (let e = 0; e <= 30; e++) { const m = loudnessGolden(e, 1 << 20), exact = (1 << 20) * KAPPA ** e; assert.ok(m <= exact + 1e-6 && m + 1 > exact - 1e-6, `e ${e}`); }
  assert.equal(loudnessGolden(0, 1), 1); assert.equal(loudnessGolden(1, 1), 0); assert.equal(loudnessGolden(0, 2 ** 30), 2 ** 30);
  for (const bad of [[-1, 8], [31, 8], [1.5, 8], [1, 0], [1, 2 ** 30 + 1], ['1', 8], [1, null]]) assert.equal(loudnessGolden(bad[0], bad[1]), 0);
  assert.equal(loudnessRatio(7, 1 << 20), 149796); assert.equal(loudnessRatio(1, 5), 5); assert.equal(loudnessRatio(2, 5), 2); assert.equal(loudnessRatio(5, 5), 1); assert.equal(loudnessRatio(6, 5), 0);
  assert.equal(loudnessRatio(1, 2 ** 30), 2 ** 30);
  for (const bad of [[0, 8], [1.5, 8], [1, 0], [1, 2 ** 30 + 1], ['1', 8], [1, null]]) assert.equal(loudnessRatio(bad[0], bad[1]), 0);
});

test('sized: every organiser gets its lobe radius; a blind body gives every lobe the same volume', () => {
  const g = sized(build('golden', 7, 0), 36, false);
  assert.deepEqual([...new Set(g.nodes.map((n) => n.r2))], [36, 26, 18, 13, 9, 7, 5, 3]);
  for (const n of g.nodes) assert.equal(n.r2, radius2Golden(n.level, 36));
  const u = sized(build('uniform', 7, 0), 36, false);
  for (const n of u.nodes) assert.equal(n.r2, radius2Ratio(1, u.counts[n.rung], 36));
  assert.deepEqual([...new Set(u.nodes.map((n) => n.r2))], [36, 14, 9, 7, 6, 5, 4]);
  const b = sized(build('golden', 7, 0), 36, true);
  assert.ok(b.nodes.every((n) => n.r2 === radius2Ratio(7, 53, 36))); assert.equal(b.nodes[0].r2, 9);
  assert.equal(sized(build('golden', 7, 0), 36).nodes[0].r2, 36);            // blind left out is not blind
  assert.equal(sized(build('golden', 7, 0), 36, 'yes').nodes[1].r2, 26);     // nor is anything but true
  assert.deepEqual(sized(null, 36, false), { kind: 'golden', rungs: 0, counts: [], nodes: [] });
  assert.deepEqual(sized({ nodes: 'x' }, 36, false).nodes, []);
  assert.equal(g.kind, 'golden'); assert.equal(g.rungs, 7); assert.deepEqual(g.counts, [1, 2, 3, 5, 8, 13, 21]);
  // the volume budget is the same in every ladder to within the rounding of whole radii
  const vol = (t) => t.nodes.reduce((a, n) => a + n.r2 ** 1.5, 0) / 36 ** 1.5;
  for (const t of [g, u, sized(build('random', 7, 5), 36, false)]) assert.ok(vol(t) > 6.2 && vol(t) < 7, String(vol(t)));
  assert.equal(fib(8), 21);
});

test('the counts at every size of ladder: one rung, two, three, the most, and one too many', () => {
  for (const kind of KINDS) { assert.deepEqual(counts(kind, 1, 0), [1]); assert.deepEqual(counts(kind, 2, 0), [1, 2]); }
  assert.deepEqual(counts('golden', 3, 0), [1, 2, 3]); assert.deepEqual(counts('uniform', 3, 0), [1, 2, 3]);
  assert.deepEqual([0, 1, 2, 3, 7].map((k) => counts('random', 3, k)), [[1, 3, 3], [1, 1, 3], [1, 2, 3], [1, 1, 3], [1, 1, 3]]);
  assert.deepEqual([0, 1, 2, 3, 7].map((k) => counts('random', 4, k)), [[1, 1, 4, 5], [1, 1, 2, 5], [1, 5, 5, 5], [1, 2, 4, 5], [1, 1, 3, 5]]);
  assert.deepEqual([0, 1, 2].map((k) => counts('random', 7, k)), [[1, 4, 9, 16, 17, 17, 21], [1, 3, 5, 9, 13, 19, 21], [1, 2, 5, 8, 19, 20, 21]]);
  assert.deepEqual([4, 5, 7, 12].map((r) => counts('uniform', r, 0)), [[1, 2, 4, 5], [1, 3, 5, 6, 8], [1, 4, 8, 11, 14, 18, 21], [1, 22, 43, 64, 85, 106, 128, 149, 170, 191, 212, 233]]);
  assert.deepEqual(counts('golden', 12, 0), [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233]); assert.equal(MAX_RUNGS, 12);
  for (const kind of KINDS) for (const bad of [13, 0, -2, 2.5, '7', null, undefined]) assert.deepEqual(counts(kind, bad, 0), [1], `${kind} ${bad}`);
  // every ladder starts at one and ends where the golden ladder ends; a random one is in order
  for (let k = 0; k !== 30; k++) { const c = counts('random', 7, k); assert.equal(c[0], 1); assert.equal(c[6], 21); assert.deepEqual(c.slice(1, 6), [...c.slice(1, 6)].sort((a, b) => a - b)); assert.ok(c.slice(1, 6).every((v) => v >= 1 && v <= 21)); }
  assert.deepEqual(build('uniform', 4, 0).nodes[0].share, { num: [1, 0], den: 1 }); assert.deepEqual(build('golden', 4, 0).nodes[0].share, { num: [1, 0], den: 1 });   // the root is the whole of it, on every ladder
});

test('the sizes and strengths a ladder works in exactly: at each edge it is a number, one past it is nought', () => {
  assert.equal(radius2Ratio(1, 1, 1), 1); assert.equal(radius2Ratio(4096, 4096, 4096), 4096); assert.equal(radius2Ratio(1, 4, 36), 14);
  for (const bad of [[0, 1, 36], [1, 0, 36], [1, 1, 0], [4097, 1, 36], [1, 4097, 36], [1, 1, 4097], [1.5, 1, 36], [1, 1.5, 36], [1, 1, 1.5], ['1', 1, 36], [1, '1', 36], [1, 1, '36'], [-1, 1, 36], [1, -1, 36], [1, 1, -36]]) assert.equal(radius2Ratio(bad[0], bad[1], bad[2]), 0, String(bad));
  assert.equal(radius2Golden(0, 36), 36); assert.equal(radius2Golden(0, 1), 1); assert.equal(radius2Golden(0, 4096), 4096); assert.equal(radius2Golden(15, 4096), 33);
  for (const bad of [[-1, 36], [16, 4096], [0, 0], [0, 4097], [1.5, 36], [0, 1.5], ['0', 36], [0, '36']]) assert.equal(radius2Golden(bad[0], bad[1]), 0, String(bad));
  assert.equal(loudnessGolden(0, 1), 1); assert.equal(loudnessGolden(0, 2 ** 30), 2 ** 30); assert.equal(loudnessGolden(30, 2 ** 30), 577);
  for (const bad of [[-1, 100], [31, 2 ** 30], [0, 0], [0, 2 ** 30 + 1], [1.5, 100], [0, 1.5], ['0', 100], [0, '100']]) assert.equal(loudnessGolden(bad[0], bad[1]), 0, String(bad));
  assert.equal(loudnessRatio(1, 2 ** 30), 2 ** 30); assert.equal(loudnessRatio(1, 1), 1); assert.equal(loudnessRatio(3, 10), 3); assert.equal(loudnessRatio(11, 10), 0);
  for (const bad of [[0, 10], [-1, 10], [1.5, 10], ['1', 10], [1, 0], [1, -5], [3, -9], [1, 2 ** 30 + 1], [1, 1.5], [1, '10']]) assert.equal(loudnessRatio(bad[0], bad[1]), 0, String(bad));
  assert.equal(Object.is(loudnessRatio(1, -5), 0), true);                                                  // a strength under one is no strength: nought, not minus five
});
