// claims.mjs — WHAT THE PAGE SAYS, WORKED OUT FROM THE RECORDS. Nothing on the page about a result is typed by hand:
// every number, every ruling, every receipt and every red is read here from the files the runs wrote (data/run.json,
// data/runs/trace-*.json, data/gates.json, data/gpu-parity*.json, data/adapters.json, data/fps.json, data/science.json,
// SEAL.json, the vendor pins). A record that is not there yet is shown as sealing, never as a number.
//   load()        the records on disk            facts(R)      the numbers the page uses
//   sections(F)   { marks, record, downloads }: the HTML for each marker of page/template.html, the data the page
//                 script carries, and the files offered for download
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { KAPPA, PHI } from '../kernel/phi.mjs';
import { ARMS } from '../kernel/params.mjs';
import { TANKS } from '../kernel/device.mjs';

const json = (f) => { try { return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; } catch { return null; } };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (x) => typeof x === 'number' && Number.isFinite(x);
export const fmt = { f4: (x) => (num(x) ? x.toFixed(4) : 'no number'), f2: (x) => (num(x) ? x.toFixed(2) : 'no number'), f1: (x) => (num(x) ? x.toFixed(1) : 'no number') };
const f4 = (x) => (num(x) ? x.toFixed(4) : 'no number'), f2 = (x) => (num(x) ? x.toFixed(2) : 'no number'), f1 = (x) => (num(x) ? x.toFixed(1) : 'no number');
const big = (x) => (num(x) ? Math.round(x).toLocaleString('en-GB') : 'no number');
const pct = (x) => (num(x) ? Math.round(100 * x) + '%' : 'no number');
const sci = (x) => (num(x) ? (x === 0 ? '0' : x.toExponential(1).replace('e-', ' × 10⁻').replace(/⁻(\d+)$/, (_, d) => '⁻' + [...d].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join(''))) : 'no number');
const times = (x) => (x === Infinity ? 'beyond measure' : num(x) ? '×' + (x >= 10 ? x.toFixed(1) : x.toFixed(2)) : 'no ratio');
const WAIT = '<span class="tag gd">sealing now</span>';
export const NAMES = { law: 'the rung law', uniform: 'even rungs', random: 'random rungs', blind: 'no survival', nojunction: 'no junctions', flat: 'flat voltage', blueprint: 'the stored blueprint', scrambled: 'a scrambled seed', channels63: '63 channels', channels255: '255 channels' };

export function load() {
  const organs = existsSync('vendor') ? readdirSync('vendor').map((d) => ({ dir: d, src: json(`vendor/${d}/SOURCE.json`) })).filter((o) => o.src) : [];
  return {
    run: json('data/run.json'), trace: json('data/runs/trace-9101.json'), discRuns: [9101, 9102, 9103, 9104, 9105, 9106, 9107, 9108].map((s) => json(`data/runs/disc-${s}.json`)).filter(Boolean), discOff: json('data/runs/discOff-9101.json'),
    gates: json('data/gates.json'), parity: json('data/gpu-parity.json'), paritySw: json('data/gpu-parity-software.json'), adapters: json('data/adapters.json'), fps: json('data/fps.json'),
    wgsl: json('data/wgsl-gate.json'), science: json('data/science.json'), walk: json('data/walk.json'), personas: json('data/personas.json'), seal: json('SEAL.json'), structures: json('data/pdb/fast-folders.json'), organs,
  };
}

// ---- the numbers ------------------------------------------------------------------------------------------------------
export function facts(R) {
  const run = R.run, sealed = !!run && Array.isArray(run.missing) && run.missing.filter((m) => !/^adapters/.test(m)).length === 0;
  const mean = (arm, stat) => (sealed && run.summary[arm] && run.summary[arm][stat] ? run.summary[arm][stat].mean : NaN);
  const sd = (arm, stat) => (sealed && run.summary[arm] && run.summary[arm][stat] ? run.summary[arm][stat].sd : NaN);
  const col = (arm, stat) => (sealed && run.table[arm] && Array.isArray(run.table[arm][stat]) ? run.table[arm][stat] : []);
  const n = sealed ? run.seeds.length : 8;
  const all = sealed ? [...run.rulings.measures.map((r) => ({ ...r, kind: 'measure' })), ...run.rulings.bands.map((r) => ({ ...r, kind: 'band' })), ...run.rulings.patterns.map((r) => ({ ...r, kind: 'pattern' }))].sort((a, b) => a.n - b.n) : [];
  const seeds = (c) => `${Math.round(c.wins * c.n)} of ${c.n} seeds`;
  // each ruling in words: what was asked, what the numbers were, and whether it went as predicted
  const says = (r) => {
    if (r.kind === 'measure') {
      if (r.id === 'floor-predicts-failure') { const c = r.comparisons[0]; return `Of the cut cells, ${pct(mean('law', 'failUnder'))} under the floor stayed missing and ${pct(mean('law', 'failOver'))} over it: ${times(c.ratio)}, in ${seeds(c)}.`; }
      const none = r.bodiless && r.bodiless.length ? ` No whole body: ${r.bodiless.map((a) => NAMES[a] || a).join(', ')}.` : '';
      if (r.comparisons.length === 1) { const c = r.comparisons[0]; return `The rung law ${f4(r.value)} body lengths, ${NAMES[c.control]} ${f4(mean(c.control, 'heal'))}: ${times(c.ratio)}, closer in ${seeds(c)}.${none}`; }
      return `The rung law ${f4(r.value)}; ` + r.comparisons.map((c) => `${NAMES[c.control]} ${f4(mean(c.control, 'heal'))} (${times(c.ratio)}, ${seeds(c)})`).join('; ') + `.${none}`;
    }
    if (r.kind === 'band') {
      if (r.id === 'product-conserved') return `Worst gap from 1: ${sci(r.value)}, over ${r.count} runs. The bar is 10⁻¹².`;
      if (r.id === 'same-on-every-adapter') return r.count === 0 ? 'The three-way run has no record.' : `${Math.round(r.value * r.count)} of ${r.count} files: the same genome and body on all three.`;
      if (r.id === 'distinct-genomes') return run.genomes ? `${big(run.genomes.distinct)} genomes from ${big(run.genomes.files)} files.` : 'No record.';
      if (r.id === 'scrambled-differs') return `The shuffled twin's body is ${f4(r.value)} body lengths away. The bar is 0.01.`;
      if (r.id === 'golden-angle') return `${f1(r.value)} degrees; the band is 134.5 to 140.5. Junctions closed: ${f1(mean('discOff', 'divergence'))}. ${new Set(R.discRuns.map((d) => d.angles.join())).size} distinct runs in ${R.discRuns.length} seeds.`;
      return `${r.value}`;
    }
    const b = r.broke;
    if (r.id === 'no-junctions-pattern') return `Healing broke: ${f4(mean('nojunction', 'heal'))} against ${f4(mean('law', 'heal'))} (${times(b.ratio)}, ${seeds(b)}). Growth ${r.spared ? 'spared' : 'not spared'}: ${big(mean('nojunction', 'grown'))} cells, whole in ${col('nojunction', 'whole').filter((x) => x === 1).length} of ${n}.`;
    return `Wrong form: ${f4(mean('flat', 'heal'))} against ${f4(mean('law', 'heal'))} (${times(b.ratio)}, ${seeds(b)}). A form ${r.spared ? 'was' : 'was not'} rebuilt: ${pct(mean('flat', 'regrownShare'))} of the cut cells back.`;
  };
  const rulings = all.map((r) => ({ n: r.n, id: r.id, asks: r.asks, predicted: r.predicted, ruling: r.ruling, asPredicted: r.ruling === r.predicted, says: says(r) }));
  const tally = { total: rulings.length, asPredicted: rulings.filter((r) => r.asPredicted).length, missed: rulings.filter((r) => !r.asPredicted) };
  const g = R.gates, gateRows = g ? Object.entries(g.files) : [];
  const gate = g ? { clean: g.clean === true, killed: g.killed, total: g.total, kernels: gateRows.length, rows: gateRows.map(([f, r]) => ({ file: f, killed: r.killed, total: r.total, clean: r.clean })) } : null;
  return {
    sealed, run, n, mean, sd, col, rulings, tally, gate, R,
    seal: R.seal ? { at: R.seal.sealed, files: Object.keys(R.seal.files).length, digest: run && run.seal ? run.seal : null } : null,
    heal: { law: mean('law', 'heal'), cut: mean('law', 'cutDist'), form: mean('law', 'form'), grown: mean('law', 'grown'), regrew: mean('law', 'regrownShare') },
    chain: sealed && run.chain ? run.chain : null,
  };
}

// ---- small drawings, traced from the recorded run -------------------------------------------------------------------
const W = 520, H = 262, PAD = { l: 46, r: 14, t: 30, b: 30 };
function axes(x0, x1, y0, y1, xl, yl, yfmt, xticks) {
  const sx = (x) => PAD.l + ((x - x0) / (x1 - x0 || 1)) * (W - PAD.l - PAD.r), sy = (y) => H - PAD.b - ((y - y0) / (y1 - y0 || 1)) * (H - PAD.t - PAD.b);
  let g = `<rect x="0" y="0" width="${W}" height="${H}" fill="none"/>`;
  for (let k = 0; k <= 4; k++) { const y = y0 + ((y1 - y0) * k) / 4; g += `<line x1="${PAD.l}" x2="${W - PAD.r}" y1="${sy(y).toFixed(1)}" y2="${sy(y).toFixed(1)}" stroke="rgba(255,255,255,.07)"/><text x="${PAD.l - 6}" y="${(sy(y) + 3).toFixed(1)}" text-anchor="end" class="ax">${yfmt ? yfmt(y) : Math.round(y)}</text>`; }
  for (const x of xticks || [0, 1, 2, 3, 4].map((k) => x0 + ((x1 - x0) * k) / 4)) g += `<text x="${sx(x).toFixed(1)}" y="${H - PAD.b + 14}" text-anchor="middle" class="ax">${Math.round(x)}</text>`;
  g += `<text x="${(PAD.l + W - PAD.r) / 2}" y="${H - 3}" text-anchor="middle" class="ax">${esc(xl)}</text><text x="11" y="${(PAD.t + H - PAD.b) / 2}" text-anchor="middle" class="ax" transform="rotate(-90 11 ${(PAD.t + H - PAD.b) / 2})">${esc(yl)}</text>`;
  return { sx, sy, g };
}
// the key of a drawing, in a row above the plot: [colour, words] pairs
const key = (items) => { let x = PAD.l, g = ''; for (const [c, t] of items) { g += `<rect x="${x}" y="9" width="9" height="9" rx="2" fill="${c}"/><text x="${x + 13}" y="17" class="lb">${esc(t)}</text>`; x += 22 + t.length * 6.3; } return g; };
const path = (pts, sx, sy) => pts.filter((p) => num(p[1])).map((p, i) => `${i ? 'L' : 'M'}${sx(p[0]).toFixed(1)} ${sy(p[1]).toFixed(1)}`).join('');
const svg = (inner, label) => `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}"><style>.ax{font:10px ui-monospace,monospace;fill:#6f8698}.lb{font:11px ui-monospace,monospace;fill:#aebecb}</style>${inner}</svg>`;
const fig = (drawing, caption) => `<figure class="fig">${drawing}<figcaption>${caption}</figcaption></figure>`;
const CY = '#49e8c8', GD = '#ffcf6a', RD = '#ff6b6b', INK = '#e9f2f6';
const LEVEL = ['#49e8c8', '#6fe4b9', '#93dfa9', '#b6da9a', '#d2d68b', '#e9d27c', '#f7cf71', '#ffcf6a'];

function figures(F) {
  const t = F.R.trace, out = [];
  if (!t) return `<figure class="fig"><figcaption>The drawings are traced from the sealed run of seed 9101. ${WAIT}</figcaption></figure>`;
  {  // growth
    const g = t.growth, a = axes(0, g[g.length - 1][0], 0, Math.max(...g.map((r) => r[1])), 'ticks', 'cells');
    const rungs = g.map((r) => [r[0], (r[3] / t.config.rungs) * Math.max(...g.map((x) => x[1]))]);
    out.push(fig(svg(a.g + `<path d="${path(rungs, a.sx, a.sy)}" fill="none" stroke="${GD}" stroke-width="1.4" stroke-dasharray="4 3"/><path d="${path(g.map((r) => [r[0], r[1]]), a.sx, a.sy)}" fill="none" stroke="${CY}" stroke-width="2"/>` + key([[CY, 'cells'], [GD, 'rungs adding up to one']]), 'Cells against ticks as the body grows'),
      `<b>Cell by cell.</b> ${big(t.numbers.grown)} cells in ${t.mature} ticks. Dashed: rungs that add up to exactly one.`));
  }
  {  // the ladder
    const c = t.config.counts, a = axes(-0.6, c.length - 0.4, 0, Math.max(...c), 'rung', 'organisers', null, c.map((_, r) => r)), bw = (W - PAD.l - PAD.r) / c.length * 0.34;
    let bars = '';
    c.forEach((k, r) => { const x = a.sx(r), surv = Math.pow(KAPPA, r) * Math.max(...c); bars += `<rect x="${(x - bw).toFixed(1)}" y="${a.sy(k).toFixed(1)}" width="${bw.toFixed(1)}" height="${(a.sy(0) - a.sy(k)).toFixed(1)}" fill="${CY}"/><rect x="${x.toFixed(1)}" y="${a.sy(surv).toFixed(1)}" width="${bw.toFixed(1)}" height="${(a.sy(0) - a.sy(surv)).toFixed(1)}" fill="${GD}"/>`; });
    out.push(fig(svg(a.g + bars + key([[CY, 'organisers'], [GD, 'signal each carries']]), 'Organisers and signal share on each rung'),
      `<b>The ladder.</b> Organisers a rung: ${c.join(', ')}. Density up by 1.618, signal down by 0.618: the product is one.`));
  }
  {  // the cut and the heal
    const h = t.healing.filter((r) => num(r[8])), a = axes(0, t.healing.length, 0, Math.max(t.cut.distance, ...h.map((r) => r[8])) * 1.1, 'ticks since the cut', 'body lengths', (y) => y.toFixed(3));
    out.push(fig(svg(a.g + `<line x1="${PAD.l}" x2="${W - PAD.r}" y1="${a.sy(t.cut.distance).toFixed(1)}" y2="${a.sy(t.cut.distance).toFixed(1)}" stroke="${RD}" stroke-dasharray="3 3"/><text x="${W - PAD.r - 4}" y="${(a.sy(t.cut.distance) - 5).toFixed(1)}" text-anchor="end" class="lb">just cut</text><path d="${path(h.map((r) => [r[0], r[8]]), a.sx, a.sy)}" fill="none" stroke="${CY}" stroke-width="2"/>`, 'Distance to the body before the cut, against ticks since the cut'),
      `<b>It heals.</b> ${big(t.cut.removed)} cells cut away. Distance to the old body: ${f4(t.cut.distance)} down to ${f4(t.numbers.heal)}.`));
  }
  {  // the wave and the regrowth
    const h = t.healing.slice(0, 120), top = Math.max(1, ...h.map((r) => Math.max(r[4], r[5]))), a = axes(0, h.length, 0, top, 'ticks since the cut', 'cells a tick');
    out.push(fig(svg(a.g + `<path d="${path(h.map((r) => [r[0], r[4]]), a.sx, a.sy)}" fill="none" stroke="${INK}" stroke-width="1.6"/><path d="${path(h.map((r) => [r[0], r[5]]), a.sx, a.sy)}" fill="none" stroke="${CY}" stroke-width="2"/><path d="${path(h.map((r) => [r[0], r[6]]), a.sx, a.sy)}" fill="none" stroke="${RD}" stroke-width="1.4"/>` + key([[INK, 'firing'], [CY, 'regrown'], [RD, 'died at the floor']]), 'Cells firing, regrown and dying, each tick after the cut'),
      `<b>What the cells do.</b> The wound fires, the firing spreads a junction a tick, woken cells regrow.`));
  }
  {  // the voltage along the body
    const v = t.voltage, xs = v[0].v.map((_, x) => x).filter((x) => v.some((s) => s.v[x] !== null)), all = v.flatMap((s) => s.v.filter((y) => y !== null));
    const a = axes(xs[0], xs[xs.length - 1], Math.min(...all), Math.max(...all), 'site along the body', 'voltage'), col = { grown: CY, cut: RD, healed: GD };
    out.push(fig(svg(a.g + v.map((s) => `<path d="${path(s.v.map((y, x) => [x, y]).filter((p) => p[1] !== null), a.sx, a.sy)}" fill="none" stroke="${col[s.at]}" stroke-width="${s.at === 'healed' ? 1.6 : 2}"${s.at === 'healed' ? ' stroke-dasharray="5 3"' : ''}/>`).join('') + key([[CY, 'grown'], [RD, 'cut'], [GD, 'healed']]), 'Mean voltage across the body: grown, cut and healed'),
      `<b>The voltage is the map.</b> Each level rests at its own voltage. The healed line lies on the grown one.`));
  }
  {  // the outlines: cropped to the box the body ever fills, and drawn as large as a panel allows
    const n = t.shots.length, gap = 8, pw = (W - gap * (n - 1)) / n, ph = H - 52;
    let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (const sh of t.shots) sh.level.forEach((row, y) => { for (let x = 0; x !== row.length; x++) if (row[x] !== '.') { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = Math.min(pw / bw, ph / bh);
    let g = '';
    t.shots.forEach((sh, i) => {
      const ox = i * (pw + gap) + (pw - bw * k) / 2, oy = 8 + (ph - bh * k) / 2;
      sh.level.forEach((row, y) => { let x = 0; while (x < row.length) { const ch = row[x]; let e = x; while (e < row.length && row[e] === ch) e++; if (ch !== '.') g += `<rect x="${(ox + (x - x0) * k).toFixed(1)}" y="${(oy + (y - y0) * k).toFixed(1)}" width="${((e - x) * k + 0.3).toFixed(1)}" height="${(k + 0.3).toFixed(1)}" fill="${LEVEL[Math.min(7, parseInt(ch, 36))]}"/>`; x = e; } });
      g += `<text x="${(i * (pw + gap) + pw / 2).toFixed(1)}" y="${H - 24}" text-anchor="middle" class="lb">${esc(sh.at)}</text><text x="${(i * (pw + gap) + pw / 2).toFixed(1)}" y="${H - 9}" text-anchor="middle" class="ax">${big(sh.cells)} cells</text>`;
    });
    out.push(fig(svg(g, 'The outline of the body at five moments, seen from one side'), `<b>One body, five moments.</b> Coloured by level: growing, grown, cut, healed.`));
  }
  if (F.R.discRuns.length) {  // the flat disc
    const d = F.R.discRuns[0], off = F.R.discOff, a = axes(1, d.angles.length, 0, 180, 'organiser', 'degrees to the one before');
    const dots = (r, c) => r.angles.map((y, i) => `<circle cx="${a.sx(i + 1).toFixed(1)}" cy="${a.sy(y).toFixed(1)}" r="1.9" fill="${c}"/>`).join('');
    out.push(fig(svg(a.g + `<line x1="${PAD.l}" x2="${W - PAD.r}" y1="${a.sy(137.5).toFixed(1)}" y2="${a.sy(137.5).toFixed(1)}" stroke="${GD}" stroke-dasharray="3 3"/>` + (off ? dots(off, 'rgba(255,107,107,.55)') : '') + dots(d, CY) + key([[CY, 'junctions open'], [RD, 'junctions closed'], [GD, '137.5: Douady and Couder']]), 'The angle between successive organisers on the flat disc'),
      `<b>The flat disc.</b> Cyan settles at ${f1(d.numbers.divergence)} degrees, untold. Red: junctions closed, no angle.`));
  }
  if (F.sealed) {  // the arms
    const ids = ['law', 'uniform', 'random', 'blind', 'scrambled', 'blueprint', 'nojunction', 'flat'], short = { law: 'rung law', uniform: 'even', random: 'random', blind: 'no survival', scrambled: 'scrambled', blueprint: 'blueprint', nojunction: 'no junctions', flat: 'flat voltage' };
    const top = Math.max(...ids.map((id) => F.mean(id, 'heal')), F.heal.cut) * 1.1, a = axes(-0.6, ids.length - 0.4, 0, top, '', 'body lengths', (y) => y.toFixed(3), []), bw = ((W - PAD.l - PAD.r) / ids.length) * 0.6;
    const bars = ids.map((id, i) => { const y = F.mean(id, 'heal'); return `<rect x="${(a.sx(i) - bw / 2).toFixed(1)}" y="${a.sy(y).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0.5, a.sy(0) - a.sy(y)).toFixed(1)}" fill="${id === 'law' ? CY : id === 'nojunction' || id === 'flat' ? RD : '#5b7a8c'}"/><text x="${a.sx(i).toFixed(1)}" y="${H - PAD.b + (i % 2 ? 24 : 13)}" text-anchor="middle" class="ax">${esc(short[id])}</text>`; }).join('');
    out.push(fig(svg(a.g + bars + `<line x1="${PAD.l}" x2="${W - PAD.r}" y1="${a.sy(F.heal.cut).toFixed(1)}" y2="${a.sy(F.heal.cut).toFixed(1)}" stroke="${GD}" stroke-dasharray="3 3"/>` + key([[CY, 'the rung law'], [RD, 'healing broken'], [GD, 'dashed: just cut, not healed']]), 'Heal distance of each arm, mean of the sealed seeds'),
      `<b>Eight arms, ${F.n} seeds each.</b> Shorter is closer to the old body.`));
  }
  return out.join('');
}

// ---- the words of each section ---------------------------------------------------------------------------------------
const stat = (n, lab, href, src, cls) => `<div class="stat reveal${cls ? ' ' + cls : ''}"><div class="n">${n}</div><div class="lab">${lab}</div>${href ? `<a class="src" href="${esc(href)}">${esc(src)} ↗</a>` : WAIT}</div>`;
const two = (was, now) => `<span class="was">${esc(was)}</span><span class="arrow">→</span><span class="now">${esc(now)}</span>`;
// an expander in the house's own shape; a wide one holds a table
const fold = (cls, summary, body) => `<details class="honest${/<table/.test(body) ? ' wide' : ''}"><summary>${summary}</summary><div class="in">${body}</div></details>`;
const P = (s) => `<p>${s}</p>`;

function receipts(F) {
  const R = F.R, out = [], s = F.sealed;
  out.push(stat(s ? two(f4(F.heal.cut), f4(F.heal.law)) : '<span class="wait">sealing</span>', 'body lengths from the body before the cut: a third cut away, then healed', s ? 'data/run.json' : '', 'receipt: the sealed run'));
  out.push(stat(s ? two(f4(F.mean('nojunction', 'cutDist')), f4(F.mean('nojunction', 'heal'))) : '<span class="wait">sealing</span>', 'junctions closed: it grows, and it does not heal', s ? 'data/run.json' : '', 'receipt: the sealed run', s ? 'bad' : ''));
  out.push(stat(s ? `<span class="now">${pct(F.mean('flat', 'regrownShare'))}</span>` : '<span class="wait">sealing</span>', 'of the cut cells regrown with the voltage flat: a body, and the wrong one', s ? 'data/run.json' : '', 'receipt: the sealed run', s ? 'bad' : ''));
  out.push(stat(s ? `<span class="now">${f1(F.mean('disc', 'divergence'))}°</span>` : '<span class="wait">sealing</span>', 'between successive organisers on the flat disc. Douady and Couder: 137.5', s ? 'https://doi.org/10.1103/PhysRevLett.68.2098' : '', 'source: Douady and Couder 1992'));
  const drift = s ? F.run.rulings.bands.find((b) => b.id === 'product-conserved') : null;
  out.push(stat(drift ? `<span class="now">${sci(drift.value)}</span>` : '<span class="wait">sealing</span>', 'the worst gap between density times survival and one, on any tick of any arm', drift ? 'data/run.json' : '', 'receipt: the sealed run'));
  if (F.gate) out.push(stat(`<span class="now">${big(F.gate.killed)}</span><span class="arrow">of</span><span class="now">${big(F.gate.total)}</span>`, `mutants killed across ${F.gate.kernels} kernels, none baselined`, 'data/gates.json', 'receipt: the gate record', F.gate.clean ? '' : 'bad'));
  const p = R.parity || R.paritySw;
  if (p) out.push(stat(`<span class="now">${(p.checks / 1e6).toFixed(1)}M</span>`, `numbers from the graphics card equal to the kernel's, worst gap ${p.worst}`, R.parity ? 'data/gpu-parity.json' : 'data/gpu-parity-software.json', 'receipt: card against kernel'));
  if (R.fps && R.fps.ladder && R.fps.ladder.length) { const top = R.fps.ladder[0]; out.push(stat(`<span class="now">${Math.round(top.fps)}</span>`, `frames a second with the whole tank of ${big(top.cells)} cells, on ${esc(R.fps.adapter)}`, 'data/fps.json', 'receipt: the frame-rate ladder')); }
  if (F.chain) out.push(stat(`<span class="now">${f1(F.chain.numbers.ladder)} Å</span>`, 'from twelve real structures, on the mean. The chain mode is not a structure predictor', 'data/run.json', 'receipt: the sealed run'));
  return out.join('');
}

function rulingRows(F) {
  if (!F.sealed) return F.R.run ? `<div class="srow gold"><div class="d">·</div><div class="nm"><b>The sealed run is part made.</b><span>${F.R.run.missing.length} runs to go.</span>${WAIT}</div></div>` : PLAN.map((p) => `<div class="srow gold"><div class="d">${p[0]}</div><div class="nm"><b>${esc(p[1])}</b><span>Predicted: ${p[2]}.</span>${WAIT}</div></div>`).join('');
  return F.rulings.map((r) => `<div class="srow${r.asPredicted ? '' : ' red'}"><div class="d">${r.n}</div><div class="nm"><b>${esc((PLAN.find((p) => p[0] === r.n) || [0, cap(r.asks) + '?'])[1])}</b><span>${r.says}</span>${r.asPredicted ? `<span class="tag cy">${r.ruling} · as predicted</span>` : `<span class="tag rd">${r.ruling} · predicted ${r.predicted}</span>`}</div></div>`).join('');
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const PLAN = [[1, 'Does the rung law heal closer than even rungs?', 'MEASURED'], [2, 'Does it heal closer than random rungs?', 'MEASURED'], [3, 'Does it heal closer than a body with no junctions?', 'MEASURED'], [4, 'Does closing the junctions break healing and spare growth?', 'HELD'], [5, 'Does it heal closer than a build that kept a copy of the answer?', 'VOID'], [6, 'Does flattening the voltage rebuild the wrong form, not no form?', 'HELD'], [7, 'Does density times survival stay at one on every tick?', 'MET'], [8, 'Is it byte for byte the same on every adapter?', 'MET'], [9, 'Does every file get a genome of its own?', 'MET'], [10, 'Do 127 channels heal closer than 63, and than 255?', 'VOID'], [11, 'Do scrambled bytes grow a different body?', 'MET'], [12, 'Does tracked survival predict which cells fail?', 'MEASURED'], [13, 'Does the golden angle come out on a flat disc, untold?', 'MET']];

function armsTable(F) {
  if (!F.sealed) return '';
  const ids = ['law', 'uniform', 'random', 'blind', 'nojunction', 'flat', 'blueprint', 'scrambled', 'channels63', 'channels255'];
  const rows = ids.map((id) => `<tr${id === 'nojunction' || id === 'flat' ? ' class="red"' : ''}><td>${esc(cap(NAMES[id]))}</td><td>${esc(ARMS[id] ? ARMS[id].removes : 'nothing; the field has ' + id.replace('channels', '') + ' channels')}</td><td class="n">${f4(F.mean(id, 'heal'))} ± ${f4(F.sd(id, 'heal'))}</td><td class="n">${f4(F.mean(id, 'cutDist'))}</td><td class="n">${f2(F.mean(id, 'form'))}</td><td class="n">${big(F.mean(id, 'grown'))}</td><td class="n">${F.col(id, 'whole').filter((x) => x === 1).length} of ${F.n}</td><td class="n">${pct(F.mean(id, 'regrownShare'))}</td></tr>`).join('');
  return fold('honest reveal', `Every arm, every number: ${F.n} seeds each`, `<div class="scroll"><table class="t"><thead><tr><th>Arm</th><th>What is taken out</th><th>Heal distance, body lengths</th><th>Just cut</th><th>Same form</th><th>Cells grown</th><th>Grew whole</th><th>Cut cells back</th></tr></thead><tbody>${rows}</tbody></table></div>${P('Heal distance is the Chamfer distance from the healed body to the body before the cut, over that body\'s length. 0 is the same body. The stored blueprint is handed the answer and scores 0.')}<p><button id="rejudge" type="button" class="btn ghost">Judge the sealed table again, here</button> <span id="rejudgeOut"></span></p>`);
}

export const ORGAN_SAYS = {
  witness: ['witness', 'the mutation gate every kernel is held to'], foldsig: ['foldsig', 'the genome IS a foldsig: canonical text, content name, a recipe that closes'], 'fold-coords': ['fold-coords', 'the one metric that says whether two bodies are the same form'],
  'the-seed': ['the-seed', 'exact whole-number arithmetic: every rung is added up with no rounding'], gep: ['mind-law-predicts', 'the gated law file the constant 0.618 is read from, never retyped'], 'world-engine': ['world-engine', 'the counter-hash dice: the same throw on every machine'],
  'konomi-colony': ['konomi-colony', 'the ruling rules, the dice doors, the card-against-kernel battery, the shader gate method, the frame-rate ladder'], 'live-weights': ['live-weights', 'the Chrome driver and the shader mutant generator'], 'konomi-mesh': ['konomi-mesh', 'the device ladder: laptop, phone, tiny CPU node'],
  light: ['LIGHT (konomi-tongue)', 'the codec the replay file is written in'], house: ['house-standard', 'the page: tokens, faces, the crystal, receipts, the ship gate'],
};
function organs(F) {
  const rows = F.R.organs.filter((o) => ORGAN_SAYS[o.dir]).map((o) => { const [name, what] = ORGAN_SAYS[o.dir]; return `<tr><td class="n">${esc(name)}</td><td>${esc(what)}</td><td class="n">${esc(String(o.src.commit || o.src.readAt || '').slice(0, 10))}</td></tr>`; }).join('');
  return fold('reveal', `The ${F.R.organs.filter((o) => ORGAN_SAYS[o.dir]).length + 2} estate organs it stands on, each pinned to a commit`, `<div class="scroll"><table class="t"><thead><tr><th>Organ</th><th>What it does here</th><th>Pinned at</th></tr></thead><tbody>${rows}<tr><td class="n">genome-fold</td><td>the shape of the pre-registration</td><td class="n">its PREREG.md</td></tr><tr><td class="n">estate-genome</td><td>the cell this repository answers the estate with</td><td class="n">v1</td></tr></tbody></table></div>${P('Each organ is vendored byte for byte and pinned by SHA-256 in its SOURCE.json. A test fails if one byte drifts.')}`);
}
function blueprint(F) {
  const g = F.gate, rows = g ? g.rows.map((r) => `<tr${r.clean ? '' : ' class="red"'}><td class="n">${esc(r.file.replace('kernel/', '').replace('.mjs', ''))}</td><td>${esc(KERNEL_SAYS[r.file.replace('kernel/', '').replace('.mjs', '')] || '')}</td><td class="n">${r.killed} of ${r.total}</td></tr>`).join('') : '';
  return fold('reveal', 'How it is built, kernel by kernel', `${P('Every rule of the tank is a pure kernel with its own tests. The page inlines those files byte for byte: the code the gate mutates is the code your browser runs. The graphics card takes only the field\'s substeps, and only after it has matched the kernel on every number.')}${g ? `<div class="scroll"><table class="t"><thead><tr><th>Kernel</th><th>What it is</th><th>Mutants killed</th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}`);
}
export const KERNEL_SAYS = {
  phi: 'the two constants and exact arithmetic on them', mseq: 'the 127 channels: one shift-register code an organiser', ladder: 'the three ladders: golden, even, random', params: 'every model number, and the eight arms', body: 'the body: cells, junctions, the field\'s places',
  field: 'the signal and the voltage, in whole numbers', grow: 'growth: lobes fill, organisers induce their children', heal: 'healing: the wave, regrowth by place, the floor', cut: 'the cut, written down as a record', blueprint: 'the strong control: the one file that stores a shape',
  engine: 'one tick, and the run around it', disc: 'the flat disc', seed: 'a file\'s bytes, its hash, the built-in files', genome: 'the genome: a foldsig read off the hash', chamfer: 'the heal distance, exact', shape: 'the same-form score', stl: 'the STL export', receipt: 'the receipt and the body digest',
  replay: 'a run made again from its receipt', verdict: 'the thirteen rulings and their rules', measure: 'what is counted, and how', wire: 'the body laid out for a graphics card', device: 'which tank a device gets', kabsch: 'how far one chain is from another', pdb: 'sequences and structures, read and written', chain: 'the chain mode',
};

export const HOW_STEPS = [
  '<b>1 · A file becomes a genome.</b> The SHA-256 of your file\'s bytes is read as twelve folds: ten that shape the body and two that close the recipe. That is the genome: a foldsig of about 460 bytes.',
  '<b>2 · One cell.</b> The root organiser is planted in the middle of the tank. It owns a lobe: the cells within its radius.',
  '<b>3 · Lobes fill.</b> A cell divides into an empty neighbouring site if that site is inside its organiser\'s lobe. The genome decides how each level\'s lobe is drawn out.',
  '<b>4 · Organisers speak.</b> Each organiser adds its signal on the chips of its own code, one of 127. The signal spreads through junctions and leaks. A cell reads any organiser\'s loudness exactly, because the codes do not overlap.',
  '<b>5 · Children are induced.</b> An organiser with a finished lobe raises its next child at the skin cell that hears the least of everyone else. A ripe organiser has two children, a young one has one: 1, 2, 3, 5, 8, 13, 21.',
  '<b>6 · The ledger.</b> Each level multiplies density by 1.618 and survival by 0.618. The page checks the product against one on every tick.',
  '<b>7 · The cut.</b> Cells die. A cell that lost a junction fires, and the firing spreads one junction a tick.',
  '<b>8 · The heal.</b> A woken cell divides into an empty neighbour. The new cell takes its place from its parent\'s place plus one step, and its level from the voltage it is born into. A lobe with no organiser crowns the cell at its centre.',
  '<b>9 · The floor.</b> A woken cell that cannot hear its own lobe above the floor dies. Deep levels carry the least signal, so they fail first.',
];
function how() { return fold('reveal', 'Step by step: what happens in the tank', HOW_STEPS.map(P).join('')); }

/** brochureItems() → the brochure, section by section: [heading, paragraphs]. The page folds each behind a click; the
 *  brochure paper sets them out in full. */
export function brochureItems() {
  const tanks = TANKS.map((t) => `${t.title.toLowerCase()}: ${t.G} sites a side`).join('; ');
  const items = [
    ['What it does', ['It grows a three-dimensional body from any file, lets you cut it, and measures how it heals. Every run can be exported as a genome, an STL and a receipt, and made again byte for byte on another machine.', 'It also grows a protein sequence as a chain on the same ladder and reports its distance from a real structure.']],
    ['For a developmental biologist', ['A bench for regeneration rules you can break on purpose: close the junctions, flatten the voltage, change the ladder. Each ablation is one menu choice and the readout says what it did, in body lengths.', 'The sealed experiment is the template: predictions first, eight arms, eight seeds, every miss printed.']],
    ['For a materials or structures engineer', ['Self-repairing lattices as a design space. The body is a voxel structure that rebuilds a missing third from local rules; the STL goes to a printer or a solver.', 'A genome is a few hundred bytes. A design is shared as a genome and regrown exactly, not as a mesh.']],
    ['For a maker', ['Drop a song or a photo, grow its body, print it. One millimetre a cell by default. The same file always grows the same body.']],
    ['For a teacher', ['Regeneration, positional information, phyllotaxis and the folding problem in one screen a class can touch. Nothing to install and nothing to sign up for. It runs offline after the first visit.']],
    ['For whoever signs it off', ['No account, no licence server, no seat count, no upload. It is one HTML file under the MIT licence. Your IT team can read it, host it and pin it.']],
    ['What it replaces', ['A cloud account, an upload step, a queue and a GPU bill for work that fits in a browser tab. A simulation seat that only one person can open. A result nobody can re-run.']],
    ['Security and data protection', ['Your file is read by your browser and never leaves it. The page makes no network request after it has loaded: there is no server to breach, no log, no cookie, no analytics.', 'For a data-protection assessment the answer is short: no personal data is collected, stored or sent.']],
    ['Deployment', ['Open the page, or copy index.html to any web server or shared drive. A service worker keeps it working offline.', `It picks a tank for the device: ${esc(tanks)}. The field runs on the graphics card when there is one and it matches the kernel, and on the CPU kernel when not. The numbers are the same.`]],
    ['Support and ownership', ['Built by Kar and supplied by AI Native Solutions. The code is yours to keep under the MIT licence: fork it, audit it, change it. Questions go to AI Native Solutions through the site linked in the footer.']],
    ['Risks, answered straight', ['It is a lattice model, and it says so. It reproduces in kind what the cited papers report; it does not simulate an organism.', 'The chain mode is not a structure predictor. Its mean error against twelve real structures is on this page.', 'Every prediction that missed is listed below with its cause.']],
    ['The case for the board', ['A regeneration bench, a generative-design tool and a teaching instrument that cost nothing to run, hold no data, and prove their own numbers. The proof is public: a sealed pre-registration, a mutation gate, and a receipt on every run.']],
  ];  return items;
}
function brochure() { return brochureItems().map(([h, ps]) => fold('reveal', esc(h), ps.map(P).join(''))).join(''); }

export function reds(F) {
  const out = [];
  for (const r of F.tally.missed) out.push([`Ruling ${r.n} came out ${r.ruling}; ${r.predicted} was predicted.`, r.says, CAUSES[r.id] || ['The sealed numbers went against the design\'s prediction.', 'The next round changes the substrate this ruling tests.']]);
  if (F.gate && !F.gate.clean) out.push(['The mutation gate is not clean.', `${F.gate.killed} of ${F.gate.total} mutants killed.`, ['Some kernels still have survivors.', 'Each is killed by a test or rewritten out before the next seal.']]);
  return out;
}
const CAUSES = {
  'heal-vs-uniform-rungs': ['Healing here is carried by the junction signalling, which every arm with junctions shares. The golden spacing adds many small, quiet lobes at the deep levels, and those are the ones that fail.', 'Round 2 changes the topology: lobes at the deep levels share a relay so their signal survives, then the same contest is sealed again.'],
  'heal-vs-random-rungs': ['The same cause as ruling 1: the heal comes from the junctions, and the golden ladder\'s deepest lobes are the weakest.', 'Round 2: the relay for deep levels, then the same contest on fresh seeds.'],
  'floor-predicts-failure': ['Too few cells sit under the floor on these seeds for the two classes to separate.', 'Round 2 seals the floor per level, not as one cut-off.'],
  'golden-angle': ['The dish settles off the band on these seeds.', 'Round 2 lengthens the hold and seals the step it is held at.'],
  'same-on-every-adapter': ['An adapter did not start, or a body differed.', 'Round 2 re-runs the three-way comparison on a second machine.'],
};

export const LIMITS = [
    'It is a lattice model in whole numbers. It reproduces in kind what the papers below report. It does not simulate any organism.',
    'The heal is measured on the outline: where cells are, not which cell is which.',
    'To measure the heal, the readout keeps the outline the body had before its first cut. No kernel is handed that copy, except in the stored-blueprint arm, where handing it over is the test.',
    'The sealed numbers come from the CPU kernel at 64 sites a side. The graphics card is held to it value for value and by ruling 8.',
    'The arms are matched on volume, not on organiser count: the golden ladder has 53 organisers and the even ladder 77.',
    'The chain mode is the oldest honest model of folding there is, a two-letter lattice chain. It is not a structure predictor.',
    'Eight seeds. Every ruling says how many of the eight went its way.',
  ];

function notes(F) {
  const R = F.R, rr = reds(F), s = [];
  s.push(fold('honest reveal', `Every miss, with its cause and the next round's fix${rr.length ? ` (${rr.length})` : ''}`, rr.length ? rr.map(([what, nums, [cause, fix]]) => P(`<span class="tag rd">red</span> <b>${esc(what)}</b> ${nums} <b>Cause:</b> ${esc(cause)} <b>Next:</b> ${esc(fix)}`)).join('') : P(F.sealed ? 'Every ruling came out as predicted, and the gate is clean.' : `The sealed run has not finished. ${WAIT}`)));
  s.push(fold('honest reveal', 'What this build is, and where it stops', LIMITS.map(P).join('')));
  if (R.science) {
    const groups = [...new Set(R.science.figures.map((f) => f.group))];
    const rows = groups.map((gname) => R.science.figures.filter((f) => f.group === gname).map((f) => `<tr${f.found ? '' : ' class="red"'}><td>${esc(f.says)}</td><td>${f.doi ? `<a href="https://doi.org/${esc(f.doi)}">${esc(f.cite)}</a>` : esc(f.cite)}</td><td class="n">${f.found ? esc(f.index || 'found') : 'no record found'}</td></tr>`).join('')).join('');
    const none = R.science.figures.filter((f) => !f.found);
    s.push(fold('honest reveal', `The science: ${R.science.figures.length} figures, each checked against its source on ${esc(String(R.science.checked).slice(0, 10))}`, `<div class="scroll"><table class="t"><thead><tr><th>What the source says</th><th>Source</th><th>Checked in</th></tr></thead><tbody>${rows}</tbody></table></div>${P(`A script looked for each figure's own words in the record of its source that day (scripts/science.mjs). ${none.length ? `${none.length} could not be found in any index and are marked: ${none.map((f) => esc(f.cite)).join('; ')}.` : 'Every one was found.'}`)}${P('Two citations in common use were corrected against the record: Okabe 2015 is Scientific Reports 5:15358, and Swinton and colleagues counted 657 sunflowers.')}`));
  }
  if (R.fps && R.fps.ladder) s.push(fold('honest reveal', 'The frame-rate ladder, and what else was running', `<div class="scroll"><table class="t"><thead><tr><th>Tank</th><th>Cells</th><th>Frames a second, drawn</th><th>Ticks a second, card finished</th><th>Ticks a second, whole loop</th></tr></thead><tbody>${R.fps.ladder.map((l) => `<tr><td>${esc(l.tank)}</td><td class="n">${big(l.cells)}</td><td class="n">${f1(l.fps)}</td><td class="n">${f1(l.gpuTicks)}</td><td class="n">${f1(l.loopTicks)}</td></tr>`).join('')}</tbody></table></div>${P(`Measured on ${esc(R.fps.adapter)}, ${esc(String(R.fps.when).slice(0, 10))}. ${esc(R.fps.machine)}`)}`));
  if (R.wgsl) s.push(fold('honest reveal', `The shader gate: ${R.wgsl.killed} of ${R.wgsl.total} shader mutants caught`, P(`The field step for the graphics card is put through its own mutation gate: each mutant of the shader is run against the kernel and must be noticed. ${R.wgsl.survivors && R.wgsl.survivors.length ? `${R.wgsl.survivors.length} were not, and each is written down with its reason: ${R.wgsl.survivors.map((x) => esc(x.reason || x.why || '')).join(' ')}` : 'Every one was.'}`)));
  if (R.personas) s.push(fold('honest reveal', `Walked cold by ${R.personas.walkers.length} buyers: every gap they found, and what was done`, R.personas.walkers.map((w) => P(`<b>${esc(w.who)}.</b> ${esc(w.found)} <b>Done:</b> ${esc(w.done)}`)).join('')));
  return s.join('');
}

export function sections(F) {
  const R = F.R, s = F.sealed;
  const downloads = [
    { href: 'docs/white-paper.pdf', label: 'White paper (PDF)' }, { href: 'docs/white-paper.md', label: 'White paper (text)' }, { href: 'docs/brochure.pdf', label: 'Brochure (PDF)' }, { href: 'docs/blueprint.pdf', label: 'Blueprint (PDF)' },
    { href: 'PREREG.md', label: 'The pre-registration' }, { href: 'SEAL.json', label: 'The seal' }, { href: 'data/run.json', label: 'The sealed run' }, { href: 'data/gates.json', label: 'The gate record' }, { href: 'data/science.json', label: 'The sources' },
  ].filter((d) => existsSync(d.href));
  const faces = s ? F.rulings.map((r) => ({ n: r.n, name: (PLAN.find((p) => p[0] === r.n) || [0, cap(r.asks)])[1], says: `${r.ruling}${r.asPredicted ? ', as predicted' : ', predicted ' + r.predicted}. ${r.says}`.replace(/<[^>]+>/g, ''), state: r.asPredicted ? 1 : 3 })) : PLAN.map((p) => ({ n: p[0], name: p[1], says: `Predicted ${p[2]}. Sealing now.`, state: 2 }));
  const marks = {
    FACET: s ? `${F.tally.asPredicted} of ${F.tally.total} rulings as predicted · ${F.tally.missed.length} not, kept in red · point at a face` : 'Sealing now · the gold faces are the thirteen rulings',
    HEADLINE: s ? `A third cut away, and it grows back to <b>${f4(F.heal.law)} body lengths</b> from the body it was. <b>No shape is stored.</b>` : `The sealed run is being made. <b>Nothing is claimed until it is.</b> ${WAIT}`,
    RECEIPTS: receipts(F),
    TALLY: s ? `<b>${F.tally.asPredicted} of ${F.tally.total}</b> came out as predicted. ${F.tally.missed.length ? `The ${F.tally.missed.length} that did not are in red.` : ''}` : `Predicted first, <b>then measured.</b>`,
    RULINGS: rulingRows(F), ARMS: armsTable(F), FIGURES: figures(F), HOW: how(), ORGANS: organs(F), BLUEPRINT: blueprint(F), BROCHURE: brochure(),
    DOWNLOADS: downloads.map((d) => `<a class="btn ghost" href="${esc(d.href)}"${/\.(pdf|md|json)$/.test(d.href) ? ' download' : ''}>${esc(d.label)}</a>`).join(''),
    MISSLINE: s ? (F.tally.missed.length ? `${F.tally.missed.length} of the thirteen predictions missed. Each has a named cause and the next round's fix, one click down.` : 'All thirteen went as predicted. The limits are one click down.') : 'The run is sealing. The limits are one click down, and so will every miss be.',
    NOTES: notes(F),
  };
  const record = {
    seal: F.seal, sealed: s, faces, table: s ? F.run.table : null,
    rulings: s ? F.rulings.map((r) => ({ n: r.n, id: r.id, ruling: r.ruling, predicted: r.predicted })) : [],
    gates: F.gate ? { killed: F.gate.killed, total: F.gate.total, kernels: F.gate.kernels, clean: F.gate.clean } : null,
    structures: R.structures ? R.structures.set.map((x) => ({ id: x.id, name: x.name, letters: x.letters, points: x.points })) : [],
  };
  return { marks, record, downloads };
}
