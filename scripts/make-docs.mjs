// make-docs.mjs — THE THREE PAPERS AND THE README, WRITTEN FROM THE RECORD. docs/white-paper.md, docs/brochure.md,
// docs/blueprint.md and README.md are generated here from the files the runs wrote (src/claims.mjs reads them), so a
// number in a paper is the number in the record; then each paper is set as a PDF by headless Chrome. (The method is
// konomi-colony's scripts/make-docs.mjs.)
//   node scripts/make-docs.mjs            write the Markdown, the README and the PDFs
//   node scripts/make-docs.mjs --md       the Markdown and the README only (no browser)
//   node scripts/make-docs.mjs --check    (CI) the committed Markdown and README are exactly what the records produce
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { load, facts, reds, brochureItems, HOW_STEPS, WORDS, LIMITS, KERNEL_SAYS, ORGAN_SAYS, NAMES, PLAN } from '../src/claims.mjs';
import { MODEL, ARMS } from '../kernel/params.mjs';
import { TANKS } from '../kernel/device.mjs';
import { SEALED } from '../src/run.mjs';
import { DISH } from '../src/assays.mjs';

const LIVE = 'https://sjgant80-hub.github.io/morpholab/', REPO = 'https://github.com/sjgant80-hub/morpholab';
const CREDITS = ['Powered by the Konomi architecture, created by Thomas Frumkin.', 'DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.'];
const num = (x) => typeof x === 'number' && Number.isFinite(x);
const f4 = (x) => (num(x) ? x.toFixed(4) : 'no number'), f2 = (x) => (num(x) ? x.toFixed(2) : 'no number'), f1 = (x) => (num(x) ? x.toFixed(1) : 'no number'), n0 = (x) => (num(x) ? Math.round(x).toLocaleString('en-GB') : 'no number'), pc = (x) => (num(x) ? Math.round(100 * x) + '%' : 'no number');
const plain = (s) => String(s).replace(/<b>(.*?)<\/b>/g, '**$1**').replace(/<[^>]+>/g, '').replace(/&rsquo;/g, "'").replace(/&amp;/g, '&');

export function papers(R) {
  const F = facts(R), s = F.sealed, g = F.gate, w = R.wgsl, par = R.parity, parSw = R.paritySw, ad = R.adapters, fps = R.fps, sci = R.science ? R.science.figures : [], walk = R.walk, red = reds(F);
  const seal = F.seal ? `sealed ${String(F.seal.at).slice(0, 10)}${F.seal.digest ? `, digest \`${String(F.seal.digest).slice(0, 16)}\`` : ''}` : 'the seal is being made';
  const head = (title, sub) => `# ${title}\n\n**${sub}**\n\nMorphoLab · round 1 · ${seal} · live at ${LIVE} · code at ${REPO}\n`;
  const credits = CREDITS.map((c) => `- ${c}`).join('\n');
  const tally = s ? `${F.tally.asPredicted} of ${F.tally.total} rulings came out as predicted; ${F.tally.missed.length} did not` : 'the sealed run is being made';
  const rulingRows = s ? ['| # | Question | Predicted | Ruling | What the numbers were |', '| --- | --- | --- | --- | --- |', ...F.rulings.map((r) => `| ${r.n} | ${r.asks} | ${r.predicted} | **${r.ruling}**${r.asPredicted ? '' : ' (missed)'} | ${plain(r.says)} |`)].join('\n') : ['| # | Question | Predicted |', '| --- | --- | --- |', ...PLAN.map((p) => `| ${p[0]} | ${p[1]} | ${p[2]} |`)].join('\n') + '\n\n_The sealed run is being made: each ruling is filled in when it lands, pass or fail._';
  const armIds = ['law', 'uniform', 'random', 'blind', 'nojunction', 'flat', 'blueprint', 'scrambled', 'channels63', 'channels255'];
  const armRows = s ? ['| Arm | What is taken out | Heal distance, body lengths | Just cut | Same form | Cells grown | Grew whole | Cut cells back |', '| --- | --- | --- | --- | --- | --- | --- | --- |', ...armIds.map((id) => `| ${NAMES[id]} | ${ARMS[id] ? ARMS[id].removes : 'nothing; the field has ' + id.replace('channels', '') + ' channels'} | ${f4(F.mean(id, 'heal'))} ± ${f4(F.sd(id, 'heal'))} | ${f4(F.mean(id, 'cutDist'))} | ${f2(F.mean(id, 'form'))} | ${n0(F.mean(id, 'grown'))} | ${F.col(id, 'whole').filter((x) => x === 1).length} of ${F.n} | ${pc(F.mean(id, 'regrownShare'))} |`)].join('\n') : '_The arms are measured in the sealed run._';
  const gateRows = g ? ['| Kernel | What it is | Mutants killed |', '| --- | --- | --- |', ...g.rows.map((r) => `| ${r.file.replace('kernel/', '').replace('.mjs', '')} | ${KERNEL_SAYS[r.file.replace('kernel/', '').replace('.mjs', '')] || ''} | ${r.killed} of ${r.total}${r.clean ? '' : ' (NOT CLEAN)'} |`)].join('\n') : '_The gate record is being made._';
  const fpsRows = fps && fps.ladder ? ['| Tank | Cells | Frames a second, growing | Frames a second, healing | Ticks a second, card finished | Ticks a second, CPU kernel | Ticks a second, the whole loop |', '| --- | --- | --- | --- | --- | --- | --- |', ...fps.ladder.map((l) => `| ${l.tank} | ${n0(l.cells)} | **${f1(l.fpsGrowing)}** | **${f1(l.fps)}** | ${f1(l.gpuTicks)} | ${f1(l.kernelTicks)} | ${f1(l.loopTicks)} (on the ${l.fieldOn === 'gpu' ? 'card' : 'kernel'}) |`)].join('\n') + `\n\nMeasured on ${fps.adapter}, ${fps.browser}, ${String(fps.when).slice(0, 10)}, with the ticking done by ${fps.ticking || 'the page itself'}. ${fps.machine}` : '_The frame-rate ladder is measured when the graphics card is free: a rate measured beside another benchmark is not a rate._';
  const sciRows = sci.length ? ['| What the source says | Source | Checked in |', '| --- | --- | --- |', ...sci.map((f) => `| ${f.says} | ${f.doi ? `[${f.cite}](https://doi.org/${f.doi})` : f.cite} | ${f.found ? f.index || 'found' : '**no record found**'} |`)].join('\n') : '';
  const redRows = red.length ? red.map(([what, nums, [cause, fix]]) => `- **${what}** ${plain(nums)}\n  - Cause: ${cause}\n  - Next round: ${fix}`).join('\n') : (s ? '- Every ruling came out as predicted and the gate is clean.' : '- The sealed run is being made.');
  const chain = F.chain ? ['| Protein | Residues | The ladder\'s chain, angstroms | Sequence hidden | Random walks |', '| --- | --- | --- | --- | --- |', ...F.chain.rows.map((r) => `| ${r.name} (${r.id}) | ${r.residues} | ${f2(r.ladder)} | ${f2(r.blind)} | ${f2(r.walk)} |`), `| **mean of ${F.chain.numbers.structures}** | | **${f2(F.chain.numbers.ladder)}** | **${f2(F.chain.numbers.blind)}** | **${f2(F.chain.numbers.walk)}** |`].join('\n') : '_Measured in the sealed run._';

  // ------------------------------------------------------------------------------------------------ white paper
  const white = `${head('MorphoLab: the white paper', 'A living tank where structure grows itself from a file and heals when it is cut. What was built, what a sealed run measured, and every prediction that missed.')}
## The result

${s ? `- **The heal.** 30% of the body is cut away. Just cut, it is ${f4(F.heal.cut)} body lengths from the body it was. After 300 ticks it is **${f4(F.heal.law)}**. No shape is stored for it to grow toward.
- **Junctions carry it.** With every gap junction closed the body still grows (${n0(F.mean('nojunction', 'grown'))} cells) and does not heal: ${f4(F.mean('nojunction', 'heal'))} body lengths, where it was cut.
- **Voltage is the map.** With the voltage flattened at the cut, ${pc(F.mean('flat', 'regrownShare'))} of the cut cells come back, as another body: ${f4(F.mean('flat', 'heal'))} body lengths away.
- **The golden angle, untold.** On a flat disc the same growth rule settles at ${f1(F.mean('disc', 'divergence'))} degrees between successive organisers. Douady and Couder report 137.5.
- **The tally.** ${tally}. Every miss is below with its cause.` : '- The sealed run is being made. Nothing is claimed until it lands.'}

## What it is

- A tank of cells on a cubic lattice. A cell's only connections are gap junctions to the six cells it touches.
- Organisers are cells that own a lobe and speak on a field of 127 channels, one shift-register code each. The codes do not overlap, so any cell reads any organiser's loudness exactly.
- Growth climbs seven rungs. Each rung holds 1.618 times the organisers of the rung before (${F.R.trace ? F.R.trace.config.counts.join(', ') : '1, 2, 3, 5, 8, 13, 21'}) and each organiser carries 0.618 of the signal. Density times survival is 1 on every rung, and the tank checks it on every tick.
- The constant 0.618… is read from the estate's own gated law file, never retyped.
- Everything is whole-number arithmetic, so the CPU kernel, a graphics card and a software adapter give the same body, site for site.

## How it grows, cuts and heals

${[WORDS, ...HOW_STEPS].map((x) => `- ${plain(x)}`).join('\n')}

## The sealed experiment

- Pre-registered in one file, [PREREG.md](../PREREG.md): predictions, arms, seeds, bounds, stopping rule. ${seal}.
- Seeds ${SEALED.seeds[0]} to ${SEALED.seeds[SEALED.seeds.length - 1]}, eight of them, never run before the seal. Tank ${64} sites a side, ${MODEL.GROW_MAX} ticks to grow, a ${MODEL.CUT_PCT} per cent cut, ${MODEL.HEAL_MAX} ticks to heal.
- A contest is MEASURED only when the mean is better by 1.25 times **and** it is better in 6 of 8 seeds. Otherwise VOID. An arm that grew no whole body leaves its contest UNMEASURABLE.

${rulingRows}

### Every arm

${armRows}

Heal distance, in plain words: for every cell of one body, how far away the nearest cell of the other body is; the average of that, taken both ways, divided by the longest side of the uncut body. It is the Chamfer distance. 0 is the same body, cell for cell. The stored blueprint is handed the answer.

How a ruling is given, as it was sealed. MEASURED: the rung law is at least ${F.run.margin} times closer on the mean, and closer in at least ${Math.ceil(F.run.wins * F.n)} of the ${F.n} seeds. Anything less is VOID: the difference is not there to measure. MET: the number is inside the bar sealed with it. HELD: a pattern came out in both halves, breaking what it should break and sparing what it should spare.

What the two ablations do. No junctions: every junction is closed from the first cell on; cells still divide, and no cell can tell another anything. Flat voltage: at the cut every cell is put at one voltage and rests there; the junctions stay open, and a newborn cell reads the same level wherever it is born.

## The chain mode

- A protein sequence grows as a chain on a cubic lattice, 3.8 angstroms a step, up the same seven rungs. Each rung covers 0.618 of the chain that is left and holds 1.618 times the candidate shapes of the rung before; at the top of a rung it keeps 24.
- Levinthal's point is that a chain has more shapes than could ever be tried. The ladder makes the search discrete and bounded: a chain of 35 residues tries about 3,800 shapes of about 10²².
- **It is not a structure predictor.** Against twelve real structures from the Protein Data Bank its error is:

${chain}

- What it offers beside the cloud predictors is sovereignty: it runs on your own machine and your sequence goes nowhere.

## Every miss, with its cause and the next round's fix

${redRows}

## Where it stops

${LIMITS.map((x) => `- ${plain(x)}`).join('\n')}

## How it is held

- **The mutation gate.** ${g ? `${n0(g.killed)} of ${n0(g.total)} mutants killed across ${g.kernels} kernels, none baselined${g.clean ? '' : ' (NOT CLEAN: see the gate record)'}.` : 'Being made.'} A kernel whose mutant survived was rewritten until no such mutant exists.
- **The fuzz table.** Every function every kernel exports is called with each argument replaced by each of twenty hostile values. None may throw.
- **The graphics card.** ${par || parSw ? `The card's field step equals the kernel's on ${n0((par || parSw).checks)} numbers across ${(par || parSw).scenes} scenes, worst gap ${(par || parSw).worst}${par ? ` (${par.adapter})` : ''}${parSw ? `; on the software adapter ${n0(parSw.checks)} numbers` : ''}.` : 'Being measured.'} ${w ? `Its own mutation gate: ${w.killed} of ${w.total} mutants of the shader file caught, ${w.survived} unexplained.` : ''}
- **Three engines.** ${ad && ad.whole ? `${ad.agree} of ${ad.files.length} sealed files give the same genome and the same body on the CPU kernel, on ${ad.adapters.hardware} and on ${ad.adapters.software}.` : 'The three-way run is made when the graphics card is free.'}
- **The page, walked.** ${walk ? `${walk.checks.filter((c) => c.ok).length} of ${walk.checks.length} checks passed in headless Chrome with a real pointer.` : 'Being walked.'}
${R.personas ? `- **The live page, walked cold.** ${R.personas.how}\n${R.personas.walkers.map((w) => `  - **${w.who}.** Found: ${w.found} Done: ${w.done}`).join('\n')}\n` : ''}
### Kernel by kernel

${gateRows}

## The frame-rate ladder

${fpsRows}

## The science, figure by figure

${sci.length ? `A script looked for each figure's own words in the record of its source on ${String(R.science.checked).slice(0, 10)} (scripts/science.mjs). ${sci.filter((f) => !f.found).length ? `${sci.filter((f) => !f.found).length} could not be found in any index and are marked.` : 'Every one was found.'} Two citations in common use were corrected against the record: Okabe 2015 is Scientific Reports 5:15358, and Swinton and colleagues counted 657 sunflowers.\n\n${sciRows}` : '_The sources are being checked._'}

## Credits

${credits}
- Built by Kar. MIT licence, holder Simon Gant. Supplied by AI Native Solutions.
`;

  // --------------------------------------------------------------------------------------------------- brochure
  const brochure = `${head('MorphoLab: the brochure', 'Drop a file in. A body grows. Cut it, and it heals. Nothing leaves your browser.')}
${brochureItems(F).map(([h, ps]) => `## ${h}\n\n${ps.map((p) => `- ${plain(p)}`).join('\n')}`).join('\n\n')}

## The proof, in one table

${rulingRows}

## Start in five steps

- **Load.** Drag any file onto the tank, or type a word. Any file works, up to 256 MB: the tank reads its bytes, not its format.
- **Grow.** The body forms rung by rung: each rung is one more generation of organisers, the bright cells that each lead a lobe. The readout counts cells, rungs and signal.
- **Cut.** Drag a line across it, or paint a hole.
- **Heal.** Watch it grow back. The readout says how close it came, in body lengths: 0 is exactly the body it was.
- **Export.** Press Genome, STL or Receipt and the file downloads. The STL is one millimetre a cell, ready for a slicer.

## Credits

${credits}
- Built by Kar. MIT licence, holder Simon Gant. Supplied by AI Native Solutions: https://www.ai-nativesolutions.com
`;

  // -------------------------------------------------------------------------------------------------- blueprint
  const organRows = ['| Organ | What it does here | Pinned at |', '| --- | --- | --- |', ...R.organs.filter((o) => ORGAN_SAYS[o.dir]).map((o) => `| ${ORGAN_SAYS[o.dir][0]} | ${ORGAN_SAYS[o.dir][1]} | \`${String(o.src.commit || o.src.readAt || '').slice(0, 10)}\` |`), '| genome-fold | the shape of the pre-registration | its PREREG.md |', '| estate-genome | the cell this repository answers the estate with: it judges a receipt by making the run again | v1 |'].join('\n');
  const blueprint = `${head('MorphoLab: the blueprint', 'How it is built, organ by organ, and how to check every part of it yourself.')}
## One file

- The page is a single \`index.html\`. Every kernel is inlined in it byte for byte, each in its own scope: the code the mutation gate mutates is the code your browser runs.
- The ticking is done beside the page, by a worker made of that same kernel text (\`page/sim.js\`). It holds the body and sends it back whole after its ticks; the page draws, measures and exports its own copy, so the picture never waits for a tick. The heal distance is measured by a second worker. Where a worker cannot be made the page ticks the body itself, a piece at a time between frames: the walk holds both paths to the kernel, site for site.
- A service worker caches the page and its typefaces on the first visit. After that it runs with no network.
- The page asks the network for nothing. There is no server.

## The estate organs it stands on

${organRows}

Each is vendored byte for byte and pinned by SHA-256 in its \`SOURCE.json\`. \`node scripts/vendor.mjs --check\` fails if one byte drifts.

## The kernels

${gateRows}

- \`params\` holds the model's numbers and the eight arms and no logic; it is pinned by its own test, not gated.
- \`blueprint\` is the only file that stores a shape: the strong control, which is handed the answer on purpose.

## The tanks

${TANKS.map((t) => `- **${t.title}**: ${t.G} sites a side, root lobe of squared radius ${t.r1sq}, ${t.rungs} rungs.`).join('\n')}
- The page picks one from the device and says which. The field runs on the graphics card when there is one and it gives the kernel's numbers, and on the CPU kernel when not.

## The files a run leaves

- **The genome**: a foldsig, about 460 bytes of canonical text. Dropped on any tank it grows the same body.
- **The STL**: one cube a cell, one millimetre a cell. Closed, and its volume is exactly the cell count.
- **The receipt**: the genome, the arm, every model number, the tank, the adapter, every cut with its tick, every number the readout showed, and the SHA-256 of the body. Its id is the hash of all of it.
- **The replay file**: the receipt in LIGHT. Dropped on a tank, the run is made again and the body's digest is held to the receipt's.

## Check it yourself

\`\`\`
node --test test/*.test.mjs        # every kernel, the fuzz table, the page build, the sealed run made again
node scripts/seal.mjs --check      # nothing that can change a result has changed since the seal
node scripts/gates.mjs --jobs 4    # the mutation gate, every kernel
node scripts/gpu-parity.mjs        # the graphics card against the kernel, in headless Chrome
node scripts/walk.mjs              # the built page, walked with a real pointer
node src/run.mjs --all             # the sealed run (it refuses to start if the seal is broken)
\`\`\`

## The flat disc

- Douady and Couder's dish, made of cells: ${DISH.G} sites across, an organiser every ${DISH.plasto} ticks on a circle of radius ${DISH.r0} at the point of least inhibitor, ${DISH.count} organisers, the last ${DISH.hold} measured.
- The rule holds no angle, no trigonometric function and no golden number. A test reads the file to prove it.

## Credits

${credits}
- Built by Kar. MIT licence, holder Simon Gant. Supplied by AI Native Solutions.
`;

  // ----------------------------------------------------------------------------------------------------- README
  const readme = `**Live: ${LIVE}**

# MorphoLab

A living tank where structure grows itself, and heals when you cut it. Drop a file in: a body grows from its bytes,
cell by cell. Cut a piece out and it grows back from local signalling alone. No shape is stored for it to grow toward. Export the
genome, an STL, the receipt. It runs on your own graphics card and nothing leaves your browser.

| | |
| --- | --- |
${s ? `| **${f4(F.heal.cut)} → ${f4(F.heal.law)}** | body lengths from the body before the cut: 30% cut away, then healed (8 sealed seeds) |
| **${f4(F.mean('nojunction', 'heal'))}** | with every junction closed: it grows, and it does not heal |
| **${pc(F.mean('flat', 'regrownShare'))}** | of the cut cells regrown with the voltage flat: a body, and the wrong one |
| **${f1(F.mean('disc', 'divergence'))}°** | between successive organisers on the flat disc; Douady and Couder report 137.5 |
| **${F.tally.asPredicted} of ${F.tally.total}** | sealed rulings as predicted; the ${F.tally.missed.length} that missed are on the page, in red |` : '| **sealing now** | the sealed run: each number appears here when it lands, pass or fail |'}
${g ? `| **${n0(g.killed)} of ${n0(g.total)}** | mutants killed across ${g.kernels} kernels, none baselined |` : ''}

\`\`\`
node --test test/*.test.mjs     # every kernel, the fuzz table, the page build
node scripts/make-page.mjs      # build index.html from page/, the kernels and the records
node src/run.mjs --all          # the sealed run (refuses to start if the seal is broken)
\`\`\`

- The pre-registration: [PREREG.md](PREREG.md). The papers: [white paper](docs/white-paper.md), [brochure](docs/brochure.md), [blueprint](docs/blueprint.md).
- Built from [the house standard](https://github.com/sjgant80-hub/house-standard) on the estate's own organs: witness, foldsig, fold-coords, the-seed, konomi-colony, live-weights, world-engine, konomi-mesh, LIGHT.

MIT licence (holder Simon Gant). Built by Kar. Supplied by [AI Native Solutions](https://www.ai-nativesolutions.com).

${CREDITS.join('\n\n')}
`;
  return { 'docs/white-paper.md': white, 'docs/brochure.md': brochure, 'docs/blueprint.md': blueprint, 'README.md': readme };
}

// a paper as a printable page: headings, bullets (two deep), tables, code, bold, links. Nothing else is in the papers.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>').replace(/_([^_]+)_/g, '<i>$1</i>');
export function toHtml(md, title) {
  const out = [], lines = md.split('\n');
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (l.startsWith('```')) { const code = []; i++; while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++]); i++; out.push(`<pre>${esc(code.join('\n'))}</pre>`); continue; }
    if (/^#{1,3} /.test(l)) { const d = l.indexOf(' '); out.push(`<h${d}>${inline(l.slice(d + 1))}</h${d}>`); i++; continue; }
    if (l.startsWith('|')) { const rows = []; while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]); const cells = (r) => r.slice(1, -1).split('|').map((c) => c.trim()); out.push(`<table><thead><tr>${cells(rows[0]).map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(2).map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`); continue; }
    if (/^\s*- /.test(l)) { const items = []; while (i < lines.length && /^\s*- /.test(lines[i])) { const deep = lines[i].startsWith('  '); items.push(`<li${deep ? ' class="deep"' : ''}>${inline(lines[i].replace(/^\s*- /, ''))}</li>`); i++; } out.push(`<ul>${items.join('')}</ul>`); continue; }
    if (l.trim() !== '') out.push(`<p>${inline(l)}</p>`);
    i++;
  }
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4;margin:16mm 15mm}body{font:10.5pt/1.5 'Hanken Grotesk',system-ui,sans-serif;color:#0d1b24;margin:0}h1{font:600 22pt/1.2 Georgia,serif;margin:0 0 6pt;color:#02070c}h2{font:600 14pt/1.25 Georgia,serif;margin:18pt 0 6pt;color:#0b6b5c;border-bottom:1px solid #cfe0e4;padding-bottom:3pt}h3{font:600 11.5pt/1.3 Georgia,serif;margin:12pt 0 4pt}p{margin:5pt 0}ul{margin:4pt 0;padding-left:16pt}li{margin:2.5pt 0}li.deep{margin-left:14pt;color:#3d5560}table{border-collapse:collapse;width:100%;margin:7pt 0;font-size:8.6pt}th{text-align:left;font-weight:600;background:#eef5f6;border-bottom:1px solid #9fb9bf;padding:3.5pt 5pt}td{border-bottom:1px solid #dbe7ea;padding:3.5pt 5pt;vertical-align:top}code,pre{font:8.8pt/1.45 ui-monospace,Consolas,monospace}pre{background:#f1f6f7;border:1px solid #dbe7ea;border-radius:4pt;padding:7pt 9pt;white-space:pre-wrap}a{color:#0b6b5c}tr{break-inside:avoid}h2,h3{break-after:avoid}</style></head><body>${out.join('\n')}</body></html>`;
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/make-docs.mjs')) {
  const out = papers(load()), read = (f) => (existsSync(f) ? readFileSync(f, 'utf8').split('\r\n').join('\n') : null);
  if (process.argv.includes('--check')) {
    const off = Object.entries(out).filter(([f, text]) => read(f) !== text).map(([f]) => f), pdfs = ['white-paper', 'brochure', 'blueprint'].filter((p) => !existsSync(`docs/${p}.pdf`));
    console.log(off.length || pdfs.length ? `not what the records produce: ${[...off, ...pdfs.map((p) => `docs/${p}.pdf (missing)`)].join(', ')} (run node scripts/make-docs.mjs)` : 'the three papers and the README are exactly what the records produce');
    process.exit(off.length || pdfs.length ? 1 : 0);
  }
  mkdirSync('docs', { recursive: true });
  for (const [f, text] of Object.entries(out)) writeFileSync(f, text);
  console.log(Object.entries(out).map(([f, t]) => `${f} ${(t.length / 1024).toFixed(1)} KB`).join(' · '));
  if (!process.argv.includes('--md')) {
    const { openChrome, serve } = await import('./chrome.mjs');
    const srv = await serve(process.cwd()), b = await openChrome({ args: ['--disable-gpu'] });
    try {
      for (const [name, title] of [['white-paper', 'MorphoLab: the white paper'], ['brochure', 'MorphoLab: the brochure'], ['blueprint', 'MorphoLab: the blueprint']]) {
        writeFileSync(`out/${name}.html`, toHtml(out[`docs/${name}.md`], title));
        const p = await b.page(`${srv.url}/out/${name}.html`); await p.sleep(300);
        await p.pdf(`docs/${name}.pdf`, { displayHeaderFooter: false }); await p.close();
        console.log(`docs/${name}.pdf`);
      }
    } finally { await b.close(); srv.close(); }
  }
}
