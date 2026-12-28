// make-seed.mjs — the two cases the estate genome's birth check judges this build by (seed.json): a real receipt of a
// small run, which must be verified, and the same receipt naming another body, which must not. Both are made here from
// the kernels, never typed: run it again after any change to a kernel.
//   node scripts/make-seed.mjs            rewrite the cases in seed.json
//   node scripts/make-seed.mjs --check    (CI) the cases in seed.json are what the kernels make today
import { readFileSync, writeFileSync } from 'node:fs';
import { start, step, cutWith } from '../kernel/engine.mjs';
import { genomeOf, write } from '../kernel/genome.mjs';
import { bytesOf, BUILT_IN } from '../kernel/seed.mjs';
import { receipt, bodyDigest } from '../kernel/receipt.mjs';

const TANK = { G: 12, channels: 127, rungs: 2, r1sq: 4 }, TICKS = 45, CUTS = [{ tick: 30, kind: 'ball', x: 6, y: 6, z: 6, r2: 2 }];
export function cases() {
  const sig = genomeOf(bytesOf(BUILT_IN)), b = start({ arm: 'law', genome: sig, G: TANK.G, rungs: TANK.rungs, r1sq: TANK.r1sq });
  for (let t = 0; t <= TICKS; t++) { for (const c of CUTS) if (c.tick === t) cutWith(b, c); if (t < TICKS) step(b); }
  const run = { genome: write(sig), arm: 'law', ...TANK, adapter: 'CPU kernel', ticks: TICKS, cuts: CUTS, numbers: { cells: b.cells } };
  return { good: receipt({ ...run, body: bodyDigest(b) }), bad: receipt({ ...run, body: 'f'.repeat(64) }) };
}
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/make-seed.mjs')) {
  const seed = JSON.parse(readFileSync('seed.json', 'utf8')), c = cases();
  if (process.argv.includes('--check')) { const ok = JSON.stringify(seed.judge.cases) === JSON.stringify(c) && JSON.stringify(seed.boundary.inLane) === JSON.stringify(c.good); console.log(ok ? 'seed.json holds the receipts the kernels make today' : 'seed.json holds receipts of other kernels: run node scripts/make-seed.mjs'); process.exit(ok ? 0 : 1); }
  seed.judge.cases = c; seed.boundary.inLane = c.good;
  writeFileSync('seed.json', JSON.stringify(seed, null, 2) + '\n');
  console.log(`seed.json: a receipt of ${c.good.numbers.cells} cells after ${TICKS} ticks, and the same naming another body`);
}
