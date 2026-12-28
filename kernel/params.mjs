// params.mjs — EVERY NUMBER OF THE MODEL, AND THE EIGHT ARMS. Nothing in another kernel carries a model number of its
// own. The arms are declared here, before anything is measured: each one is the rung law with exactly one thing taken
// out, and they are matched by construction (the same lattice, the same root lobe, the same number of rungs, the same
// volume budget, the same step budgets, the same seeds, the same parameters).
export const MODEL = Object.freeze({
  G: 48,                 // the lattice is G x G x G sites
  STAGES: 7,             // the signal register: 2^7 - 1 = 127 channels
  RUNGS: 7,              // rungs 0 to 6
  R1SQ: 36,              // squared radius of the root lobe, in sites
  // the signal field, in whole numbers: an organiser holds (its share of AMP) on its lit channels; each substep a
  // channel moves (neighbours - mine) >> DIFF across its junctions and loses mine >> LEAK
  AMP: 1 << 20, DIFF: 3, LEAK: 6, SUB: 4,
  ESH: 6,                // the inhibitor a cell feels is the sum over channels of (channel >> ESH)
  // the voltage: a cell rests at VTOP - level * VSTEP, pulled to rest by (rest - V) >> VLEAK and to its neighbours by
  // (neighbours - mine) >> VDIFF. A regrown cell has no rest of its own.
  VTOP: 16 << 10, VSTEP: 1 << 10, VDIFF: 5, VLEAK: 1,
  GROW_P: 0.5,           // an eligible site is filled with this chance each tick: growth is cell by cell
  QUIET: 6,              // a lobe is finished when it has had no birth for this many ticks
  PLASTO: 10,            // ticks between one organiser's successive children
  PULL: 1 << 13,         // what one site along a genome's pull is worth, in inhibitor, when a child's cradle is chosen
  HEAR_MIN: 64,          // THE FLOOR: a code quieter than this is not heard at all
  LOST_SH: 3,            // a child is lost when its parent hears it at under (what it used to hear) >> LOST_SH
  STARVE: 40,            // ticks a woken cell survives without hearing its own lobe
  CUT_PCT: 30,           // the sealed excision, per cent of the body's cells
  GROW_MAX: 1200,        // step budget for growing to maturity
  HEAL_MAX: 300,         // step budget for healing
});

// the arms. `ladder` is the rung spacing; `blind` drops the survival share (every lobe the same volume, no floor);
// `junctions` false removes every junction from the first tick; `flat` flattens the voltage at the cut;
// `blueprint` hands the arm a copy of the body it had before the cut; `scramble` shuffles the file's bytes.
export const ARMS = Object.freeze({
  law: { name: 'RUNG LAW', ladder: 'golden', blind: false, junctions: true, flat: false, blueprint: false, scramble: false, removes: 'nothing', what: 'golden rungs, tracked survival, local junctions' },
  uniform: { name: 'UNIFORM RUNGS', ladder: 'uniform', blind: false, junctions: true, flat: false, blueprint: false, scramble: false, removes: 'the golden spacing', what: 'the same number of rungs, evenly spaced' },
  random: { name: 'RANDOM RUNGS', ladder: 'random', blind: false, junctions: true, flat: false, blueprint: false, scramble: false, removes: 'the golden spacing', what: 'the same number of rungs, at seeded random places' },
  blind: { name: 'NO SURVIVAL', ladder: 'golden', blind: true, junctions: true, flat: false, blueprint: false, scramble: false, removes: 'the tracked survival', what: 'it climbs blind: every lobe the same share, no floor' },
  nojunction: { name: 'NO JUNCTIONS', ladder: 'golden', blind: false, junctions: false, flat: false, blueprint: false, scramble: false, removes: 'cell-to-cell signalling', what: 'every gap junction closed from the first tick' },
  flat: { name: 'FLAT VOLTAGE', ladder: 'golden', blind: false, junctions: true, flat: true, blueprint: false, scramble: false, removes: 'the voltage gradient', what: 'junctions open, every cell at one voltage from the cut on' },
  blueprint: { name: 'STORED BLUEPRINT', ladder: 'golden', blind: false, junctions: true, flat: false, blueprint: true, scramble: false, removes: 'nothing, and it is handed the answer', what: 'it keeps a copy of the body and regrows into it' },
  scrambled: { name: 'SCRAMBLED SEED', ladder: 'golden', blind: false, junctions: true, flat: false, blueprint: false, scramble: true, removes: "the file's order", what: 'the same bytes, shuffled' },
});
export const ARM_IDS = Object.freeze(Object.keys(ARMS));
