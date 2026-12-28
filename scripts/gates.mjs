// gates.mjs — run the witness mutation gate on every kernel and record the result in data/gates.json. (konomi-colony's
// gate script, with this build's kernels.)
//   node scripts/gates.mjs [--only a,b] [--jobs N]   run the gate (witness v0.7 is vendored: vendor/witness/witness.mjs).
//                                              Each kernel's result is printed and written to out/gates/ the moment it
//                                              is known, and data/gates.json is rewritten at the end.
//   node scripts/gates.mjs --record            (CI) the committed record lists exactly the gated files, each CLEAN,
//                                              made on those files' and their tests' current bytes
//   node scripts/gates.mjs --list              (CI) the gated files, as JSON, for the mutation matrix
//   node scripts/gates.mjs --check --only f    (CI) gate one kernel on this runner: CLEAN, with the counts as committed
// Nothing is baselined and nothing is exempted by default: there is no witness.baseline.json in this repository. Where a
// mutant could not be killed because it changed nothing, the kernel was rewritten until no such mutant exists.
import { spawnSync, spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { readFileSync, writeFileSync, existsSync, readdirSync, cpSync, rmSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

// each kernel is gated against its own test file
// a file of numbers has nothing in it for the gate to flip: it is held another way (see NOT_GATED)
export const NUMBERS_ONLY = ['params.mjs'];
export const GATED = readdirSync('kernel').filter((f) => f.endsWith('.mjs') && !NUMBERS_ONLY.includes(f)).sort().map((f) => [`kernel/${f}`, [`test/${f.replace('.mjs', '.test.mjs')}`]]);
export const NOT_GATED = {
  'kernel/params.mjs': 'the model numbers and the eight arms, and no logic at all: witness finds no operator in the file to flip, and says so rather than call it clean. Every number in it is pinned by test/params.test.mjs, and each one is exercised by the gate of the kernel that reads it: a changed number changes a pinned body.',
  'src/assays.mjs, src/run.mjs': 'the harness that builds a tank, calls the gated kernels tick by tick and hands what happened to kernel/measure.mjs and kernel/chamfer.mjs. It decides nothing a kernel does not. Gated by reproduction: test/identity.test.mjs re-runs it from a seed and the numbers come back exactly.',
  'page/**, index.html': 'the I/O shell: canvas, WebGPU, WebGL, pointer, files, downloads. It holds no rule of the tank. On start it runs the GPU field step and the gated kernel side by side on the same body and refuses the GPU if one number differs; test/page.test.mjs and scripts/walk.mjs drive the built page in Chrome.',
  'page/field-gpu.js': 'kernel/field.mjs restated in WGSL for the GPU. Held to the gated kernel value for value by scripts/gpu-parity.mjs (data/gpu-parity.json), and put through its own mutation gate by scripts/wgsl-gate.mjs (the method is live-weights\', by way of konomi-colony; data/wgsl-gate.json), on this machine\'s GPU and on Chrome\'s software adapter.',
  'scripts/**': 'build, seal, gate and science scripts: they produce files, they are not shipped, and each has a --check that CI runs.',
  'vendor/**': 'other estate organs, byte for byte, each pinned by SHA-256 in its SOURCE.json and gated in its own repository; test/vendor.test.mjs fails on any drift.',
  'genome/**': "the estate genome's hook template, byte for byte; gated in estate-genome.",
};
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
const args = process.argv.slice(2), only = args.includes('--only') ? String(args[args.indexOf('--only') + 1]).split(',').map((f) => (f.startsWith('kernel/') ? f : `kernel/${f.replace(/\.mjs$/, '')}.mjs`)) : null;
const WITNESS = ['vendor/witness/witness.mjs', 'mutate'], LIMITS = ['--cap', '100000', '--timeout', String(process.env.ML_GATE_TIMEOUT || 300000)];   // witness refuses a bound under twice the suite's own run; only a mutant that hangs reaches it
// the record of one kernel's gate: what witness said, on which bytes of the kernel and of its tests
function rowOf(file, tests, out, t0) {
  let j = null;
  try { j = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)); } catch { j = null; }
  const base = { sha256: sha(file), tests: Object.fromEntries(tests.map((t) => [t, existsSync(t) ? sha(t) : null])), seconds: Math.round((Date.now() - t0) / 1000) };
  if (!j) return { row: { total: 0, killed: 0, ignored: 0, clean: false, ...base }, survived: [{ why: 'witness gave no result: ' + out.slice(-300) }] };
  if (!(j.total > 0)) return { row: { total: 0, killed: 0, ignored: 0, clean: false, ...base }, survived: [{ why: 'witness did not gate it: ' + String(j.reason || 'no mutants') }] };
  return { row: { total: j.total, killed: j.killed, ignored: (j.ignored || []).length, clean: j.clean === true, ...base }, survived: j.survived || [] };
}
const fresh = (f, r) => existsSync(f) && r.sha256 === sha(f) && Object.entries(r.tests || {}).every(([t, h]) => existsSync(t) && sha(t) === h);

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/gates.mjs')) {
  const committed = existsSync('data/gates.json') ? JSON.parse(readFileSync('data/gates.json', 'utf8')) : { files: {} };
  if (args.includes('--list')) { console.log(JSON.stringify(GATED.map(([f]) => f))); process.exit(0); }
  if (args.includes('--record')) {
    const rows = Object.entries(committed.files || {});
    const same = JSON.stringify(rows.map(([f]) => f).sort()) === JSON.stringify(GATED.map(([f]) => f).sort());
    const stale = rows.filter(([f, r]) => !fresh(f, r)).map(([f]) => f);
    const ok = same && stale.length === 0 && committed.clean === true && rows.every(([, r]) => r.clean === true && r.total > 0 && r.killed === r.total && r.ignored === 0) && committed.total === rows.reduce((a, [, r]) => a + r.total, 0);
    console.log(ok ? `the gate record lists all ${rows.length} kernels, each CLEAN on its current bytes: ${committed.killed}/${committed.total} mutants killed, none baselined` : `the gate record is incomplete, not clean, or was made on other bytes${stale.length ? ': ' + stale.join(', ') : ''}`);
    process.exit(ok ? 0 : 1);
  }
  const todo = GATED.filter(([file]) => !only || only.includes(file));
  if (only && todo.length !== only.length) { console.log(`not a gated kernel: ${only.filter((f) => !GATED.some(([g]) => g === f)).join(', ')}`); process.exit(2); }
  if (args.includes('--check')) {
    // one kernel, on this machine, against the committed record: CLEAN, and the same counts
    let bad = 0;
    for (const [file, tests] of todo) {
      const t0 = Date.now(), r = spawnSync(process.execPath, [...WITNESS, file, ...LIMITS, '--test', 'node', '--test', ...tests], { encoding: 'utf8', maxBuffer: 64 << 20 });
      const { row, survived } = rowOf(file, tests, r.stdout || '', t0), was = (committed.files || {})[file];
      const ok = row.clean && row.total > 0 && row.killed === row.total && row.ignored === 0 && was !== undefined && was.total === row.total && was.killed === row.killed && fresh(file, was);
      console.log(`${ok ? 'CLEAN    ' : 'NOT CLEAN'} ${row.killed}/${row.total} ${file}  (${row.seconds} s)${was ? `  committed: ${was.killed}/${was.total}` : '  no committed record'}`);
      for (const m of survived) console.log('   survivor: ' + JSON.stringify(m).slice(0, 260));
      if (!ok) bad++;
    }
    process.exit(bad ? 1 : 0);
  }
  // witness mutates a kernel where it lies, and one kernel's tests import the others: so each of the N jobs runs in a
  // copy of the repository of its own. The record is made on the same bytes. Every result is printed and written to
  // out/gates/ as soon as it is known, so a run that is stopped has lost nothing it finished.
  const jobs = args.includes('--jobs') ? Math.max(1, +args[args.indexOf('--jobs') + 1] || 1) : 1, results = new Map();
  mkdirSync('out/gates', { recursive: true });
  const report = (file, tests, out, t0) => {
    const { row, survived } = rowOf(file, tests, out, t0);
    results.set(file, row);
    writeFileSync(`out/gates/${basename(file, '.mjs')}.json`, JSON.stringify({ file, ...row, survived }, null, 1) + '\n');
    console.log(`${row.clean ? 'CLEAN    ' : 'NOT CLEAN'} ${String(row.killed).padStart(3)}/${String(row.total).padEnd(3)} ${file}  (${row.seconds} s)`);
    for (const m of survived) console.log('   survivor: ' + JSON.stringify(m).slice(0, 260));
  };
  const skip = new Set(['.git', 'out', 'node_modules', 'docs', 'fonts', 'runs']);
  const dirs = Array.from({ length: Math.min(jobs, todo.length) }, (_, k) => { const d = join(tmpdir(), `morpholab-gate-${process.pid}-${k}`); cpSync('.', d, { recursive: true, filter: (src) => !skip.has(basename(src)) && !src.endsWith('.log') }); return d; });
  let next = 0;
  await Promise.all(dirs.map((dir) => new Promise((ok) => {
    const go = () => {
      if (next >= todo.length) return ok();
      const [file, tests] = todo[next++], t0 = Date.now(); let out = '';
      const p = spawn(process.execPath, [...WITNESS, file, ...LIMITS, '--test', 'node', '--test', ...tests], { cwd: dir, stdio: ['ignore', 'pipe', 'ignore'] });
      p.stdout.on('data', (d) => { out += d; });
      p.on('close', () => { report(file, tests, out, t0); go(); });
    };
    go();
  })));
  // a copy that cannot be removed yet (a test process still letting go of a file) is left for the system to clear
  for (const d of dirs) { try { rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); } catch (e) { console.log(`(left behind: ${d}: ${e.code || e.message})`); } }
  // the record: what this run gated, and whatever the record already held that is still on its bytes
  const files = {};
  for (const [file] of GATED) { const r = results.get(file) || (committed.files || {})[file]; if (r && (results.has(file) || fresh(file, r))) files[file] = r; }
  const rows = Object.values(files), total = rows.reduce((a, f) => a + f.total, 0), killed = rows.reduce((a, f) => a + f.killed, 0), bad = rows.filter((f) => !f.clean).length;
  writeFileSync('data/gates.json', JSON.stringify({ v: 'morpholab-gates/1', witness: 'v0.7 (vendor/witness)', total, killed, baselined: 0, clean: rows.length === GATED.length && bad === 0, files, notGated: NOT_GATED }, null, 1) + '\n');
  console.log(`${killed}/${total} mutants killed across ${rows.length} of ${GATED.length} kernels, none baselined${rows.length === GATED.length ? '' : `; not in the record: ${GATED.filter(([f]) => !files[f]).map(([f]) => f).join(', ')}`}`);
  process.exit(bad || rows.length !== GATED.length ? 1 : 0);
}
