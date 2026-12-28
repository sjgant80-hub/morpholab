// measure.test.mjs — what is measured, and how.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stats, failure, regrownShare, spread } from '../kernel/measure.mjs';

test('stats: count, mean, spread, least and most of the numbers in a list', () => {
  assert.deepEqual(stats([2, 4, 4, 4, 5, 5, 7, 9]), { n: 8, mean: 5, sd: Math.sqrt(32 / 7), min: 2, max: 9 });
  assert.deepEqual(stats([3]), { n: 1, mean: 3, sd: 0, min: 3, max: 3 });
  assert.deepEqual(stats([1, NaN, 3, Infinity, 'x', null, undefined]), { n: 2, mean: 2, sd: Math.sqrt(2), min: 1, max: 3 });
  assert.deepEqual(stats([-1, -5]), { n: 2, mean: -3, sd: Math.sqrt(8), min: -5, max: -1 });
  for (const bad of [[], null, undefined, 'x', 3, [NaN], {}]) { const s = stats(bad); assert.equal(s.n, 0); assert.ok([s.mean, s.sd, s.min, s.max].every(Number.isNaN)); }
});

test('failure: how often the cells under the floor are missing after the heal, and how often the cells over it are', () => {
  //                        site: 0  1  2  3  4  5  6  7
  const before = Uint8Array.from([1, 1, 1, 1, 1, 1, 0, 1]), after = Uint8Array.from([1, 0, 1, 0, 0, 1, 1, 1]), level = Uint8Array.from([0, 3, 4, 4, 5, 9, 9, 3]);
  assert.deepEqual(failure(before, after, level, 4), { under: 4, over: 3, failUnder: 2 / 4, failOver: 1 / 3 });
  assert.deepEqual(failure(before, after, level, 5), { under: 2, over: 5, failUnder: 1 / 2, failOver: 2 / 5 });
  assert.deepEqual(failure(before, after, level, 0), { under: 7, over: 0, failUnder: 3 / 7, failOver: NaN });
  assert.deepEqual(failure(before, after, level, 10), { under: 0, over: 7, failUnder: NaN, failOver: 3 / 7 });
  assert.deepEqual(failure(before, before, level, 4), { under: 4, over: 3, failUnder: 0, failOver: 0 });
  const two = Uint8Array.from([2, 1]); assert.deepEqual(failure(Uint8Array.from([1, 1]), two, Uint8Array.from([0, 9]), 4), { under: 1, over: 1, failUnder: 0, failOver: 1 });   // only a 1 is a cell
  const none = { under: 0, over: 0, failUnder: NaN, failOver: NaN };
  for (const bad of [[null, after, level], [before, null, level], [before, after, null], [before, after.subarray(1), level], [before, after, level.subarray(1)], [before.subarray(1), after.subarray(1), level]]) assert.deepEqual(failure(bad[0], bad[1], bad[2], 4), none);
  // plain arrays are lists too; what only looks like a list is not one, and is never walked
  assert.deepEqual(failure([...before], [...after], [...level], 4), { under: 4, over: 3, failUnder: 2 / 4, failOver: 1 / 3 });
  assert.deepEqual(failure([...before], after, level, 4), failure(before, after, level, 4));
  for (const fake of [true, Infinity, 7, {}, 'x', { length: 8 }, () => 1]) { assert.deepEqual(failure(fake, fake, fake, 4), none); assert.deepEqual(failure(fake, after, level, 4), none); assert.deepEqual(failure(before, fake, level, 4), none); assert.deepEqual(failure(before, after, fake, 4), none); }
  // the floor is a number
  let asked = 0; const toxic = { toString() { asked++; throw new Error('toxic'); }, valueOf() { asked++; return 4; } };
  for (const floor of ['4', null, undefined, toxic, [4]]) assert.deepEqual(failure(before, after, level, floor), none);
  assert.equal(asked, 0);
});

test('the share of what the cut took that was put back', () => {
  assert.equal(regrownShare(70, 100, 30), 1); assert.equal(regrownShare(70, 85, 30), 0.5); assert.equal(regrownShare(70, 70, 30), 0); assert.equal(regrownShare(70, 60, 30), -1 / 3); assert.equal(regrownShare(70, 130, 30), 2);
  for (const bad of [[70, 100, 0], [70, 100, -1], [NaN, 100, 30], [70, NaN, 30], [70, 100, NaN], ['70', 100, 30], [70, 100, Infinity]]) assert.ok(Number.isNaN(regrownShare(bad[0], bad[1], bad[2])), String(bad));
});

test('spread: the mean and spread of a list of angles', () => {
  assert.deepEqual(spread([137, 138, 139]), { n: 3, mean: 138, sd: 1 });
  assert.equal(spread([]).n, 0);
});
