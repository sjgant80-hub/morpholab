// phi.test.mjs — the law's numbers: the constant is the estate's, the ring is exact, a rung adds up or it does not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KAPPA, PHI, ONE, ZERO, KAPPA_Z, PHI_Z, MAX_POWER, zadd, zmul, zscale, zpow, zeq, zval, fib, share, part, shareValue, conserved, drift } from '../kernel/phi.mjs';
import { KAPPA as SOURCE } from '../vendor/gep/gep-law.mjs';

test('the constant is the estate\'s own, taken and not typed, and phi is one more than it', () => {
  assert.equal(KAPPA, SOURCE);
  assert.equal(KAPPA, 0.6180339887498949);
  assert.equal(PHI, 1 + KAPPA);
  assert.deepEqual([ONE, ZERO, KAPPA_Z, PHI_Z], [[1, 0], [0, 0], [-1, 1], [0, 1]]);
  assert.equal(MAX_POWER, 30);
});

test('the ring: phi times phi is phi plus one, and phi times kappa is exactly one', () => {
  assert.deepEqual(zmul(PHI_Z, PHI_Z), [1, 1]);
  assert.deepEqual(zmul(PHI_Z, KAPPA_Z), [1, 0]);
  assert.deepEqual(zmul([2, 3], [5, 7]), [2 * 5 + 3 * 7, 2 * 7 + 3 * 5 + 3 * 7]);
  assert.deepEqual(zmul([2, 3], [-5, 7]), [11, 20]);
  assert.deepEqual(zadd([2, 3], [5, -7]), [7, -4]);
  assert.deepEqual(zscale([2, -3], 4), [8, -12]);
  assert.deepEqual(zscale([2, -3], 0.5).map((x) => x + 0), [0, 0]);
});

test('anything that is not a pair of whole numbers counts as zero', () => {
  for (const bad of [null, undefined, 'x', [1], [1, 2, 3], [1.5, 2], [1, NaN], [2 ** 60, 1], {}]) {
    assert.deepEqual(zadd(bad, [1, 2]), [1, 2]);
    assert.deepEqual(zadd([1, 2], bad), [1, 2]);
    assert.deepEqual(zmul(bad, [1, 2]), [0, 0]);
    assert.deepEqual(zmul([1, 2], bad), [0, 0]);
    assert.deepEqual(zscale(bad, 3).map((x) => x + 0), [0, 0]);
    assert.equal(zeq(bad, bad), false);
    assert.equal(Number.isNaN(zval(bad)), true);
  }
  assert.deepEqual(zscale([1, 2], 'x').map((x) => x + 0), [0, 0]);
});

test('powers are repeated multiplication, from power 0 to MAX_POWER and nowhere else', () => {
  assert.deepEqual(zpow(PHI_Z, 0), [1, 0]);
  assert.deepEqual(zpow(PHI_Z, 1), [0, 1]);
  assert.deepEqual(zpow(PHI_Z, 2), [1, 1]);
  assert.deepEqual(zpow(PHI_Z, 5), [3, 5]);
  assert.deepEqual(zpow(KAPPA_Z, 3), [-3, 2]);
  assert.deepEqual(zpow(PHI_Z, 30), [fib(29), fib(30)]);
  for (const bad of [-1, 31, 1.5, NaN, '2', null]) assert.deepEqual(zpow(PHI_Z, bad), [0, 0]);
  assert.deepEqual(zpow('x', 2), [0, 0]);
});

test('equality and value', () => {
  assert.equal(zeq([1, 2], [1, 2]), true);
  assert.equal(zeq([1, 2], [1, 3]), false);
  assert.equal(zeq([1, 2], [0, 2]), false);
  assert.equal(zval([2, 3]), 2 + 3 * PHI);
  assert.ok(Math.abs(zval(zpow(KAPPA_Z, 7)) - KAPPA ** 7) < 1e-12);
});

test('Fibonacci, from 0 to 70 and nowhere else', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(fib), [0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55]);
  assert.equal(fib(70), 190392490709135);
  for (const bad of [-1, 71, 2.5, NaN, '3', null]) assert.equal(fib(bad), 0);
});

test('shares: a power of kappa over one, or one of c equal parts', () => {
  assert.deepEqual(share(0), { num: [1, 0], den: 1 });
  assert.deepEqual(share(2), { num: [2, -1], den: 1 });
  assert.deepEqual(part(3), { num: [1, 0], den: 3 });
  assert.deepEqual(part(1), { num: [1, 0], den: 1 });
  for (const bad of [0, -2, 1.5, NaN, null, '3']) assert.deepEqual(part(bad), { num: [0, 0], den: 1 });
  assert.ok(Math.abs(shareValue(share(3)) - KAPPA ** 3) < 1e-15);
  assert.equal(shareValue(part(4)), 0.25);
  for (const bad of [null, {}, { num: [1, 0] }, { num: [1, 0], den: 0 }, { num: [1, 0], den: 1.5 }, { num: 'x', den: 1 }]) assert.equal(Number.isNaN(shareValue(bad)), true);
});

test('every rung of the golden ladder adds up to exactly one, and the axiom floor agrees', () => {
  for (let n = 0; n <= 12; n++) {
    const rung = [...Array.from({ length: fib(n + 1) }, () => share(n)), ...Array.from({ length: fib(n) }, () => share(n + 1))];
    const c = conserved(rung);
    assert.deepEqual(c, { exact: true, sum: [1, 0], den: 1, floor: true }, 'rung ' + n);
  }
});

test('a rung with one part missing, one too many, or the wrong part, is not conserved', () => {
  const rung = [share(2), share(2), share(3)];
  assert.equal(conserved(rung).exact, true);
  assert.deepEqual(conserved(rung.slice(1)), { exact: false, sum: [-1, 1], den: 1, floor: false });
  assert.equal(conserved([...rung, share(9)]).exact, false);
  assert.equal(conserved([share(2), share(2), share(2)]).exact, false);
  assert.equal(conserved([share(1), share(1)]).exact, false);                       // sums to [-2, 2]: the phi part is not nought
  assert.deepEqual(conserved([share(1), share(1)]).sum, [-2, 2]);
});

test('the floor rules on both sums: the whole part must be the denominator AND the phi part must be nought', () => {
  // whole part right (1), phi part wrong (2)
  assert.deepEqual(conserved([share(1), share(1), { num: [3, 0], den: 1 }]), { exact: false, sum: [1, 2], den: 1, floor: false });
  // phi part right (0), whole part wrong (2 of 3)
  assert.deepEqual(conserved([part(3), part(3)]), { exact: false, sum: [2, 0], den: 3, floor: false });
  // a negative whole part is asked of the floor as a subtraction
  assert.deepEqual(conserved([{ num: [-2, 0], den: 1 }, { num: [3, 0], den: 1 }]), { exact: true, sum: [1, 0], den: 1, floor: true });
  assert.deepEqual(conserved([{ num: [2, -5], den: 1 }, { num: [-1, 5], den: 1 }]), { exact: true, sum: [1, 0], den: 1, floor: true });
  // an empty rung holds nothing
  assert.deepEqual(conserved([]), { exact: false, sum: [0, 0], den: 1, floor: false });
});

test('numbers that leave the whole numbers a double holds are refused, whichever part they are in', () => {
  const big = 2 ** 53 - 1;
  assert.deepEqual(conserved([{ num: [big, 0], den: 1 }, part(3)]), { exact: false, sum: [0, 0], den: 3, floor: false });
  assert.deepEqual(conserved([{ num: [0, big], den: 1 }, part(3)]), { exact: false, sum: [0, 0], den: 3, floor: false });
});

test('equal parts: c parts of one c-th add up, and the common denominator is found', () => {
  assert.deepEqual(conserved([part(3), part(3), part(3)]), { exact: true, sum: [3, 0], den: 3, floor: true });
  assert.equal(conserved([part(3), part(3)]).exact, false);
  assert.deepEqual(conserved([part(2), part(4), part(4)]), { exact: true, sum: [4, 0], den: 4, floor: true });
  assert.deepEqual(conserved([part(2), part(3), part(6)]), { exact: true, sum: [6, 0], den: 6, floor: true });
  assert.equal(conserved([part(2), part(3)]).den, 6);
  assert.equal(conserved([part(2), part(3)]).exact, false);
});

test('what is not a list of shares is not conserved, and nothing throws', () => {
  const no = { exact: false, sum: [0, 0], den: 1, floor: false };
  for (const bad of [null, undefined, 'x', 3, {}, [null], [{}], [{ num: [1, 0] }], [{ num: [1, 0], den: 0 }], [{ num: [1.5, 0], den: 1 }], [share(0), 'x']]) assert.deepEqual(conserved(bad), no);
  const huge = conserved([{ num: [1, 0], den: 2 ** 40 + 1 }, { num: [1, 0], den: 2 ** 40 + 3 }]);
  assert.equal(huge.exact, false);
  assert.equal(huge.floor, false);
});

test('the float ledger: the product of density and survival, and how far it is from one', () => {
  assert.equal(drift(2, 0.5), 0);
  assert.equal(drift(2, 0.25), 0.5);
  assert.equal(drift(2, 1), 1);
  let d = 1, s = 1;
  for (let i = 0; i !== 12; i++) { d *= PHI; s *= KAPPA; }
  assert.ok(drift(d, s) < 1e-13 && drift(d, s) >= 0);
  for (const bad of [[NaN, 1], [1, NaN], [Infinity, 1], ['2', 0.5], [null, 1], [1, undefined]]) assert.equal(drift(bad[0], bad[1]), Infinity);
});
