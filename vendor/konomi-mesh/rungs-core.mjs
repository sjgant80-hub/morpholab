// rungs-core.mjs — CUT, not written: RUNGS, ORDER taken by name out of vendor/konomi-mesh/ladder.mjs (pinned in SOURCE.json).
// Regenerate with node scripts/vendor.mjs; test/vendor.test.mjs fails if this file is anything else.
const RUNGS = {
  laptop: { id: 'laptop', title: 'Laptop', k: 0, big: true, world: true, i8: false, tongue: false },
  phone: { id: 'phone', title: 'Phone', k: 256, rerank: 64, big: true, world: true, i8: true, tongue: true },
  node: { id: 'node', title: 'Tiny CPU node', k: 128, rerank: 64, big: false, world: false, i8: true, tongue: true },
};
const ORDER = ['laptop', 'phone', 'node'];
export { RUNGS, ORDER };
