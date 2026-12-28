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
import { ORG, restOf, isBody } from './body.mjs';

// a list of sites is an Int32Array (body.living makes one); anything else is no sites
const sites = (list) => (list instanceof Int32Array ? list : new Int32Array(0));

/** mix(s, sum, k) → one channel of one cell after one substep: what it had, plus what crossed its k junctions, less
 *  what leaked. */
export function mix(s, sum, k) {
  if (typeof s !== 'number') return 0;
  if (typeof sum !== 'number') return 0;
  if (typeof k !== 'number') return 0;
  return s + ((sum - k * s) >> MODEL.DIFF) - (s >> MODEL.LEAK);
}
/** pull(v, sum, k, rest) → one cell's voltage after one substep: drawn to its k neighbours and to its own rest. */
export function pull(v, sum, k, rest) {
  if (typeof v !== 'number') return 0;
  if (typeof sum !== 'number') return 0;
  if (typeof k !== 'number') return 0;
  if (typeof rest !== 'number') return 0;
  return v + ((sum - k * v) >> MODEL.VDIFF) + ((rest - v) >> MODEL.VLEAK);
}
/** strength(b, o) → the signal strength organiser row o speaks at: its level's share of AMP, or all of AMP in a blind body. */
export function strength(b, o) {
  if (!isBody(b)) return 0;
  if (!(o instanceof Object)) return 0;
  return b.blind ? MODEL.AMP : b.loudByLevel[o.level] | 0;
}

/** substep(b, list) → one substep of the field over the living sites in list. Writes b.S and b.V (through the spare
 *  buffers, then swaps). The two lines of arithmetic are mix() and pull(), written out; a junction the cell does not
 *  have is read at the silent place 0 of the field. */
export function substep(b, sitesIn) {
  if (!isBody(b)) return b;
  const list = sites(sitesIn);
  const { C, S, S2, V, V2, jm, flag, lobe, org, nb, slot, rest, sign } = b, { DIFF, LEAK, VDIFF, VLEAK } = MODEL;
  for (let n = 0; n !== list.length; n++) {
    const i = list[n], at = slot[i] * C, m = jm[i], q = i * 6;
    let k = 0, vsum = 0, o0 = 0, o1 = 0, o2 = 0, o3 = 0, o4 = 0, o5 = 0;
    if (m & 1) { const j = nb[q]; o0 = slot[j] * C; vsum += V[j]; k++; }
    if (m & 2) { const j = nb[q + 1]; o1 = slot[j] * C; vsum += V[j]; k++; }
    if (m & 4) { const j = nb[q + 2]; o2 = slot[j] * C; vsum += V[j]; k++; }
    if (m & 8) { const j = nb[q + 3]; o3 = slot[j] * C; vsum += V[j]; k++; }
    if (m & 16) { const j = nb[q + 4]; o4 = slot[j] * C; vsum += V[j]; k++; }
    if (m & 32) { const j = nb[q + 5]; o5 = slot[j] * C; vsum += V[j]; k++; }
    for (let c = 0; c !== C; c++) {
      const s = S[at + c], sum = S[o0 + c] + S[o1 + c] + S[o2 + c] + S[o3 + c] + S[o4 + c] + S[o5 + c];
      S2[at + c] = s + ((sum - k * s) >> DIFF) - (s >> LEAK);
    }
    const f = flag[i], o = org[lobe[i]];
    if ((f & ORG) !== 0 && o) { const from = (lobe[i] % C) * C, a = strength(b, o); for (let c = 0; c !== C; c++) if (sign[from + c] === 1) S2[at + c] += a; }
    const v = V[i];
    V2[i] = v + ((vsum - k * v) >> VDIFF) + (((b.flat ? b.flatRest : restOf(rest[i])) - v) >> VLEAK);
  }
  b.S = S2; b.S2 = S; b.V = V2; b.V2 = V;
  return b;
}

/** readings(b, list) → E and amp for every living site in list, from the field as it stands. amp is mseq.hear(),
 *  written out as one sum against the table of signs. */
export function readings(b, sitesIn) {
  if (!isBody(b)) return b;
  const list = sites(sitesIn);
  const { C, S, E, amp, lobe, slot, sign, stages } = b, ESH = MODEL.ESH, down = stages - 1;
  for (let n = 0; n !== list.length; n++) {
    const i = list[n], at = slot[i] * C, from = (((lobe[i] % C) + C) % C) * C;
    let e = 0, a = 0;
    for (let c = 0; c !== C; c++) { const s = S[at + c]; e += s >> ESH; a += s * sign[from + c]; }
    E[i] = e;
    amp[i] = a >> down;
  }
  return b;
}

/** fieldTick(b, list) → the SUB substeps of one tick, then the readings. */
export function fieldTick(b, list) {
  if (!isBody(b)) return b;
  for (let s = 0; s !== MODEL.SUB; s++) substep(b, list);
  return readings(b, list);
}
