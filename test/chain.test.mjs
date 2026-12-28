// chain.test.mjs — the chain mode: a sequence grown as a lattice chain up the same ladder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { STEP, RUNGS, KEPT, MOST, KD, hydropathy, shuns, rungOf, widthOf, fold, blind, walk } from '../kernel/chain.mjs';
import { KAPPA, PHI } from '../kernel/phi.mjs';

const h = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
const TRP = 'NLYIQWLKDGGPSSGRPPPS', CHIGNOLIN = 'GYDPETGTWG', VILLIN = 'LSDEDFKAVFGMTRSAFANLPLWKQQNLKKEKGLF';
const LONG = 'MKTAYIAKQRQISFVKSHFSRQLEERLGLIEVQAPILSRVGDGTQDNLSGAEKAVQVKVKALPDAQFEVVHSLAKWKRQTLGQHDFSAGEGLYTHMKALRPDEDRLSPLHSVYVDQWDWERVMGDGERQFSTLKSTVEAIWAGIKATEAAVSEEFGLAPFLPDQIHFVHSQELLSRYPDLDAKGRERAIAKDLGAVFLVGIGGKLSDGHRHDVRAPDYDDWSTPSELGHAGLNGDILVWNPVLEDAFELSSMGIRVDADTLKHQLALTGDEDRLELEWHQALLRGEMPQTIGGGIGQSRLTMLLLQLPHIGQVQAGVWPAAVRESVPSLL';
const near = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) === 1;
// the score, counted again from the path alone: pairs of scoring residues that touch and are not neighbours in the chain
const touching = (path, scores) => { let n = 0; for (let i = 0; i !== path.length; i++) for (let j = i + 2; j < path.length; j++) if (scores(i) && scores(j) && near(path[i], path[j])) n++; return n; };
const selfAvoiding = (path) => new Set(path.map(String)).size === path.length && path.every((p, i) => i === 0 || near(p, path[i - 1]));

test('the numbers of the chain mode, and the hydropathy scale', () => {
  assert.deepEqual([STEP, RUNGS, KEPT, MOST], [3.8, 7, 24, 512]);
  assert.deepEqual(KD, { A: 18, R: -45, N: -35, D: -35, C: 25, Q: -35, E: -35, G: -4, H: -32, I: 45, L: 38, K: -39, M: 19, F: 28, P: -16, S: -8, T: -7, W: -9, Y: -13, V: 42 });
  assert.equal(Object.keys(KD).length, 20); assert.ok(Object.isFrozen(KD));
  assert.equal(hydropathy('I'), 45); assert.equal(hydropathy('R'), -45); assert.equal(hydropathy('G'), -4);
  for (const bad of ['X', 'i', '', 'toString', 'constructor', null, undefined, 7, {}]) { assert.equal(hydropathy(bad), 0); assert.equal(shuns(bad), false); }
  let asked = 0; const toxic = { toString() { asked++; return 'I'; } }; assert.equal(hydropathy(toxic), 0); assert.equal(hydropathy(['I']), 0); assert.equal(asked, 0);   // a residue is named by a string, and nothing else is asked what it is
  assert.equal('ACDEFGHIKLMNPQRSTVWY'.split('').filter(shuns).join(''), 'ACFILMV');                         // the residues that shun water
});

test('rungOf: each rung covers 0.618 of the chain that is left; a short chain is used up before the seventh', () => {
  const starts = (n) => { const out = []; let last = -1; for (let i = 0; i !== n; i++) { const r = rungOf(i, n); if (r !== last) { out.push([i, r]); last = r; } } return out; };
  assert.deepEqual(starts(100), [[0, 0], [62, 1], [85, 2], [94, 3], [98, 4], [99, 5]]);
  assert.deepEqual(starts(400), [[0, 0], [247, 1], [342, 2], [378, 3], [392, 4], [397, 5], [399, 6]]);
  assert.deepEqual(starts(1000), [[0, 0], [618, 1], [854, 2], [944, 3], [979, 4], [992, 5], [997, 6]]);
  assert.deepEqual(starts(12), [[0, 0], [7, 1], [10, 2], [11, 3]]); assert.deepEqual(starts(2), [[0, 0], [1, 1]]); assert.deepEqual(starts(1), [[0, 0]]);
  assert.equal(rungOf(61, 100), 0); assert.equal(rungOf(62, 100), 1); assert.equal(rungOf(99, 100), 5); assert.equal(rungOf(999, 1000), 6); assert.equal(rungOf(399, 400), 6);
  assert.equal(Math.round(100 * KAPPA), 62);                                                                // the first rung of a hundred
  assert.equal(rungOf(100, 100), 5); assert.equal(rungOf(5000, 1000), 6); assert.equal(rungOf(-3, 100), 0);  // past the end: the last rung reached
  for (const bad of [[70.5, 100], [70, 100.5], ['70', 100], [70, '100'], [NaN, 100], [70, NaN], [null, 100], [70, undefined]]) assert.equal(rungOf(bad[0], bad[1]), 0, String(bad));
  assert.equal(rungOf(70, 100), 1);
});

test('widthOf: the search holds 1.618 to the rung times what it keeps, and never more than the most', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(widthOf), [24, 39, 63, 102, 164, 266, 431]);
  for (let r = 0; r !== RUNGS; r++) assert.equal(widthOf(r), Math.min(MOST, Math.round(KEPT * PHI ** r)));
  for (const bad of [7, 8, -1, 1.5, '3', null, undefined, NaN, {}]) assert.equal(widthOf(bad), KEPT, String(bad));
});

test('fold: a self-avoiding chain, one residue a step, whose score is its touching water-shunning pairs', () => {
  for (const seq of [TRP, CHIGNOLIN, VILLIN, 'IIIIIIIIIIII', 'AC', 'A']) {
    const f = fold(seq), n = seq.length;
    assert.equal(f.letters, seq); assert.equal(f.path.length, n); assert.equal(f.points.length, n); assert.ok(selfAvoiding(f.path), seq);
    assert.deepEqual(f.path[0], [0, 0, 0]); if (n > 1) assert.deepEqual(f.path[1], [1, 0, 0]);                 // the first step is always +x
    assert.deepEqual(f.points, f.path.map((p) => [p[0] * 3.8, p[1] * 3.8, p[2] * 3.8]));
    assert.equal(f.score, touching(f.path, (i) => shuns(seq[i])), seq);
    assert.equal(f.rungs.reduce((a, r) => a + r.residues, 0), n - 1); assert.equal(f.rungs.reduce((a, r) => a + r.explored, 0), f.explored);
    assert.ok(f.rungs.every((r, k) => (k === 0 || r.rung > f.rungs[k - 1].rung) && r.rung === rungOf(n - 1, n) - (f.rungs.length - 1 - k) && r.residues > 0 && r.kept > 0 && r.kept <= KEPT && r.explored <= r.residues * widthOf(r.rung) * 5), seq);
    assert.deepEqual(fold(seq), f);                                                                         // the same sequence, the same chain
  }
  assert.equal(fold('IIIIIIIIIIII').score, 9);                                                       // twelve in a 2 x 2 x 3 box: twenty touching pairs, eleven of them the chain itself
  assert.equal(fold('AC').score, 0); assert.deepEqual(fold('A'), { letters: 'A', path: [[0, 0, 0]], points: [[0, 0, 0]], score: 0, rungs: [], explored: 0 });
});

test('fold, blind and walk are pinned: the search is the same search on every machine', () => {
  const pin = (seq) => { const f = fold(seq), b = blind(seq); return { score: f.score, explored: f.explored, path: h(f.path), rungs: f.rungs.map((r) => [r.rung, r.residues, r.explored, r.kept]), blindScore: b.score, blindExplored: b.explored, blindPath: h(b.path), walk: h(walk(seq, 5).path), walk6: h(walk(seq, 6).path) }; };
  assert.deepEqual(pin(TRP), { score: 1, explored: 2014, path: '46e03231bd2b43fd', rungs: [[0, 11, 835, 24], [1, 5, 696, 24], [2, 2, 387, 24], [3, 1, 96, 24]], blindScore: 17, blindExplored: 2014, blindPath: '5c799d7de3ca339a', walk: '73565d25f0ceb687', walk6: 'b18bfb56b6345801' });
  assert.deepEqual(pin(CHIGNOLIN), { score: 0, explored: 718, path: 'fe02941e4d6a7ce2', rungs: [[0, 5, 259, 24], [1, 2, 267, 24], [2, 1, 72, 24], [3, 1, 120, 24]], blindScore: 6, blindExplored: 718, blindPath: 'fe02941e4d6a7ce2', walk: '65060a23b63cfa63', walk6: '344e2c9275da1795' });
  assert.deepEqual(pin(VILLIN), { score: 10, explored: 3806, path: '1d1fa6350323a418', rungs: [[0, 21, 1791, 24], [1, 8, 1193, 24], [2, 3, 654, 24], [3, 1, 72, 24], [4, 1, 96, 24]], blindScore: 35, blindExplored: 3757, blindPath: 'f61fe0f1dc101264', walk: '7d744c7db574a762', walk6: '6b29aa1a438ff050' });
  assert.deepEqual(pin(LONG), { score: 128, explored: 42691, path: 'e2d570015fed64b9', rungs: [[0, 203, 17923, 24], [1, 78, 11009, 24], [2, 30, 7270, 24], [3, 11, 4080, 24], [4, 4, 1911, 24], [5, 2, 438, 24], [6, 1, 60, 24]], blindScore: 513, blindExplored: 39646, blindPath: 'e763bd74737fae12', walk: 'ea9e2d3a99666a35', walk6: '94d3a6bddb6f6b03' });
});

test('blind: the same search with the sequence hidden: every residue scores alike', () => {
  for (const seq of [TRP, VILLIN]) {
    const b = blind(seq);
    assert.equal(b.letters, seq); assert.ok(selfAvoiding(b.path)); assert.equal(b.score, touching(b.path, () => true));
    assert.deepEqual(blind(seq.split('').reverse().join('')).path, b.path);                                 // it cannot see the order, or the letters
    assert.deepEqual(blind('G'.repeat(seq.length)).path, b.path);
    assert.ok(b.score > fold(seq).score);
  }
});

test('walk: a self-avoiding walk by the dice; another key is another walk', () => {
  for (const seq of [TRP, VILLIN, LONG]) {
    const w = walk(seq, 5);
    assert.equal(w.path.length, seq.length); assert.equal(w.letters, seq); assert.ok(selfAvoiding(w.path)); assert.deepEqual(w.path[1], [1, 0, 0]);
    assert.deepEqual(w.points, w.path.map((p) => [p[0] * STEP, p[1] * STEP, p[2] * STEP])); assert.deepEqual(walk(seq, 5), w); assert.notDeepEqual(walk(seq, 6).path, w.path);
  }
  for (const bad of [null, undefined, 'x', 2.5, {}]) assert.deepEqual(walk(TRP, bad), walk(TRP, 0));          // a key that is not a whole number is key 0
  assert.deepEqual(walk('', 5), { letters: '', path: [], points: [] }); assert.deepEqual(walk('A', 5), { letters: 'A', path: [[0, 0, 0]], points: [[0, 0, 0]] });
  // a walk that boxes itself in stops short, and its letters stop with it
  const walks = Array.from({ length: 400 }, (_, k) => walk('A'.repeat(400), k)), short = walks.filter((w) => w.path.length < 400);
  assert.ok(short.length > 0 && short.every((w) => w.letters.length === w.path.length && selfAvoiding(w.path)), `${short.length} walks stopped short`);
  assert.ok(walks.every((w) => w.path.length > 3));
});

test('what is not a residue is left out; at most four hundred residues are grown; garbage grows nothing', () => {
  assert.equal(fold('n-l y1i*qw').letters, 'NLYIQW'); assert.deepEqual(fold('n-l y1i*qw').path, fold('NLYIQW').path); assert.equal(fold('BJOUXZ').letters, '');
  const none = { letters: '', path: [], points: [], score: 0, rungs: [], explored: 0 };
  for (const bad of [null, undefined, '', 7, {}, ['ACD'], '12345']) { assert.deepEqual(fold(bad), none); assert.deepEqual(blind(bad), none); assert.deepEqual(walk(bad, 1), { letters: '', path: [], points: [] }); }
  assert.equal(walk('A'.repeat(450), 3).letters.length <= 400, true);
  const big = fold('AG'.repeat(230)); assert.equal(big.letters.length, 400); assert.equal(big.letters, 'AG'.repeat(200)); assert.equal(big.rungs.length, 7);
});
