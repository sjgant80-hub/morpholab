// page.test.mjs — the page is what the build makes, the gated kernels are on it byte for byte, the house standard holds,
// both credits stand where they must, and nothing on it is unwired or reaches out of the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { build, scope, MODULES, APP } from '../scripts/make-page.mjs';
import STANDARD from '../vendor/house/standard.mjs';
import { judge, inLane } from '../genome/cell.mjs';
import { cases } from '../scripts/make-seed.mjs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8').split('\r\n').join('\n');
const html = read('index.html'), template = read('page/template.html'), app = read('page/app.js'), seed = JSON.parse(read('seed.json'));
const KONOMI = 'Powered by the Konomi architecture, created by Thomas Frumkin.';
const DSI = 'DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.';

test('index.html, sw.js and the manifest are exactly what the build produces from the records on disk', async () => {
  const out = await build();
  assert.equal(html, out.html, 'run node scripts/make-page.mjs'); assert.equal(read('sw.js'), out.sw); assert.equal(read('manifest.webmanifest'), out.manifest);
});

test('every gated kernel is on the page byte for byte, each in its own scope, and the page runs the same files the gate mutates', async () => {
  for (const [name, file] of MODULES) assert.ok(html.includes(await scope(name, file)), `${file} is not inlined as built`);
  const kernels = MODULES.filter(([, f]) => f.startsWith('kernel/')).map(([, f]) => f).sort();
  const gated = JSON.parse(read('data/gates.json')).notGated ? Object.keys(JSON.parse(read('data/gates.json')).files) : [];
  for (const f of gated) assert.ok(kernels.includes(f), `${f} is gated and not on the page`);
  for (const f of APP) assert.ok(html.includes(read(f).trim()), `${f} is not on the page as written`);
});

test('the page meets the house standard: the ship gate', () => {
  const r = STANDARD.check(html);
  assert.equal(r.pass, true, r.rules.filter((x) => !x.pass).map((x) => `${x.id} ${x.name}: ${x.why}`).join(' | '));
});

test('the tank is the first screen: nothing stands above it, and the proof is under it', () => {
  const body = html.slice(html.indexOf('<body>') + 6).trimStart();
  assert.ok(body.startsWith('<section class="tank glass" id="tank"'), 'the tank is not the first thing in the body');
  assert.ok(html.indexOf('id="tank"') < html.indexOf('class="hero"') && html.indexOf('class="hero"') < html.indexOf('id="claims"'));
  for (const id of ['view', 'file', 'growOne', 'word', 'growWord', 'toolCut', 'toolBrush', 'exGenome', 'exStl', 'exReceipt', 'exReplay', 'rCells', 'rRungs', 'rPips', 'rProduct', 'rHeal']) assert.ok(html.includes(`id="${id}"`), `the tank has no #${id}`);
});

test('both credits stand verbatim in the blueprint and in the footer', () => {
  const footer = html.slice(html.indexOf('<footer>'), html.indexOf('</footer>')), blueprint = html.slice(html.indexOf('id="blueprint"'), html.indexOf('id="adopt"'));
  for (const [where, text] of [['footer', footer], ['blueprint', blueprint]]) { assert.ok(text.includes(KONOMI), `the Konomi credit is not in the ${where}`); assert.ok(text.includes(DSI), `the DSI and GEP credit is not in the ${where}`); }
});

test('nothing on the page is dead: every button and every choice is wired, and every link into the page has somewhere to go', () => {
  const ids = [...template.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]), built = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  for (const m of template.matchAll(/<button[^>]*\sid="([^"]+)"/g)) assert.ok(app.includes(`$('${m[1]}').addEventListener('click'`), `the button #${m[1]} does nothing`);
  for (const m of template.matchAll(/<select[^>]*\sid="([^"]+)"/g)) assert.ok(app.includes(`$('${m[1]}').addEventListener('change'`), `the choice #${m[1]} does nothing`);
  assert.ok(app.includes("$('file').addEventListener('change'") && app.includes("addEventListener('drop'") && app.includes("$('word').addEventListener('keydown'"));
  for (const m of html.matchAll(/<button[^>]*\sid="([^"]+)"/g)) assert.ok(app.includes(`'${m[1]}'`), `the button #${m[1]} is on the page and the script never names it`);
  for (const m of html.matchAll(/href="#([^"]+)"/g)) assert.ok(built.includes(m[1]), `a link goes to #${m[1]}, which is not on the page`);
  assert.equal(new Set(ids).size, ids.length);
  // every download the page offers is a file in the repository
  for (const m of html.matchAll(/<a class="btn ghost" href="([^"#]+)"/g)) assert.ok(existsSync(new URL('../' + m[1], import.meta.url)), `the page offers ${m[1]}, which is not there`);
});

test('nothing leaves the browser: the script asks the network for nothing, and no kernel can', () => {
  const script = html.slice(html.indexOf('<script>'), html.lastIndexOf('</script>'));
  for (const call of ['fetch(', 'XMLHttpRequest', 'WebSocket(', 'sendBeacon', 'EventSource(', 'importScripts(', 'navigator.connection', 'document.cookie', 'localStorage', 'indexedDB']) assert.equal(script.includes(call), false, `${call} is on the page`);
  assert.equal(/https?:\/\/(?!www\.w3\.org)/.test(script), false, 'the script names an address');
  assert.equal(/<script[^>]+src=/.test(html), false); assert.equal(/<link[^>]+href="https?:/.test(html), false);
});

test('no shape is stored for the body to grow toward: the ruler that measures the heal is never handed to a kernel', () => {
  // the outline kept for measuring lives in the page's readout; every line that reads it is a measurement
  const lines = app.split('\n').filter((l) => l.includes('ruler.before'));
  assert.ok(lines.length >= 2);
  for (const l of lines) assert.ok(/healDistance\(|sameForm\(/.test(l), 'the ruler is read outside a measurement: ' + l.trim().slice(0, 90));
  for (const fn of ['start(', 'step(', 'stepBody(', 'cutWith(', 'tock(', 'fieldTick(', 'absorb(', 'wiring(']) assert.equal(app.split('\n').some((l) => l.includes(fn) && l.includes('ruler')), false, `${fn} is on a line with the ruler`);
  // and no kernel but the strong control's keeps a copy of a body
  for (const [, file] of MODULES.filter(([, f]) => f.startsWith('kernel/') && f !== 'kernel/blueprint.mjs' && f !== 'kernel/engine.mjs')) assert.equal(/\.copy\s*=[^=]/.test(read(file)), false, `${file} writes a copy`);
});

test('the genome cell tells a true receipt from a false one, and the cases in seed.json are what the kernels make today', async () => {
  assert.equal(await judge(seed.judge.cases.good), 'verified'); assert.equal(await judge(seed.judge.cases.bad), 'unverified');
  assert.equal(await judge(null), 'refused'); assert.equal(await judge({ topping: 'cheese' }), 'refused');
  assert.equal(await inLane(seed.boundary.inLane), true); assert.equal(await inLane(seed.boundary.outOfLane), false);
  assert.ok(seed.purpose.length >= 20 && seed.purpose.length <= 400);
  assert.deepEqual(seed.judge.cases, cases());
  const forged = { ...seed.judge.cases.good, ticks: 44 }; assert.equal(await judge(forged), 'unverified');     // a changed receipt is whole no longer
});
