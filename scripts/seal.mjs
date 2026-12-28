// seal.mjs — FREEZE EVERYTHING THAT CAN CHANGE A RESULT, BEFORE THE RESULT. (konomi-colony's seal, with this build's files.) SEAL.json lists the SHA-256 of the sealed run
// (src/run.mjs) and of every file it reaches through its imports — the kernels, the harness, the vendored code they call —
// and of PREREG.md (the predictions, the arms, the seeds, the bounds and the stopping rule). The list is read off the imports, so nothing that can change a number is left out. The sealed run refuses to
// start unless every one of those files still hashes to its line here, and records the seal's digest in every run file.
//   node scripts/seal.mjs            write SEAL.json from the files on disk (do this once, then commit it, then measure)
//   node scripts/seal.mjs --check    every sealed file hashes to its line
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { posix } from 'node:path';
import { createHash } from 'node:crypto';

const sha = (b) => createHash('sha256').update(b).digest('hex');
/** imports(file) → every file that file reaches through its relative imports, itself included: what can change what it computes. */
export function imports(file, seen = new Set()) {
  const f = file.replace(/\\/g, '/');
  if (seen.has(f) || !existsSync(f)) return seen;
  seen.add(f);
  for (const m of readFileSync(f, 'utf8').matchAll(/from\s+'(\.[^']+)'/g)) imports(posix.normalize(posix.join(posix.dirname(f), m[1])), seen);
  return seen;
}
// the sealed run is src/run.mjs: everything it reaches, except this file (which only reads the seal), and the predictions
// and the one file of data the run reads that is not code: the twelve known structures the chain mode is held to
export const SEALED_FILES = () => [...[...imports('src/run.mjs')].filter((f) => f !== 'scripts/seal.mjs').sort(), 'data/pdb/fast-folders.json', 'PREREG.md'];
/** sealDigest({ check }) → { ok, digest, why }: the digest of SEAL.json's file table; with check, only when every file on disk matches it. */
export function sealDigest(o) {
  if (!existsSync('SEAL.json')) return { ok: false, digest: null, why: 'there is no SEAL.json: seal before measuring' };
  const seal = JSON.parse(readFileSync('SEAL.json', 'utf8')), lines = Object.entries(seal.files).map(([f, h]) => `${f}:${h}`).join('\n'), digest = sha(lines);
  if (o && o.check) {
    const want = SEALED_FILES().sort(), have = Object.keys(seal.files).sort();
    if (JSON.stringify(want) !== JSON.stringify(have)) return { ok: false, digest, why: 'the seal does not list exactly the files that can change a result' };
    for (const [f, h] of Object.entries(seal.files)) if (!existsSync(f) || sha(readFileSync(f)) !== h) return { ok: false, digest, why: `${f} is not the file that was sealed` };
  }
  return { ok: true, digest, why: '' };
}
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/seal.mjs')) {
  if (process.argv.includes('--check')) { const d = sealDigest({ check: true }); console.log(d.ok ? `the seal holds: every sealed file hashes to its line (digest ${d.digest.slice(0, 16)})` : 'the seal is broken: ' + d.why); process.exit(d.ok ? 0 : 1); }
  const files = Object.fromEntries(SEALED_FILES().map((f) => [f, sha(readFileSync(f))]));
  writeFileSync('SEAL.json', JSON.stringify({ v: 'morpholab-seal/1', note: 'every file that can change a result, frozen before the sealed run; PREREG.md holds the predictions and is one of them', sealed: new Date().toISOString(), files }, null, 1) + '\n');
  console.log(`sealed ${Object.keys(files).length} files: digest ${sealDigest().digest.slice(0, 16)}`);
}
