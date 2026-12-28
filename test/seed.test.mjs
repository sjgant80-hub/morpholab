// seed.test.mjs — what a file is, to the tank: its bytes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILT_IN, bytesOf, digest, digestHex, scramble, sample } from '../kernel/seed.mjs';

test('a word is its UTF-8 bytes, written out the same everywhere', () => {
  assert.deepEqual([...bytesOf('abc')], [97, 98, 99]);
  assert.deepEqual([...bytesOf('é')], [0xc3, 0xa9]);
  assert.deepEqual([...bytesOf('\u07ff')], [0xdf, 0xbf]);
  assert.deepEqual([...bytesOf('\u0800')], [0xe0, 0xa0, 0x80]);
  assert.deepEqual([...bytesOf('€')], [0xe2, 0x82, 0xac]);
  assert.deepEqual([...bytesOf('\uffff')], [0xef, 0xbf, 0xbf]);
  assert.deepEqual([...bytesOf('\u007f\u0080')], [0x7f, 0xc2, 0x80]);
  assert.deepEqual([...bytesOf('😀')], [0xf0, 0x9f, 0x98, 0x80]);
  assert.deepEqual([...bytesOf('\ud800\udc00')], [0xf0, 0x90, 0x80, 0x80]);                    // the first pair
  assert.deepEqual([...bytesOf('\udbff\udfff')], [0xf4, 0x8f, 0xbf, 0xbf]);                    // the last pair
  assert.deepEqual([...bytesOf('\ud83d')], [0xef, 0xbf, 0xbd]);                                // a lone high half
  assert.deepEqual([...bytesOf('\ude00')], [0xef, 0xbf, 0xbd]);                                // a lone low half
  assert.deepEqual([...bytesOf('\ud83dx')], [0xef, 0xbf, 0xbd, 0x78]);                         // a high half and no low half after it
  assert.deepEqual([...bytesOf('\ud83d\ud83d')], [0xef, 0xbf, 0xbd, 0xef, 0xbf, 0xbd]);
  assert.deepEqual([...bytesOf('a\udc00')], [0x61, 0xef, 0xbf, 0xbd]);
  assert.deepEqual([...bytesOf('\ud7ff')], [0xed, 0x9f, 0xbf]);
  assert.deepEqual([...bytesOf('\ue000')], [0xee, 0x80, 0x80]);
  assert.equal(new TextDecoder().decode(bytesOf('grüße, 世界 😀')), 'grüße, 世界 😀');
  assert.equal(bytesOf('').length, 0);
  assert.equal(BUILT_IN, 'morpholab');
});

test('bytes of anything else that holds bytes, and no bytes of what does not', () => {
  const u = Uint8Array.from([1, 2, 3]), copy = bytesOf(u);
  assert.deepEqual([...copy], [1, 2, 3]); copy[0] = 9; assert.equal(u[0], 1);
  assert.deepEqual([...bytesOf(u.buffer)], [1, 2, 3]);
  assert.deepEqual([...bytesOf(new Uint16Array([0x0201, 0x0403]))], [1, 2, 3, 4]);
  assert.deepEqual([...bytesOf(new Uint8Array([9, 1, 2, 3, 9]).subarray(1, 4))], [1, 2, 3]);
  assert.deepEqual([...bytesOf(new DataView(Uint8Array.from([7, 8, 9]).buffer, 1, 2))], [8, 9]);
  assert.deepEqual([...bytesOf([0, 255, 256, -1, 1.5, 'x', 513])], [0, 255, 0, 255, 0, 0, 1]);
  for (const bad of [null, undefined, 3, true, {}, () => 1, 10n, NaN]) assert.equal(bytesOf(bad).length, 0);
});

test('the digest is SHA-256, and one bit anywhere changes it', () => {
  assert.equal(digestHex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(digestHex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(digestHex(null), digestHex(''));
  assert.equal(digest('abc').length, 32);
  assert.equal(digest('abc')[0], 0xba);
  assert.notEqual(digestHex([1, 2, 3]), digestHex([1, 2, 2]));
});

test('scramble keeps every byte and loses the order, by the dice of the key', () => {
  const bytes = Uint8Array.from({ length: 200 }, (_, i) => i);
  const a = scramble(bytes, 5), b = scramble(bytes, 6);
  assert.deepEqual([...a].sort((x, y) => x - y), [...bytes]);
  assert.notDeepEqual([...a], [...bytes]);
  assert.notDeepEqual([...a], [...b]);
  assert.deepEqual([...scramble(bytes, 5)], [...a]);
  assert.deepEqual([...bytes], Array.from({ length: 200 }, (_, i) => i));                       // the file itself is not touched
  assert.deepEqual([...scramble([1, 2, 3, 4, 5, 6, 7, 8], 1)], [4, 6, 1, 7, 8, 5, 3, 2]);
  assert.deepEqual([...scramble([1, 2, 3, 4, 5, 6, 7, 8], 'x')], [...scramble([1, 2, 3, 4, 5, 6, 7, 8], 0)]);
  assert.deepEqual([...scramble([7], 3)], [7]);
  assert.equal(scramble(null, 3).length, 0);
  // every place is reached: over many keys the first byte lands everywhere, and so does the last
  const first = new Set(), last = new Set();
  for (let k = 0; k !== 200; k++) { const s = scramble([0, 1, 2, 3], k); first.add(s[0]); last.add(s[3]); }
  assert.deepEqual([...first].sort(), [0, 1, 2, 3]); assert.deepEqual([...last].sort(), [0, 1, 2, 3]);
});

test('the test set: six kinds in turn, every file different, a twin one bit from the file before it', () => {
  const kinds = [0, 1, 2, 3, 4, 5, 6].map((i) => sample(i).kind);
  assert.deepEqual(kinds, ['words', 'table', 'sequence', 'ramp', 'pattern', 'twin', 'words']);
  assert.equal(sample(0).name, 'sample-000.words'); assert.equal(sample(41).name, 'sample-041.twin'); assert.equal(sample(1234).name, 'sample-1234.pattern');
  const seen = new Set();
  for (let i = 0; i !== 120; i++) { const f = sample(i); assert.ok(f.bytes instanceof Uint8Array && f.bytes.length > 0); seen.add(digestHex(f.bytes)); }
  assert.equal(seen.size, 120);
  const twin = sample(5).bytes, of = sample(4).bytes;
  assert.equal(twin.length, of.length);
  let diff = 0, where = -1; for (let i = 0; i !== twin.length; i++) if (twin[i] !== of[i]) { diff++; where = i; }
  assert.equal(diff, 1); assert.equal(where, of.length >> 1); assert.equal(twin[where] ^ of[where], 1);
  assert.deepEqual([...sample(9).bytes.subarray(0, 4)], [9, 12, 15, 18]); assert.equal(sample(9).bytes.length, 512);
  assert.equal(sample(3).bytes[511], (511 * 4 + 3) & 255);
  assert.equal(sample(10).bytes.length, 1024); assert.equal(sample(10).bytes[0], 255); assert.equal(sample(10).bytes[13], 255); assert.notEqual(sample(10).bytes[1], sample(10).bytes[2]);
  assert.equal(new TextDecoder().decode(sample(1).bytes).split('\n').length, 26);
  assert.match(new TextDecoder().decode(sample(1).bytes), /^id,length,mass\n0,\d+\.\d{3},\d\.\d{4}\n/);
  const fasta = new TextDecoder().decode(sample(2).bytes).split('\n');
  assert.equal(fasta[0], '>sample_2'); assert.equal(fasta.length, 6); assert.match(fasta[1], /^[ACGT]{60}$/); assert.match(fasta[4], /^[ACGT]{60}$/); assert.equal(fasta[5], '');
  assert.match(new TextDecoder().decode(sample(0).bytes), /^sample 0: a body grown from the words of file number 0, \d+ of them, give or take\.$/);
  for (const bad of [-1, 1.5, 'x', null, NaN]) assert.equal(sample(bad).name, 'sample-000.words');
  assert.deepEqual([...sample(7).bytes], [...sample(7).bytes]);
});

test('a word is its UTF-8, the same bytes the platform makes: every boundary of the encoding, and every lone half of a pair', () => {
  const te = new TextEncoder();
  const tricky = ['', 'a', '\u007f', '\u0080', '\u07ff', '\u0800', '\ud7ff', '\ue000', '\uffff', '\ud800\udc00', '\udbff\udfff', '\ud83c\udf31 a seed',
    '\ud800', '\udbff', '\udc00', '\udfff', 'a\ud800', '\ud800a', 'a\udc00', '\udc00a', '\ud800\ud800\udc00', '\udc00\ud800', '\ud800\udbff', '\udfff\udc00', 'x\udbff\udc00y', '\udbff\ue000', '\ud7ff\udc00'];
  for (const s of tricky) assert.deepEqual([...bytesOf(s)], [...te.encode(s)], JSON.stringify(s));
  assert.deepEqual([...bytesOf('\ud800')], [0xef, 0xbf, 0xbd]); assert.deepEqual([...bytesOf('\ud800\udc00')], [0xf0, 0x90, 0x80, 0x80]);
});

test('scramble and the built-in files, at their edges', () => {
  assert.deepEqual([...scramble(new Uint8Array(0), 3)], []); assert.deepEqual([...scramble(Uint8Array.from([9]), 3)], [9]);
  const two = new Set(Array.from({ length: 40 }, (_, k) => scramble(Uint8Array.from([1, 2]), k).join())); assert.deepEqual([...two].sort(), ['1,2', '2,1']);   // two bytes are swapped under some keys and not under others
  const all = Array.from({ length: 200 }, (_, k) => k), sh = scramble(Uint8Array.from(all), 5); assert.deepEqual([...sh].sort((a, b) => a - b), all); assert.notDeepEqual([...sh], all);
  assert.equal(sh[0] === 0 && sh[199] === 199, false);
  for (const bad of [-1, -6, 1.5, 'x', null, undefined, NaN]) assert.deepEqual(sample(bad), sample(0));       // what is not a file number is file 0
  assert.notDeepEqual(sample(1).bytes, sample(0).bytes);
  // a twin is the file before it with one bit turned over, in the middle
  const t = sample(5), before = sample(4); assert.equal(t.kind, 'twin'); assert.equal(t.bytes.length, before.bytes.length);
  const diff = [...t.bytes].map((v, i) => v ^ before.bytes[i]); assert.equal(diff.filter((v) => v !== 0).length, 1); assert.equal(diff[t.bytes.length >> 1], 1);
});
