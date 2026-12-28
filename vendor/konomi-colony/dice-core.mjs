// dice-core.mjs — CUT, not written: int, uni, tri taken by name out of vendor/konomi-colony/dice.mjs (pinned in SOURCE.json).
// Regenerate with node scripts/vendor.mjs; test/vendor.test.mjs fails if this file is anything else.
import { hashU } from '../world-engine/dice-core.mjs';
const int = (x) => (typeof x === 'number' ? x | 0 : 0);
function uni(key, frame, ant, stream) { return hashU(int(key), int(frame), int(ant), int(stream)); }
function tri(key, frame, ant, stream) { return hashU(int(key), int(frame), int(ant), int(stream)) - hashU(int(key) ^ 0x5bd1e995, int(frame), int(ant), int(stream)); }
export { uni, tri };
