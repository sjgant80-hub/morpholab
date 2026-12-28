// vendor.mjs — pull the estate organs this build stands on. Nothing here is re-written: each source file is copied byte
// for byte from the COMMITTED head of its repository (git show, never a working tree), its SHA-256 and commit are written
// to SOURCE.json beside it, and where a build needs only part of a file the part is CUT OUT of the pinned bytes by name
// (never retyped) into a *-core.mjs next to it. test/vendor.test.mjs re-derives every core from the pinned bytes and
// fails on any drift. The method, and extract() itself, are konomi-colony's scripts/vendor.mjs.
//   node scripts/vendor.mjs            copy from the repositories on this machine and regenerate the cores
//   node scripts/vendor.mjs --check    no copy: the pinned files hash to SOURCE.json and every core is its own extraction
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const ORGANS = [
  { organ: 'witness', why: 'the mutation gate every kernel here is held to', files: [['witness.mjs', 'witness.mjs'], ['runner.mjs', 'runner.mjs']] },
  { organ: 'foldsig', why: 'the generative-recipe format the exported genome IS: canonical form, round trip, content hash, the closing witness, non-masking compose', files: [['foldsig.mjs', 'foldsig.mjs']] },
  { organ: 'fold-coords', why: 'the one cosine metric two forms are compared with: is the healed body the same form as the body that was cut', files: [['fold.mjs', 'fold.mjs']] },
  { organ: 'the-seed', why: 'the axiom floor: exact whole-number arithmetic with no rounding, which every rung of every body is reduced to', files: [['src/floor.mjs', 'floor.mjs']] },
  { organ: 'mind-law-predicts', as: 'gep', why: 'the mind-law measures file that carries the estate constant 0.6180339887498949: taken from here, never retyped. The file was mutation-gated 23 of 23 in the build it was written in, on 2026-12-27, and is published byte for byte in this repository', files: [['vendor/gep/gep-law.mjs', 'gep-law.mjs']] },
  { organ: 'world-engine', why: 'the counter-hash dice: one draw per (key, tick, site, stream), identical wherever it is computed', files: [['src/planner.mjs', 'planner.mjs']], cores: [{ from: 'planner.mjs', to: 'dice-core.mjs', names: ['pcg', 'hashU'] }] },
  { organ: 'konomi-colony', why: 'the colony dice doors (uni, tri) over that hash, and the sealed ruling rules: versus, rule, band, dissociation, with their margin and their share of seeds', files: [['kernel/dice.mjs', 'dice.mjs'], ['kernel/verdict.mjs', 'verdict.mjs']], cores: [{ from: 'dice.mjs', to: 'dice-core.mjs', names: ['int', 'uni', 'tri'], exports: ['uni', 'tri'], prelude: "import { hashU } from '../world-engine/dice-core.mjs';" }, { from: 'verdict.mjs', to: 'verdict-core.mjs', names: ['num', 'list', 'MARGIN', 'versus', 'rule', 'band', 'dissociation'], exports: ['MARGIN', 'WINS', 'versus', 'rule', 'band', 'dissociation'] }] },
  { organ: 'live-weights', why: 'the WebGPU plumbing: the headless-Chrome driver its shader gate runs on, and the gate\'s own mutant generator', files: [['test/browser.mjs', 'browser.mjs'], ['scripts/wgsl-gate.mjs', 'wgsl-gate.mjs'], ['scripts/deep-gate.mjs', 'deep-gate.mjs']] },
  { organ: 'konomi-mesh', why: 'the device ladder: the rungs a build was already measured on, so the phone path here is that path', files: [['src/ladder.mjs', 'ladder.mjs']], cores: [{ to: 'rungs-core.mjs', from: 'ladder.mjs', names: ['RUNGS', 'ORDER'] }] },
];
// where each repository is checked out on the building machine; ESTATE_HOME moves the default
const HOME = process.env.ESTATE_HOME || '..';
const AT = { foldsig: process.env.FOLDSIG_HOME || join(HOME, 'Downloads/foldsig'), 'fold-coords': process.env.FOLDCOORDS_HOME || join(HOME, 'Downloads/fold-coords') };
const repoOf = (organ) => AT[organ] || join(HOME, organ);
const sha = (b) => createHash('sha256').update(b).digest('hex');
const git = (cwd, args) => execFileSync('git', args, { cwd, maxBuffer: 64 << 20 });

/** extract(src, name) → the declaration of `name` cut out of src: a function (brace-matched) or a one-line const. '' when absent. */
export function extract(src, name) {
  const s = typeof src === 'string' ? src : '';
  const fn = new RegExp(`(^|\\n)(?:export )?function ${name}\\(`).exec(s);
  if (fn) {
    const start = fn.index + fn[1].length, open = s.indexOf('{', start);
    let depth = 0;
    for (let i = open; i < s.length; i++) {
      if (s[i] === '{') depth++;
      else if (s[i] === '}') { depth--; if (depth === 0) return s.slice(start, i + 1).replace(/^export /, ''); }
    }
    return '';
  }
  const c = new RegExp(`(^|\\n)(?:export )?const ${name} = [^\\n]*`).exec(s);
  if (!c) return '';
  const start = c.index + c[1].length; let end = c.index + c[0].length, depth = 0;
  // a table written over several lines: carry on to the bracket that closes the one its first line opened
  for (let i = start; i < end; i++) { if (s[i] === '{' || s[i] === '[') depth++; else if (s[i] === '}' || s[i] === ']') depth--; }
  for (let i = end; depth > 0 && i < s.length; i++) { if (s[i] === '{' || s[i] === '[') depth++; else if (s[i] === '}' || s[i] === ']') depth--; end = i + 1; }
  if (depth !== 0) return '';
  if (s[end] === ';') end++;
  return s.slice(start, end).replace(/^export /, '');
}
/** coreOf(src, spec, dir) → the text of a *-core.mjs: the named declarations, in order, and the exports, and nothing else. */
export function coreOf(src, spec, dir) {
  const parts = spec.names.map((n) => extract(src, n));
  if (parts.some((p) => p === '')) return '';
  const out = spec.exports || spec.names;
  return `// ${spec.to} — CUT, not written: ${spec.names.join(', ')} taken by name out of vendor/${dir}/${spec.from} (pinned in SOURCE.json).\n// Regenerate with node scripts/vendor.mjs; test/vendor.test.mjs fails if this file is anything else.\n` + (spec.prelude ? spec.prelude + '\n' : '') + parts.join('\n') + `\nexport { ${out.join(', ')} };\n`;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const check = process.argv.includes('--check'); let bad = 0;
  for (const o of ORGANS) {
    const name = o.as || o.organ, dir = join('vendor', name), srcFile = join(dir, 'SOURCE.json');
    if (!check) {
      const repo = repoOf(o.organ), files = {};
      const commit = git(repo, ['log', '-1', '--format=%H']).toString().trim();
      for (const [from, to] of o.files) { const bytes = git(repo, ['show', `HEAD:${from}`]); mkdirSync(dirname(join(dir, to)), { recursive: true }); writeFileSync(join(dir, to), bytes); files[to] = { from, sha256: sha(bytes) }; }
      const rec = { repo: `sjgant80-hub/${o.organ}`, commit, why: o.why, files };
      for (const core of o.cores || []) { const text = coreOf(readFileSync(join(dir, core.from), 'utf8'), core, name); if (!text) throw new Error(`cannot cut ${core.names} out of ${o.organ}`); writeFileSync(join(dir, core.to), text); (rec.cores = rec.cores || []).push({ file: core.to, cutFrom: core.from, names: core.names, exports: core.exports || core.names, sha256: sha(text) }); }
      writeFileSync(srcFile, JSON.stringify(rec, null, 1) + '\n');
      console.log(`vendored ${name} @ ${commit.slice(0, 10)}: ${Object.keys(files).length} file(s)${(o.cores || []).map((c) => ', core ' + c.to).join('')}`);
    } else {
      const rec = existsSync(srcFile) ? JSON.parse(readFileSync(srcFile, 'utf8')) : null;
      if (!rec) { console.log(`MISSING ${srcFile}`); bad++; continue; }
      for (const [to, f] of Object.entries(rec.files)) if (!existsSync(join(dir, to)) || sha(readFileSync(join(dir, to))) !== f.sha256) { console.log(`DRIFT ${join(dir, to)}`); bad++; }
      for (const core of o.cores || []) { const text = coreOf(readFileSync(join(dir, core.from), 'utf8'), core, name); if (!existsSync(join(dir, core.to)) || readFileSync(join(dir, core.to), 'utf8') !== text) { console.log(`DRIFT ${join(dir, core.to)} is not its own extraction`); bad++; } }
    }
  }
  if (check) console.log(bad ? `${bad} vendored file(s) differ from their pins` : `every vendored file hashes to its pin and every core is its own extraction (${ORGANS.length} organs)`);
  process.exit(bad ? 1 : 0);
}
