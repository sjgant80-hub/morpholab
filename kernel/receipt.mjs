// receipt.mjs — THE RUN, WRITTEN DOWN. A receipt is everything needed to check a run or to make it again: the genome
// (the foldsig's own text and its content name), the arm, every model number, the tank, the adapter it ran on, every
// cut with the tick it was made on, the numbers the readout showed, and the digest of the body it ended with. The
// receipt's id is the SHA-256 of all of that, so a changed number is a changed id.
//   bodyDigest(b)      the SHA-256 of the body itself, site by site: two bodies with one digest are the same body
//   receipt(o)         the receipt object, with its id        text(r)     the file: the receipt as JSON
//   check(file)        { ok, why, receipt }: is this file a whole receipt whose id is the hash of what it says?
// Pure and total: nothing here throws.
import { sha256, hex } from '../vendor/light/sha256.mjs';
import { bytesOf } from './seed.mjs';
import { read as readGenome, nameOf } from './genome.mjs';
import { MODEL } from './params.mjs';
import { ORG, NAIVE } from './body.mjs';

export const V = 'morpholab-receipt/1';
const int = (x) => Number.isInteger(x);
const str = (x) => (typeof x === 'string' ? x : '');
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);

/** bodyDigest(b) → the SHA-256 (64 hex characters) of the body: for every site of the tank, whether a cell is there,
 *  whose lobe it is in, its place, whether it is an organiser, whether it was regrown, and the level it rests at.
 *  Something that is not a body has the digest of no bytes. */
export function bodyDigest(b) {
  if (!(b instanceof Object) || !(b.alive instanceof Uint8Array) || !int(b.G) || b.alive.length !== b.G * b.G * b.G) return hex(sha256(new Uint8Array(0)));
  const N = b.alive.length, out = new Uint8Array(4 + N * 7);
  out[0] = b.G; out[1] = b.C & 255; out[2] = (b.C >> 8) & 255; out[3] = 1;
  for (let i = 0; i !== N; i++) {
    if (b.alive[i] !== 1) continue;
    const at = 4 + i * 7, lobe = b.lobe[i] + 1;
    out[at] = 1 | ((b.flag[i] & ORG) !== 0 ? 2 : 0) | ((b.flag[i] & NAIVE) !== 0 ? 4 : 0);
    out[at + 1] = lobe & 255; out[at + 2] = (lobe >> 8) & 255;
    out[at + 3] = b.ox[i] & 255; out[at + 4] = b.oy[i] & 255; out[at + 5] = b.oz[i] & 255; out[at + 6] = b.rest[i];
  }
  return hex(sha256(out));
}

// a value a receipt may carry: a finite number, a string, true or false; anything else is written as null
const plain = (v) => (typeof v === 'boolean' || typeof v === 'string' ? v : num(v));
const json = (x) => { try { return JSON.stringify(x, null, 1) || '{}'; } catch { return '{}'; } };
const idOf = (r) => { const { id, ...rest } = r; let s = '{}'; try { s = JSON.stringify(rest) || '{}'; } catch { s = '{}'; } return hex(sha256(bytesOf(s))); };

/** receipt(o) → the receipt of a run. o: { genome (the genome file's text), arm, G, channels, rungs, r1sq (the tank:
 *  sites across, field channels, rungs of the ladder, squared radius of the root lobe), adapter, ticks, cuts (a list of
 *  { tick, kind, ... }), numbers (what the readout showed), body (a body digest) }. Missing parts are written
 *  as null, never guessed. */
export function receipt(o) {
  const q = o instanceof Object ? o : {}, g = readGenome(str(q.genome));
  const r = {
    v: V,
    genome: { name: g.ok ? nameOf(g.sig) : null, text: g.ok ? str(q.genome) : null },
    arm: str(q.arm) || null,
    model: { ...MODEL },
    tank: { sites: int(q.G) ? q.G : null, channels: int(q.channels) ? q.channels : null, rungs: int(q.rungs) ? q.rungs : null, lobe: int(q.r1sq) ? q.r1sq : null },
    adapter: str(q.adapter) || null,
    ticks: int(q.ticks) ? q.ticks : null,
    cuts: (Array.isArray(q.cuts) ? q.cuts : []).filter((c) => c instanceof Object && int(c.tick) && typeof c.kind === 'string').map((c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, plain(v)]))),
    numbers: q.numbers instanceof Object ? Object.fromEntries(Object.entries(q.numbers).map(([k, v]) => [k, plain(v)])) : {},
    body: /^[0-9a-f]{64}$/.test(str(q.body)) ? q.body : null,
  };
  return { ...r, id: idOf(r) };
}

/** text(r) → the receipt file. */
export function text(r) { return json(r instanceof Object ? r : {}) + '\n'; }

/** check(file) → { ok, why, receipt }: the file parses, is a receipt of this version, its id is the hash of the rest
 *  of it, and the genome it carries is a foldsig whose name is the one written beside it. */
export function check(file) {
  let r = null;
  try { r = JSON.parse(str(file)); } catch { r = null; }
  if (!(r instanceof Object)) return { ok: false, why: 'this is not a receipt: it does not parse', receipt: null };
  if (Array.isArray(r)) return { ok: false, why: 'this is not a receipt: it does not parse', receipt: null };
  if (r.v !== V) return { ok: false, why: 'this is not a receipt of this version', receipt: null };
  if (idOf(r) !== r.id) return { ok: false, why: 'the receipt has been changed since it was written: its id is not the hash of what it says', receipt: null };
  if (r.genome instanceof Object && r.genome.text !== null) {
    const g = readGenome(str(r.genome.text));
    if (!g.ok) return { ok: false, why: 'the genome in the receipt is not a valid genome: ' + g.why, receipt: null };
    if (nameOf(g.sig) !== r.genome.name) return { ok: false, why: 'the genome in the receipt is not the one it is named for', receipt: null };
  }
  return { ok: true, why: '', receipt: r };
}
