// field.mjs — WHAT CROSSES A GAP JUNCTION. One substep, for every living cell, in whole numbers only (so the graphics
// card, its software stand-in and this file agree to the last bit):
//   each channel   s' = s + ((sum over junctions of the neighbour's s) − k·s >> DIFF) − (s >> LEAK)
//   a source       an organiser adds its own signal strength, every substep, to the lit chips of its own code. It
//                  ADDS and never overwrites, so the field stays a plain sum of every organiser's voice and any one
//                  voice can be picked out of it exactly. The strength IS the survival: an organiser carrying
//                  kappa^e of the body speaks at kappa^e of full strength.
//   the voltage    v' = v + ((sum over junctions of the neighbour's v) − k·v >> VDIFF) + ((rest − v) >> VLEAK)
//                  rest is the voltage of the cell's own level; in a flattened body it is one voltage for every cell
// k is the number of junctions the cell has. A cell with no junctions hears nothing and tells nothing.
// After the substeps of a tick every cell is given two readings of its own field: E, the inhibitor (the sum over
// channels of channel >> ESH), and amp, how loud it hears its own lobe's code. This file is the one the WebGPU step
// restates, and is held to, value for value. Pure given the body; nothing throws.
import { MODEL } from './params.mjs';
import { ORG, restOf } from './body.mjs';
import { hear } from './mseq.mjs';

/** mix(s, sum, k) → one channel of one cell after one substep: what it had, plus what crossed its k junctions, less
 *  what leaked. */
export function mix(s, sum, k) { return s + ((sum - k * s) >> MODEL.DIFF) - (s >> MODEL.LEAK); }
/** pull(v, sum, k, rest) → one cell's voltage after one substep: drawn to its k neighbours and to its own rest. */
export function pull(v, sum, k, rest) { return v + ((sum - k * v) >> MODEL.VDIFF) + ((rest - v) >> MODEL.VLEAK); }
/** strength(b, o) → the signal strength organiser row o speaks at: its level's share of AMP, or all of AMP in a blind body. */
export function strength(b, o) { return b.blind ? MODEL.AMP : b.loudByLevel[o.level] | 0; }

/** substep(b, list) → one substep of the field over the living sites in list. Writes b.S and b.V (through the spare
 *  buffers, then swaps). The two lines of arithmetic are mix() and pull(), written out. */
export function substep(b, list) {
  const { C, base, S, S2, V, V2, jm, flag, lobe, org, nb, slot, rest } = b, { DIFF, LEAK, VDIFF, VLEAK } = MODEL;
  const acc = new Int32Array(C);
  for (let n = 0; n !== list.length; n++) {
    const i = list[n], at = slot[i] * C, m = jm[i];
    let k = 0, vsum = 0;
    acc.fill(0);
    for (let d = 0; d !== 6; d++) if ((m >> d) & 1) { const j = nb[i * 6 + d], from = slot[j] * C; k++; vsum += V[j]; for (let c = 0; c !== C; c++) acc[c] += S[from + c]; }
    for (let c = 0; c !== C; c++) { const s = S[at + c]; S2[at + c] = s + ((acc[c] - k * s) >> DIFF) - (s >> LEAK); }
    const f = flag[i], o = org[lobe[i]];
    if ((f & ORG) !== 0 && o) { const shift = lobe[i] % C, a = strength(b, o); for (let c = 0; c !== C; c++) if (base[(c + shift) % C] === 1) S2[at + c] += a; }
    const v = V[i];
    V2[i] = v + ((vsum - k * v) >> VDIFF) + (((b.flat ? b.flatRest : restOf(rest[i])) - v) >> VLEAK);
  }
  b.S = S2; b.S2 = S; b.V = V2; b.V2 = V;
  return b;
}

/** readings(b, list) → E and amp for every living site in list, from the field as it stands. */
export function readings(b, list) {
  const { C, base, S, E, amp, lobe, slot } = b, ESH = MODEL.ESH;
  for (let n = 0; n !== list.length; n++) {
    const i = list[n], at = slot[i] * C;
    let e = 0;
    for (let c = 0; c !== C; c++) e += S[at + c] >> ESH;
    E[i] = e;
    amp[i] = hear(S, at, base, lobe[i]);
  }
  return b;
}

/** fieldTick(b, list) → the SUB substeps of one tick, then the readings. */
export function fieldTick(b, list) {
  for (let s = 0; s !== MODEL.SUB; s++) substep(b, list);
  return readings(b, list);
}
