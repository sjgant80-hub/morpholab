// wgsl-gate.mjs — THE MUTATION GATE OVER THE GRAPHICS CARD'S FIELD STEP (page/field-gpu.js: the WGSL it writes and the
// host code that drives it). The method and the operators are live-weights' (vendor/live-weights/deep-gate.mjs and
// wgsl-gate.mjs), as konomi-colony used them: every mutant of the file is run, in headless Chrome, through the battery of
// test/gpu-harness.html and held to the gated CPU kernel. The numbers are whole, so there is no tolerance: a mutant
// that changes one number in one scene is caught. A mutant no adapter catches SURVIVES; it is listed by line in the
// record, with its written reason when it changes nothing (wgsl-gate.baseline.json), and as a plain survivor when it
// has none.
//   node scripts/wgsl-gate.mjs [--swiftshader] [--pages N]   run every mutant not yet caught on this file's bytes, on
//                                                            the machine's graphics adapter or on the software one
//   node scripts/wgsl-gate.mjs --settle                      apply the written reasons to the record already made
//   node scripts/wgsl-gate.mjs --check                       (CI) the record was made on these bytes and nothing is unexplained
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { OPS } from '../vendor/live-weights/deep-gate.mjs';
import { openChrome, serve } from './chrome.mjs';

export const FILE = 'page/field-gpu.js', RECORD = 'data/wgsl-gate.json', REASONS = 'wgsl-gate.baseline.json';
// what a whole-number shader can get wrong that the arithmetic operators do not cover: a shift the wrong way, an and
// for an or, a signed number for an unsigned one's test
export const WGSL_OPS = [[' >> ', ' << '], [' & ', ' | '], [' == ', ' != '], [' != ', ' == '], ['u32(', 'i32('], [' % ', ' / ']];
const sha = (b) => createHash('sha256').update(b).digest('hex');
const codeSpans = (src) => { const spans = []; let at = 0; for (const line of src.split('\n')) { const t = line.trimStart(); const c = t.startsWith('//') ? line.length - t.length : (line.indexOf(' // ') >= 0 ? line.indexOf(' // ') : line.length); spans.push([at, at + c]); at += line.length + 1; } return spans; };
/** mutantsOf(src) → every mutant of the file: { line, col, mutation, source }. A mutant never lands in a comment. */
export function mutantsOf(src) {
  const spans = codeSpans(src), inCode = (i) => spans.some(([a, b]) => i >= a && i < b), out = [], seen = new Set();
  for (const [from, to] of [...OPS, ...WGSL_OPS]) { let i = src.indexOf(from); while (i !== -1) { const k = `${i}:${from}:${to}`; if (inCode(i) && !seen.has(k)) { seen.add(k); out.push({ line: src.slice(0, i).split('\n').length, col: i - src.lastIndexOf('\n', i), mutation: `${from.trim()} → ${to.trim()}`, source: src.slice(0, i) + to + src.slice(i + from.length) }); } i = src.indexOf(from, i + from.length); } }
  return out;
}
const key = (x) => `${x.line}:${x.col}:${x.mutation}`;
/** settle(record, reasons) → the record with every uncaught mutant sorted: equivalent (a written reason of at least 40
 *  characters says why it can change no number) or survived (no reason). */
export function settle(rec, reasons) {
  const why = (x) => (reasons.find((y) => key(y) === key(x) && typeof y.reason === 'string' && y.reason.length >= 40) || {}).reason;
  const left = rec.results.filter((x) => x && !x.killed), eq = left.filter(why).map((x) => ({ ...x, reason: why(x) })), sv = left.filter((x) => !why(x));
  return Object.assign(rec, { run: rec.results.filter(Boolean).length, killed: rec.results.filter((x) => x && x.killed).length, equivalent: eq.length, equivalents: eq, survived: sv.length, survivors: sv, clean: rec.results.every(Boolean) && sv.length === 0 });
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/wgsl-gate.mjs')) {
  const a = process.argv.slice(2), src = readFileSync(FILE, 'utf8').split('\r\n').join('\n'), ms = mutantsOf(src);
  const reasons = existsSync(REASONS) ? JSON.parse(readFileSync(REASONS, 'utf8')) : [];
  const old = existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, 'utf8')) : null;
  const rec = old && old.sha256 === sha(src) && old.total === ms.length ? old : { v: 'morpholab-wgsl-gate/1', file: FILE, sha256: sha(src), total: ms.length, results: new Array(ms.length).fill(null), passes: [] };
  if (a.includes('--check')) {
    const ok = !!old && old.sha256 === sha(src) && old.total === ms.length && old.total > 0 && old.results.every(Boolean) && old.killed + old.equivalent + old.survived === old.total && old.survived === 0;
    console.log(ok ? `the shader gate's record was made on ${FILE}'s bytes: ${old.killed} of ${old.total} mutants caught, ${old.equivalent} change no number (reason written for each), none unexplained` : `the shader gate's record is missing, unfinished, unexplained or was made on other bytes of ${FILE}`);
    process.exit(ok ? 0 : 1);
  }
  if (a.includes('--settle')) { settle(rec, reasons); writeFileSync(RECORD, JSON.stringify(rec, null, 1) + '\n'); console.log(`${rec.clean ? 'CLEAN' : 'NOT CLEAN'} ${rec.killed}/${rec.total} caught · ${rec.equivalent} change no number · ${rec.survived} unexplained`); for (const x of rec.survivors) console.log(`  survivor line ${x.line} col ${x.col}: ${x.mutation}`); process.exit(rec.survived ? 1 : 0); }
  const sw = a.includes('--swiftshader'), J = +(a.includes('--pages') ? a[a.indexOf('--pages') + 1] : 3), t0 = Date.now(), args = sw ? ['--use-webgpu-adapter=swiftshader'] : [];
  const todo = ms.map((_, i) => i).filter((i) => !(rec.results[i] && rec.results[i].killed));
  const srv = await serve(process.cwd()), ready = 'new Promise((r) => { const f = () => (window.__ready ? r(true) : setTimeout(f, 50)); f(); })';
  const save = () => { settle(rec, reasons); writeFileSync(RECORD, JSON.stringify(rec, null, 1) + '\n'); };
  let b = await openChrome({ args }), pages = [];
  const fresh = async () => { pages = []; for (let j = 0; j < J; j++) { const p = await b.page(`${srv.url}/test/gpu-harness.html`); await p.eval(ready, 120000); pages.push(p); } };
  await fresh();
  const base = await pages[0].eval(`window.__battery(${JSON.stringify(src)})`, 1800000);
  if (!base.ok) { console.log('the battery fails on the unmutated file:', base.fails); await b.close(); srv.close(); process.exit(1); }
  const adapter = base.adapter + (sw ? ' (software)' : '');
  console.log(`${adapter}: ${base.checks} values equal on the file as it is; ${todo.length} of ${ms.length} mutants to run, ${J} pages`);
  const infra = (r) => !r.ok && /no WebGPU adapter|lost|timeout|Target closed|closed|WebSocket|not open/.test(String(r.fails[0]));
  const rule = (i, r, how) => { const m = ms[i]; rec.results[i] = { line: m.line, col: m.col, mutation: m.mutation, killed: !r.ok, on: adapter, by: r.ok ? null : String(r.fails[0]).slice(0, 150), ...how }; if (r.ok) console.log(`  not noticed, line ${m.line} col ${m.col}: ${m.mutation}`); };
  let next = 0, restarting = null; const suspects = [];
  const one = async (j) => {
    while (next < todo.length) {
      const i = todo[next++];
      if (restarting) await restarting;
      let r; try { r = await pages[j].eval(`window.__battery(${JSON.stringify(ms[i].source)}, { first: true })`, 240000); } catch (e) { r = { ok: false, fails: [String(e.message)] }; }
      // a mutant that brings the adapter down takes its neighbours with it: none is ruled here, each is run again alone
      if (infra(r)) { suspects.push(i); restarting ??= (async () => { try { await b.close(); } catch {} b = await openChrome({ args }); await fresh(); restarting = null; })(); await restarting; }
      else rule(i, r, {});
      if (next % 25 === 0) { save(); console.log(`  ${next}/${todo.length} · ${suspects.length} set aside · ${Math.round((Date.now() - t0) / 1000)} s`); }
    }
  };
  await Promise.all(pages.map((_, j) => one(j)));
  try { await b.close(); } catch {}
  for (const i of [...new Set(suspects)]) {
    let alone = null, r;
    try { alone = await openChrome({ args }); const p = await alone.page(`${srv.url}/test/gpu-harness.html`); await p.eval(ready, 120000); r = await p.eval(`window.__battery(${JSON.stringify(ms[i].source)}, { first: true })`, 400000); } catch (e) { r = { ok: false, fails: [String(e.message)] }; }
    if (infra(r)) r = { ok: false, fails: ['alone on a browser of its own it brings the adapter down: ' + String(r.fails[0]).slice(0, 80)] };
    rule(i, r, { alone: true });
    try { if (alone) await alone.close(); } catch {}
  }
  rec.passes.push({ adapter, when: new Date().toISOString(), checks: base.checks, ran: todo.length, seconds: Math.round((Date.now() - t0) / 1000) });
  save(); srv.close();
  console.log(`${rec.clean ? 'CLEAN' : 'NOT CLEAN'} ${rec.killed}/${rec.total} caught · ${rec.equivalent} change no number · ${rec.survived} unexplained · ${adapter} · ${Math.round((Date.now() - t0) / 1000)} s`);
  process.exit(rec.survived ? 1 : 0);
}
