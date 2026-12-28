// params.test.mjs — every number of the model in one frozen place, and eight arms that differ in exactly one thing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODEL, ARMS, ARM_IDS } from '../kernel/params.mjs';
import { KINDS } from '../kernel/ladder.mjs';

test('the model is frozen, and its numbers are the ones the pre-registration names', () => {
  assert.ok(Object.isFrozen(MODEL) && Object.isFrozen(ARMS) && Object.isFrozen(ARM_IDS));
  assert.deepEqual({ ...MODEL }, { G: 48, STAGES: 7, RUNGS: 7, R1SQ: 36, AMP: 1 << 20, DIFF: 3, LEAK: 6, SUB: 4, ESH: 6, VTOP: 16 << 10, VSTEP: 1 << 10, VDIFF: 5, VLEAK: 1, GROW_P: 0.5, QUIET: 6, PLASTO: 10, PULL: 1 << 13, HEAR_MIN: 64, LOST_SH: 3, STARVE: 40, CUT_PCT: 30, GROW_MAX: 1200, HEAL_MAX: 300 });
  assert.ok(6 * (1 / (1 << MODEL.DIFF)) < 1, 'six junctions cannot carry away more than a cell holds');
});

test('eight arms: the rung law with exactly one thing taken out of each', () => {
  assert.deepEqual(ARM_IDS, ['law', 'uniform', 'random', 'blind', 'nojunction', 'flat', 'blueprint', 'scrambled']);
  const law = ARMS.law, keys = ['ladder', 'blind', 'junctions', 'flat', 'blueprint', 'scramble'];
  assert.deepEqual(keys.map((k) => law[k]), ['golden', false, true, false, false, false]);
  const differs = Object.fromEntries(ARM_IDS.map((id) => [id, keys.filter((k) => ARMS[id][k] !== law[k])]));
  assert.deepEqual(differs, { law: [], uniform: ['ladder'], random: ['ladder'], blind: ['blind'], nojunction: ['junctions'], flat: ['flat'], blueprint: ['blueprint'], scrambled: ['scramble'] });
  assert.equal(ARMS.uniform.ladder, 'uniform'); assert.equal(ARMS.random.ladder, 'random'); assert.ok(ARM_IDS.every((id) => KINDS.includes(ARMS[id].ladder)));
  assert.ok(ARM_IDS.every((id) => typeof ARMS[id].name === 'string' && ARMS[id].name === ARMS[id].name.toUpperCase() && typeof ARMS[id].removes === 'string' && typeof ARMS[id].what === 'string'));
  assert.equal(new Set(ARM_IDS.map((id) => ARMS[id].name)).size, 8);
});
