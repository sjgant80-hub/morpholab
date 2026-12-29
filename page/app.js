// app.js — THE TANK'S HANDS: files, the pointer, buttons, downloads, and the loop that asks for the next tick. It
// holds no rule of the tank. Every change to a body is a call into the gated kernels above it (KN.*); the graphics
// card only ever takes the field's substeps (page/field-gpu.js), and only after it has given the kernel's numbers,
// exactly, on a body run both ways at the start.
// THE TICKING IS DONE BESIDE THE PAGE. A worker (page/sim.js), made of the same kernel text, holds the body and ticks
// it; after its ticks it sends the body back whole, and this page's copy (S.b) is made the same. That copy is what is
// drawn, measured and exported, so no frame waits for a tick. Where a worker cannot be made, the page ticks the body
// itself, a piece at a time between frames: the same kernels in the same order.
// THE RULER. To say how close a healed body came to the body it was, something has to remember the old outline. That
// one copy lives here, in `ruler`, inside this file's readout. No kernel is ever handed it: the engine's step takes the
// body and nothing else, so the tank cannot grow toward it. It is measured beside the tank, in a worker made of the
// same kernel text, which is given the outline to measure against and has no body to grow.
const ML = (() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { MODEL, ARMS } = KN.params;
  const { start, step, stepBody, tock, cutWith, census, ledger } = KN.engine;
  const { whole } = KN.grow, { taken } = KN.cut, { fieldTick, substep, readings } = KN.field, { living } = KN.body;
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
    frames: 0, ticks: 0, fps: 0, tps: 0, gpuMs: 0, cpuMs: 0, tickMs: 0, fieldOn: 'cpu', cardSays: '', last: { heal: null, form: null, at: 0 }, mid: false, measuredBy: 'the page',
  };
  const jobs = [];                                                   // what the hands ask for, done between ticks
  const act = (fn) => new Promise((done) => { jobs.push(async () => { try { done(await fn()); } catch (e) { say('That did not work: ' + String(e && e.message || e)); done(null); } }); });
  const say = (html) => { $('say').innerHTML = html; };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---- the measuring is done beside the tank ----------------------------------------------------------------------
  // The heal distance is exact, and at the whole tank it is half a second of arithmetic. So it is worked out beside the
  // tank, in a worker made of the same kernel text this page runs, and no frame waits for it. The worker is given the
  // old outline once, and the living cells each time it is asked; it answers with two numbers. Where a worker cannot
  // be made, the page measures for itself, once a second.
  const BESIDE = 'let old = null, side = 0;\nonmessage = (e) => { const m = e.data; if (m.old) { old = m.old; side = m.side; return; } postMessage({ run: m.run, tick: m.tick, heal: KN.chamfer.healDistance(m.cells, old, side), form: KN.shape.sameForm(m.cells, old, side) }); };';
  const beside = { w: null, busy: false, run: 0 };
  function hire() {
    try {
      beside.w = new Worker(URL.createObjectURL(new Blob([$('kn').textContent, '\n', BESIDE], { type: 'text/javascript' })));
      beside.w.onmessage = (e) => { beside.busy = false; if (e.data.run === beside.run) S.last = { heal: e.data.heal, form: e.data.form, at: performance.now(), tick: e.data.tick }; };
      beside.w.onerror = () => { beside.w = null; beside.busy = false; S.measuredBy = 'the page'; };
      S.measuredBy = 'a worker beside the tank';
    } catch (e) { beside.w = null; }
  }
  /** measure(b, now) → ask for the distance of the body as it stands: of the worker when it is free, or worked out
   *  here, once a second, when there is none. The answer lands in S.last. */
  function measure(b, now) {
    if (beside.w) {
      if (beside.busy) return;
      const cells = b.alive.slice();
      beside.busy = true; beside.w.postMessage({ run: beside.run, tick: b.tick, cells }, [cells.buffer]);
      return;
    }
    if (S.last.heal === null || now - S.last.at > 1000) S.last = { heal: healDistance(b.alive, S.ruler.before, b.G), form: sameForm(b.alive, S.ruler.before, b.G), at: now, tick: b.tick };
  }

  // ---- the ticking is done beside the page ---------------------------------------------------------------------------
  const sim = { w: null, run: 0, id: 0, asks: new Map(), spares: [], ticks: 0, started: null, holds: false, heard: false };   // holds: the worker has the tank's body; heard: it has said something
  /** hireSim() → the worker that ticks the tank, or none. With #main in the address the page ticks the body itself:
   *  the walk goes through the page both ways. Resolves when the worker has said which engine the field is on. */
  function hireSim() {
    if (location.hash === '#main') return null;
    try {
      sim.w = new Worker(URL.createObjectURL(new Blob([$('kn').textContent, '\n', $('sim').textContent], { type: 'text/javascript' })));
      sim.w.onmessage = fromSim; sim.w.onerror = loseSim;
      sim.w.postMessage({ setup: { card: location.hash !== '#kernel' } });   // with #kernel in the address the field stays on the CPU kernel
      // a worker that has said nothing at all after half a minute is given up on; one that ticks is waited for,
      // however long the card takes to show it gives the kernel's numbers
      return new Promise((r) => { sim.started = r; setTimeout(() => { if (!sim.heard) loseSim(); }, 30000); });
    } catch (e) { sim.w = null; return null; }
  }
  // fromSim(e) → what the worker says: which engine it is on, the body as it stands, the answer to something asked
  function fromSim(e) {
    const m = e.data;
    sim.heard = true;
    if (m.card) { Object.assign(S, m.card); if (sim.started) { sim.started(); sim.started = null; } }
    if (m.body) install(m.body);
    if (m.replayed && m.replayed.run === sim.run && S.mode === 'replay') finishReplay(m.replayed.v);
    if (m.answer) { const done = sim.asks.get(m.answer.id); sim.asks.delete(m.answer.id); if (done) done(m.answer); }
  }
  /** install(s) → this page's copy of the body is made the same as the worker's: every buffer that changes is swapped
   *  for the copy that came, and the old ones go back to be used again. A body of an earlier planting is dropped. */
  function install(s) {
    const b = S.b, keys = Object.keys(s.arrays);
    S.ticks += s.ticks - sim.ticks; sim.ticks = s.ticks;
    if (s.run !== sim.run || !s.held || !sim.holds || !b) { for (const k of keys) sim.spares.push(s.arrays[k].buffer); return; }
    for (const k of keys) { sim.spares.push(b[k].buffer); b[k] = s.arrays[k]; }
    Object.assign(b, s.rest);
    S.quiet = s.quiet; S.fieldOn = s.fieldOn; S.gpuMs = s.gpuMs; S.cpuMs = s.cpuMs; S.why = s.why; S.dirty = true;
  }
  const ask = (kind, what) => new Promise((done) => { sim.id += 1; sim.asks.set(sim.id, done); sim.w.postMessage({ [kind]: { id: sim.id, run: sim.run, ...what } }); });
  // toSim(what) → the worker starts the same thing from the same recipe: { o } a body, { disc } a flat disc,
  // { receipt } a run to make again; null: the tank holds nothing for it to tick (a chain)
  function toSim(what) {
    if (sim.w === null) return;
    sim.run += 1; sim.holds = what !== null;
    if (what !== null && what.receipt) sim.w.postMessage({ replay: { run: sim.run, receipt: what.receipt } });
    else sim.w.postMessage({ plant: { run: sim.run, o: null, ...what } });
  }
  // fresh() → this page's copy is the worker's body as it stands now
  const fresh = () => (sim.w !== null && sim.holds ? ask('fresh', {}) : null);
  // loseSim() → the worker has stopped: the page carries on from its own copy of the body, ticking it itself
  function loseSim() {
    if (sim.w === null) return;
    try { sim.w.terminate(); } catch (e) { /* it has gone already */ }
    sim.w = null; sim.holds = false;
    for (const done of sim.asks.values()) done(null);
    sim.asks.clear();
    S.engine = 'cpu'; S.adapter = 'CPU kernel'; S.why = 'CPU kernel: the worker beside the page stopped, so the page ticks the body itself';
    if (sim.started) { sim.started(); sim.started = null; }
    tryCard();
  }

  // ---- which tank, on which engine ---------------------------------------------------------------------------------
  const facts = () => ({ gpu: S.engine === 'gpu' || (S.pending && !!navigator.gpu), cores: navigator.hardwareConcurrency, touch: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches, width: window.innerWidth });
  function chooseTank() {
    const v = $('size').value, p = pick(facts());
    S.rung = v === 'auto' ? p.rung : v; S.tank = tankOf(S.rung);
    return S.tank;
  }

  // ---- planting ------------------------------------------------------------------------------------------------------
  function reset() { beside.run += 1; S.cuts = []; S.ruler = null; S.quiet = 0; S.dirty = true; S.chain = null; S.run = null; S.last = { heal: null, form: null, at: 0 }; $('rHealRow').hidden = true; $('rFormRow').hidden = true; }
  /** plant(bytes, name, sig) → a new body from a file's bytes (or from a genome handed in as it is). */
  function plant(bytes, name, sig) {
    reset();
    S.seedBytes = bytes; S.seedName = name;
    const arm = $('arm').value;
    if (arm === 'disc') return plantDisc(sig || genomeOf(bytes));
    S.arm = ARMS[arm] ? arm : 'law';
    S.sig = sig || genomeOf(ARMS[S.arm].scramble && bytes ? scramble(bytes, 1) : bytes);
    const t = chooseTank();
    const o = { arm: S.arm, genome: S.sig, G: t.G, rungs: t.rungs, r1sq: t.r1sq };
    S.b = start(o); toSim({ o });
    S.view = S.b; S.mode = 'body';
    labels('cells', 'rungs', 'product');
    say(`A body is growing from <i>${esc(name)}</i>. Genome ${nameOf(S.sig).slice(0, 12)}. ${ARMS[S.arm].removes === 'nothing' ? '' : 'This one has ' + esc(ARMS[S.arm].what) + '.'}`);
  }
  function plantDisc(sig) {
    S.sig = sig; S.arm = 'disc';
    const disc = { key: traits(sig).key, ...DISH };
    S.b = startDisc(disc); toSim({ disc });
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
  /** plantChain(seq, name, target) → a chain grown from a sequence. The search for its shape is done by the worker
   *  beside the page when there is one, so the tank goes on drawing while it looks; with none, it is done here. */
  async function plantChain(seqIn, name, target) {
    let f = null;
    if (sim.w !== null) { say('Looking for the shape of the chain, rung by rung.'); const r = await ask('chain', { seq: seqIn }); f = r && r.f ? r.f : null; }
    if (f === null) f = fold(seqIn);
    if (f.path.length < 2) { say('That is not a protein sequence: it needs at least two of the twenty one-letter residues.'); return; }
    reset(); toSim(null);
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
    if (c.asked) return;
    c.asked = true;
    const here = () => weigh(c, blind(c.seq), [1, 2, 3, 4, 5, 6, 7, 8].map((k) => walk(c.seq, k)));
    if (sim.w === null) { here(); return; }
    ask('controls', { seq: c.seq }).then((r) => { if (S.chain !== c) return; if (r && r.blind) weigh(c, r.blind, r.walks); else here(); });
  }
  // weigh(c, b, walks) → the chain held against its two controls, and against the real structure when one was given
  function weigh(c, b, walks) {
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
  // A TICK NEVER HOLDS A FRAME. A tick is done a piece at a time: the cells' half, then the field's SUB substeps one by
  // one, then the readings. A piece that would not fit in what is left of this frame waits until the frame has been
  // drawn. It is the same arithmetic in the same order as the kernel's step(), so it is the same body: the walk checks
  // that, site for site, against a replay. On the card the field's half is waited for, and frames are drawn meanwhile.
  const FRAME = 11;                                                  // milliseconds of the tank's work one frame may carry
  const cost = { cells: 0, sub: 0 };                                 // how long the last piece of each kind took
  let since = 0;                                                     // when the last frame was drawn: the clock every piece is fitted against
  // drawn() → after the next frame has been drawn (a task behind the frame's own callbacks), not before it
  const waiting = [], after = new MessageChannel();
  after.port1.onmessage = () => { const go = waiting.shift(); if (go) go(); };
  const drawn = () => new Promise((r) => requestAnimationFrame(() => { waiting.push(r); after.port2.postMessage(0); }));
  const fits = async (ms) => { const used = performance.now() - since; if (used > 0.5 && used + ms > FRAME) await drawn(); };
  const timed = (kind, fn) => { const t0 = performance.now(), r = fn(); cost[kind] = performance.now() - t0; return r; };
  async function kernelTick(b) {
    await fits(cost.cells);
    const did = timed('cells', () => stepBody(b)), cells = living(b);
    for (let n = 0; n !== MODEL.SUB; n++) { await fits(cost.sub); timed('sub', () => substep(b, cells)); }
    readings(b, cells); tock(b);
    return did;
  }
  async function tickBody() {
    const b = S.b, other = pace.use === 'gpu' ? 'cpu' : 'gpu', path = !cardFits(b) ? 'cpu' : pace.trial > 0 ? (pace.trial > 3 ? pace.use : other) : pace.use, t0 = performance.now();
    if (path === 'gpu') {
      await fits(cost.cells);
      const did = timed('cells', () => stepBody(b));
      S.card.load(b.S, b.used);
      const got = await S.card.tick(wiring(b), MODEL.SUB);
      if (got !== null && absorb(b, got)) { tock(b); settle(did); }
      else {
        // the card gave nothing back: this tick is finished on the kernel, and the kernel keeps the field from here
        S.card = null; S.engine = 'cpu'; S.adapter = 'CPU kernel'; S.why = 'CPU kernel: the graphics card stopped answering';
        fieldTick(b, living(b)); tock(b); settle(did);
      }
    } else settle(await kernelTick(b));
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
  const beside_ = () => sim.w !== null && sim.holds;                // the worker holds what is in the tank: the page does not tick it
  const wants = () => !S.paused && !beside_() && (S.mode === 'body' ? !resting() : S.mode === 'disc' ? S.b.disc.made < S.b.disc.count : S.mode === 'replay' ? true : S.mode === 'chain' ? S.chain.controls === null : false);
  async function loop() {
    for (;;) {
      while (jobs.length) { await jobs.shift()(); S.dirty = true; }
      // a frame has come round: the worker may do a frame's worth of ticks, and is handed back the buffers to use again
      if (beside_()) { const spares = sim.spares; sim.spares = []; sim.w.postMessage({ frame: { paused: S.paused, spares } }, spares); }
      // ticks are started while this frame still has room, and one every frame however long the frame took to show;
      // a tick that is under way is finished before a job is done
      let owed = true;
      while (wants() && jobs.length === 0 && (owed || performance.now() - since < FRAME)) {
        const t0 = performance.now();
        owed = false;
        S.mid = true; await tickOnce(); S.mid = false;
        S.ticks += 1; S.dirty = true; S.tickMs += (performance.now() - t0 - S.tickMs) * 0.1;
        if (S.mode === 'chain') break;
      }
      await drawn();
    }
  }

  /** bench(kind, n) → the mean milliseconds of n ticks of the body in the tank, back to back, with the field on the
   *  graphics card ('gpu': each tick waited for until the card has finished and its numbers are back) or on the CPU
   *  kernel ('cpu'). For the frame-rate ladder (scripts/fps.mjs); the tank must be paused. */
  async function bench(kind, n) {
    if (beside_()) { const r = await ask('bench', { kind, n }); return r ? r.ms : NaN; }
    while (S.mid) await drawn();                                    // a tick that is under way is finished first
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
    since = performance.now();                                      // a frame has come round, drawn or not: the pieces are fitted against it
    if (!tank || !S.view) return;
    const dt = Math.min(0.1, (now - (lastFrame || now)) / 1000); lastFrame = now;
    if (S.dirty) { tank.set(S.view, now); S.dirty = false; S.changed = now; }
    else if (now - (S.changed || 0) < 500) tank.set(S.view, now);            // let the newborn swell and the embers fade
    tank.draw(dt);
    S.frames++; since = performance.now();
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
      // the distance is exact and takes a moment to work out: it is asked for whenever the body has moved on since
      // the last answer, and the readout shows the last answer it was given
      if (S.last.heal === null || S.last.tick !== b.tick) measure(b, now);
      $('rHealRow').hidden = false; $('rFormRow').hidden = false; $('rHealLab').textContent = 'from the body before the cut';
      $('rHeal').textContent = S.last.heal === null ? 'measuring' : S.last.heal.toFixed(4) + ' body lengths'; $('rForm').textContent = S.last.form === null ? 'measuring' : S.last.form.toFixed(3);
    }
  }

  // ---- cutting ----------------------------------------------------------------------------------------------------------
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /** makeCut(record) → the cut is made by the engine, between two ticks, and written down with its tick; the ruler takes
   *  the outline the body had before its first cut. A record that takes no cell changes nothing. Returns how many
   *  cells were cut away (a promise of it, when the worker beside the page holds the body). */
  function makeCut(rec) { return cutAll([rec]); }
  /** cutAll(records) → several cuts made in order between the same two ticks: a stroke of the brush is many dabs. */
  function cutAll(recs) {
    if (S.mode !== 'body' || !S.b || recs.length === 0) return 0;
    if (sim.w === null) { let n = 0; for (const rec of recs) n += noteCut(rec, cutHere(S.b, rec, S.ruler === null)); return n; }
    return ask('cut', { recs, outline: S.ruler === null }).then((r) => {
      let n = 0;
      if (r && r.done) r.done.forEach((d, k) => { n += noteCut(recs[k], { removed: d.removed, tick: d.tick, outline: r.outline, cells: r.cells }); });
      return n;
    });
  }
  // cutHere(b, rec, outline) → the cut made on the page itself: what the worker would have answered
  function cutHere(b, rec, outline) {
    if (taken(b, rec).length === 0) return null;
    const before = outline ? b.alive.slice() : null, cells = b.cells;
    const r = cutWith(b, rec);
    return { removed: r.removed, tick: b.tick, outline: before, cells };
  }
  // noteCut(rec, r) → the cut is written down, and at a first cut the readout is given the outline to measure against
  function noteCut(rec, r) {
    if (!r || !r.removed) return 0;
    beside.run += 1; beside.busy = false;                          // an answer about the body before this cut is no longer wanted
    if (S.ruler === null) {
      S.ruler = { before: r.outline, cells: r.cells };
      // the one place the outline goes: to the worker that measures against it
      if (beside.w) beside.w.postMessage({ old: S.ruler.before, side: S.b.G });
    }
    S.cuts.push({ tick: r.tick, ...rec }); S.quiet = 0; S.last = { heal: null, form: null, at: 0 };
    return r.removed;
  }
  /** cutAlong(x0, y0, x1, y1) → the plane through the eye and the line drawn on the screen; the smaller side dies. */
  async function cutAlong(x0, y0, x1, y1) {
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
    const removed = await makeCut(na <= nb ? one : other);
    say(`${fmt(removed)} cells cut away, ${Math.round((100 * removed) / (removed + b.cells))} per cent of the body. ${ARMS[S.arm].junctions ? 'The cells at the wound are firing.' : 'With no junctions, no cell knows it happened.'}`);
    return removed;
  }
  const BRUSH_R2 = 6;
  // the dabs of a stroke that have not been made yet: they go to the engine together, between two ticks. stroke counts
  // what the stroke under way has cut, for the line that is said when the brush is lifted
  const dabs = [], stroke = { cells: 0 };
  function dab(site) {
    if (S.mode !== 'body') return 0;
    const b = S.b, G = b.G, x = site % G, y = ((site - x) / G) % G, z = (site - x - G * y) / (G * G);
    dabs.push({ kind: 'ball', x, y, z, r2: BRUSH_R2 });
    if (dabs.length === 1) act(async () => { const n = await cutAll(dabs.splice(0)); stroke.cells += n; return n; });
    return 1;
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
      if (S.tool === 'brush' && S.mode === 'body') { const s = tank.hit(S.b, x, y); if (s >= 0) { drag.sites.add(s); dab(s); } }
    });
    cv.addEventListener('pointermove', (e) => {
      if (!down.has(e.pointerId)) return;
      const [x, y] = at(e); down.set(e.pointerId, [x, y]);
      if (down.size === 2) { const [p, q] = [...down.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch > 0 && d > 0) tank.zoom(pinch / d); pinch = d; return; }
      if (!drag) return;
      if (S.tool === 'look') tank.orbit(x - drag.x, y - drag.y);
      else if (S.tool === 'cut') showLine(drag.x0, drag.y0, x, y);
      else if (S.tool === 'brush' && S.mode === 'body') { const s = tank.hit(S.b, x, y); if (s >= 0 && !drag.sites.has(s)) { drag.sites.add(s); dab(s); } }
      drag.x = x; drag.y = y;
    });
    const up = (e) => {
      if (!down.has(e.pointerId)) return;
      down.delete(e.pointerId); pinch = 0;
      if (!drag) return;
      const d = drag; drag = null; line.style.display = 'none';
      if (S.tool === 'cut' && Math.hypot(d.x - d.x0, d.y - d.y0) > 12) act(() => cutAlong(d.x0, d.y0, d.x, d.y));
      if (S.tool === 'brush' && d.sites.size > 0) act(() => { say(`A hole painted through it: ${d.sites.size} dabs, ${fmt(stroke.cells)} cells cut away. ${S.mode === 'body' && ARMS[S.arm].junctions ? 'Watch it close.' : ''}`); stroke.cells = 0; });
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
      // a replay file carries the receipt and the genome: the receipt is the whole run, so it is the one made again.
      // A vault with no receipt in it is opened as whatever its first file is.
      const r = v.entries.find((e) => e.path === 'receipt.json');
      if (r) return takeReceipt(td.decode(r.bytes), name);
      return take(v.entries[0].bytes, v.entries[0].path);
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
    reset(); toSim({ receipt: c.receipt });
    S.tank = { ...S.tank, G: c.receipt.tank.sites, rungs: c.receipt.tank.rungs, r1sq: c.receipt.tank.lobe };
    S.mode = 'replay'; S.run = o.run; S.run.receipt = c.receipt; S.run.name = name; S.view = o.run.b; S.b = o.run.b;
    labels('cells', 'rungs', 'product');
    say(`Making <i>${esc(name)}</i> again: ${fmt(c.receipt.ticks)} ticks, ${c.receipt.cuts.length} cuts, from its genome alone.`);
  }
  /** finishReplay(told) → the run has been made again. told is the worker's verdict when the worker made it; with no
   *  worker the page made it, and judges it here. */
  function finishReplay(told) {
    const v = told || KN.replay.verdict(S.run), r = S.run.receipt;
    // the body made again becomes the tank's body: it can be cut, measured and exported like any other
    S.mode = 'body'; S.b = S.run.b; S.view = S.b; S.sig = readGenome(r.genome.text).sig; S.arm = r.arm; S.cuts = r.cuts.map((c) => ({ ...c })); S.seedBytes = null; S.seedName = `the receipt ${S.run.name}`;
    S.tank = { ...S.tank, G: r.tank.sites, rungs: r.tank.rungs, r1sq: r.tank.lobe }; S.quiet = QUIET;
    // made on the page while a worker stands by (it stopped and was hired again): the worker takes the body from here
    if (!told && sim.w !== null) { sim.run += 1; sim.holds = true; sim.w.postMessage({ adopt: { run: sim.run, body: S.b, quiet: S.quiet } }); }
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
    if (S.mode === 'body' || S.mode === 'replay') { const b = S.b; return receiptText(receipt({ genome: writeGenome(S.sig), arm: S.arm, G: b.G, channels: b.C, rungs: b.tree.rungs, r1sq: S.tank.r1sq, adapter: S.adapter, ticks: b.tick, cuts: S.cuts, numbers: numbers(), body: bodyDigest(b) })); }
    const base = { v: S.mode === 'chain' ? 'morpholab-chain/1' : 'morpholab-disc/1', genome: { name: nameOf(S.sig), text: writeGenome(S.sig) }, adapter: 'CPU kernel', numbers: numbers() };
    if (S.mode === 'chain') return JSON.stringify({ ...base, sequence: S.chain.seq, rungs: S.chain.f.rungs, path: S.chain.f.path, against: S.chain.target ? S.chain.target.name : null }, null, 1) + '\n';
    return JSON.stringify({ ...base, dish: DISH, ticks: S.b.tick, angles: divergences(S.b).map((x) => Math.round(x * 100) / 100) }, null, 1) + '\n';
  }
  const exports_ = {
    genome: () => download(stem() + '.foldsig.json', writeGenome(S.sig), 'application/json'),
    stl: () => download(stem() + '.stl', toStl(mask(), side(), 1, stem()), 'model/stl'),
    receipt: () => download(stem() + '.receipt.json', theReceipt(), 'application/json'),
    replay: () => { const p = KN.vault.pack([{ path: 'receipt.json', bytes: te.encode(theReceipt()) }, { path: 'genome.foldsig.json', bytes: te.encode(writeGenome(S.sig)) }]); if (!p.ok) { say('The replay file could not be written: ' + esc(p.why)); return null; } return download(stem() + '.light', p.bytes, 'application/octet-stream'); },
    pdb: () => (S.mode === 'chain' ? download(stem() + '.pdb', tracePdb(S.chain.f.points, S.chain.seq, S.chain.name), 'chemical/x-pdb') : (say('The PDB is the chain\'s. Grow a sequence first: open Sequence.'), null)),
  };
  const told = { genome: 'The genome: a foldsig, a few hundred bytes. Drop it on any tank and the same body grows.', stl: 'The body as an STL, one millimetre a cell: it goes straight to a slicer.', receipt: 'The receipt: the genome, every parameter, every cut and its tick, every number, the adapter, and the digest of this body.', replay: 'The replay file: the genome and the receipt, in LIGHT. Drop it on any tank and the whole run is made again and checked.', pdb: 'The chain as a PDB file, C-alpha atoms on the lattice.' };
  const out = (kind) => act(async () => { await fresh(); const d = exports_[kind](); if (d) say(`${told[kind]} <i>${esc(d.name)}</i>, ${fmt(d.bytes)} bytes.`); return d; });

  // ---- the graphics card: taken on only if it gives the kernel's numbers ----------------------------------------
  async function tryCard() {
    if (typeof FieldGPU === 'undefined' || !navigator.gpu) { S.why = 'CPU kernel: this browser has no WebGPU'; return; }
    S.why = 'CPU kernel, while the graphics card is held to it';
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
  // ready: the tank is drawn and growing. carded: the graphics card has been held to the kernel, and taken or refused.
  // The second can take a while on a slow machine, and nothing waits for it: the tank ticks on the kernel meanwhile.
  let carded = null;
  const ready = (async () => {
    tank = Tank.make($('view'));
    if (!tank) { say('This browser has no WebGL2, so the tank cannot be drawn here. The kernels still run: every export works.'); }
    wire(); if (tank) pointers(); panels(); hire();
    const beside$ = hireSim();
    plant(bytesOf(BUILT_IN), `the word ${BUILT_IN}`);             // already growing before anyone touches a control
    requestAnimationFrame(draw);
    loop();
    // the worker takes the card on; with no worker the page does. If the answer changes which tank this device gets,
    // the tank is planted again at that size, unless the visitor has already made something of their own in it
    const untouched = () => S.mode === 'body' && S.cuts.length === 0 && S.seedName === `the word ${BUILT_IN}`;
    carded = (beside$ === null ? tryCard() : beside$).then(() => { S.pending = false; if ($('size').value === 'auto' && pick(facts()).rung !== S.rung && untouched()) act(again); return true; });
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
    return true;
  })();

  return { S, ready, get carded() { return carded; }, act, take, plant, plantChain, cutAlong, makeCut, out, theReceipt, numbers, resting, bench, fresh, pace, sim, get tank() { return tank; } };
})();
