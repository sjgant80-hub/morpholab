// seed.mjs — WHAT A FILE IS, TO THE TANK: its bytes, and nothing else. Any file will do: a song, a photograph, a
// spreadsheet, a sequence, a log, a mesh. A typed word is its UTF-8 bytes. The bytes are hashed (SHA-256, the estate's
// own: vendor/light/sha256.mjs) and the 32 bytes of the hash are all that reaches the genome, so a file of any size
// costs the same, and one changed bit anywhere in it changes every one of the 32.
//   bytesOf(x)       a Uint8Array from a string, an array of numbers, a typed array or a buffer
//   digest(bytes)    the 32 bytes of the hash                 digestHex(bytes)  the same, as 64 hex characters
//   scramble(bytes, key)  the same bytes in a shuffled order (the scrambled-seed arm)
//   sample(n)        the n-th file of the built-in test set: text, a table, a sequence, a ramp, a pattern, a near twin
// Pure and total: nothing here throws, whatever it is given.
import { sha256, hex } from '../vendor/light/sha256.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';

export const BUILT_IN = 'morpholab';                     // "grow one for me" grows this word
const SHUFFLE = 0x73687566, MAKE = 0x6d616b65;
const int = (x) => Number.isInteger(x);

// the two halves of a character outside the first 65,536: a high surrogate, then a low one
const high = (c) => c >= 0xd800 && c <= 0xdbff, low = (c) => c >= 0xdc00 && c <= 0xdfff;
// UTF-8, written out, so a word is the same bytes in every browser and in Node; a lone surrogate becomes U+FFFD
function utf8(s) {
  const out = [];
  for (let i = 0; i !== s.length; i++) {
    let c = s.charCodeAt(i);
    const d = s.charCodeAt(i + 1);                                 // past the end this is not a number, and so not a low half
    if (high(c) && low(d)) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; }
    else if (high(c) || low(c)) c = 0xfffd;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return Uint8Array.from(out);
}

/** bytesOf(x) → the bytes of x: a string is its UTF-8, a Uint8Array is copied, an ArrayBuffer or another typed array is
 *  read byte by byte, an array is its whole numbers taken modulo 256. Anything else is no bytes. */
export function bytesOf(x) {
  if (typeof x === 'string') return utf8(x);
  if (x instanceof Uint8Array) return x.slice();
  if (x instanceof ArrayBuffer) return new Uint8Array(x.slice(0));
  if (ArrayBuffer.isView(x)) return new Uint8Array(x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength));
  if (Array.isArray(x)) return Uint8Array.from(x.map((v) => (int(v) ? ((v % 256) + 256) % 256 : 0)));
  return new Uint8Array(0);
}

/** digest(bytes) → the SHA-256 of the bytes, as a Uint8Array of 32. */
export function digest(bytes) { return sha256(bytesOf(bytes)); }
/** digestHex(bytes) → the same hash as 64 hex characters. */
export function digestHex(bytes) { return hex(digest(bytes)); }

/** scramble(bytes, key) → the same bytes in a shuffled order: a Fisher-Yates shuffle on the dice of (key, place). Every
 *  byte is still there, the same number of times; only the order is gone. */
export function scramble(bytes, key) {
  const out = bytesOf(bytes), k = int(key) ? key : 0;
  // from the last place down: each takes a byte from itself or from below it, by the dice (the first can only take itself)
  for (let i = out.length; i-- !== 0;) { const j = Math.floor(uni(k, i, out.length, SHUFFLE) * (i + 1)); const t = out[i]; out[i] = out[j]; out[j] = t; }
  return out;
}

const KINDS = ['words', 'table', 'sequence', 'ramp', 'pattern', 'twin'];
/** sample(n) → { name, kind, bytes }: the n-th file of the built-in test set (n is a whole number from 0). The six
 *  kinds come round in turn; a twin is the file before it with one bit turned over. */
export function sample(n) {
  const i = int(n) ? Math.max(0, n) : 0, kind = KINDS[i % KINDS.length], r = (a, b) => uni(i, a, b, MAKE);
  let bytes;
  if (kind === 'words') bytes = utf8(`sample ${i}: a body grown from the words of file number ${i}, ${Math.floor(r(1, 0) * 1e6)} of them, give or take.`);
  else if (kind === 'table') { let t = 'id,length,mass\n'; for (let k = 0; k !== 24; k++) t += `${k},${(r(k, 1) * 100).toFixed(3)},${(r(k, 2) * 10).toFixed(4)}\n`; bytes = utf8(t); }
  else if (kind === 'sequence') { let t = `>sample_${i}\n`; for (let k = 0; k !== 240; k++) t += 'ACGT'[Math.floor(r(k, 3) * 4)] + (k % 60 === 59 ? '\n' : ''); bytes = utf8(t); }
  else if (kind === 'ramp') bytes = Uint8Array.from({ length: 512 }, (_, k) => (k * (1 + (i % 7)) + i) & 255);
  else if (kind === 'pattern') bytes = Uint8Array.from({ length: 1024 }, (_, k) => (k % (3 + (i % 11)) === 0 ? 255 : Math.floor(r(k % 16, 4) * 256)));
  else { bytes = sample(i - 1).bytes; bytes[bytes.length >> 1] ^= 1; }
  return { name: `sample-${String(i).padStart(3, '0')}.${kind}`, kind, bytes };
}
