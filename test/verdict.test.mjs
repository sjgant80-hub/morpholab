// verdict.test.mjs — the plan and the ruling: which arm answers which question, and the rule that cannot be talked round.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MARGIN, WINS, MEASURES, BANDS, PATTERNS, SPARED, share, bodied, stillGrows, stillRegrows, judge } from '../kernel/verdict.mjs';

const eight = (v) => Array.from({ length: 8 }, () => v);
// a table in which every ruling comes out as predicted
const good = () => ({
  law: { heal: eight(0.004), grown: eight(3400), whole: eight(1), regrownShare: eight(1.1), drift: eight(1e-15), failUnder: eight(0.5), failOver: eight(0.05) },
  uniform: { heal: eight(0.008), whole: eight(1), drift: eight(0) }, random: { heal: eight(0.009), whole: eight(1), drift: eight(2e-16) },
  nojunction: { heal: eight(0.02), grown: eight(3000), whole: eight(1), drift: eight(0) },
  flat: { heal: eight(0.03), whole: eight(1), regrownShare: eight(3.5), drift: eight(0) },
  blueprint: { heal: eight(0), whole: eight(1), drift: eight(0) },
  channels63: { heal: eight(0.004), whole: eight(1) }, channels255: { heal: eight(0.004), whole: eight(1) },
  adapters: { adaptersAgree: [1, 1, 1, 1] }, genomes: { distinctShare: [1] }, twin: { twinDistance: eight(0.12) }, disc: { divergence: eight(138.4) },
});
const by = (j, id) => [...j.measures, ...j.bands, ...j.patterns].find((r) => r.id === id);

test('the plan: thirteen rulings, numbered one to thirteen, each with its prediction', () => {
  const all = [...MEASURES, ...BANDS, ...PATTERNS];
  assert.deepEqual(all.map((r) => r.n).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  assert.deepEqual(Object.fromEntries(all.sort((a, b) => a.n - b.n).map((r) => [r.n, r.predicted])), { 1: 'MEASURED', 2: 'MEASURED', 3: 'MEASURED', 4: 'HELD', 5: 'VOID', 6: 'HELD', 7: 'MET', 8: 'MET', 9: 'MET', 10: 'VOID', 11: 'MET', 12: 'MEASURED', 13: 'MET' });
  assert.equal(MARGIN, 1.25); assert.equal(WINS, 0.75); assert.deepEqual(SPARED, { growthShare: 0.5, regrowthShare: 0.5 });
  assert.ok(all.every((r) => typeof r.asks === 'string' && r.asks.length > 20 && typeof r.id === 'string'));
  assert.deepEqual(BANDS.find((b) => b.id === 'golden-angle').lo + BANDS.find((b) => b.id === 'golden-angle').hi, 275);
});

test('a table in which everything goes as predicted is ruled as predicted', () => {
  const j = judge(good()), all = [...j.measures, ...j.bands, ...j.patterns];
  assert.equal(all.length, 13);
  for (const r of all) assert.equal(r.ruling, r.id === 'heal-vs-stored-blueprint' || r.id === 'channels-127' ? 'VOID' : r.predicted, r.id);
  assert.ok(all.every((r) => r.ruling === r.predicted));
  assert.equal(by(j, 'heal-vs-uniform-rungs').comparisons[0].ratio, 2); assert.equal(by(j, 'heal-vs-uniform-rungs').value, 0.004); assert.equal(by(j, 'heal-vs-uniform-rungs').comparisons[0].control, 'uniform');
  assert.equal(by(j, 'floor-predicts-failure').comparisons[0].ratio, 10); assert.equal(by(j, 'floor-predicts-failure').value, 0.5);
  assert.equal(by(j, 'product-conserved').value, 1e-15); assert.equal(by(j, 'product-conserved').count, 48);
  assert.equal(by(j, 'golden-angle').value, 138.4); assert.equal(by(j, 'scrambled-differs').value, 0.12);
});

test('heal fidelity is a distance: lower wins, by the margin, in the share of seeds, and never on unpaired lists', () => {
  const t = good(); t.uniform.heal = eight(0.0049);                              // only x1.225 better
  assert.equal(by(judge(t), 'heal-vs-uniform-rungs').ruling, 'VOID');
  t.uniform.heal = eight(0.005); assert.equal(by(judge(t), 'heal-vs-uniform-rungs').ruling, 'MEASURED');   // exactly the margin
  t.uniform.heal = [0.02, 0.02, 0.02, 0.02, 0.02, 0.003, 0.003, 0.003];          // far better on the mean, but in 5 seeds of 8
  assert.equal(by(judge(t), 'heal-vs-uniform-rungs').ruling, 'VOID');
  t.uniform.heal = [0.02, 0.02, 0.02, 0.02, 0.02, 0.02, 0.003, 0.003]; assert.equal(by(judge(t), 'heal-vs-uniform-rungs').ruling, 'MEASURED');   // 6 of 8
  t.uniform.heal = eight(0.002); assert.equal(by(judge(t), 'heal-vs-uniform-rungs').ruling, 'VOID');       // the control healed closer
  t.uniform.heal = [0.02, 0.02, 0.02]; assert.equal(by(judge(t), 'heal-vs-uniform-rungs').ruling, 'VOID'); // three seeds against eight: no pair
  delete t.uniform.heal; assert.equal(by(judge(t), 'heal-vs-uniform-rungs').ruling, 'VOID');
  const u = good(); u.blueprint.heal = eight(0.05); assert.equal(by(judge(u), 'heal-vs-stored-blueprint').ruling, 'MEASURED');   // it is a real contest
});

test('a contest in which an arm grew no body is UNMEASURABLE: it is not VOID, and the arm is named', () => {
  const t = good(); assert.ok(judge(t).measures.every((m) => m.bodiless.length === 0));
  t.uniform.whole = [1, 1, 1, 1, 1, 0, 0, 0];                                     // whole in 5 seeds of 8
  const j = judge(t), r = by(j, 'heal-vs-uniform-rungs');
  assert.equal(r.ruling, 'UNMEASURABLE'); assert.deepEqual(r.bodiless, ['uniform']); assert.equal(r.comparisons[0].ratio, 2);   // the numbers are still shown
  assert.equal(by(j, 'heal-vs-random-rungs').ruling, 'MEASURED'); assert.deepEqual(by(j, 'heal-vs-random-rungs').bodiless, []);
  t.uniform.whole = [1, 1, 1, 1, 1, 1, 0, 0]; assert.equal(by(judge(t), 'heal-vs-uniform-rungs').ruling, 'MEASURED');            // 6 of 8 is a body
  delete t.uniform.whole; assert.equal(by(judge(t), 'heal-vs-uniform-rungs').ruling, 'UNMEASURABLE');                           // nothing said about it: no body
  const l = good(); l.law.whole = eight(0);
  for (const m of judge(l).measures) { assert.equal(m.ruling, 'UNMEASURABLE', m.id); assert.ok(m.bodiless.includes('law')); }
  assert.deepEqual(by(judge(l), 'floor-predicts-failure').bodiless, ['law']);     // the law against itself: named once
  const c = good(); c.channels255.whole = eight(0); assert.equal(by(judge(c), 'channels-127').ruling, 'UNMEASURABLE'); assert.deepEqual(by(judge(c), 'channels-127').bodiless, ['channels255']);
  const both = good(); both.channels63.whole = eight(0); both.channels255.whole = eight(0); assert.deepEqual(by(judge(both), 'channels-127').bodiless, ['channels63', 'channels255']);
  // unmeasurable outranks a result that would have been VOID as well as one that would have been MEASURED
  const v = good(); v.blueprint.whole = eight(0); assert.equal(by(judge(v), 'heal-vs-stored-blueprint').ruling, 'UNMEASURABLE');
  assert.equal(bodied(good(), 'law'), true); assert.equal(bodied(l, 'law'), false); assert.equal(bodied(good(), 'nobody'), false); assert.equal(bodied(null, 'law'), false);
  assert.equal(bodied({ law: { whole: [1, 1, 1, 0] } }, 'law'), true); assert.equal(bodied({ law: { whole: [1, 1, 0, 0] } }, 'law'), false); assert.equal(bodied({ law: { whole: [2, 2, 2, 2] } }, 'law'), false);
});

test('127 channels must beat both 63 and 255; the floor must be failed under more than over', () => {
  const t = good(); t.channels63.heal = eight(0.01); assert.equal(by(judge(t), 'channels-127').ruling, 'VOID');
  t.channels255.heal = eight(0.01); assert.equal(by(judge(t), 'channels-127').ruling, 'MEASURED');
  assert.deepEqual(by(judge(t), 'channels-127').comparisons.map((c) => c.control), ['channels63', 'channels255']);
  const f = good(); f.law.failOver = eight(0.45); assert.equal(by(judge(f), 'floor-predicts-failure').ruling, 'VOID');   // x1.11
  f.law.failOver = eight(0.6); assert.equal(by(judge(f), 'floor-predicts-failure').ruling, 'VOID');                        // the wrong way round
  f.law.failOver = eight(0.4); assert.equal(by(judge(f), 'floor-predicts-failure').ruling, 'MEASURED');
});

test('bands: the product is judged on its WORST value over every arm, the others on their mean', () => {
  const t = good(); t.random.drift[3] = 2e-12; assert.equal(by(judge(t), 'product-conserved').ruling, 'RED'); assert.equal(by(judge(t), 'product-conserved').value, 2e-12);
  t.random.drift[3] = 1e-12; assert.equal(by(judge(t), 'product-conserved').ruling, 'MET');
  t.flat.drift[0] = Infinity; assert.equal(by(judge(t), 'product-conserved').ruling, 'MET');    // not a number that can be read: left out, and counted
  assert.equal(by(judge(t), 'product-conserved').count, 47);
  const a = good(); a.adapters.adaptersAgree = [1, 1, 0, 1]; assert.equal(by(judge(a), 'same-on-every-adapter').ruling, 'RED'); assert.equal(by(judge(a), 'same-on-every-adapter').value, 0.75);
  const g = good(); g.genomes.distinctShare = [511 / 512]; assert.equal(by(judge(g), 'distinct-genomes').ruling, 'RED');
  const w = good(); w.twin.twinDistance = eight(0.009); assert.equal(by(judge(w), 'scrambled-differs').ruling, 'RED'); w.twin.twinDistance = eight(0.01); assert.equal(by(judge(w), 'scrambled-differs').ruling, 'MET');
  const d = good(); d.disc.divergence = eight(134.4); assert.equal(by(judge(d), 'golden-angle').ruling, 'RED'); d.disc.divergence = eight(134.5); assert.equal(by(judge(d), 'golden-angle').ruling, 'MET');
  d.disc.divergence = eight(140.5); assert.equal(by(judge(d), 'golden-angle').ruling, 'MET'); d.disc.divergence = eight(140.6); assert.equal(by(judge(d), 'golden-angle').ruling, 'RED');
  d.disc.divergence = [120, 157, 138, 138, 138, 138, 138, 138]; assert.equal(by(judge(d), 'golden-angle').value, 138.125); assert.equal(by(judge(d), 'golden-angle').ruling, 'MET');
});

test('no junctions: HELD only when healing broke AND growth was spared', () => {
  const t = good(); assert.equal(by(judge(t), 'no-junctions-pattern').ruling, 'HELD'); assert.equal(by(judge(t), 'no-junctions-pattern').spared, true); assert.equal(by(judge(t), 'no-junctions-pattern').broke.beats, true);
  t.nojunction.heal = eight(0.0045); assert.equal(by(judge(t), 'no-junctions-pattern').ruling, 'DECORATION');          // it healed as well with no junctions
  const u = good(); u.nojunction.grown = eight(1600); assert.equal(by(judge(u), 'no-junctions-pattern').ruling, 'UNSPARING');    // under half the law's cells
  u.nojunction.grown = eight(1700); assert.equal(by(judge(u), 'no-junctions-pattern').ruling, 'HELD');                 // exactly half
  const w = good(); w.nojunction.whole = [1, 1, 1, 1, 1, 0, 0, 0]; assert.equal(by(judge(w), 'no-junctions-pattern').ruling, 'UNSPARING');   // whole in 5 of 8
  w.nojunction.whole = [1, 1, 1, 1, 1, 1, 0, 0]; assert.equal(by(judge(w), 'no-junctions-pattern').ruling, 'HELD');   // 6 of 8
  const x = good(); delete x.nojunction.grown; assert.equal(by(judge(x), 'no-junctions-pattern').ruling, 'UNSPARING');
  const y = good(); delete y.law.grown; assert.equal(by(judge(y), 'no-junctions-pattern').ruling, 'UNSPARING');
  const z = good(); z.law.grown = eight(0); assert.equal(by(judge(z), 'no-junctions-pattern').ruling, 'UNSPARING');
});

test('flat voltage: HELD only when the form came back wrong AND a form came back', () => {
  const t = good(); assert.equal(by(judge(t), 'flat-voltage-pattern').ruling, 'HELD');
  t.flat.heal = eight(0.0045); assert.equal(by(judge(t), 'flat-voltage-pattern').ruling, 'DECORATION');                // it healed right
  const u = good(); u.flat.regrownShare = eight(0.4); assert.equal(by(judge(u), 'flat-voltage-pattern').ruling, 'UNSPARING');   // no form
  u.flat.regrownShare = eight(0.5); assert.equal(by(judge(u), 'flat-voltage-pattern').ruling, 'HELD');
  u.flat.regrownShare = [9, 9, 9, 9, 9, 0.1, 0.1, 0.1]; assert.equal(by(judge(u), 'flat-voltage-pattern').ruling, 'UNSPARING');   // a high mean from 5 seeds of 8
  u.flat.regrownShare = [9, 9, 9, 9, 9, 9, 0.1, 0.1]; assert.equal(by(judge(u), 'flat-voltage-pattern').ruling, 'HELD');
  u.flat.regrownShare = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0, 0]; assert.equal(by(judge(u), 'flat-voltage-pattern').ruling, 'UNSPARING');   // six pass but the mean does not
  delete u.flat.regrownShare; assert.equal(by(judge(u), 'flat-voltage-pattern').ruling, 'UNSPARING');
});

test('the helpers, and a table with holes in it', () => {
  assert.equal(share([1, 2, 3, 4], (x) => x > 2), 0.5); assert.equal(share([], (x) => x > 2), 0); assert.equal(share(null, (x) => true), 0); assert.equal(share([1, NaN, 'x', 3], (x) => x > 0), 1);
  assert.equal(stillGrows(good(), 'nojunction'), true); assert.equal(stillGrows(good(), 'nobody'), false); assert.equal(stillGrows(null, 'nojunction'), false);
  assert.equal(stillRegrows(good(), 'flat'), true); assert.equal(stillRegrows(good(), 'nobody'), false); assert.equal(stillRegrows(null, 'flat'), false);
  for (const bad of [null, undefined, 'x', 3, {}, { law: null }, { law: { heal: 'x' } }]) {
    const j = judge(bad);
    assert.ok(j.measures.every((m) => m.ruling === 'UNMEASURABLE' && m.bodiless.length > 0)); assert.ok(j.bands.every((b) => b.ruling === 'RED')); assert.ok(j.patterns.every((p) => p.ruling === 'DECORATION'));
    assert.ok(j.bands.every((b) => Number.isNaN(b.value) && b.count === 0));
  }
  // a table whose numbers sit behind getters is a table with holes: nothing is run in order to read it
  let ran = 0; const trap = { get law() { ran++; return good().law; }, get uniform() { ran++; return good().uniform; } };
  assert.ok(judge(trap).measures.every((m) => m.ruling === 'UNMEASURABLE')); assert.equal(judge(trap).bands[0].count, 0); assert.equal(ran, 0);
  const deep = good(); Object.defineProperty(deep.law, 'heal', { get() { ran++; return eight(0.004); }, enumerable: true });
  assert.equal(by(judge(deep), 'heal-vs-uniform-rungs').ruling, 'VOID'); assert.equal(ran, 0);
  // an arm is named by a string: anything else names nothing, and is never turned into a string to find out
  const toxic = { toString() { ran++; throw new Error('toxic'); } };
  assert.equal(stillGrows(good(), toxic), false); assert.equal(stillRegrows(good(), toxic), false); assert.equal(ran, 0);
  const numbered = { 7: good().nojunction, law: good().law }; assert.equal(stillGrows(numbered, 7), false); assert.equal(stillGrows(numbered, '7'), true);
  // what the table inherits is not in the table
  const child = Object.create(good()); assert.ok(judge(child).measures.every((m) => m.ruling === 'UNMEASURABLE'));
});
