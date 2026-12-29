// sim.js — THE TANK'S TICKING, DONE BESIDE THE PAGE. This is the text of a worker. The page puts the kernel text it runs
// itself, and the card's field step, in front of this text, so the worker's rules are the page's rules, byte for byte.
// The worker holds the body and does every tick; the page only draws, so no frame waits for a tick. It holds no rule
// of the tank: every change to the body is a call into the gated kernels (KN.*).
//   the page → here   setup   the first word: whether the graphics card may be asked for at all
//                     frame   a frame has come round: a frame's worth of ticks may be done; here are buffers to use again
//                     plant   a new body, or a flat disc, from the recipe the page started its own copy from
//                     replay  a run to make again from its receipt, tick by tick, and then to hold as the tank's body
//                     adopt   a body the page made (a run made again from its receipt) is the tank's body from now on
//                     cut     make this cut, between two ticks
//                     fresh   send the body as it stands now
//                     bench   so many ticks back to back, timed
//                     chain   look for the shape of a chain; controls: the two controls a chain is held against
//   here → the page   body    the whole body as it stands, copied: the page makes its own the same, and draws that
//                     card    which engine the field is on, and why
//                     answer  what a cut, a fresh or a bench came to
//                     replayed  the run made again is done: whether it is the body its receipt names
// NOTHING HERE REMEMBERS A SHAPE. When the page's readout asks for it with a cut, the outline the body has at that
// moment is copied once and posted with the answer. This worker keeps no copy and is never handed one.
(() => {
  'use strict';
  const { MODEL } = KN.params;
  const { start, step, stepBody, tock, cutWith } = KN.engine;
  const { whole } = KN.grow, { taken } = KN.cut, { fieldTick } = KN.field, { living } = KN.body;
  const { wiring, absorb } = KN.wire, { bodyDigest } = KN.receipt;
  const { startDisc, stepDisc } = KN.disc, { open, turn, verdict } = KN.replay;
  const { fold, blind, walk } = KN.chain;
  const fmt = (n) => Number(n).toLocaleString('en-GB');

  const FRAME = 11;                                                  // milliseconds of ticks one frame of the page may ask for
  const QUIET = 200;                                                 // ticks with nothing born and nothing lost before the tank rests
  const STILL = new Set(['nb', 'sign', 'base']);                     // buffers that never change once a body has started: the page has its own
  const T = {
    b: null, kind: 'body', again: null, run: 0, paused: false, quiet: 0, ticks: 0,   // kind: body | disc | replay; again: the run being made again
    until: 0, owed: false, asked: false, changed: false, told: null, spares: [],
    card: null, engine: 'cpu', adapter: 'CPU kernel', why: 'starting', cardSays: '', selfCheck: null, fieldOn: 'cpu', checking: false,
  };

  // ---- one tick ---------------------------------------------------------------------------------------------------------
  const settle = (did) => { T.quiet = did.made + did.filled + did.fired + did.regrown + did.starved + did.copied === 0 ? T.quiet + 1 : 0; };
  const resting = () => T.quiet >= QUIET && (whole(T.b) || T.b.cut);
  // THE FIELD GOES WHERE IT IS FASTER. The card and the kernel give the same numbers, so which one takes a tick changes
  // nothing but the time it takes. Each is timed on the body as it is; every 64 ticks the other is given three ticks
  // to show what it can do at this size; the faster one keeps the field.
  const pace = { cpu: 0, gpu: 0, n: 0, use: 'gpu', trial: 3 };
  const cardFits = (b) => T.card !== null && !T.card.lost && b.used <= T.card.cap && b.C === T.card.C;
  const tell = () => postMessage({ card: { engine: T.engine, adapter: T.adapter, why: T.why, cardSays: T.cardSays, selfCheck: T.selfCheck } });
  // onCard(b) → the cells' half here, the field's half on the card. False when the card gave nothing back.
  async function onCard(b) {
    const did = stepBody(b);
    T.card.load(b.S, b.used);
    const got = await T.card.tick(wiring(b), MODEL.SUB);
    if (got !== null && absorb(b, got)) { tock(b); settle(did); return true; }
    // the card gave nothing back: this tick is finished on the kernel, and the kernel keeps the field from here
    T.card = null; T.engine = 'cpu'; T.adapter = 'CPU kernel'; T.why = 'CPU kernel: the graphics card stopped answering';
    fieldTick(b, living(b)); tock(b); settle(did); tell();
    return false;
  }
  async function tick(b) {
    const other = pace.use === 'gpu' ? 'cpu' : 'gpu', path = !cardFits(b) ? 'cpu' : pace.trial > 0 ? (pace.trial > 3 ? pace.use : other) : pace.use, t0 = performance.now();
    if (path === 'gpu') await onCard(b); else settle(step(b));
    const ms = performance.now() - t0;
    pace[path] = pace[path] === 0 ? ms : pace[path] + (ms - pace[path]) * 0.4;
    T.fieldOn = path;
    if (!cardFits(b)) return;
    pace.n += 1;
    if (pace.trial > 0) { pace.trial -= 1; if (pace.trial === 0) { pace.use = pace.cpu > 0 && pace.cpu < pace.gpu ? 'cpu' : 'gpu'; T.why = pace.use === 'gpu' ? T.cardSays : `CPU kernel: faster than the card at this size (${pace.cpu.toFixed(0)} ms a tick against ${pace.gpu.toFixed(0)})`; } }
    else if (pace.n % 64 === 0) pace.trial = 3;
  }

  // ---- the graphics card: taken on only if it gives the kernel's numbers ------------------------------------------
  async function tryCard() {
    if (typeof FieldGPU === 'undefined' || !self.navigator || !self.navigator.gpu) { T.why = 'CPU kernel: this browser has no WebGPU'; return; }
    T.why = 'CPU kernel, while the graphics card is held to it'; T.checking = true;
    try {
      const adapter = await self.navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (!adapter) { T.why = 'CPU kernel: no graphics adapter answered'; return; }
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
      if (same && bodyDigest(a) === bodyDigest(b)) { T.card = card; T.engine = 'gpu'; T.adapter = name; T.cardSays = `graphics card: ${name} · ${fmt(checks)} numbers checked against the kernel`; T.why = T.cardSays; T.selfCheck = { checks, same: true }; pace.trial = 6; }
      else { card.destroy(); T.why = 'CPU kernel: the graphics card gave a different number, so it was refused'; T.selfCheck = { checks, same: false }; }
    } catch (e) { T.why = 'CPU kernel: the graphics card could not be started'; } finally { T.checking = false; }
  }

  // ---- the body goes back to the page, whole ----------------------------------------------------------------------
  // reuse(v) → a buffer of v's size that the page has handed back, as v's kind of array; or a new one
  function reuse(v) {
    for (let i = 0; i !== T.spares.length; i++) {
      if (T.spares[i].byteLength !== v.byteLength) continue;
      const buf = T.spares[i]; T.spares[i] = T.spares[T.spares.length - 1]; T.spares.length -= 1;
      return new v.constructor(buf);
    }
    return new v.constructor(v.length);
  }
  /** send(extra) → the body as it stands, copied, with whatever else is said in the same breath (an answer). Every
   *  buffer that changes is copied; the three that never change, and the tree, the page has from the same start(). The
   *  copy the strong control keeps is sent when it is taken, once. */
  function send(extra) {
    const b = T.b, arrays = {}, rest = {}, move = [];
    if (b !== null) for (const k of Object.keys(b)) {
      const v = b[k];
      if (ArrayBuffer.isView(v)) { if (STILL.has(k)) continue; const c = reuse(v); c.set(v); arrays[k] = c; move.push(c.buffer); }
      else if (k === 'tree') continue;
      else if (k === 'copy') { if (v !== T.told) { rest.copy = v; T.told = v; } }
      else rest[k] = v;
    }
    T.changed = false; T.asked = false;
    postMessage({ body: { run: T.run, held: b !== null, arrays, rest, ticks: T.ticks, quiet: T.quiet, fieldOn: T.fieldOn, gpuMs: pace.gpu, cpuMs: pace.cpu, why: T.why }, ...extra }, move);
  }

  // ---- what the page asks for, done between two ticks ---------------------------------------------------------------
  async function handle(m) {
    // the card is tried while the tank already ticks on the kernel: a body grows from the first frame, and the card
    // takes the field over once it has given the kernel's numbers
    if (m.setup) { if (m.setup.card === true) tryCard().then(tell); else { T.why = 'CPU kernel: asked for in the address'; tell(); } return; }
    if (m.frame) {
      T.until = performance.now() + FRAME; T.owed = true; T.asked = true; T.paused = m.frame.paused === true;
      for (const s of m.frame.spares) if (T.spares.length < 48) T.spares.push(s);
      return;
    }
    if (m.plant) {
      const q = m.plant;
      T.run = q.run; T.again = null; T.quiet = 0; T.told = null;
      T.kind = q.disc ? 'disc' : 'body'; T.b = q.disc ? startDisc(q.disc) : q.o ? start(q.o) : null;
      T.changed = T.b !== null;
      return;
    }
    if (m.replay) {
      const o = open(m.replay.receipt);
      T.run = m.replay.run; T.quiet = 0; T.told = null;
      if (!o.ok) { T.b = null; T.again = null; T.kind = 'body'; return; }       // the page opened it first: this is not reached
      T.again = o.run; T.b = o.run.b; T.kind = 'replay'; T.changed = true;
      if (o.run.b.tick === o.run.ticks) done();                                // a run of no ticks is made again already
      return;
    }
    if (m.adopt) { T.run = m.adopt.run; T.kind = 'body'; T.again = null; T.b = m.adopt.body; T.quiet = m.adopt.quiet; T.told = T.b.copy; T.changed = true; return; }
    if (m.cut) {
      // the cuts of one message are made in order, on this tick: one drag of the cutting line is one, a stroke of the
      // brush is many
      const b = T.b, c = m.cut, done = [];
      let outline = null, cells = 0;
      if (b !== null && T.kind === 'body' && c.run === T.run) for (const rec of c.recs) {
        if (taken(b, rec).length === 0) { done.push({ removed: 0, tick: b.tick }); continue; }
        if (c.outline === true && outline === null) { outline = b.alive.slice(); cells = b.cells; }   // asked for by the page's readout: copied, posted, not kept
        const r = cutWith(b, rec);
        done.push({ removed: r.removed, tick: b.tick });
      }
      const said = { answer: { id: c.id, done, outline, cells } };
      if (done.some((d) => d.removed !== 0)) { T.quiet = 0; send(said); } else postMessage(said);
      return;
    }
    if (m.fresh) { send({ answer: { id: m.fresh.id } }); return; }
    if (m.chain) { postMessage({ answer: { id: m.chain.id, f: fold(m.chain.seq) } }); return; }
    if (m.controls) { const seq = m.controls.seq; postMessage({ answer: { id: m.controls.id, blind: blind(seq), walks: [1, 2, 3, 4, 5, 6, 7, 8].map((k) => walk(seq, k)) } }); return; }
    if (m.bench) {
      const b = T.b, q = m.bench;
      if (b === null || T.kind !== 'body' || (q.kind === 'gpu' && !cardFits(b))) { postMessage({ answer: { id: q.id, ms: NaN } }); return; }
      const t0 = performance.now();
      let ok = true;
      for (let k = 0; k !== q.n && ok; k++) {
        if (q.kind === 'gpu') { stepBody(b); T.card.load(b.S, b.used); const got = await T.card.tick(wiring(b), MODEL.SUB); if (got === null || !absorb(b, got)) ok = false; else tock(b); }
        else step(b);
      }
      T.changed = true;
      postMessage({ answer: { id: q.id, ms: ok ? (performance.now() - t0) / q.n : NaN } });
    }
  }

  // ---- a disc, and a run made again: the same loop, another kernel's tick ----------------------------------------
  // going() → is there a tick to make: a body until it rests, a disc until its last organiser has risen, a run until
  // its last tick
  const going = () => (T.kind === 'disc' ? T.b.disc.made < T.b.disc.count : T.kind === 'replay' ? true : !resting());
  // done() → the run is made again: the page is told whether it is the body the receipt names, with that body, and
  // it is the tank's body from here on
  function done() {
    const v = verdict(T.again);
    T.again = null; T.kind = 'body'; T.quiet = QUIET;
    send({ replayed: { run: T.run, v } });
  }
  async function one(b) {
    if (T.kind === 'disc') { stepDisc(b); return; }
    if (T.kind === 'replay') { if (turn(T.again, 1) === 0) done(); return; }
    await tick(b);
  }

  // ---- the loop -----------------------------------------------------------------------------------------------------------
  const inbox = [];
  let wake = null;
  onmessage = (e) => { inbox.push(e.data); if (wake !== null) { const go = wake; wake = null; go(); } };
  (async () => {
    for (;;) {
      while (inbox.length) await handle(inbox.shift());
      const b = T.b;
      // a tick is started while this frame of the page still has room, and at least once for every frame it asks
      let did = false;
      if (b !== null && !T.paused && going() && (T.owed || performance.now() < T.until)) { T.owed = false; await one(b); T.ticks += 1; T.changed = true; did = true; }
      const more = did && inbox.length === 0 && performance.now() < T.until;   // another tick fits in this frame: the body is sent after that one
      if (T.asked && T.changed && !more) send();
      // while the card is being held to the kernel the tank leaves it room after every tick, so the answer comes in
      // about a second however heavy the ticks are
      if (did && T.checking) await new Promise((r) => { setTimeout(r, 8); });
      if (!did && inbox.length === 0) await new Promise((r) => { wake = r; });
    }
  })();
})();
