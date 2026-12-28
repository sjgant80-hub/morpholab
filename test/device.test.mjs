// device.test.mjs — which tank a device gets: konomi-mesh's rungs, each one a tank.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TANKS, FEW_CORES, NARROW, tankOf, pick } from '../kernel/device.mjs';
import { RUNGS, ORDER } from '../vendor/konomi-mesh/rungs-core.mjs';
import { MODEL } from '../kernel/params.mjs';

test('the tanks are the rungs of the device ladder, largest first, and the body climbs all seven rungs on every one', () => {
  assert.deepEqual(TANKS.map((t) => t.id), ORDER); assert.deepEqual(TANKS.map((t) => t.id), ['laptop', 'phone', 'node']);
  assert.deepEqual(TANKS.map((t) => t.title), ORDER.map((id) => RUNGS[id].title));
  assert.deepEqual(TANKS.map((t) => [t.G, t.r1sq]), [[64, 36], [48, 25], [40, 16]]);
  assert.ok(TANKS.every((t) => t.rungs === MODEL.RUNGS && t.rungs === 7));
  assert.deepEqual([TANKS[0].G, TANKS[0].r1sq], [64, MODEL.R1SQ]);                         // the first tank is the sealed one
  for (let i = 1; i !== TANKS.length; i++) assert.ok(TANKS[i].G < TANKS[i - 1].G && TANKS[i].r1sq < TANKS[i - 1].r1sq);
  assert.ok(Object.isFrozen(TANKS) && TANKS.every(Object.isFrozen));
  assert.deepEqual([FEW_CORES, NARROW], [4, 700]);
});

test('tankOf: the tank of a rung; the largest for a name that is not one', () => {
  assert.equal(tankOf('laptop'), TANKS[0]); assert.equal(tankOf('phone'), TANKS[1]); assert.equal(tankOf('node'), TANKS[2]);
  for (const bad of ['desktop', '', null, undefined, 7, {}, 'toString']) assert.equal(tankOf(bad), TANKS[0]);
});

test('pick: the smallest tank for a device with no graphics adapter and few processors', () => {
  assert.deepEqual(pick({ gpu: false, cores: 4 }), { rung: 'node', field: 'cpu', why: 'no graphics adapter and 4 processors: the small tank, on the CPU kernel' });
  assert.deepEqual(pick({ gpu: false, cores: 2, touch: true, width: 390 }), { rung: 'node', field: 'cpu', why: 'no graphics adapter and 2 processors: the small tank, on the CPU kernel' });
  assert.equal(pick({ gpu: false, cores: 1 }).rung, 'node');
  assert.equal(pick({ gpu: false, cores: 5 }).rung, 'laptop');                               // one processor over the line
  assert.deepEqual(pick({ gpu: true, cores: 2 }), { rung: 'laptop', field: 'gpu', why: 'the whole tank, on the graphics adapter' });   // few processors but a graphics adapter
  assert.deepEqual(pick({ gpu: false, cores: 16 }), { rung: 'laptop', field: 'cpu', why: 'no graphics adapter: the whole tank, on the CPU kernel' });
});

test('pick: the middle tank for a narrow screen worked with a finger', () => {
  assert.deepEqual(pick({ gpu: true, cores: 8, touch: true, width: 390 }), { rung: 'phone', field: 'gpu', why: 'a phone: the middle tank, on its graphics adapter' });
  assert.deepEqual(pick({ gpu: false, cores: 8, touch: true, width: 390 }), { rung: 'phone', field: 'cpu', why: 'a phone with no graphics adapter: the middle tank, on the CPU kernel' });
  assert.equal(pick({ gpu: true, touch: true, width: 699 }).rung, 'phone'); assert.equal(pick({ gpu: true, touch: true, width: 700 }).rung, 'laptop');
  assert.equal(pick({ gpu: true, touch: false, width: 390 }).rung, 'laptop');               // a narrow window on a desk
  assert.equal(pick({ gpu: true, touch: true, width: 1400 }).rung, 'laptop');               // a tablet or a touch laptop
  assert.equal(pick({ gpu: true, touch: 1, width: 390 }).rung, 'laptop');                   // touch must be true to mean true
});

test('pick: what is not known about a device counts as the larger device', () => {
  assert.deepEqual(pick({}), { rung: 'laptop', field: 'cpu', why: 'no graphics adapter: the whole tank, on the CPU kernel' });
  for (const bad of [null, undefined, 'x', 7]) assert.deepEqual(pick(bad), pick({}));
  for (const cores of [0, -1, 2.5, '2', NaN, null]) assert.equal(pick({ gpu: false, cores }).rung, 'laptop', String(cores));
  for (const width of [0, -5, '390', NaN, null]) assert.equal(pick({ gpu: true, touch: true, width }).rung, 'laptop', String(width));
  assert.equal(pick({ gpu: 1, cores: 8 }).field, 'cpu'); assert.equal(pick({ gpu: 'yes', cores: 2 }).rung, 'node');     // gpu must be true to mean true
});
