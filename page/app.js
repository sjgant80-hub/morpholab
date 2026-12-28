// app.js — THE TANK'S HANDS: files, the pointer, buttons, downloads, and the loop that asks the kernels for the next
// tick. It holds no rule of the tank. Every change to a body is a call into the gated kernels above it (KN.*); the
// graphics card only ever takes the field's substeps (page/field-gpu.js), and only after it has given the kernel's
// numbers, exactly, on a body run both ways at the start.
// THE RULER. To say how close a healed body came to the body it was, something has to remember the old outline. That
// one copy lives here, in `ruler`, inside this file's readout. No kernel is ever handed it: the engine's step takes the
// body and nothing else, so the tank cannot grow toward it.
const ML = (() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { MODEL, ARMS } = KN.params;
  const { start, step, stepBody, tock, cutWith, census, ledger } = KN.engine;
  const { whole } = KN.grow, { taken } = KN.cut, { fieldTick } = KN.field, { living } = KN.body;
  const { wiring, absorb } = KN.wire;
  const { healDistance } = KN.chamfer, { sameForm } = KN.shape;
  const { bytesOf, scramble, sample, BUILT_IN } = KN.seed;
  const { genomeOf, traits, write: writeGenome, read: readGenome, nameOf } = KN.genome;
  const { receipt, text: receiptText, check: checkReceipt, bodyDigest, V: RECEIPT_V } = KN.receipt;
  const { toStl } = KN.stl;
  const { TANKS, tankOf, pick } = KN.device;
  const { fold, blind, walk, rungOf, RUNGS: CHAIN_RUNGS } = KN.chain;
  const { residues, looksLikeSequence, calpha, tracePdb } = KN.pdb;
  const { rmsd } = KN.kabsch;
  const { startDisc, stepDisc, divergences } = KN.disc;
  const { KAPPA, PHI } = KN.phi;
  const DISH = { G: 48, r0: 6, plasto: 48, count: 100, first: 256, last: 56, hold: 40 };   // the sealed dish (src/assays.mjs)
  const te = new TextEncoder(), td = new TextDecoder('utf-8', { fatal: false });
  const fmt = (n) => Number(n).toLocaleString('en-GB');

  // ---- the state of the tank's hands ------------------------------------------------------------------------------
  const S = {
    mode: 'body',              // body | chain | disc | replay
    b: null, view: null,       // the body the kernels run, and what is drawn (the same thing, except in chain mode)
    sig: null, seedBytes: null, seedName: `the word ${BUILT_IN}`,
    arm: 'law', tank: TANKS[0], rung: 'laptop', paused: false, tool: 'look',
    cuts: [], ruler: null, quiet: 0, dirty: true,
    engine: 'cpu', adapter: 'CPU kernel', card: null, why: 'starting',
    chain: null, run: null, grows: 0, pending: true,
    frames: 0, ticks: 0, fps: 0, tps: 0, gpuMs: 0, cpuMs: 0, tickMs: 0, fieldOn: 'cpu', cardSays: '', last: { heal: null, form: null, at: 0 },
  };
  const jobs = [];                                                   // what the hands ask for, done between ticks
  const act = (fn) => new Promise((done) => { jobs.push(() => { try { done(fn()); } catch (e) { say('That did not work: ' + String(e && e.message || e)); done(null); } }); });
  const say = (html) => { $('say').innerHTML = html; };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---- which tank, on which engine ---------------------------------------------------------------------------------
  const facts = () => ({ gpu: S.engine === 'gpu' || (S.pending && !!navigator.gpu), cores: navigator.hardwareConcurrency, touch: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches, width: window.innerWidth });
  function chooseTank() {
    const v = $('size').value, p = pick(facts());
    S.rung = v === 'auto' ? p.rung : v; S.tank = tankOf(S.rung);
    return S.tank;
  }

  // ---- planting ------------------------------------------------------------------------------------------------------
  function reset() { S.cuts = []; S.ruler = null; S.quiet = 0; S.dirty = true; S.chain = null; S.run = null; S.last = { heal: null, form: null, at: 0 }; $('rHealRow').hidden = true; $('rFormRow').hidden = true; }
  /** plant(bytes, name, sig) → a new body from a file's bytes (or from a genome handed in as it is). */
  function plant(bytes, name, sig) {
    reset();
    S.seedBytes = bytes; S.seedName = name;
    const arm = $('arm').value;
    if (arm === 'disc') return plantDisc(sig || genomeOf(bytes));
    S.arm = ARMS[arm] ? arm : 'law';
    S.sig = sig || genomeOf(ARMS[S.arm].scramble && bytes ? scramble(bytes, 1) : bytes);
    const t = chooseTank();
    S.b = start({ arm: S.arm, genome: S.sig, G: t.G, rungs: t.rungs, r1sq: t.r1sq });
    S.view = S.b; S.mode = 'body';
    labels('cells', 'rungs', 'product');
    say(`A body is growing from <i>${esc(name)}</i>. Genome ${nameOf(S.sig).slice(0, 12)}. ${ARMS[S.arm].removes === 'nothing' ? '' : 'This one has ' + esc(ARMS[S.arm].what) + '.'}`);
  }
  function plantDisc(sig) {
    S.sig = sig; S.arm = 'disc';
    S.b = startDisc({ key: traits(sig).key, ...DISH });
    S.view = S.b; S.mode = 'disc';
    labels('cells', 'organisers', 'angle');
    say('A flat sheet of cells. An organiser rises wherever the others are felt least. Nothing here is told an angle: watch the one it settles on.');
  }
  const again = () => (S.mode === 'chain' && S.chain ? plantChain(S.chain.seq, S.chain.name, S.chain.target) : S.seedBytes || S.sig ? plant(S.seedBytes, S.seedName, S.seedBytes ? null : S.sig) : plant(bytesOf(BUILT_IN), `the word ${BUILT_IN}`));
  function labels(a, b, c) { $('rLab').textContent = a; $('rRungsLab').textContent = b; $('rProductLab').textContent = c; }

  // ---- the chain mode ------------------------------------------------------------------------------------------------
  // what is drawn for a chain: one sphere a residue on the lattice the chain was grown on, coloured by the rung it was
  // placed on; the residues that shun water glow
  function chainView(f, G) {
    const N = G * G * G, n = f.path.length, mid = [0, 0, 0];
    for (const p of f.path) { mid[0] += p[0]; mid[1] += p[1]; mid[2] += p[2]; }
    const off = mid.map((m) => Math.round(G / 2 - m / Math.max(1, n)));
    return { G, N, alive: new Uint8Array(N), flag: new Uint8Array(N), lobe: new Int16Array(N).fill(-1), org: Array.from({ length: CHAIN_RUNGS }, (_, r) => ({ level: r })), r2ByLevel: new Array(CHAIN_RUNGS + 1).fill(0), cells: 0, off, shown: 0 };
  }
  function reveal(c, upTo) {
    const v = c.view, G = v.G;
    while (v.shown < upTo && v.shown < c.f.path.length) {
      const p = c.f.path[v.shown], x = p[0] + v.off[0], y = p[1] + v.off[1], z = p[2] + v.off[2];
      if (x >= 0 && y >= 0 && z >= 0 && x < G && y < G && z < G) { const i = x + G * (y + G * z); v.alive[i] = 1; v.lobe[i] = rungOf(v.shown, c.f.path.length); v.flag[i] = KN.chain.shuns(c.f.letters[v.shown]) ? 1 : 0; v.cells += 1; }
      v.shown += 1;
    }
  }
  function plantChain(seqIn, name, target) {
    const f = fold(seqIn);
    if (f.path.length < 2) { say('That is not a protein sequence: it needs at least two of the twenty one-letter residues.'); return; }
    reset();
    S.mode = 'chain'; S.arm = 'chain'; S.b = null; S.seedBytes = te.encode(f.letters); S.seedName = name; S.sig = genomeOf(S.seedBytes);
    S.chain = { seq: f.letters, name, f, target: target && target.points.length === f.path.length ? target : null, view: chainView(f, 64), controls: null };
    S.view = S.chain.view;
    labels('residues', 'rungs', 'pairs touching');
    $('seq').value = f.letters; if (!S.chain.target) $('real').value = '';
    $('chainSay').textContent = 'Growing the chain. It is not a structure predictor: it is measured against real structures and the error is shown.';
    say(`A chain of ${f.path.length} residues from <i>${esc(name)}</i>, grown up seven rungs. It tried ${fmt(f.explored)} shapes of about 10<sup>${Math.round((f.path.length - 2) * Math.log10(4.68))}</sup>. This is not a structure predictor.`);
  }
  // the two controls, and the distance to the real structure when one was given: worked out once the chain is shown
  function chainControls(c) {
    const b = blind(c.seq), walks = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => walk(c.seq, k));
    const out = { blindScore: b.score, ladder: null, blind: null, walk: null };
    if (c.target) {
      out.ladder = rmsd(c.f.points, c.target.points); out.blind = rmsd(b.points, c.target.points);
      const w = walks.map((x) => rmsd(x.points, c.target.points)).filter(Number.isFinite); out.walk = w.length ? w.reduce((s, x) => s + x, 0) / w.length : null;
    }
    c.controls = out;
    $('chainSay').textContent = c.target ? `Against ${c.target.name}: the ladder's chain is ${out.ladder.toFixed(2)} angstroms from the real structure; with the sequence hidden ${out.blind.toFixed(2)}; a random walk ${out.walk === null ? 'none finished' : out.walk.toFixed(2)}. It is not a structure predictor.` : `It holds ${c.f.score} touching pairs of water-shunning residues; with the sequence hidden the same search holds ${out.blindScore} of any kind. Choose a real protein to see the distance to its structure. It is not a structure predictor.`;
  }

  // ---- one tick -------------------------------------------------------------------------------------------------------
  const QUIET = 200;                                                 // ticks with nothing born and nothing lost before the tank rests
  function settle(did) { S.quiet = did.made + did.filled + did.fired + did.regrown + did.starved + did.copied === 0 ? S.quiet + 1 : 0; }
  const resting = () => S.mode === 'body' && S.quiet >= QUIET && (whole(S.b) || S.b.cut);
  // THE FIELD GOES WHERE IT IS FASTER. The card and the kernel give the same numbers, so which one takes a tick changes
  // nothing but the time it takes. Each is timed on the body as it is; every 64 ticks the other is given three ticks
  // to show what it can do at this size; the faster one keeps the field.
  const pace = { cpu: 0, gpu: 0, n: 0, use: 'gpu', trial: 3 };
  const cardFits = (b) => S.card !== null && !S.card.lost && b.used <= S.card.cap && b.C === S.card.C;
  async function tickBody() {
    const b = S.b, other = pace.use === 'gpu' ? 'cpu' : 'gpu', path = !cardFits(b) ? 'cpu' : pace.trial > 0 ? (pace.trial > 3 ? pace.use : other) : pace.use, t0 = performance.now();
    if (path === 'gpu') {
      const did = stepBody(b);
      S.card.load(b.S, b.used);
      const got = await S.card.tick(wiring(b), MODEL.SUB);
      if (got !== null && absorb(b, got)) { tock(b); settle(did); }
      else {
        // the card gave nothing back: this tick is finished on the kernel, and the kernel keeps the field from here
        S.card = null; S.engine = 'cpu'; S.adapter = 'CPU kernel'; S.why = 'CPU kernel: the graphics card stopped answering';
        fieldTick(b, living(b)); tock(b); settle(did);
      }
    } else settle(step(b));
    const ms = performance.now() - t0;
    pace[path] = pace[path] === 0 ? ms : pace[path] + (ms - pace[path]) * 0.4;
    S.gpuMs = pace.gpu; S.cpuMs = pace.cpu; S.fieldOn = path;
    if (!cardFits(b)) return;
    pace.n += 1;
    if (pace.trial > 0) { pace.trial -= 1; if (pace.trial === 0) { pace.use = pace.cpu > 0 && pace.cpu < pace.gpu ? 'cpu' : 'gpu'; S.why = pace.use === 'gpu' ? S.cardSays : `CPU kernel: faster than the card at this size (${pace.cpu.toFixed(0)} ms a tick against ${pace.gpu.toFixed(0)})`; } }
    else if (pace.n % 64 === 0) pace.trial = 3;
  }
  async function tickOnce() {
    if (S.mode === 'body') return tickBody();
    if (S.mode === 'disc') { stepDisc(S.b); return; }
    if (S.mode === 'replay') {
      const left = KN.replay.turn(S.run, 1);
      if (left === 0) finishReplay();
      return;
    }
    if (S.mode === 'chain') { const c = S.chain; reveal(c, c.view.shown + (c.f.path.length > 150 ? 3 : 1)); if (c.view.shown >= c.f.path.length && c.controls === null) chainControls(c); }
  }
  const wants = () => !S.paused && (S.mode === 'body' ? !resting() : S.mode === 'disc' ? S.b.disc.made < S.b.disc.count : S.mode === 'replay' ? true : S.mode === 'chain' ? S.chain.controls === null : false);
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  async function loop() {
    for (;;) {
      while (jobs.length) { jobs.shift()(); S.dirty = true; }
      const t0 = performance.now();
      let n = 0;
      while (wants() && jobs.length === 0 && performance.now() - t0 < 11) { await tickOnce(); n++; if (S.mode === 'chain') break; }
      if (n > 0) { S.ticks += n; S.dirty = true; S.tickMs += ((performance.now() - t0) / n - S.tickMs) * 0.1; }
      await frame();
    }
  }

  /** bench(kind, n) → the mean milliseconds of n ticks of the body in the tank, back to back, with the field on the
   *  graphics card ('gpu': each tick waited for until the card has finished and its numbers are back) or on the CPU
   *  kernel ('cpu'). For the frame-rate ladder (scripts/fps.mjs); the tank must be paused. */
  async function bench(kind, n) {
    const b = S.b, t0 = performance.now();
    if (S.mode !== 'body' || !b || (kind === 'gpu' && !cardFits(b))) return NaN;
    for (let k = 0; k !== n; k++) {
      if (kind === 'gpu') { stepBody(b); S.card.load(b.S, b.used); const got = await S.card.tick(wiring(b), MODEL.SUB); if (got === null || !absorb(b, got)) return NaN; tock(b); }
      else step(b);
    }
    return (performance.now() - t0) / n;
  }

  // ---- drawing, and the readout ------------------------------------------------------------------------------------
  let tank = null, lastFrame = 0, lastRead = 0, meter = { t: 0, frames: 0, ticks: 0 };
  function draw(now) {
    requestAnimationFrame(draw);
    if (!tank || !S.view) return;
    const dt = Math.min(0.1, (now - (lastFrame || now)) / 1000); lastFrame = now;
    if (S.dirty) { tank.set(S.view, now); S.dirty = false; S.changed = now; }
    else if (now - (S.changed || 0) < 500) tank.set(S.view, now);            // let the newborn swell and the embers fade
    tank.draw(dt);
    S.frames++;
    if (now - meter.t >= 1000) { S.fps = ((S.frames - meter.frames) * 1000) / (now - meter.t); S.tps = ((S.ticks - meter.ticks) * 1000) / (now - meter.t); meter = { t: now, frames: S.frames, ticks: S.ticks }; }
    if (now - lastRead > 240) { lastRead = now; readout(now); }
  }
  const pips = (rungs) => rungs.map((r) => `<i class="${r.whole ? 'whole' : r.alive === 0 ? '' : r.alive < r.of ? 'short' : 'wrong'}" title="rung ${r.rung}: ${r.alive} of ${r.of} organisers"></i>`).join('');
  function readout(now) {
    $('rRate').textContent = `${Math.round(S.fps)} fps · ${S.tps >= 10 ? Math.round(S.tps) : S.tps.toFixed(1)} ticks a second`;
    $('rEngine').textContent = S.why;
    if (S.mode === 'chain') {
      const c = S.chain, n = c.f.path.length, k = c.view.shown;
      $('rCells').textContent = fmt(k); $('rRungs').textContent = `${k ? rungOf(k - 1, n) + 1 : 0} of ${rungOf(n - 1, n) + 1}`;
      $('rPips').innerHTML = c.f.rungs.map((r) => `<i class="${k && rungOf(k - 1, n) >= r.rung ? 'whole' : ''}" title="rung ${r.rung}: ${r.residues} residues, ${fmt(r.explored)} shapes tried, ${r.kept} kept"></i>`).join('');
      $('rProduct').textContent = String(c.f.score); $('rTick').textContent = fmt(c.f.explored) + ' tried';
      const got = c.controls && c.controls.ladder !== null;
      $('rHealRow').hidden = !got; if (got) { $('rHealLab').textContent = 'from the real structure'; $('rHeal').textContent = c.controls.ladder.toFixed(2) + ' angstroms'; }
      return;
    }
    const b = S.mode === 'replay' ? S.run.b : S.b;
    $('rCells').textContent = fmt(b.cells); $('rTick').textContent = fmt(b.tick) + (S.mode === 'body' && resting() ? ' · at rest' : S.paused ? ' · paused' : '');
    if (S.mode === 'disc') {
      const a = divergences(b), held = a.slice(-DISH.hold), mean = held.length ? held.reduce((s, x) => s + x, 0) / held.length : 0;
      $('rRungs').textContent = `${b.disc.made} of ${b.disc.count}`; $('rPips').innerHTML = '';
      $('rProduct').textContent = held.length >= 5 ? mean.toFixed(1) + ' degrees' : 'not yet';
      return;
    }
    const c = census(b), deep = c.rungs.filter((r) => r.whole).length, gap = c.drift;
    $('rRungs').textContent = `${deep} of ${c.rungs.length}`; $('rPips').innerHTML = pips(c.rungs);
    $('rProduct').textContent = gap === 0 ? '1 exactly' : Number.isFinite(gap) ? `1 ± ${gap.toExponential(0)}` : 'broken';
    $('rProduct').title = deep ? `rung ${deep - 1}: ${Math.pow(PHI, deep - 1).toFixed(3)} times the density, ${Math.pow(KAPPA, deep - 1).toFixed(4)} of the signal` : '';
    if (S.ruler && S.mode === 'body') {
      // the distance is exact and takes a moment to work out: once a second while the body is changing, and once more at rest
      if (S.last.heal === null || (now - S.last.at > 1000 && S.last.tick !== b.tick)) { S.last = { heal: healDistance(b.alive, S.ruler.before, b.G), form: sameForm(b.alive, S.ruler.before, b.G), at: now, tick: b.tick }; }
      $('rHealRow').hidden = false; $('rFormRow').hidden = false; $('rHealLab').textContent = 'from the body before the cut';
      $('rHeal').textContent = S.last.heal.toFixed(4) + ' body lengths'; $('rForm').textContent = S.last.form.toFixed(3);
    }
  }

  // ---- cutting ----------------------------------------------------------------------------------------------------------
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /** makeCut(record) → the cut is made by the engine, written down with its tick, and the ruler takes the outline the
   *  body had before its first cut. A record that takes no cell changes nothing. */
  function makeCut(rec) {
    const b = S.b;
    if (S.mode !== 'body' || !b) return 0;
    if (taken(b, rec).length === 0) return 0;
    if (S.ruler === null) S.ruler = { before: b.alive.slice(), cells: b.cells };
    const r = cutWith(b, rec);
    S.cuts.push({ tick: b.tick, ...rec }); S.quiet = 0; S.last.heal = null;
    return r.removed;
  }
  /** cutAlong(x0, y0, x1, y1) → the plane through the eye and the line drawn on the screen; the smaller side dies. */
  function cutAlong(x0, y0, x1, y1) {
    const b = S.b;
    if (S.mode !== 'body') { say('Cutting is for bodies. Grow one, then cut it.'); return 0; }
    const a = tank.ray(x0, y0), c = tank.ray(x1, y1), n = cross(a.dir, c.dir), len = Math.hypot(n[0], n[1], n[2]);
    if (len < 1e-3) { say('Drag a longer line across the body.'); return 0; }
    const u = [n[0] / len, n[1] / len, n[2] / len], half = b.G / 2, mid = [tank.eye.target[0] + half, tank.eye.target[1] + half, tank.eye.target[2] + half];
    const d = (mid[0] - a.from[0]) * u[0] + (mid[1] - a.from[1]) * u[1] + (mid[2] - a.from[2]) * u[2];
    const p = [Math.round(mid[0] - d * u[0]), Math.round(mid[1] - d * u[1]), Math.round(mid[2] - d * u[2])], q = [Math.round(u[0] * 1024), Math.round(u[1] * 1024), Math.round(u[2] * 1024)];
    const one = { kind: 'half', px: p[0], py: p[1], pz: p[2], nx: q[0], ny: q[1], nz: q[2] }, other = { kind: 'half', px: p[0], py: p[1], pz: p[2], nx: -q[0], ny: -q[1], nz: -q[2] };
    const na = taken(b, one).length, nb = taken(b, other).length;
    if (na === 0 || nb === 0) { say('That line missed the body. Drag it across the middle.'); return 0; }
    const removed = makeCut(na <= nb ? one : other);
    say(`${fmt(removed)} cells cut away, ${Math.round((100 * removed) / (removed + b.cells))} per cent of the body. ${ARMS[S.arm].junctions ? 'The cells at the wound are firing.' : 'With no junctions, no cell knows it happened.'}`);
    return removed;
  }
  const BRUSH_R2 = 6;
  function dab(site) {
    if (S.mode !== 'body') return 0;
    const b = S.b, G = b.G, x = site % G, y = ((site - x) / G) % G, z = (site - x - G * y) / (G * G);
    return makeCut({ kind: 'ball', x, y, z, r2: BRUSH_R2 });
  }

  // ---- the pointer ------------------------------------------------------------------------------------------------------
  function setTool(t) {
    S.tool = t;
    for (const [id, name] of [['toolLook', 'look'], ['toolCut', 'cut'], ['toolBrush', 'brush']]) $(id).setAttribute('aria-pressed', String(name === t));
    $('view').className = t === 'look' ? '' : t;
  }
  function pointers() {
    const cv = $('view'), line = $('cutline'), down = new Map();
    let drag = null, pinch = 0;
    const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const showLine = (x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0; line.style.display = 'block'; line.style.left = x0 + 'px'; line.style.top = y0 + 'px'; line.style.width = Math.hypot(dx, dy) + 'px'; line.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`; };
    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture(e.pointerId); down.set(e.pointerId, at(e));
      if (down.size === 2) { const [p, q] = [...down.values()]; pinch = Math.hypot(p[0] - q[0], p[1] - q[1]); drag = null; line.style.display = 'none'; return; }
      const [x, y] = at(e); drag = { x0: x, y0: y, x, y, sites: new Set() };
      if (S.tool === 'brush' && S.mode === 'body') { const s = tank.hit(S.b, x, y); if (s >= 0) { drag.sites.add(s); act(() => dab(s)); } }
    });
    cv.addEventListener('pointermove', (e) => {
      if (!down.has(e.pointerId)) return;
      const [x, y] = at(e); down.set(e.pointerId, [x, y]);
      if (down.size === 2) { const [p, q] = [...down.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch > 0 && d > 0) tank.zoom(pinch / d); pinch = d; return; }
      if (!drag) return;
      if (S.tool === 'look') tank.orbit(x - drag.x, y - drag.y);
      else if (S.tool === 'cut') showLine(drag.x0, drag.y0, x, y);
      else if (S.tool === 'brush' && S.mode === 'body') { const s = tank.hit(S.b, x, y); if (s >= 0 && !drag.sites.has(s)) { drag.sites.add(s); act(() => dab(s)); } }
      drag.x = x; drag.y = y;
    });
    const up = (e) => {
      if (!down.has(e.pointerId)) return;
      down.delete(e.pointerId); pinch = 0;
      if (!drag) return;
      const d = drag; drag = null; line.style.display = 'none';
      if (S.tool === 'cut' && Math.hypot(d.x - d.x0, d.y - d.y0) > 12) act(() => cutAlong(d.x0, d.y0, d.x, d.y));
      if (S.tool === 'brush' && d.sites.size > 0) act(() => say(`A hole painted through it: ${d.sites.size} dabs. ${S.mode === 'body' && ARMS[S.arm].junctions ? 'Watch it close.' : ''}`));
      if (S.tool === 'brush' && d.sites.size === 0 && S.mode !== 'body') say('Painting a hole is for bodies. Grow one, then cut it.');
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); tank.zoom(e.deltaY > 0 ? 1.08 : 1 / 1.08); }, { passive: false });
  }

  // ---- files in ---------------------------------------------------------------------------------------------------------
  const magic = (b, m) => b.length >= m.length && m.every((v, i) => b[i] === v);
  /** take(bytes, name) → what the file is decides what the tank does with it: a replay file or a receipt is made again
   *  and checked, a genome is grown as it is, a sequence or a structure becomes a chain, and anything else is a seed. */
  function take(bytes, name) {
    if (magic(bytes, KN.vault.VMAGIC)) {
      const v = KN.vault.unpack(bytes, () => null, { max: 1 << 22 });
      if (!v.ok || v.entries.length === 0) { say(`<i>${esc(name)}</i> is a LIGHT vault this tank cannot open: ${esc(v.why || 'it is empty')}.`); return; }
      return takeReceipt(td.decode(v.entries[0].bytes), name);
    }
    const text = bytes.length <= 4000000 ? td.decode(bytes) : '';
    if (text.includes(RECEIPT_V)) return takeReceipt(text, name);
    const g = text ? readGenome(text) : { ok: false };
    if (g.ok) { $('arm').value = S.arm === 'disc' || !ARMS[S.arm] ? 'law' : S.arm; plant(null, `the genome ${nameOf(g.sig).slice(0, 12)}`, g.sig); say(`The genome in <i>${esc(name)}</i>, grown again: the same body, on any machine.`); return; }
    const lower = name.toLowerCase();
    if (/\.(pdb|ent)$/.test(lower)) { const t = calpha(text); if (t.points.length >= 5) { const seq = t.letters.replace(/X/g, ''); if (seq.length === t.points.length) return plantChain(seq, name, { name, points: t.points }); return plantChain(seq, name, null); } }
    if (/\.(fasta|fa|faa|seq)$/.test(lower) || looksLikeSequence(text)) { const seq = residues(text); if (seq.length >= 2) return plantChain(seq, name, null); }
    if ($('arm').value === 'disc' && S.mode !== 'disc') $('arm').value = 'law';
    plant(bytes, `${name} (${fmt(bytes.length)} bytes)`);
  }
  function takeReceipt(text, name) {
    const c = checkReceipt(text);
    if (!c.ok) { say(`<i>${esc(name)}</i>: ${esc(c.why)}.`); return; }
    const o = KN.replay.open(c.receipt);
    if (!o.ok) { say(`<i>${esc(name)}</i> is a whole receipt, and it cannot be made again here: ${esc(o.why)}.`); return; }
    reset();
    S.mode = 'replay'; S.run = o.run; S.run.receipt = c.receipt; S.run.name = name; S.view = o.run.b; S.b = o.run.b;
    labels('cells', 'rungs', 'product');
    say(`Making <i>${esc(name)}</i> again: ${fmt(c.receipt.ticks)} ticks, ${c.receipt.cuts.length} cuts, from its genome alone.`);
  }
  function finishReplay() {
    const v = KN.replay.verdict(S.run), r = S.run.receipt;
    // the body made again becomes the tank's body: it can be cut, measured and exported like any other
    S.mode = 'body'; S.b = S.run.b; S.view = S.b; S.sig = readGenome(r.genome.text).sig; S.arm = r.arm; S.cuts = r.cuts.map((c) => ({ ...c })); S.seedBytes = null; S.seedName = `the receipt ${S.run.name}`;
    S.tank = { ...S.tank, G: r.tank.sites, rungs: r.tank.rungs, r1sq: r.tank.lobe }; S.quiet = QUIET;
    say(v.same ? `Made again: <i>the same body, site for site</i>. Its digest is ${v.digest.slice(0, 16)}, as the receipt says.` : v.expected === null ? `Made again. The receipt carries no body digest to hold it to; this body's is ${v.digest.slice(0, 16)}.` : `Made again, and it is <i>not</i> the body the receipt names: ${v.digest.slice(0, 16)} here, ${String(v.expected).slice(0, 16)} there.`);
  }
  async function readFile(file) {
    if (!file) return;
    if (file.size > 256 * 1024 * 1024) { say('That file is over 256 MB. The tank reads the whole file to take its hash: choose a smaller one.'); return; }
    const bytes = new Uint8Array(await file.arrayBuffer());
    act(() => take(bytes, file.name || 'a file'));
  }

  // ---- files out --------------------------------------------------------------------------------------------------------
  function download(name, data, type) {
    const url = URL.createObjectURL(new Blob([data], { type })), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    S.lastDownload = { name, bytes: typeof data === 'string' ? te.encode(data).length : data.length };
    return S.lastDownload;
  }
  const stem = () => 'morpholab-' + nameOf(S.sig).slice(0, 12);
  const mask = () => (S.mode === 'chain' ? S.chain.view.alive : S.b.alive), side = () => (S.mode === 'chain' ? S.chain.view.G : S.b.G);
  function numbers() {
    if (S.mode === 'chain') { const c = S.chain; return { residues: c.f.path.length, pairs: c.f.score, tried: c.f.explored, rungs: c.f.rungs.length, ladderAngstroms: c.controls ? c.controls.ladder : null, blindAngstroms: c.controls ? c.controls.blind : null, walkAngstroms: c.controls ? c.controls.walk : null }; }
    const b = S.b;
    if (S.mode === 'disc') { const a = divergences(b), held = a.slice(-DISH.hold); return { cells: b.cells, organisers: b.disc.made, angle: held.length ? held.reduce((s, x) => s + x, 0) / held.length : null, angles: a.length }; }
    const c = census(b);
    return { cells: c.cells, organisers: c.organisers, rungsWhole: c.rungs.filter((r) => r.whole).length, rungs: c.rungs.length, whole: c.whole, product: c.drift, healDistance: S.ruler ? healDistance(b.alive, S.ruler.before, b.G) : null, sameForm: S.ruler ? sameForm(b.alive, S.ruler.before, b.G) : null, cellsBeforeFirstCut: S.ruler ? S.ruler.cells : null };
  }
  /** theReceipt() → the run in the tank, written down. A body's receipt can be made again (kernel/replay.mjs); a chain
   *  or a disc is written down with its own numbers and what it was grown from. */
  function theReceipt() {
    if (S.mode === 'body' || S.mode === 'replay') { const b = S.b; return receiptText(receipt({ genome: writeGenome(S.sig), arm: S.arm, G: b.G, channels: b.C, rungs: b.tree.rungs, r1sq: b.org[0].r2, adapter: S.adapter, ticks: b.tick, cuts: S.cuts, numbers: numbers(), body: bodyDigest(b) })); }
    const base = { v: S.mode === 'chain' ? 'morpholab-chain/1' : 'morpholab-disc/1', genome: { name: nameOf(S.sig), text: writeGenome(S.sig) }, adapter: 'CPU kernel', numbers: numbers() };
    if (S.mode === 'chain') return JSON.stringify({ ...base, sequence: S.chain.seq, rungs: S.chain.f.rungs, path: S.chain.f.path, against: S.chain.target ? S.chain.target.name : null }, null, 1) + '\n';
    return JSON.stringify({ ...base, dish: DISH, ticks: S.b.tick, angles: divergences(S.b).map((x) => Math.round(x * 100) / 100) }, null, 1) + '\n';
  }
  const exports_ = {
    genome: () => download(stem() + '.foldsig.json', writeGenome(S.sig), 'application/json'),
    stl: () => download(stem() + '.stl', toStl(mask(), side(), 1, stem()), 'model/stl'),
    receipt: () => download(stem() + '.receipt.json', theReceipt(), 'application/json'),
    replay: () => { const p = KN.vault.pack([{ path: 'receipt.json', bytes: te.encode(theReceipt()) }]); if (!p.ok) { say('The replay file could not be written: ' + esc(p.why)); return null; } return download(stem() + '.light', p.bytes, 'application/octet-stream'); },
    pdb: () => (S.mode === 'chain' ? download(stem() + '.pdb', tracePdb(S.chain.f.points, S.chain.seq, S.chain.name), 'chemical/x-pdb') : (say('The PDB is the chain\'s. Grow a sequence first: open Sequence.'), null)),
  };
  const told = { genome: 'The genome: a foldsig, a few hundred bytes. Drop it on any tank and the same body grows.', stl: 'The body as an STL, one millimetre a cell: it goes straight to a slicer.', receipt: 'The receipt: the genome, every parameter, every cut and its tick, every number, the adapter, and the digest of this body.', replay: 'The replay file: the receipt, in LIGHT. Drop it on any tank and the whole run is made again and checked.', pdb: 'The chain as a PDB file, C-alpha atoms on the lattice.' };
  const out = (kind) => act(() => { const d = exports_[kind](); if (d) say(`${told[kind]} <i>${esc(d.name)}</i>, ${fmt(d.bytes)} bytes.`); return d; });

  // ---- the graphics card: taken on only if it gives the kernel's numbers ----------------------------------------
  async function tryCard() {
    if (typeof FieldGPU === 'undefined' || !navigator.gpu) { S.why = 'CPU kernel: this browser has no WebGPU'; return; }
    try {
      const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (!adapter) { S.why = 'CPU kernel: no graphics adapter answered'; return; }
      const info = adapter.info || {}, name = [info.vendor, info.architecture, info.description].filter(Boolean).join(' ') || 'graphics adapter';
      const device = await adapter.requestDevice();
      // the same small body, run both ways: every channel, voltage and reading of every cell must be the kernel's
      const a = start({ arm: 'law', key: 7, G: 14, rungs: 3, r1sq: 6 }), b = start({ arm: 'law', key: 7, G: 14, rungs: 3, r1sq: 6 });
      const card = await FieldGPU.make(device, { C: a.C, stages: a.stages, cap: 16384, model: MODEL, sign: a.sign });
      let same = true, checks = 0;
      for (let t = 0; t !== 30 && same; t++) {
        step(a); stepBody(b); card.load(b.S, b.used);
        const got = await card.tick(wiring(b), MODEL.SUB);
        if (got === null || !absorb(b, got)) { same = false; break; }
        tock(b);
        for (const i of living(a)) { const fa = a.slot[i] * a.C, fb = b.slot[i] * b.C; for (let c = 0; c !== a.C; c++) { checks++; if (a.S[fa + c] !== b.S[fb + c]) same = false; } if (a.V[i] !== b.V[i] || a.E[i] !== b.E[i] || a.amp[i] !== b.amp[i]) same = false; }
      }
      if (same && bodyDigest(a) === bodyDigest(b)) { S.card = card; S.engine = 'gpu'; S.adapter = name; S.cardSays = `graphics card: ${name} · ${fmt(checks)} numbers checked against the kernel`; S.why = S.cardSays; S.selfCheck = { checks, same: true }; pace.trial = 6; }
      else { card.destroy(); S.why = 'CPU kernel: the graphics card gave a different number, so it was refused'; S.selfCheck = { checks, same: false }; }
    } catch (e) { S.why = 'CPU kernel: the graphics card could not be started'; }
  }

  // ---- the buttons ------------------------------------------------------------------------------------------------------
  function wire() {
    $('file').addEventListener('change', (e) => { readFile(e.target.files[0]); e.target.value = ''; });
    $('growOne').addEventListener('click', () => act(() => { const f = sample(S.grows++); if ($('arm').value === 'disc') $('arm').value = 'law'; plant(f.bytes, `a built-in file, ${f.name}`); }));
    const word = () => { const w = $('word').value.trim(); if (!w) { say('Type a word first: any word is a seed.'); $('word').focus(); return; } act(() => plant(bytesOf(w), `the word ${w}`)); };
    $('growWord').addEventListener('click', word);
    $('word').addEventListener('keydown', (e) => { if (e.key === 'Enter') word(); e.stopPropagation(); });
    $('toolLook').addEventListener('click', () => setTool('look'));
    $('toolCut').addEventListener('click', () => { setTool('cut'); say('Drag a line across the body. The smaller side is cut away.'); });
    $('toolBrush').addEventListener('click', () => { setTool('brush'); say('Paint on the body. Every dab cuts a hole through it.'); });
    // another arm is another body from the same seed: choosing one leaves the chain mode
    $('arm').addEventListener('change', () => act(() => (S.seedBytes || S.sig ? plant(S.seedBytes, S.seedName, S.seedBytes ? null : S.sig) : plant(bytesOf(BUILT_IN), `the word ${BUILT_IN}`))));
    $('size').addEventListener('change', () => act(again));
    $('pause').addEventListener('click', () => { S.paused = !S.paused; $('pause').textContent = S.paused ? 'Resume' : 'Pause'; });
    $('again').addEventListener('click', () => act(again));
    $('exGenome').addEventListener('click', () => out('genome'));
    $('exStl').addEventListener('click', () => out('stl'));
    $('exReceipt').addEventListener('click', () => out('receipt'));
    $('exReplay').addEventListener('click', () => out('replay'));
    $('exPdb').addEventListener('click', () => out('pdb'));
    $('foldIt').addEventListener('click', () => { const seq = residues($('seq').value); if (seq.length < 2) { $('chainSay').textContent = 'Paste a sequence first: one letter a residue, at least two.'; return; } act(() => plantChain(seq, 'the sequence you pasted', null)); });
    for (const s of (DATA && DATA.structures) || []) { const o = document.createElement('option'); o.value = s.id; o.textContent = `${s.name} (${s.id}, ${s.letters.length} residues)`; $('real').appendChild(o); }
    $('real').addEventListener('change', () => { const s = ((DATA && DATA.structures) || []).find((x) => x.id === $('real').value); if (s) act(() => plantChain(s.letters, `${s.name}, PDB ${s.id}`, { name: `${s.name} (PDB ${s.id})`, points: s.points })); });
    $('seq').addEventListener('keydown', (e) => e.stopPropagation());
    // dropping a file anywhere on the tank
    const tankEl = $('tank'), veil = $('dropveil');
    let depth = 0;
    tankEl.addEventListener('dragenter', (e) => { e.preventDefault(); depth++; veil.classList.add('on'); });
    tankEl.addEventListener('dragover', (e) => e.preventDefault());
    tankEl.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (depth === 0) veil.classList.remove('on'); });
    tankEl.addEventListener('drop', (e) => { e.preventDefault(); depth = 0; veil.classList.remove('on'); readFile(e.dataTransfer.files[0]); });
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === 'c') $('toolCut').click(); else if (k === 'b') $('toolBrush').click(); else if (k === 'l') $('toolLook').click(); else if (k === 'p') $('pause').click(); else if (k === 'g') $('growOne').click();
    });
    // one pop-up at a time
    for (const id of ['chainBox', 'codex']) $(id).addEventListener('toggle', () => { if ($(id).open) for (const other of ['chainBox', 'codex']) if (other !== id) $(other).open = false; });
  }

  // ---- the panels under the tank: the house kit, and the record judged again here ---------------------------------
  function panels() {
    const crystal = KN.crystal.mount($('crystal'), { energy: 0.9 }), faces = (DATA && DATA.faces) || [];
    if (crystal) {
      crystal.setFaces(Array.from({ length: 32 }, (_, i) => (faces[i] ? faces[i].state : 0)));
      const rest = $('facet').innerHTML;
      crystal.onHover((i) => { $('facet').innerHTML = i >= 0 && faces[i] ? `<b>${esc(faces[i].n)} · ${esc(faces[i].name)}</b> · ${esc(faces[i].says)}` : rest; });
      KN.house.bindScroll(crystal, 0.9);
    }
    KN.house.reveal(document); KN.house.light(document);
    const again = $('rejudge');
    if (again) again.addEventListener('click', () => {
      const t = DATA && DATA.table, j = t ? KN.verdict.judge(t) : null;
      $('rejudgeOut').textContent = j ? 'Judged again, here, by the kernel on this page: ' + [...j.measures, ...j.bands, ...j.patterns].sort((a, b) => a.n - b.n).map((r) => `${r.n} ${r.ruling}`).join(' · ') : 'The sealed table is not on this page yet.';
    });
  }

  // ---- start --------------------------------------------------------------------------------------------------------------
  const ready = (async () => {
    tank = Tank.make($('view'));
    if (!tank) { say('This browser has no WebGL2, so the tank cannot be drawn here. The kernels still run: every export works.'); }
    wire(); if (tank) pointers(); panels();
    plant(bytesOf(BUILT_IN), `the word ${BUILT_IN}`);             // already growing before anyone touches a control
    requestAnimationFrame(draw);
    loop();
    await tryCard(); S.pending = false;
    if ($('size').value === 'auto' && pick(facts()).rung !== S.rung) act(again);   // the card may have changed which tank this device gets
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
    return true;
  })();

  return { S, ready, act, take, plant, plantChain, cutAlong, makeCut, out, theReceipt, numbers, resting, bench, pace, get tank() { return tank; } };
})();
