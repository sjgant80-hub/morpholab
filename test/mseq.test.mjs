// mseq.test.mjs — why 127: one period of a maximal-length sequence, and what makes it worth having.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TAPS, channelsOf, stagesOf, sequence, lit, hear } from '../kernel/mseq.mjs';

test('three registers: 63, 127 and 255 channels, and no others', () => {
  assert.deepEqual([6, 7, 8].map(channelsOf), [63, 127, 255]);
  assert.deepEqual([63, 127, 255].map(stagesOf), [6, 7, 8]);
  for (const bad of [5, 9, 0, -7, 7.5, '7', null, undefined, NaN]) assert.equal(channelsOf(bad), 0);
  for (const bad of [0, 64, 126, 128, 31, '127', null]) assert.equal(stagesOf(bad), 0);
  assert.deepEqual(Object.keys(TAPS), ['6', '7', '8']);
});

test('a sequence is one full period: 2^n - 1 chips, 2^(n-1) of them lit, and no shorter period inside it', () => {
  for (const stages of [6, 7, 8]) {
    const s = sequence(stages), n = s.length;
    assert.equal(n, (1 << stages) - 1);
    assert.equal(s.reduce((a, x) => a + x, 0), 1 << (stages - 1));
    assert.ok(s.every((x) => x === 0 || x === 1));
    for (let p = 1; p < n; p++) assert.ok(s.some((x, i) => x !== s[(i + p) % n]), `period ${p} of ${n}`);
  }
  assert.equal(sequence(5).length, 0);
  assert.equal(sequence('x').length, 0);
});

test('the 7-stage sequence is the one from x^7 + x + 1, started from all ones', () => {
  assert.equal(Array.from(sequence(7).subarray(0, 24)).join(''), '111111101010100110011101');
  assert.equal(Array.from(sequence(6).subarray(0, 16)).join(''), '1111110101011001');
  assert.equal(Array.from(sequence(8).subarray(0, 16)).join(''), '1111111100100001');
});

test('two different shifts share exactly a quarter of the channels: lit in both', () => {
  for (const stages of [6, 7, 8]) {
    const s = sequence(stages), n = s.length;
    for (let shift = 1; shift < n; shift++) {
      let both = 0;
      for (let c = 0; c !== n; c++) both += lit(s, 0, c) & lit(s, shift, c);
      assert.equal(both, 1 << (stages - 2), `stages ${stages} shift ${shift}`);
    }
  }
});

test('lit: the chip of a shift at a channel, with shifts taken round the period, and nothing else', () => {
  const s = sequence(7);
  assert.equal(lit(s, 0, 0), 1);
  assert.equal(lit(s, 0, 7), 0);
  assert.equal(lit(s, 7, 0), 0);
  assert.equal(lit(s, 3, 4), s[7]);
  assert.equal(lit(s, 127 + 3, 4), s[7]);
  assert.equal(lit(s, -124, 4), s[7]);
  assert.equal(lit(s, 0, 126), s[126]);
  for (const bad of [[null, 0, 0], [[1, 0, 1], 0, 0], [s, 1.5, 0], [s, 0, -1], [s, 0, 127], [s, 0, 1.5], [s, '1', 0], [new Uint8Array(0), 0, 0]]) assert.equal(lit(bad[0], bad[1], bad[2]), 0);
});

test('hearing picks one voice out of all the others, exactly', () => {
  for (const stages of [6, 7, 8]) {
    const s = sequence(stages), n = s.length, S = new Int32Array(n * 2), voices = { 3: 1000, 17: 250, 40: 77, [n - 1]: 9 };
    for (const [k, a] of Object.entries(voices)) for (let c = 0; c !== n; c++) if (lit(s, +k, c) === 1) S[n + c] += a;
    for (const [k, a] of Object.entries(voices)) assert.equal(hear(S, n, s, +k), a);
    assert.equal(hear(S, n, s, 5), 0);
    assert.equal(hear(S, n, s, 3 + n), 1000);
    assert.equal(hear(S, n, s, 3 - n), 1000);
    assert.equal(hear(S, 0, s, 3), 0);                                   // the first n channels are silent
  }
});

test('hearing rounds down, and a field of the wrong size or kind is silence', () => {
  const s = sequence(7), n = 127, S = new Int32Array(n);
  for (let c = 0; c !== n; c++) if (lit(s, 2, c) === 1) S[c] = 5;
  S[0] += 63;                                                              // chip 0 of shift 2 is s[2] = 1: it adds
  assert.equal(lit(s, 2, 0), 1);
  assert.equal(hear(S, 0, s, 2), 5);                                       // (64*5 + 63) >> 6
  S[0] += 1;
  assert.equal(hear(S, 0, s, 2), 6);
  const T = new Int32Array(n); T[7] = 64;                                  // chip 7 of shift 0 is not lit: it takes away
  assert.equal(lit(s, 0, 7), 0);
  assert.equal(hear(T, 0, s, 0), -1);
  for (const bad of [[null, 0, s, 0], [S, -1, s, 0], [S, 1, s, 0], [S, 0.5, s, 0], [S, 0, null, 0], [S, 0, new Uint8Array(5), 0], [S, 0, s, 1.5], [S, 0, s, '2'], [undefined, 0, s, 0]]) assert.equal(hear(bad[0], bad[1], bad[2], bad[3]), 0);
  assert.equal(hear(new Int32Array(n + 1), 1, s, 0), 0);
  assert.equal(hear(new Int32Array(n + 1), 2, s, 0), 0);
});
