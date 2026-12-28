// dice.mjs — the colony's dice. A counter hash, not a stream: the draw for (key, frame, ant, stream) is the same number
// wherever it is computed, so the WebGPU kernel and this file draw the SAME noise and the page can check one against the
// other draw for draw. The hash is world-engine's (vendor/world-engine/dice-core.mjs, cut from its planner); uni and tri
// are the only doors to it, and they take anything.
import { hashU } from '../vendor/world-engine/dice-core.mjs';
const int = (x) => (typeof x === 'number' ? x | 0 : 0);
/** uni(key, frame, ant, stream) → a uniform in [0, 1), 24 bits, exact in f32. Anything that is not a number counts as 0. */
export function uni(key, frame, ant, stream) { return hashU(int(key), int(frame), int(ant), int(stream)); }
/** tri(key, frame, ant, stream) → a triangular draw in (-1, 1): the difference of two 24-bit uniforms, so it too is exact in f32. */
export function tri(key, frame, ant, stream) { return hashU(int(key), int(frame), int(ant), int(stream)) - hashU(int(key) ^ 0x5bd1e995, int(frame), int(ant), int(stream)); }
