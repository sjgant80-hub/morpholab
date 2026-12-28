// vendor.test.mjs — the organs this build stands on are byte for byte what their repositories hold, and a core is cut
// out of its pinned source, never written. (konomi-colony's test, with this build's organs.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ORGANS, extract, coreOf } from '../scripts/vendor.mjs';

const sha = (b) => createHash('sha256').update(b).digest('hex');
const dirOf = (o) => o.as || o.organ;

test('every vendored file hashes to the pin in its SOURCE.json', () => {
  for (const o of ORGANS) {
    const rec = JSON.parse(readFileSync(`vendor/${dirOf(o)}/SOURCE.json`, 'utf8'));
    assert.equal(rec.repo, `sjgant80-hub/${o.organ}`); assert.match(rec.commit, /^[0-9a-f]{40}$/); assert.ok(rec.why.length > 20);
    assert.deepEqual(Object.keys(rec.files).sort(), o.files.map(([, to]) => to).sort());
    for (const [to, f] of Object.entries(rec.files)) assert.equal(sha(readFileSync(`vendor/${dirOf(o)}/${to}`)), f.sha256, `vendor/${dirOf(o)}/${to}`);
  }
});

test('every core is cut out of its pinned source, not written', () => {
  for (const o of ORGANS) for (const core of o.cores || []) {
    const src = readFileSync(`vendor/${dirOf(o)}/${core.from}`, 'utf8'), text = readFileSync(`vendor/${dirOf(o)}/${core.to}`, 'utf8');
    assert.equal(text, coreOf(src, core, dirOf(o)));
    for (const name of core.names) assert.ok(src.includes(extract(src, name)) && extract(src, name).length > 10, name);
  }
});

test('the constant the law runs on is the one the estate already gated, read from its own file', async () => {
  const rec = JSON.parse(readFileSync('vendor/gep/SOURCE.json', 'utf8'));
  assert.equal(rec.files['gep-law.mjs'].sha256, '97c39633ad2fb515b710f382ec6a41120c7a91cda9762e3fe5b224cf868b8b86');
  const law = await import('../vendor/gep/gep-law.mjs'), phi = await import('../kernel/phi.mjs');
  assert.equal(law.KAPPA, 0.6180339887498949); assert.equal(phi.KAPPA, law.KAPPA);
  assert.doesNotMatch(readFileSync('kernel/phi.mjs', 'utf8').replace(/\/\/[^\n]*/g, ''), /0\.618/);          // taken, never typed
});

test('the vendor folder holds what the list names, the house kit, the faces and LIGHT; and nothing is baselined', () => {
  assert.deepEqual(readdirSync('vendor').sort(), [...ORGANS.map(dirOf), 'fonts', 'house', 'light'].sort());
  assert.equal(existsSync('witness.baseline.json'), false);
  assert.equal(readdirSync('kernel').some((f) => f.includes('baseline')), false);
});

test('extract: a function by name, braces matched; a one-line const; nothing for a name that is not there', () => {
  const src = 'const a = 1;\nexport function f(x) { if (x) { return { y: 1 }; } return 2; }\nfunction g() { return 3; }\nexport const h = (s) => s + 1;\n';
  assert.equal(extract(src, 'f'), 'function f(x) { if (x) { return { y: 1 }; } return 2; }');
  assert.equal(extract(src, 'g'), 'function g() { return 3; }');
  assert.equal(extract(src, 'h'), 'const h = (s) => s + 1;'); assert.equal(extract(src, 'a'), 'const a = 1;');
  assert.equal(extract(src, 'zz'), ''); assert.equal(extract(null, 'f'), '');
  assert.equal(coreOf(src, { to: 'c.mjs', from: 's.mjs', names: ['f', 'zz'] }, 'o'), '');
  assert.match(coreOf(src, { to: 'c.mjs', from: 's.mjs', names: ['a', 'g'], exports: ['g'], prelude: "import { q } from './q.mjs';" }, 'o'), /import \{ q \} from '\.\/q\.mjs';\nconst a = 1;\nfunction g\(\) \{ return 3; \}\nexport \{ g \};\n$/);
});

test('the rungs of the device ladder are konomi-mesh\'s own, cut out of its pinned file', async () => {
  const core = await import('../vendor/konomi-mesh/rungs-core.mjs');
  assert.deepEqual(core.ORDER, ['laptop', 'phone', 'node']); assert.equal(core.RUNGS.phone.i8, true); assert.equal(core.RUNGS.laptop.i8, false); assert.equal(core.RUNGS.node.title, 'Tiny CPU node');
  const src = readFileSync('vendor/konomi-mesh/ladder.mjs', 'utf8');
  assert.match(extract(src, 'RUNGS'), /^const RUNGS = \{\n[\s\S]*\n\};$/); assert.equal(extract(src, 'RUNGS').split('\n').length, 5);
  // a table over several lines is cut to the bracket that closes it; one that never closes is not cut at all
  assert.equal(extract('const t = {\n  a: [1, 2],\n  b: { c: 3 },\n};\nconst u = 1;\n', 't'), 'const t = {\n  a: [1, 2],\n  b: { c: 3 },\n};');
  assert.equal(extract('export const list = [\n  1,\n  2,\n]\nconst u = 1;\n', 'list'), 'const list = [\n  1,\n  2,\n]');
  assert.equal(extract('const t = {\n  a: 1,\n', 't'), '');
});
