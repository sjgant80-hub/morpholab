// adapters.mjs — RULING 8: THE SAME FILE, THE SAME GENOME AND THE SAME BODY, ON THREE ENGINES. For each of the eight
// sealed files the rung law's sealed run (grown to maturity, cut by 30 per cent, healed for 300 ticks) is made three
// ways: by the CPU kernel in Node (that run is already on disk: data/runs/law-<seed>.json), in Chrome with the field's
// substeps on this machine's graphics adapter, and in Chrome with them on the software adapter. A file agrees when the
// genome's name, the digest of the body at maturity and the digest of the body after the heal are identical in all
// three. The digest covers every site of the tank. An adapter that cannot be started leaves its column empty, and an
// empty column is not agreement.
//   node scripts/adapters.mjs [--swiftshader]   run the sealed files on one adapter and write its column of data/adapters.json
//   node scripts/adapters.mjs --check            (CI) the record is whole and was made on the sealed runs on disk
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { openChrome, serve } from './chrome.mjs';
import { SEALED } from '../src/run.mjs';
import { MODEL } from '../kernel/params.mjs';
import { TANK } from '../src/assays.mjs';

const FILE = 'data/adapters.json', sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
const cpuOf = (seed) => { const f = `data/runs/law-${seed}.json`; if (!existsSync(f)) return null; const r = JSON.parse(readFileSync(f, 'utf8')); return { genome: r.genome, before: r.digests.before, healed: r.digests.healed, cells: r.numbers.grown, seal: r.seal }; };
const same = (a, b) => !!a && !!b && a.genome === b.genome && a.before === b.before && a.healed === b.healed;
const settle = (rec) => { for (const f of rec.files) f.agree = same(f.cpu, f.hardware) && same(f.cpu, f.software); rec.agree = rec.files.filter((f) => f.agree).length; rec.whole = rec.files.length === SEALED.seeds.length && rec.files.every((f) => f.cpu && f.hardware && f.software); return rec; };
const old = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : null;
if (process.argv.includes('--check')) {
  const ok = !!old && old.whole === true && old.files.every((f) => { const c = cpuOf(f.seed); return c && same(c, f.cpu); });
  console.log(ok ? `the adapters record is whole and holds the sealed runs on disk: ${old.agree} of ${old.files.length} files identical on the CPU kernel, ${old.adapters.hardware} and ${old.adapters.software}` : 'the adapters record is missing, has an empty column, or was made on other sealed runs');
  process.exit(ok ? 0 : 1);
}
const sw = process.argv.includes('--swiftshader'), column = sw ? 'software' : 'hardware';
const rec = old || { v: 'morpholab-adapters/1', adapters: { hardware: null, software: null }, files: SEALED.seeds.map((seed) => ({ seed, cpu: null, hardware: null, software: null, agree: false })) };
for (const f of rec.files) f.cpu = cpuOf(f.seed);
if (rec.files.some((f) => !f.cpu)) { console.error('the sealed kernel runs are not on disk yet: node src/run.mjs --all'); process.exit(1); }
const srv = await serve(process.cwd()), b = await openChrome({ args: sw ? ['--use-webgpu-adapter=swiftshader'] : [] }), t0 = Date.now();
try {
  const page = await b.page(`${srv.url}/test/gpu-harness.html`);
  await page.eval('new Promise((r) => { const f = () => (window.__ready ? r(true) : setTimeout(f, 50)); f(); })', 120000);
  for (const f of rec.files) {
    let r;
    try { r = await page.eval(`window.__sealedRun(${f.seed}, ${JSON.stringify({ G: TANK.G, growMax: MODEL.GROW_MAX, healMax: MODEL.HEAL_MAX, cutPct: MODEL.CUT_PCT })}).then((x) => JSON.stringify(x))`, 3600000).then(JSON.parse); }
    catch (e) { r = null; console.log(`  seed ${f.seed}: this adapter did not finish: ${String(e.message).slice(0, 160)}`); }
    f[column] = r ? { genome: r.genome, before: r.before, healed: r.healed, cells: r.cells } : null;
    if (r) rec.adapters[column] = r.adapter + (sw ? ' (software)' : '');
    settle(rec); writeFileSync(FILE, JSON.stringify({ ...rec, when: new Date().toISOString() }, null, 1) + '\n');
    console.log(`  seed ${f.seed}: ${r ? `${r.cells} cells · ${same(f.cpu, f[column]) ? 'the same genome and the same body as the kernel' : 'NOT the kernel\'s body'}` : 'no result'} · ${Math.round((Date.now() - t0) / 1000)} s`);
  }
} finally { await b.close(); srv.close(); }
settle(rec);
console.log(`${column}: ${rec.files.filter((f) => same(f.cpu, f[column])).length} of ${rec.files.length} files identical to the kernel on ${rec.adapters[column]} · all three agree on ${rec.agree}`);
process.exit(rec.files.every((f) => same(f.cpu, f[column])) ? 0 : 1);
