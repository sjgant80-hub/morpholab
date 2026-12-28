// gpu-parity.mjs — THE GRAPHICS CARD'S FIELD STEP AGAINST THE GATED KERNEL, in headless Chrome. Every scene of
// test/gpu-harness.html is run tick by tick on the kernel and with the field's substeps on the card, from the identical
// body, and every number of every living cell is compared: each channel, the voltage, the inhibitor, the loudness.
// They are whole numbers and must be EQUAL. Then five model numbers are changed on the card's side only, one at a
// time: the battery must notice each. (The method is konomi-colony's scripts/gpu-parity.mjs.)
//   node scripts/gpu-parity.mjs                 the machine's graphics adapter → data/gpu-parity.json
//   node scripts/gpu-parity.mjs --swiftshader   the software adapter → data/gpu-parity-software.json
//   node scripts/gpu-parity.mjs --check         (CI) both records pass and were made on page/field-gpu.js's current bytes
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { openChrome, serve } from './chrome.mjs';
import { MODEL } from '../kernel/params.mjs';

const FILE = 'page/field-gpu.js', KERNEL = 'kernel/field.mjs', sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
// one number each of the signal's spread, its leak, the voltage's spread, its pull to rest, and the inhibitor's scale
export const WRONG = [['DIFF', MODEL.DIFF + 1], ['LEAK', MODEL.LEAK - 1], ['VDIFF', MODEL.VDIFF + 1], ['VLEAK', MODEL.VLEAK + 1], ['ESH', MODEL.ESH + 1]];
const RECORDS = { hardware: 'data/gpu-parity.json', software: 'data/gpu-parity-software.json' };
const good = (r) => !!r && r.ok === true && r.sha256 === sha(FILE) && r.kernel === sha(KERNEL) && r.checks > 100000 && r.worst === 0 && r.negatives.caught === r.negatives.total && r.negatives.total === WRONG.length;
if (process.argv.includes('--check')) {
  let bad = 0;
  for (const [kind, file] of Object.entries(RECORDS)) {
    const r = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null, ok = good(r);
    console.log(ok ? `the ${kind} adapter's record passes on these bytes: ${r.scenes} scenes, ${r.checks} values equal, ${r.negatives.caught}/${r.negatives.total} wrong numbers noticed, on ${r.adapter}` : `the ${kind} adapter's record (${file}) is missing, failing, or was made on other bytes of ${FILE} or ${KERNEL}`);
    if (!ok) bad++;
  }
  process.exit(bad ? 1 : 0);
}
const sw = process.argv.includes('--swiftshader');
const srv = await serve(process.cwd()), b = await openChrome({ args: sw ? ['--use-webgpu-adapter=swiftshader'] : [] });
try {
  const page = await b.page(`${srv.url}/test/gpu-harness.html`);
  await page.eval('new Promise((r) => { const f = () => (window.__ready ? r(true) : setTimeout(f, 50)); f(); })', 120000);
  const t0 = Date.now();
  const r = await page.eval('window.__parity().catch((e) => ({ ok: false, checks: 0, worst: -1, fails: [String(e && e.stack || e)], adapter: "none", scenes: [] }))', 3000000);
  const negatives = [];
  if (r.ok) for (const [key, value] of WRONG) { const n = await page.eval(`window.__wrong(${JSON.stringify(key)}, ${value})`, 600000); negatives.push({ number: key, is: MODEL[key], setTo: value, noticed: !n.ok, by: n.ok ? null : String(n.fails[0]).slice(0, 160) }); }
  const rec = { v: 'morpholab-gpu-parity/1', when: new Date().toISOString(), file: FILE, sha256: sha(FILE), kernel: sha(KERNEL), adapter: r.adapter + (sw ? ' (software)' : ''), software: sw, ok: r.ok === true, scenes: (r.scenes || []).length, checks: r.checks, worst: r.worst, fails: r.fails || [], each: r.scenes || [], negatives: { total: negatives.length, caught: negatives.filter((n) => n.noticed).length, list: negatives }, seconds: Math.round((Date.now() - t0) / 1000) };
  writeFileSync(sw ? RECORDS.software : RECORDS.hardware, JSON.stringify(rec, null, 1) + '\n');
  console.log(`${rec.ok ? 'PASS' : 'FAIL'} ${rec.scenes} scenes · ${rec.checks} values · worst gap ${rec.worst} · ${rec.negatives.caught}/${rec.negatives.total} wrong numbers noticed · ${rec.adapter} · ${rec.seconds} s`);
  for (const f of rec.fails) console.log('  ' + f);
  for (const n of negatives) if (!n.noticed) console.log(`  NOT NOTICED: ${n.number} set to ${n.setTo}`);
  for (const l of page.log.filter((x) => x.kind === 'exception' || x.kind === 'error').slice(0, 6)) console.log('  page: ' + l.text.slice(0, 300));
  process.exitCode = rec.ok && rec.negatives.caught === rec.negatives.total ? 0 : 1;
} finally { await b.close(); srv.close(); }
