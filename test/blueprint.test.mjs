// blueprint.test.mjs — the strong control: the one arm that is handed the answer, and the only file that stores a shape.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { keep, restore } from '../kernel/blueprint.mjs';
import { ORG, ACT, living, xyz } from '../kernel/body.mjs';
import { cutHalf } from '../kernel/cut.mjs';
import { whole } from '../kernel/grow.mjs';
import { bodyDigest } from '../kernel/receipt.mjs';
import { grown } from './_tank.mjs';

test('keep: a copy of where every cell is, whose lobe it is in, its place, its voltage, and every organiser\'s row', () => {
  const b = grown({}); assert.equal(b.copy, null);
  assert.equal(keep(b), b);
  const c = b.copy;
  assert.deepEqual([...c.alive], [...b.alive]); assert.deepEqual([...c.lobe], [...b.lobe]); assert.deepEqual([...c.ox], [...b.ox]); assert.deepEqual([...c.oy], [...b.oy]); assert.deepEqual([...c.oz], [...b.oz]); assert.deepEqual([...c.rest], [...b.rest]); assert.deepEqual([...c.V], [...b.V]);
  assert.deepEqual([...c.org], [...b.flag].map((f) => f & ORG)); assert.equal(c.org.reduce((a, v) => a + v, 0), b.org.length);
  assert.deepEqual(c.rows, b.org.map((o) => ({ site: o.site, born: o.born, level: o.level, r2: o.r2, density: o.density, survival: o.survival, made: o.made, loud: o.loud, done: o.done })));
  // the copy is its own: what happens to the body afterwards does not reach it
  const at = living(b)[3]; b.alive[at] = 0; b.lobe[at] = -1; b.org[0].made[0] = false; b.org[0].loud[0] = -5;
  assert.equal(c.alive[at], 1); assert.notEqual(c.lobe[at], -1); assert.equal(c.rows[0].made[0], true); assert.notEqual(c.rows[0].loud[0], -5);
});

test('restore: every empty site that held a cell in the copy and touches a living cell gets that cell back, a layer a tick', () => {
  const b = grown({}), digest = bodyDigest(b), cells = b.cells; keep(b);
  const removed = cutHalf(b, 12, 0, 0, 1, 0, 0); assert.ok(removed > 30);
  const lost = b.org.filter((o) => o.site === -1).length; assert.ok(lost > 0);
  // first tick: exactly the copied sites that touch a living cell
  const due = []; for (let j = 0; j !== b.N; j++) if (b.alive[j] === 0 && b.copy.alive[j] === 1 && [0, 1, 2, 3, 4, 5].some((d) => b.nb[j * 6 + d] !== -1 && b.alive[b.nb[j * 6 + d]] === 1)) due.push(j);
  assert.equal(restore(b), due.length); assert.ok(due.every((j) => b.alive[j] === 1)); assert.ok(due.length < removed);
  assert.ok(due.every((j) => xyz(b, j)[0] === 12));                                                     // one layer
  let ticks = 1; while (restore(b) > 0) ticks++;
  assert.ok(ticks >= 3); assert.equal(b.cells, cells); assert.equal(restore(b), 0);
  for (const j of living(b)) b.flag[j] &= ~ACT;                                                         // what the wound woke is a moment, not the body
  assert.equal(bodyDigest(b), digest); assert.equal(whole(b), true);
  for (const o of b.org) { const r = b.copy.rows[o.ord]; assert.deepEqual([o.site, o.born, o.level, o.r2, o.density, o.survival, o.done], [r.site, r.born, r.level, r.r2, r.density, r.survival, r.done]); assert.deepEqual(o.made, r.made); assert.deepEqual(o.loud, r.loud); assert.ok(o.made !== r.made); }
});

test('a copy that has lost an organiser\'s row brings the cells back and leaves that organiser unseated', () => {
  const b = grown({}), cells = b.cells; keep(b);
  cutHalf(b, 12, 0, 0, 1, 0, 0);
  const lost = b.org.filter((o) => o.site === -1).map((o) => o.ord); assert.ok(lost.length > 1);
  b.copy.rows.length = lost[0];                                                                          // the rows of the first lost organiser and of all after it are gone
  while (restore(b) > 0) { /* layer by layer */ }
  assert.equal(b.cells, cells);                                                                          // every cell is back
  for (const o of b.org) assert.equal(o.site !== -1, o.ord < lost[0] || !lost.includes(o.ord), 'organiser ' + o.ord);
});

test('a body with no copy restores nothing; a site with no living neighbour waits its turn; the copy is never changed', () => {
  const b = grown({}); cutHalf(b, 12, 0, 0, 1, 0, 0);
  assert.equal(restore(b), 0);
  const c = grown({}); keep(c); const copyAlive = [...c.copy.alive], cells = c.cells;
  for (const i of [...living(c)]) { c.alive[i] = 0; } c.cells = 0;                                       // nobody left to grow from
  assert.equal(restore(c), 0);
  assert.deepEqual([...c.copy.alive], copyAlive); assert.equal(copyAlive.reduce((a, v) => a + v, 0), cells);
});

test('no other kernel stores a shape: only the engine calls this file, and only for the arm that is handed the answer', () => {
  const users = readdirSync('kernel').filter((f) => f.endsWith('.mjs') && f !== 'blueprint.mjs' && /from '\.\/blueprint\.mjs'/.test(readFileSync('kernel/' + f, 'utf8')));
  assert.deepEqual(users, ['engine.mjs']);
  const engine = readFileSync('kernel/engine.mjs', 'utf8');
  assert.match(engine, /if \(arm\.blueprint && b\.copy === null\) keep\(b\);/);
  assert.equal(engine.split('keep(b)').length - 1, 1); assert.equal(engine.split('restore(b)').length - 1, 1);    // one call of each, and the copy is kept under the arm's switch
  assert.match(engine, /if \(b\.copy\) copied = restore\(b\);/);
  for (const arm of ['law', 'uniform', 'random', 'blind', 'nojunction', 'flat', 'scrambled']) assert.equal(grown({ arm: arm === 'scrambled' || arm === 'flat' ? 'law' : arm }).copy, null);
});
