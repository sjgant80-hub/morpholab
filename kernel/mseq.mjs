// mseq.mjs — WHY 127. The signal field carries one period of a maximal-length shift-register sequence: a 7-stage
// register gives 2^7 − 1 = 127 chips, 64 of them lit. Every organiser speaks on the same 127 channels, on the lit chips
// of its own cyclic shift of that one sequence. Two different shifts share exactly 32 lit chips, so the sum over all
// channels of (field) × (+1 where my shift is lit, −1 where it is not) is 64 × my amplitude and exactly 0 × everyone
// else's: any cell can pick one organiser's voice out of all the others with one sum, in whole numbers.
// 63 is the same thing with a 6-stage register (32 lit, 16 shared) and 255 with an 8-stage one (128 lit, 64 shared).
// The registers are the standard primitive ones: x^6+x+1, x^7+x+1, x^8+x^4+x^3+x^2+1. Pure and total.
export const TAPS = Object.freeze({ 6: [6, 1], 7: [7, 1], 8: [8, 4, 3, 2] });

const int = (x) => Number.isInteger(x);

/** channelsOf(stages) → 2^stages − 1 for a register this file carries (6, 7 or 8), else 0. */
export function channelsOf(stages) { return int(stages) && Object.prototype.hasOwnProperty.call(TAPS, stages) ? (1 << stages) - 1 : 0; }
/** stagesOf(channels) → the register length whose period is that many channels (63 → 6, 127 → 7, 255 → 8), else 0. */
export function stagesOf(channels) { return [6, 7, 8].find((s) => channelsOf(s) === channels) || 0; }

/** sequence(stages) → one period of the register's output as a Uint8Array of 0s and 1s (length 2^stages − 1), started
 *  from the all-ones state. A register this file does not carry gives an empty array. */
export function sequence(stages) {
  const n = channelsOf(stages);
  const out = new Uint8Array(n);
  if (n === 0) return out;
  const taps = TAPS[stages];
  let state = n;                                            // every stage holds 1
  for (let i = 0; i !== n; i++) {
    out[i] = state & 1;
    let bit = 0;
    for (const t of taps) bit ^= (state >> (stages - t)) & 1;
    state = (state >> 1) | (bit << (stages - 1));
  }
  return out;
}

/** lit(base, shift, c) → 1 when channel c is one of the chips the organiser with that shift speaks on, else 0. */
export function lit(base, shift, c) {
  const n = base instanceof Uint8Array ? base.length : 0;
  if (n === 0) return 0;
  if (!int(shift)) return 0;
  if (!int(c)) return 0;
  if (c < 0) return 0;
  if (c >= n) return 0;
  return base[(c + (((shift % n) + n) % n)) % n];
}

/** hear(values, at, base, shift) → the amplitude of the organiser with that shift in the n channels of `values` starting
 *  at `at`: sum of value × (+1 lit, −1 unlit), divided by the number of lit chips (a power of two, so a shift, rounding
 *  down). Reads past the end, or a field that is not an array of numbers, count as silence. */
export function hear(values, at, base, shift) {
  const n = base instanceof Uint8Array ? base.length : 0, stages = stagesOf(n);
  if (stages === 0) return 0;
  if (!values) return 0;
  if (!int(at)) return 0;
  if (at < 0) return 0;
  if (!int(shift)) return 0;
  if (!(at + n <= values.length)) return 0;
  const s = ((shift % n) + n) % n;
  let sum = 0;
  for (let c = 0; c !== n; c++) sum += base[(c + s) % n] === 1 ? values[at + c] : -values[at + c];
  return sum >> (stages - 1);
}
