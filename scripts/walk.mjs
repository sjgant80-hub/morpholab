// walk.mjs — THE PAGE, WALKED. Headless Chrome opens the built index.html and does what a stranger does, with a real
// pointer and real key presses: watches it grow, types a word, drops a file, drags a cut, paints a hole, breaks it on
// purpose, takes every export, brings a run back from its receipt, grows a chain, grows the disc, opens the codex,
// looks at it on a phone, and opens it once more with no worker to tick it. Every step is a check with a number in
// it; one that fails is printed and the run fails.
// Writes data/walk.json and screenshots under out/walk/.
//   node scripts/walk.mjs [--swiftshader] [--url <page>]      (CI: ML_CHROME_ARGS="--no-sandbox --enable-unsafe-swiftshader")
//   node scripts/walk.mjs --check                             (CI) the committed record passed, on index.html's bytes
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { openChrome, serve } from './chrome.mjs';

const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
if (process.argv.includes('--check')) {
  const r = existsSync('data/walk.json') ? JSON.parse(readFileSync('data/walk.json', 'utf8')) : null;
  const ok = !!r && r.ok === true && r.failed === 0 && r.checks.length >= 30 && r.page === sha('index.html');
  console.log(ok ? `the walk record passes on index.html's bytes: ${r.checks.length} checks, none failed, ${r.errors.length} console errors` : 'the walk record is missing, failing, or was made on other bytes of index.html');
  process.exit(ok ? 0 : 1);
}
const sw = process.argv.includes('--swiftshader'), urlArg = process.argv.includes('--url') ? process.argv[process.argv.indexOf('--url') + 1] : null;
mkdirSync('out/walk', { recursive: true });
const checks = [], t0 = Date.now();
const check = (name, ok, got) => { checks.push({ name, ok: ok === true, got }); console.log(`${ok === true ? 'ok  ' : 'FAIL'} ${name}${got === undefined ? '' : ': ' + JSON.stringify(got)}`); };
const srv = urlArg ? null : await serve(process.cwd()), b = await openChrome({ args: ['--disable-gpu', ...(sw ? ['--use-webgpu-adapter=swiftshader'] : [])], width: 1440, height: 900 });
const url = urlArg || `${srv.url}/index.html`;
let errors = [];
try {
  const page = await b.page(url);
  const ev = (code, ms) => page.eval(code, ms || 60000);
  const until = async (code, ms, every) => { const end = Date.now() + ms; for (;;) { const v = await ev(code); if (v) return v; if (Date.now() > end) return v; await page.sleep(every || 250); } };
  const centre = async (id) => ev(`(() => { const r = document.getElementById(${JSON.stringify(id)}).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height]; })()`);
  const click = async (id) => { const [x, y, w, h] = await centre(id); if (!(w > 0 && h > 0)) throw new Error(`#${id} is not on the screen`); await page.click(x, y); await page.sleep(120); };
  const state = () => ev('JSON.stringify({ mode: ML.S.mode, arm: ML.S.arm, cells: ML.S.b ? ML.S.b.cells : (ML.S.chain ? ML.S.chain.view.cells : 0), tick: ML.S.b ? ML.S.b.tick : 0, cuts: ML.S.cuts.length, rung: ML.S.rung, G: ML.S.b ? ML.S.b.G : 0, genome: KN.genome.nameOf(ML.S.sig), say: document.getElementById("say").textContent, why: ML.S.why, fieldOn: ML.S.fieldOn })').then(JSON.parse);
  const whole = (ms) => until('ML.S.mode === "body" && KN.grow.whole(ML.S.b)', ms, 400);
  const pick = (id, value) => ev(`(() => { const e = document.getElementById(${JSON.stringify(id)}); e.value = ${JSON.stringify(value)}; e.dispatchEvent(new Event('change', { bubbles: true })); return e.value; })()`);

  // 1 · it is already growing
  check('the page starts', await ev('ML.ready.then(() => true)', 180000));
  await until('ML.S.b && ML.S.b.cells > 1', 60000, 200);            // nothing is touched: it is given a moment to be seen growing
  const first = await state();
  check('a body is growing from the built-in word before anything is touched', first.mode === 'body' && first.cells > 1 && /morpholab/.test(first.say), { cells: first.cells, say: first.say.slice(0, 60) });
  check('the tank is the first screen: nothing above it', await ev('document.getElementById("tank").getBoundingClientRect().top === 0 && document.body.firstElementChild.id === "tank"'));
  check('the engine says what it is running on', /graphics card|CPU kernel/.test(first.why), first.why);
  await ev('ML.carded.then(() => true)', 900000);                   // the card has been held to the kernel, and taken or refused
  const self = await ev('JSON.stringify(ML.S.selfCheck || null)').then(JSON.parse);
  check('the graphics card was held to the kernel before it was used, or was not used', self === null ? /CPU kernel/.test(first.why) : self.checks > 10000, self);
  await page.shot('out/walk/01-growing.png');

  // 2 · the small tank grows whole in a walk's time; the readout counts it
  await pick('size', 'node');
  check('the small tank grows whole', await whole(240000), await state().then((s) => ({ cells: s.cells, tick: s.tick, G: s.G })));
  const grown = await state();
  await until('document.getElementById("rRungs").textContent === "7 of 7"', 30000, 200);   // the readout is drawn four times a second: it is given time to show the whole body
  const read = await ev('JSON.stringify({ cells: document.getElementById("rCells").textContent, rungs: document.getElementById("rRungs").textContent, product: document.getElementById("rProduct").textContent, pips: document.querySelectorAll("#rPips i.whole").length, healHidden: document.getElementById("rHealRow").hidden })').then(JSON.parse);
  check('the readout: cells, every rung adding up to one, the product at one', read.rungs === '7 of 7' && read.pips === 7 && /^1/.test(read.product) && read.healHidden === true, read);
  await page.shot('out/walk/02-grown.png');

  // 3 · a typed word is a seed, and another word is another body
  await click('word'); for (const ch of 'coral') await page.key('Key' + ch.toUpperCase(), ch, ch);
  await click('growWord');
  const word = await state();
  check('a typed word grows its own body', word.genome !== grown.genome && /the word coral/.test(word.say), { genome: word.genome.slice(0, 12), say: word.say.slice(0, 50) });
  check('the word grows whole', await whole(240000));

  // 4 · a dragged line cuts it, the wound fires, and it heals
  const before = await state(), digestBefore = await ev('KN.receipt.bodyDigest(ML.S.b)');
  await click('toolCut');
  // the tank is held still for the cut, so the distance just after it is read before the body has begun to heal: a
  // worker heals a good part of a small body in the second a reading takes
  await click('pause'); await page.sleep(600);
  const [vx, vy, vw, vh] = await centre('view');
  await page.drag(vx + vw * 0.02, vy - vh * 0.42, vx + vw * 0.06, vy + vh * 0.42, 14);
  await page.sleep(200); await ev('ML.act(() => true)');            // every job the hands asked for has been done
  const cut = await state();
  check('a dragged line cuts cells away', cut.cuts === 1 && cut.cells < before.cells - 20 && cut.cells > 20, { before: before.cells, after: cut.cells, say: cut.say.slice(0, 70) });
  check('the readout now measures the distance to the body before the cut', await ev('!document.getElementById("rHealRow").hidden && !document.getElementById("rFormRow").hidden'));
  const farthest = await ev('KN.chamfer.healDistance(ML.S.b.alive, ML.S.ruler.before, ML.S.b.G)');
  await page.shot('out/walk/03-cut.png');
  await click('pause');                                             // let go: it heals
  const healed = await until('ML.resting() && ML.S.b.cells', 300000, 500);
  const after = await state(), nearest = await ev('KN.chamfer.healDistance(ML.S.b.alive, ML.S.ruler.before, ML.S.b.G)');
  check('it heals: the cells come back', after.cells > cut.cells + 20, { cut: cut.cells, healed: after.cells, was: before.cells });
  check('it heals toward the body it was: the distance falls', nearest < farthest, { justCut: +farthest.toFixed(4), healed: +nearest.toFixed(4) });
  check('no shape was handed to the engine: the body holds no copy', await ev('ML.S.b.copy === null'));
  await page.shot('out/walk/04-healed.png');

  // 5 · painting a hole
  await click('toolBrush');
  const pre = await state();
  await page.drag(vx - 30, vy - 10, vx + 30, vy + 10, 10);
  await page.sleep(200); await ev('ML.act(() => true)'); await ev('ML.act(() => true)');   // the stroke's dabs have all been made
  const painted = await state();
  // what the stroke cut is read from what the page says when the brush is lifted: by now the hole may have closed again
  const strokeCut = Number(((painted.say.match(/([\d,]+) cells cut away/) || [])[1] || '0').replace(/,/g, ''));
  check('painting cuts a hole', painted.cuts > pre.cuts && strokeCut > 0, { dabs: painted.cuts - pre.cuts, cut: strokeCut, cells: [pre.cells, painted.cells], say: painted.say.slice(0, 70) });
  await click('toolLook');
  const yaw = await ev('ML.tank.eye.yaw');
  await page.drag(vx, vy, vx + 120, vy + 30, 6);
  check('with Look chosen a drag turns the body and cuts nothing', (await ev('ML.tank.eye.yaw')) !== yaw && (await state()).cuts === painted.cuts);

  // 6 · every export is a real file, and each is what it says
  const take = async (id) => { await ev('ML.S.lastDownload = null'); await click(id); return until('ML.S.lastDownload && JSON.stringify(ML.S.lastDownload)', 20000).then((s) => (s ? JSON.parse(s) : null)); };
  await until('ML.resting()', 240000, 500);
  const g = await take('exGenome'), stl = await take('exStl'), rc = await take('exReceipt'), rp = await take('exReplay');
  check('the genome downloads: a foldsig of a few hundred bytes', !!g && /\.foldsig\.json$/.test(g.name) && g.bytes > 200 && g.bytes < 900, g);
  check('the genome is a valid foldsig that grows this body', await ev('(() => { const r = KN.genome.read(KN.genome.write(ML.S.sig)); return r.ok && KN.genome.nameOf(r.sig) === KN.genome.nameOf(ML.S.sig); })()'));
  check('the STL downloads and encloses the body: one cube a cell', !!stl && /\.stl$/.test(stl.name) && (await ev('(() => { const v = KN.stl.volumeOf(KN.stl.toStl(ML.S.b.alive, ML.S.b.G, 1, "x")); return v.ok && Math.round(v.volume) === ML.S.b.cells; })()')), stl);
  check('the receipt downloads and checks: its id is the hash of what it says', !!rc && /\.receipt\.json$/.test(rc.name) && (await ev('KN.receipt.check(ML.theReceipt()).ok')), rc);
  const rcpt = await ev('JSON.stringify((() => { const r = JSON.parse(ML.theReceipt()); return { arm: r.arm, tank: r.tank, ticks: r.ticks, cuts: r.cuts.length, adapter: r.adapter, body: r.body.slice(0, 12), numbers: Object.keys(r.numbers).length, model: Object.keys(r.model).length }; })())').then(JSON.parse);
  check('the receipt carries the seed, every parameter, every cut, every number and the adapter', rcpt.cuts === painted.cuts && rcpt.numbers >= 8 && rcpt.model >= 20 && typeof rcpt.adapter === 'string' && rcpt.adapter.length > 3, rcpt);
  check('the replay file downloads: a LIGHT vault', !!rp && /\.light$/.test(rp.name) && rp.bytes > 300, rp);

  // 7 · a run comes back from its replay file, dropped on the tank as a file, and is the same body
  const digest = await ev('KN.receipt.bodyDigest(ML.S.b)');
  await ev(`(() => { const p = KN.vault.pack([{ path: 'receipt.json', bytes: new TextEncoder().encode(ML.theReceipt()) }]); const dt = new DataTransfer(); dt.items.add(new File([p.bytes], 'my-run.light')); document.getElementById('tank').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); return true; })()`);
  const back = await until('ML.S.mode === "body" && /Made again/.test(document.getElementById("say").textContent) && document.getElementById("say").textContent', 600000, 500);
  check('a dropped replay file is made again from its genome: the same body, site for site', /the same body, site for site/.test(String(back)) && (await ev('KN.receipt.bodyDigest(ML.S.b)')) === digest, String(back).slice(0, 90));
  check('a receipt someone changed is refused, in words', await ev(`(() => { ML.take(new TextEncoder().encode(ML.theReceipt().replace('"ticks": ', '"ticks": 1')), 'forged.json'); return document.getElementById('say').textContent; })()`).then((s) => /changed since it was written/.test(s)));
  const gtext = await ev('KN.genome.write(ML.S.sig)');
  await ev(`ML.act(() => ML.take(new TextEncoder().encode(${JSON.stringify(gtext)}), 'a.foldsig.json'))`);
  check('a dropped genome grows that genome again', await until('ML.S.mode === "body" && /grown again/.test(document.getElementById("say").textContent)', 20000));
  check('the genome regrows the same body it grew before, byte for byte', (await whole(240000)) && (await ev('KN.receipt.bodyDigest(ML.S.b)')) === digestBefore, { before: digestBefore.slice(0, 12) });

  // 8 · any file is a seed
  await ev(`(() => { const dt = new DataTransfer(); dt.items.add(new File([new Uint8Array(5000).map((_, i) => (i * 37 + 11) & 255)], 'song.mp3')); document.getElementById('tank').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); return true; })()`);
  const song = await until('/song\\.mp3/.test(document.getElementById("say").textContent) && document.getElementById("say").textContent', 20000);
  check('a dropped file of any kind seeds a body of its own', /song\.mp3 \(5,000 bytes\)/.test(String(song)) && (await state()).genome !== word.genome, String(song).slice(0, 70));
  await click('growOne');
  check('"Grow one for me" grows a built-in file', await until('/a built-in file/.test(document.getElementById("say").textContent)', 20000));

  // 9 · break it on purpose: no junctions grows and does not heal
  await pick('arm', 'nojunction');
  check('with no junctions it still grows whole', await whole(240000), await state().then((s) => ({ arm: s.arm, cells: s.cells })));
  const nj = await state();
  await ev('ML.act(() => ML.makeCut({ kind: "share", pct: 30 }))'); await page.sleep(300);
  const njCut = await state();
  await until('ML.resting()', 240000, 500);
  const njAfter = await state();
  check('with no junctions it does not heal: no cell knows it was cut', njCut.cells < nj.cells && njAfter.cells === njCut.cells, { grown: nj.cells, cut: njCut.cells, later: njAfter.cells });
  await pick('arm', 'flat');
  await whole(240000); const fl = await state();
  await ev('ML.act(() => ML.makeCut({ kind: "share", pct: 30 }))'); await until('ML.resting()', 300000, 500);
  const flAfter = await state(), flForm = await ev('KN.shape.sameForm(ML.S.b.alive, ML.S.ruler.before, ML.S.b.G)');
  check('with the voltage flattened it rebuilds, and into another body', flAfter.cells > fl.cells * 0.75 && (await ev('KN.chamfer.healDistance(ML.S.b.alive, ML.S.ruler.before, ML.S.b.G)')) > nearest, { grown: fl.cells, rebuilt: flAfter.cells, sameForm: +flForm.toFixed(3) });
  await page.shot('out/walk/05-flat.png');

  // 10 · pause, resume, regrow
  await pick('arm', 'law'); await page.sleep(300);
  await click('pause'); await page.sleep(600);                      // a tick that was under way is finished first
  const p1 = await state(); await page.sleep(900); const p2 = await state();
  check('Pause stops the tank', p2.tick === p1.tick && (await ev('document.getElementById("pause").textContent')) === 'Resume', { tick: p1.tick });
  await click('pause'); await page.sleep(900);
  check('Resume starts it again', (await state()).tick > p2.tick);
  // Regrow plants a new body from the same genome: the old one is marked, and what is in the tank next is not it
  const births = await ev('(() => { ML.S.b.walked = true; return ML.S.b.births; })()');
  await click('again');
  const fresh = await until('ML.S.b.walked !== true && JSON.stringify({ births: ML.S.b.births, tick: ML.S.b.tick })', 20000, 50).then((x) => (x ? JSON.parse(x) : null));
  check('Regrow starts the same seed again from one cell', !!fresh && fresh.births < births && (await state()).genome === p2.genome, { before: births, after: fresh });

  // 10b · a run of the arm that tracks no survival comes back from its receipt too (every lobe has one size there: the
  //       receipt names the lobe the body was started from)
  await pick('arm', 'blind');
  await whole(240000);
  await ev('ML.act(() => ML.makeCut({ kind: "share", pct: 30 }))');
  const tb = await ev('ML.S.b.tick');
  await until(`ML.S.b.tick >= ${tb + 30}`, 120000, 300);
  await ev('ML.S.paused = true'); await until('!ML.S.mid', 20000, 100); await page.sleep(300);
  const blindRun = await ev(`(async () => { await ML.fresh(); const c = KN.receipt.check(ML.theReceipt()); if (!c.ok) return JSON.stringify({ ok: false, why: c.why }); const v = KN.replay.replay(c.receipt); return JSON.stringify({ ok: v.ok, why: v.why, same: v.same, lobe: c.receipt.tank.lobe, ticks: c.receipt.ticks }); })()`, 300000).then(JSON.parse);
  check('a run with no survival tracked is made again from its receipt: the same body', blindRun.ok === true && blindRun.same === true, blindRun);
  await ev('ML.S.paused = false');

  // 11 · the chain mode
  await ev('document.getElementById("chainBox").open = true'); await page.sleep(150);
  await click('seq'); for (const ch of 'NLYIQWLKDGGPSSGRPPPS') await page.key('Key' + ch, ch.toLowerCase(), ch.toLowerCase());
  await click('foldIt');
  check('a typed sequence grows as a chain', await until('ML.S.mode === "chain" && ML.S.chain.controls !== null', 60000), await ev('JSON.stringify({ residues: ML.S.chain.f.path.length, pairs: ML.S.chain.f.score, tried: ML.S.chain.f.explored, say: document.getElementById("say").textContent.slice(0, 80) })').then(JSON.parse));
  check('the page says in a plain sentence that it is not a structure predictor', await ev('/This is not a structure predictor\\./.test(document.getElementById("say").textContent) && /not a structure predictor/.test(document.getElementById("chainSay").textContent)'));
  const first1 = await ev('document.getElementById("real").options.length');
  await pick('real', '2JOF');
  const against = await until('ML.S.mode === "chain" && ML.S.chain.target && ML.S.chain.controls && JSON.stringify(ML.S.chain.controls)', 60000).then((s) => (s ? JSON.parse(s) : null));
  check('a real protein is grown and held to its known structure, with the error shown', first1 >= 13 && !!against && against.ladder > 1 && against.ladder < 30 && against.blind > 1 && /angstroms from the real structure/.test(await ev('document.getElementById("chainSay").textContent')), against);
  const pdb = await take('exPdb');
  check('the chain exports as a PDB file that reads back as the same chain', !!pdb && /\.pdb$/.test(pdb.name) && (await ev('(() => { const t = KN.pdb.calpha(KN.pdb.tracePdb(ML.S.chain.f.points, ML.S.chain.seq, "x")); return t.letters === ML.S.chain.seq && t.points.length === ML.S.chain.f.points.length; })()')), pdb);
  const crc = await take('exReceipt');
  check('in chain mode the receipt is the chain\'s', !!crc && (await ev('JSON.parse(ML.theReceipt()).v')) === 'morpholab-chain/1', crc);
  check('a dropped FASTA file becomes a chain', await ev(`ML.act(() => ML.take(new TextEncoder().encode('>sp|test\\nLSDEDFKAVFGMTRSAFANLPLWKQQNLKKEKGLF\\n'), 'villin.fasta')).then(() => ML.S.mode === 'chain' && ML.S.chain.f.path.length === 35)`));
  await page.shot('out/walk/06-chain.png');
  await ev('document.getElementById("chainBox").open = false');

  // 12 · the flat disc
  await pick('arm', 'disc');
  const disc = await until('ML.S.mode === "disc" && ML.S.b.disc.made >= 12 && JSON.stringify({ made: ML.S.b.disc.made, cells: ML.S.b.cells, reading: document.getElementById("rProduct").textContent })', 400000, 500).then((s) => (s ? JSON.parse(s) : null));
  check('the flat disc raises organisers one by one and reads out their angle', !!disc && disc.made >= 12 && /degrees/.test(disc.reading), disc);
  await page.shot('out/walk/07-disc.png');
  await pick('arm', 'law');

  // 13 · the codex, the keys
  await ev('document.getElementById("codex").open = true'); await page.sleep(150);
  check('the codex opens and explains the tank', await ev('document.querySelector("#codex .popbody").getBoundingClientRect().height > 100 && /No|Nothing/.test(document.querySelector("#codex").textContent)'));
  await ev('document.getElementById("codex").open = false; document.activeElement && document.activeElement.blur()');
  await page.key('KeyC', 'c'); await page.sleep(120);
  check('the C key takes up the cutting line', (await ev('ML.S.tool')) === 'cut');
  await page.key('KeyL', 'l'); await page.sleep(120);
  check('the L key goes back to looking', (await ev('ML.S.tool')) === 'look');

  // 14 · under the tank: the hero, the receipts, the rulings, the credits, twice
  const below = await ev('JSON.stringify({ crystal: !!document.getElementById("crystal"), stats: document.querySelectorAll(".stat").length, rows: document.querySelectorAll(".srow").length, credits: (document.body.textContent.match(/Powered by the Konomi architecture, created by Thomas Frumkin\\./g) || []).length, dsi: (document.body.textContent.match(/DSI \\(Distributed Synthetic Intelligence\\) and GEP by Gary W\\. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC\\./g) || []).length, footer: /Thomas Frumkin/.test(document.querySelector("footer").textContent) && /Gary W\\. Floyd/.test(document.querySelector("footer").textContent) })').then(JSON.parse);
  check('under the tank: the crystal, the receipts, the rulings, and both credits in the blueprint and in the footer', below.crystal && below.stats >= 1 && below.rows >= 1 && below.credits >= 2 && below.dsi >= 2 && below.footer, below);
  const dead = await ev('JSON.stringify([...document.querySelectorAll("a[href^=\\"#\\"]")].map((a) => a.getAttribute("href").slice(1)).filter((id) => id && !document.getElementById(id)))').then(JSON.parse);
  check('every link on the page that points into the page has somewhere to go', dead.length === 0, dead);

  // 15 · on a phone
  const phone = await b.page(url, { width: 390, height: 800, mobile: true, touch: true, scale: 2 });
  check('on a phone the page starts and grows', (await phone.eval('ML.ready.then(() => true)', 180000)) && (await (async () => { for (let i = 0; i < 80; i++) { if (await phone.eval('ML.S.b && ML.S.b.cells > 40')) return true; await phone.sleep(500); } return false; })()), await phone.eval('JSON.stringify({ rung: ML.S.rung, cells: ML.S.b.cells, dock: document.querySelector(".dock").getBoundingClientRect().height, wide: document.documentElement.scrollWidth })').then(JSON.parse));
  check('on a phone nothing spills past the screen', await phone.eval('document.documentElement.scrollWidth <= 392'));
  await phone.shot('out/walk/08-phone.png');
  // 16 · with no worker to tick it (#main in the address) the page ticks the body itself, a piece at a time between
  //      frames: the same kernels in the same order, so the same body. Held here to the kernel run straight through.
  const alone = urlArg ? null : await b.page(url + '#main', { width: 1000, height: 700 });
  if (alone) {
    await alone.eval('ML.ready.then(() => true)', 180000);
    await alone.eval(`(() => { const e = document.getElementById('size'); e.value = 'node'; e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    let grown = false;
    for (let i = 0; i < 900 && !grown; i++) { grown = await alone.eval('ML.S.mode === "body" && ML.S.rung === "node" && KN.grow.whole(ML.S.b)'); if (!grown) await alone.sleep(400); }
    const self2 = await alone.eval(`(() => { const S = ML.S, t = KN.device.tankOf('node'), k = KN.engine.start({ arm: S.arm, genome: S.sig, G: t.G, rungs: t.rungs, r1sq: t.r1sq }); let n = 0; while (!KN.grow.whole(k) && n < 3000) { KN.engine.step(k); n++; } return JSON.stringify({ worker: S.b !== null && ML.sim.w !== null, cells: S.b.cells, same: KN.receipt.bodyDigest(k) === KN.receipt.bodyDigest(S.b) }); })()`, 300000).then(JSON.parse);
    check('with no worker the page ticks the body itself, and grows the kernel\'s body site for site', grown === true && self2.worker === false && self2.same === true, self2);
    await alone.eval('ML.act(() => ML.makeCut({ kind: "share", pct: 30 }))');
    const t1 = await alone.eval('ML.S.b.tick');
    for (let i = 0; i < 600 && (await alone.eval('ML.S.b.tick')) < t1 + 60; i++) await alone.sleep(300);
    await alone.eval('ML.S.paused = true'); for (let i = 0; i < 100 && (await alone.eval('ML.S.mid')); i++) await alone.sleep(100);
    const made = await alone.eval(`(() => { const c = KN.receipt.check(ML.theReceipt()); if (!c.ok) return JSON.stringify({ ok: false, why: c.why }); const v = KN.replay.replay(c.receipt); return JSON.stringify({ ok: true, ticks: v.ticks, cuts: c.receipt.cuts.length, same: v.same }); })()`, 300000).then(JSON.parse);
    check('ticked by the page a piece at a time, a cut body heals into the body the kernel makes from its receipt', made.ok === true && made.cuts === 1 && made.same === true, made);
  }
  errors = [...page.log, ...phone.log, ...(alone ? alone.log : [])].filter((x) => x.kind === 'exception' || x.kind === 'error').map((x) => x.text.slice(0, 240)).filter((t) => !/favicon/.test(t));
  check('nothing was thrown and nothing failed to load', errors.length === 0, errors.slice(0, 4));
  if (alone) await alone.close();
  await phone.close(); await page.close();
} catch (e) { check('the walk ran to its end', false, String(e && e.stack || e).slice(0, 400)); }
finally { await b.close(); if (srv) srv.close(); }
const failed = checks.filter((c) => !c.ok).length;
const rec = { v: 'morpholab-walk/1', when: new Date().toISOString(), page: existsSync('index.html') ? sha('index.html') : null, url: urlArg || 'the built index.html, served from this folder', adapter: sw ? 'software adapter' : 'the browser\'s default', ok: failed === 0, failed, checks, errors, seconds: Math.round((Date.now() - t0) / 1000) };
if (!urlArg) writeFileSync('data/walk.json', JSON.stringify(rec, null, 1) + '\n'); else writeFileSync('out/walk/live.json', JSON.stringify(rec, null, 1) + '\n');
console.log(`\n${checks.length - failed} of ${checks.length} checks passed · ${rec.seconds} s`);
process.exit(failed === 0 ? 0 : 1);
