// wire.mjs — THE BODY, LAID OUT FOR A GRAPHICS CARD. The field step (field.mjs) needs, for each living cell: which
// cells its six junctions lead to, whether it is an organiser and how loudly it speaks, which code it listens for, the
// voltage it rests at, and its voltage now. wiring() lays exactly that out, one row a cell, in the order the signal
// field already keeps the cells in (b.slot). absorb() puts what a field step hands back into the body. Between the
// two, a graphics card can take the field's substeps and the body cannot tell: the numbers are the same numbers.
//   wiring(b)                 { used, nb, meta, v }        absorb(b, got)   true when the body took it
// Pure given the body; nothing throws.
import { MODEL } from './params.mjs';
import { ORG, restOf, isBody, living } from './body.mjs';

export const ALIVE = 1, SPEAKS = 2;                       // the two bits of a row's first word

/** wiring(b) → { used, nb, meta, v }: for the cells in places 0 to used − 1 of the signal field (place 0 is the silent
 *  one and no cell is in it),
 *    nb    six places a cell: where each junction leads, 0 for a junction it does not have
 *    meta  four words a cell: [ALIVE, and SPEAKS if it is an organiser] · the code it listens for (its lobe's, taken
 *          round the period) · the strength it speaks at (0 unless it is an organiser) · the voltage it rests at
 *    v     its voltage now
 *  A place no living cell is in is all zeros. Something that is not a body is wired as nothing. */
export function wiring(b) {
  if (!isBody(b)) return { used: 0, nb: new Uint32Array(0), meta: new Int32Array(0), v: new Int32Array(0) };
  const used = b.used, C = b.C, nb = new Uint32Array(used * 6), meta = new Int32Array(used * 4), v = new Int32Array(used);
  for (const i of living(b)) {
    const s = b.slot[i], o = b.org[b.lobe[i]], speaks = (b.flag[i] & ORG) !== 0 && !!o;
    for (let d = 0; d !== 6; d++) if ((b.jm[i] >> d) & 1) nb[s * 6 + d] = b.slot[b.nb[i * 6 + d]];
    meta[s * 4] = speaks ? ALIVE | SPEAKS : ALIVE;
    meta[s * 4 + 1] = ((b.lobe[i] % C) + C) % C;
    meta[s * 4 + 2] = speaks ? (b.blind ? MODEL.AMP : b.loudByLevel[o.level] | 0) : 0;
    meta[s * 4 + 3] = b.flat ? b.flatRest : restOf(b.rest[i]);
    v[s] = b.V[i];
  }
  return { used, nb, meta, v };
}

/** absorb(b, got) → the body takes what a field step handed back. got: { used, S, V, E, amp }, each laid out by place
 *  as wiring() laid it out (S is C channels a place). Returns false, and changes nothing, when what came back is not
 *  the size the body is. */
export function absorb(b, got) {
  if (!isBody(b) || !(got instanceof Object)) return false;
  const { used, S, V, E, amp } = got, C = b.C;
  if (used !== b.used) return false;
  if (!(S instanceof Int32Array) || !(V instanceof Int32Array) || !(E instanceof Int32Array) || !(amp instanceof Int32Array)) return false;
  if (S.length < used * C || V.length < used || E.length < used || amp.length < used) return false;
  // only the places of living cells are taken: a place no cell is in holds nothing, whatever came back in it
  for (const i of living(b)) { const s = b.slot[i], at = s * C; b.S.set(S.subarray(at, at + C), at); b.V[i] = V[s]; b.E[i] = E[s]; b.amp[i] = amp[s]; }
  return true;
}
