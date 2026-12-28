// dice-core.mjs — CUT, not written: pcg, hashU taken by name out of vendor/world-engine/planner.mjs (pinned in SOURCE.json).
// Regenerate with node scripts/vendor.mjs; test/vendor.test.mjs fails if this file is anything else.
const pcg = (v0) => { const v = (Math.imul(v0 >>> 0, 747796405) + 2891336453) >>> 0; const w = Math.imul(((v >>> ((v >>> 28) + 4)) ^ v) >>> 0, 277803737) >>> 0; return ((w >>> 22) ^ w) >>> 0; };
function hashU(key, it, n, h) { return (pcg((pcg((pcg((pcg(h) + n) >>> 0) + it) >>> 0) ^ key) >>> 0) >>> 8) / 16777216; }
export { pcg, hashU };
