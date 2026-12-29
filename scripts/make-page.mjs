// make-page.mjs — BUILD THE PAGE. One index.html: the gated kernels, byte for byte, each in its own scope (the code the
// witness gate mutates IS the code the page runs), the field step for the graphics card, the text of the worker that
// ticks the tank beside the page (made of those same kernels), the renderer, the tank's hands,
// and the record baked in from the files the runs wrote (src/claims.mjs). Nothing on the page is typed here by hand.
// (The method is konomi-colony's scripts/make-page.mjs.)
//   node scripts/make-page.mjs            write index.html, sw.js, manifest.webmanifest
//   node scripts/make-page.mjs --check    (CI) the committed index.html, sw.js and manifest are exactly what this build produces
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { posix, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { load, facts, sections } from '../src/claims.mjs';

// what the page runs, in the order the files depend on one another: the estate's organs first, then the kernels
export const MODULES = [
  ['gep', 'vendor/gep/gep-law.mjs'], ['floor', 'vendor/the-seed/floor.mjs'], ['weDice', 'vendor/world-engine/dice-core.mjs'], ['dice', 'vendor/konomi-colony/dice-core.mjs'],
  ['verdictCore', 'vendor/konomi-colony/verdict-core.mjs'], ['sha', 'vendor/light/sha256.mjs'], ['codec', 'vendor/light/codec.mjs'], ['vault', 'vendor/light/vault.mjs'],
  ['foldsig', 'vendor/foldsig/foldsig.mjs'], ['foldCoords', 'vendor/fold-coords/fold.mjs'], ['meshRungs', 'vendor/konomi-mesh/rungs-core.mjs'],
  ['params', 'kernel/params.mjs'], ['phi', 'kernel/phi.mjs'], ['mseq', 'kernel/mseq.mjs'], ['seed', 'kernel/seed.mjs'], ['genome', 'kernel/genome.mjs'], ['ladder', 'kernel/ladder.mjs'],
  ['body', 'kernel/body.mjs'], ['field', 'kernel/field.mjs'], ['grow', 'kernel/grow.mjs'], ['heal', 'kernel/heal.mjs'], ['cut', 'kernel/cut.mjs'], ['blueprint', 'kernel/blueprint.mjs'], ['engine', 'kernel/engine.mjs'],
  ['chamfer', 'kernel/chamfer.mjs'], ['shape', 'kernel/shape.mjs'], ['stl', 'kernel/stl.mjs'], ['receipt', 'kernel/receipt.mjs'], ['measure', 'kernel/measure.mjs'], ['verdict', 'kernel/verdict.mjs'],
  ['wire', 'kernel/wire.mjs'], ['device', 'kernel/device.mjs'], ['replay', 'kernel/replay.mjs'], ['kabsch', 'kernel/kabsch.mjs'], ['pdb', 'kernel/pdb.mjs'], ['chain', 'kernel/chain.mjs'], ['disc', 'kernel/disc.mjs'],
  ['crystal', 'vendor/house/crystal.js'], ['house', 'vendor/house/house.js'],
];
// the card's field step goes beside the kernels (the page and the worker both run it); the worker's own text is carried
// as text; the renderer and the tank's hands are the page's alone
export const CARD = 'page/field-gpu.js', SIM = 'page/sim.js';
export const APP = ['page/tank.js', 'page/app.js'];
const FONTS = ['fraunces/files/fraunces-latin-full-italic.woff2', 'fraunces/files/fraunces-latin-full-normal.woff2', 'hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2', 'jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2'];
const LF = (s) => s.split('\r\n').join('\n');
const read = (f) => LF(readFileSync(f, 'utf8'));

/** scope(name, file) → that module as one scope of the bundle: its imports read from the scopes before it, its exports returned. */
export async function scope(name, file) {
  const names = Object.keys(await import(pathToFileURL(resolve(file)).href)).filter((n) => n !== 'default');
  let code = read(file).replace(/^import\s+\{([^}]+)\}\s+from\s+'([^']+)';?[ \t]*$/gm, (_, list, from) => {
    const target = posix.normalize(posix.join(posix.dirname(file), from)), found = MODULES.find(([, f]) => f === target);
    if (!found) throw new Error(`${file} imports ${target}, which the bundle does not carry`);
    if (MODULES.findIndex(([, f]) => f === target) >= MODULES.findIndex(([, f]) => f === file)) throw new Error(`${file} imports ${target}, which comes after it in the bundle`);
    return `const { ${list.split(',').map((s) => s.trim()).filter(Boolean).map((s) => s.replace(/\s+as\s+/, ': ')).join(', ')} } = KN.${found[0]};`;
  });
  code = code.replace(/^export\s+\{[^}]*\};?[ \t]*$/gm, '').replace(/^export\s+default\s+[^\n]*$/gm, '').replace(/^export\s+(?=const|let|function|class|async)/gm, '');
  if (/^\s*(?:import|export)\b/m.test(code)) throw new Error(`${file}: an import or an export the bundler did not rewrite`);
  return `// ---- ${file} ----\nKN.${name} = (() => {\n${code.trim()}\nreturn { ${names.join(', ')} };\n})();`;
}

const sha = (s) => createHash('sha256').update(s).digest('hex');
/** build() → { html, sw, manifest }: the page and its two small companions, as text. */
export async function build() {
  const R = load(), F = facts(R), S = sections(F);
  const kernels = ['const KN = {};'];
  for (const [name, file] of MODULES) kernels.push(await scope(name, file));
  const app = APP.map((f) => `// ---- ${f} ----\n${read(f).trim()}`).join('\n');
  let html = read('page/template.html');
  const put = (mark, text) => { if (!html.includes(mark)) throw new Error(`the template has no ${mark}`); html = html.split(mark).join(text); };
  put('/*HOUSE_CSS*/', read('vendor/house/house.css').trim()); put('/*PAGE_CSS*/', read('page/style.css').trim());
  for (const [mark, text] of Object.entries(S.marks)) put(`<!--${mark}-->`, text);
  put('/*DATA*/null', JSON.stringify(S.record).replace(/</g, '\\u003c'));
  const card = `// ---- ${CARD} ----\n${read(CARD).trim()}`, simText = read(SIM).trim();
  const script = kernels.join('\n') + '\n' + card + '\n' + simText + '\n' + app;
  for (const bad of ['</script', '<!--']) if (script.includes(bad)) throw new Error(`the script holds ${bad}, which would end it early`);
  put('/*KERNELS*/', kernels.join('\n')); put('/*CARD*/', card); put('/*SIM*/', simText); put('/*APP*/', app);
  if (/<!--[A-Z_]+-->|\/\*[A-Z_]+\*\//.test(html.slice(0, html.indexOf('<script')))) throw new Error('a marker of the template was left unfilled');
  // the offline shell: the page and its faces are cached on the first visit, under the hash of the page, so a new
  // build replaces the old; the downloads are cached when first asked for
  const shell = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', ...FONTS.map((f) => `vendor/fonts/${f}`)];
  const later = S.downloads.map((d) => d.href).filter((h) => !/^https?:/.test(h));
  const sw = `// sw.js — written by scripts/make-page.mjs. The tank works with no network after the first visit: the page and its
// faces are cached on install, the downloads when first asked for. Nothing is ever sent anywhere.
const CACHE = 'morpholab-${sha(html).slice(0, 16)}';
const SHELL = ${JSON.stringify(shell)};
const LATER = ${JSON.stringify(later)};
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).then(() => Promise.allSettled(LATER.map((u) => c.add(u))))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return res; }).catch(() => caches.match('index.html'))));
});
`;
  const manifest = JSON.stringify({ name: 'MorphoLab', short_name: 'MorphoLab', description: 'A living tank: drop a file in, a body grows from it, cut it, and it heals.', start_url: './', scope: './', display: 'standalone', background_color: '#02070c', theme_color: '#02070c', icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] }, null, 1) + '\n';
  return { html, sw, manifest };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const out = await build(), files = [['index.html', out.html], ['sw.js', out.sw], ['manifest.webmanifest', out.manifest]];
  if (process.argv.includes('--check')) {
    const off = files.filter(([f, text]) => !existsSync(f) || read(f) !== text).map(([f]) => f);
    console.log(off.length ? `not what this build produces: ${off.join(', ')} (run node scripts/make-page.mjs)` : `index.html, sw.js and the manifest are exactly what this build produces (${(out.html.length / 1024).toFixed(0)} KB, ${MODULES.length} modules inlined)`);
    process.exit(off.length ? 1 : 0);
  }
  for (const [f, text] of files) writeFileSync(f, text);
  console.log(`index.html ${(out.html.length / 1024).toFixed(0)} KB · ${MODULES.length} modules inlined · sw.js · manifest.webmanifest`);
}
