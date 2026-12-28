// run.mjs — THE SEALED RUN. Eight arms, eight fresh seeds, and the rulings of kernel/verdict.mjs.
//   node src/run.mjs --all [--jobs 6]       every sealed run not yet on disk (data/runs/), in parallel, then the record
//   node src/run.mjs --one <kind> <seed>    one run → data/runs/<kind>-<seed>.json
//   node src/run.mjs --assemble             data/runs/*.json (+ data/adapters.json) → data/run.json, ruled
//   node src/run.mjs --dev [--jobs 6] [kinds] [trace]   the same runs on the DEV seeds → out/dev/ (never data/, never sealed)
// A sealed seed is refused unless SEAL.json verifies against the files on disk; the digest it ran under is recorded in
// every run file. This file decides nothing: the tank is kernel/, the numbers are kernel/measure.mjs and
// kernel/chamfer.mjs, the rulings are kernel/verdict.mjs.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { heal, twin, genomes, dish, chains, traced } from './assays.mjs';
import { judge, MEASURES, BANDS, PATTERNS, SPARED, MARGIN, WINS } from '../kernel/verdict.mjs';
import { stats } from '../kernel/measure.mjs';
import { ARMS, ARM_IDS, MODEL } from '../kernel/params.mjs';
import { sealDigest } from '../scripts/seal.mjs';

export const SEALED = Object.freeze({ seeds: [9101, 9102, 9103, 9104, 9105, 9106, 9107, 9108], genomeFiles: 512, structures: 'data/pdb/fast-folders.json', traceSeed: 9101 });
// the runs that are made once, not once a seed: [kind, the number written where a seed would be]
export const SINGLES = Object.freeze([['genomes', SEALED.genomeFiles], ['chain', 12], ['trace', SEALED.traceSeed]]);
export const DEV_SEEDS = Object.freeze([7001, 7002, 7003, 7004]);
// every kind of run: the eight arms, the two other channel counts, the twin, the dish and its control, the genome count
export const KINDS = Object.freeze([...ARM_IDS, 'channels63', 'channels255', 'twin', 'disc', 'discOff']);
export const STATS = Object.freeze(['heal', 'cutDist', 'form', 'grown', 'whole', 'growTicks', 'exactAtMaturity', 'regrownShare', 'healCells', 'healOrganisers', 'healWhole', 'drift', 'failUnder', 'failOver', 'regrown', 'starved', 'respawned', 'twinDistance', 'twinForm', 'divergence', 'divergenceSd', 'distinctShare']);

/** one(kind, seed) → the numbers of one run. */
export function one(kind, seed) {
  if (kind === 'twin') return twin(seed);
  if (kind === 'disc') return dish(seed, true);
  if (kind === 'discOff') return dish(seed, false);
  if (kind === 'genomes') return genomes(seed);
  if (kind === 'chain') return chains(JSON.parse(readFileSync(SEALED.structures, 'utf8')).set.slice(0, seed));
  if (kind === 'trace') return traced({ arm: 'law', seed });
  if (kind === 'channels63') return { ...heal({ arm: 'law', seed, stages: 6 }), arm: kind };
  if (kind === 'channels255') return { ...heal({ arm: 'law', seed, stages: 8 }), arm: kind };
  return heal({ arm: kind, seed });
}

/** assemble(runs, seeds, extra) → the record: every arm's numbers per seed, their mean and spread, and every ruling. */
export function assemble(runs, seeds, extra) {
  const table = {}, summary = {}, missing = [];
  for (const kind of KINDS) {
    table[kind] = {}; summary[kind] = {};
    const mine = seeds.map((s) => runs.find((r) => r.arm === kind && r.seed === s) || null);
    for (const [i, r] of mine.entries()) if (!r) missing.push(`${kind}-${seeds[i]}`);
    for (const st of STATS) { const v = mine.map((r) => (r && typeof r.numbers[st] === 'number' ? r.numbers[st] : NaN)); if (v.some((x) => !Number.isNaN(x))) { table[kind][st] = v; summary[kind][st] = stats(v); } }
  }
  const g = runs.find((r) => r.arm === 'genomes');
  table.genomes = g ? { distinctShare: [g.numbers.distinctShare] } : {}; if (!g) missing.push('genomes');
  table.adapters = extra && extra.adapters ? { adaptersAgree: extra.adapters.files.map((f) => (f.agree ? 1 : 0)) } : {};
  const chain = runs.find((r) => r.arm === 'chain') || null, trace = runs.find((r) => r.arm === 'trace') || null;
  if (!chain) missing.push('chain'); if (!trace) missing.push('trace');
  return { table, summary, missing, genomes: g ? g.numbers : null, chain: chain ? { numbers: chain.numbers, rows: chain.rows } : null, rulings: judge(table) };
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('src/run.mjs')) {
  const a = process.argv.slice(2), dev = a[0] === '--dev', dir = dev ? 'out/dev' : 'data/runs', file = (kind, seed) => `${dir}/${kind}-${seed}.json`;
  const sealedRun = (kind, seed) => SINGLES.some(([k, n]) => k === kind && n === seed) || (!SINGLES.some(([k]) => k === kind) && SEALED.seeds.includes(seed));
  const guard = (kind, seed) => { if (!sealedRun(kind, seed)) return 'dev'; const d = sealDigest({ check: true }); if (!d.ok) { console.error('refusing a sealed run: ' + d.why); process.exit(1); } return d.digest; };
  const say = (r) => { const n = r.numbers; return r.arm === 'chain' ? `${n.structures} structures · ladder ${n.ladder.toFixed(2)} A · blind ${n.blind.toFixed(2)} A · walk ${n.walk.toFixed(2)} A` : r.arm === 'trace' ? `traced: ${n.grown} cells grown, heal ${n.heal.toFixed(4)} BL` : n.heal !== undefined ? `heal ${n.heal.toFixed(4)} BL (cut ${n.cutDist.toFixed(4)}) · form ${n.form.toFixed(3)} · ${n.grown} cells grown${n.whole ? '' : ' NOT WHOLE'} · ${n.healCells} after the heal · regrew ${(100 * n.regrownShare).toFixed(0)} %` : n.twinDistance !== undefined ? `twin ${n.twinDistance.toFixed(4)} BL · form ${n.twinForm.toFixed(3)}` : n.divergence !== undefined ? `divergence ${n.divergence.toFixed(2)} ± ${n.divergenceSd.toFixed(2)} over ${n.held}` : `${n.distinct} genomes from ${n.files} files`; };
  if (a[0] === '--one' || a[0] === '--dev-one') {
    const kind = a[1], seed = +a[2], out = a[0] === '--dev-one' ? 'out/dev' : 'data/runs';
    if (![...KINDS, ...SINGLES.map(([k]) => k)].includes(kind) || !Number.isInteger(seed)) { console.error('usage: node src/run.mjs --one <kind> <seed>'); process.exit(2); }
    const seal = a[0] === '--dev-one' ? 'dev' : guard(kind, seed);
    if (a[0] === '--one' && seal === 'dev') { console.error(`refusing: ${kind} ${seed} is not a sealed run; use --dev`); process.exit(2); }
    const r = one(kind, seed);
    mkdirSync(out, { recursive: true });
    writeFileSync(`${out}/${kind}-${seed}.json`, JSON.stringify({ v: 'morpholab-run/1', seal, ...r }, null, 1) + '\n');
    console.log(`${kind.padEnd(11)} ${seed}: ${say(r)} · ${r.seconds} s`);
  } else if (a[0] === '--all' || dev) {
    const jobs = a.includes('--jobs') ? +a[a.indexOf('--jobs') + 1] : 4, seeds = dev ? DEV_SEEDS : SEALED.seeds, seal = dev ? 'dev' : guard(KINDS[0], seeds[0]);
    const kinds = dev && a.slice(1).some((x) => KINDS.includes(x)) ? a.slice(1).filter((x) => KINDS.includes(x)) : KINDS;
    const todo = []; for (const kind of kinds) for (const seed of seeds) if (dev || !existsSync(file(kind, seed))) todo.push([kind, seed]);
    if (!dev) for (const [kind, n] of SINGLES) if (!existsSync(file(kind, n))) todo.push([kind, n]);
    if (dev && a.includes('trace')) todo.push(['trace', DEV_SEEDS[0]]);
    console.log(`${todo.length} runs to do${dev ? ' on the DEV seeds' : ' under seal ' + String(seal).slice(0, 16)}, ${jobs} at a time`);
    let next = 0, fail = 0;
    const worker = () => new Promise((done) => { const go = () => { if (next >= todo.length) return done(); const [kind, seed] = todo[next++]; const p = spawn(process.execPath, ['src/run.mjs', dev ? '--dev-one' : '--one', kind, String(seed)], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', (d) => process.stdout.write(d)); p.on('exit', (code) => { if (code !== 0) fail++; go(); }); }; go(); });
    await Promise.all(Array.from({ length: jobs }, worker));
    if (fail) { console.error(`${fail} run(s) failed`); process.exit(1); }
  }
  if (a[0] === '--assemble' || a[0] === '--all' || dev) {
    const runs = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))) : [];
    const seeds = dev ? DEV_SEEDS : SEALED.seeds, mine = runs.filter((r) => seeds.includes(r.seed) || SINGLES.some(([k]) => k === r.arm)), seals = [...new Set(mine.map((r) => r.seal))];
    const adapters = !dev && existsSync('data/adapters.json') ? JSON.parse(readFileSync('data/adapters.json', 'utf8')) : null;
    const rec = assemble(mine, seeds, { adapters });
    const out = { v: 'morpholab-record/1', seal: seals.length === 1 ? seals[0] : null, seals, runs: mine.length, expected: KINDS.length * seeds.length + SINGLES.length, seeds, config: (mine.find((r) => r.arm === 'law') || {}).config || null, model: { ...MODEL }, arms: ARMS, margin: MARGIN, wins: WINS, spared: SPARED, plan: { measures: MEASURES, bands: BANDS, patterns: PATTERNS }, ...rec, seconds: mine.reduce((s, r) => s + (r.seconds || 0), 0) };
    writeFileSync(dev ? 'out/dev/record.json' : 'data/run.json', JSON.stringify(out, null, 1) + '\n');
    console.log(`\n${mine.length}/${out.expected} runs · seal ${String(out.seal).slice(0, 16)}${rec.missing.length ? ' · MISSING ' + rec.missing.length : ''}`);
    const mean = (k, s) => (rec.summary[k] && rec.summary[k][s] ? rec.summary[k][s].mean : NaN);
    for (const k of KINDS.filter((k) => rec.summary[k] && rec.summary[k].heal)) console.log(`  ${k.padEnd(12)} heal ${mean(k, 'heal').toFixed(4)} ± ${rec.summary[k].heal.sd.toFixed(4)} · cut ${mean(k, 'cutDist').toFixed(4)} · form ${mean(k, 'form').toFixed(3)} · grown ${mean(k, 'grown').toFixed(0)} · after ${mean(k, 'healCells').toFixed(0)} · regrew ${(100 * mean(k, 'regrownShare')).toFixed(0)} % · whole ${mean(k, 'whole').toFixed(2)}`);
    for (const m of rec.rulings.measures) console.log(`  ${String(m.n).padStart(2)} ${m.ruling.padEnd(9)} (predicted ${m.predicted.padEnd(8)}) ${m.id.padEnd(26)} ` + m.comparisons.map((c) => `vs ${c.control}: x${Number.isFinite(c.ratio) ? c.ratio.toFixed(2) : c.ratio}, ${Math.round(c.wins * c.n)}/${c.n} seeds`).join(' · '));
    for (const b of rec.rulings.bands) console.log(`  ${String(b.n).padStart(2)} ${b.ruling.padEnd(9)} (predicted ${b.predicted.padEnd(8)}) ${b.id.padEnd(26)} ${Number(b.value).toPrecision(4)} against ${b.lo}..${b.hi} (${b.count} values)`);
    for (const p of rec.rulings.patterns) console.log(`  ${String(p.n).padStart(2)} ${p.ruling.padEnd(9)} (predicted ${p.predicted.padEnd(8)}) ${p.id.padEnd(26)} broke ${p.breaks}: ${p.broke.beats} (x${Number(p.broke.ratio).toFixed(2)}, ${Math.round(p.broke.wins * p.broke.n)}/${p.broke.n}) · spared ${p.spares}: ${p.spared}`);
  }
}
