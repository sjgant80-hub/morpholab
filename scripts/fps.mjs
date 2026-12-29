// fps.mjs — THE FRAME-RATE LADDER, measured on the built page in Chrome on this machine. For each tank of the device
// ladder (whole, middle, small): the built-in body is grown whole, then
//   growing   frames a second the page draws while the body grows from one cell to whole
//   drawn     frames a second the page draws while the body heals a 30 per cent cut (its own loop, its own picture)
//   card      ticks a second with the field on the graphics card, each tick waited for until the card has finished and
//             its numbers are back in the kernel's body: 60 ticks back to back, three times, the middle one
//   kernel    the same 60 ticks with the field on the CPU kernel
//   loop      ticks a second the page's own loop holds while it heals, with whichever of the two it found faster
// A FRAME RATE MEASURED WHILE SOMETHING ELSE IS RUNNING IS NOT THE MACHINE'S FRAME RATE. So what else was running is
// written into the record every time: how busy the processors were just before, the memory free, and the other
// browsers and long jobs on the machine. (The method is konomi-colony's scripts/fps.mjs: a finished-on-the-card column
// and a loop column, kept apart.)
//   node scripts/fps.mjs [--swiftshader]      → data/fps.json
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { openChrome, serve } from './chrome.mjs';
import { TANKS } from '../kernel/device.mjs';

const sw = process.argv.includes('--swiftshader');
// how busy the processors are, over two seconds; and who else is on the machine
const busy = async () => { const snap = () => os.cpus().map((c) => c.times); const a = snap(); await new Promise((r) => setTimeout(r, 2000)); const b = snap(); let idle = 0, all = 0; for (let i = 0; i !== a.length; i++) { for (const k of Object.keys(a[i])) all += b[i][k] - a[i][k]; idle += b[i].idle - a[i].idle; } return Math.round(100 * (1 - idle / all)); };
const others = () => { try { const out = process.platform === 'win32' ? execFileSync('tasklist', ['/fo', 'csv', '/nh'], { encoding: 'utf8' }) : execFileSync('ps', ['-eo', 'comm'], { encoding: 'utf8' }); const n = (re) => (out.match(re) || []).length; return { browsers: n(/chrome/gi), scripts: n(/python|node/gi) }; } catch { return { browsers: null, scripts: null }; } };
const before = { busy: await busy(), ...others(), freeGB: +(os.freemem() / 2 ** 30).toFixed(1), totalGB: +(os.totalmem() / 2 ** 30).toFixed(1), processors: os.cpus().length, cpu: os.cpus()[0].model.trim() };
const srv = await serve(process.cwd()), b = await openChrome({ args: sw ? ['--use-webgpu-adapter=swiftshader', '--disable-gpu'] : [], width: 1600, height: 900 });
const ladder = [];
try {
  const p = await b.page(`${srv.url}/index.html`);
  await p.eval('ML.ready.then(() => true)', 180000);
  await p.eval('ML.carded.then(() => true)', 900000);             // the card has been held to the kernel before anything is timed
  const boot = await p.eval('JSON.stringify({ engine: ML.S.engine, adapter: ML.S.adapter, why: ML.S.why, check: ML.S.selfCheck || null, ua: navigator.userAgent.replace(/.*(Chrome\\/[\\d.]+).*/, "$1"), ticking: ML.sim.w ? "a worker beside the page" : "the page itself" })').then(JSON.parse);
  for (const t of TANKS) {
    await p.eval(`(() => { const e = document.getElementById('size'); e.value = ${JSON.stringify(t.id)}; e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await p.sleep(400);
    // growing: frames drawn from now until the body is whole (or for twenty seconds), counted on the page
    const grow = await p.eval(`(async () => { const S = ML.S, f0 = S.frames, k0 = S.ticks, t0 = performance.now(); while (performance.now() - t0 < 20000 && !(S.mode === 'body' && KN.grow.whole(S.b))) await new Promise((r) => setTimeout(r, 100)); const dt = (performance.now() - t0) / 1000; return JSON.stringify({ fps: (S.frames - f0) / dt, ticks: (S.ticks - k0) / dt, seconds: dt }); })()`, 60000).then(JSON.parse);
    for (let i = 0; i < 2400 && !(await p.eval('ML.S.mode === "body" && KN.grow.whole(ML.S.b)')); i++) await p.sleep(250);
    const r = await p.eval(`(async () => {
      const S = ML.S; S.paused = true; await new Promise((r) => setTimeout(r, 300));
      const cells = S.b.cells, G = S.b.G;
      const card = []; if (S.engine === 'gpu') for (let k = 0; k !== 3; k++) card.push(await ML.bench('gpu', 60));
      const kernel = []; for (let k = 0; k !== 3; k++) kernel.push(await ML.bench('cpu', 30));
      card.sort((a, b) => a - b); kernel.sort((a, b) => a - b);
      await ML.act(() => ML.makeCut({ kind: 'share', pct: 30 })); S.paused = false;
      await new Promise((r) => setTimeout(r, 1500));
      const f0 = S.frames, k0 = S.ticks, t0 = performance.now(); await new Promise((r) => setTimeout(r, 6000));
      const dt = (performance.now() - t0) / 1000;
      return JSON.stringify({ cells, G, cardMs: card, kernelMs: kernel, fps: (S.frames - f0) / dt, loopTicks: (S.ticks - k0) / dt, fieldOn: S.fieldOn, healing: S.b.cells });
    })()`, 900000).then(JSON.parse);
    const row = { tank: `${t.title.toLowerCase()}: ${t.G} sites a side`, id: t.id, cells: r.cells, fpsGrowing: grow.fps, growTicks: grow.ticks, fps: r.fps, gpuTicks: r.cardMs.length ? 1000 / r.cardMs[1] : NaN, kernelTicks: 1000 / r.kernelMs[1], loopTicks: r.loopTicks, fieldOn: r.fieldOn, cardMs: r.cardMs, kernelMs: r.kernelMs };
    ladder.push(row);
    console.log(`${row.tank.padEnd(30)} ${String(row.cells).padStart(5)} cells · growing ${row.fpsGrowing.toFixed(1)} frames/s · healing ${row.fps.toFixed(1)} frames/s · card ${Number.isFinite(row.gpuTicks) ? row.gpuTicks.toFixed(1) : 'none'} ticks/s · kernel ${row.kernelTicks.toFixed(1)} ticks/s · loop ${row.loopTicks.toFixed(1)} ticks/s on the ${row.fieldOn === 'gpu' ? 'card' : 'kernel'}`);
  }
  const after = { busy: await busy(), freeGB: +(os.freemem() / 2 ** 30).toFixed(1) };
  const machine = `${before.cpu}, ${before.processors} logical processors, ${before.totalGB} GB of memory. Just before the run the processors were ${before.busy} per cent busy with other work and ${before.freeGB} GB of memory was free; just after, ${after.busy} per cent and ${after.freeGB} GB. Also on the machine at the time: ${before.browsers === null ? 'not counted' : `${before.browsers} browser processes and ${before.scripts} script processes that were not this run's`}.`;
  writeFileSync('data/fps.json', JSON.stringify({ v: 'morpholab-fps/1', when: new Date().toISOString(), adapter: boot.adapter + (sw ? ' (software)' : ''), engine: boot.engine, browser: boot.ua + ' headless', viewport: '1600 x 900', selfCheck: boot.check, machine, before, after,
    ticking: boot.ticking, method: 'growing: frames the page draws a second while the body grows from one cell to whole. healing: frames it draws a second while the body heals a 30 per cent cut. card: 60 ticks back to back with the field on the graphics card, each waited for until its numbers are back; the middle of three. kernel: the same on the CPU kernel, 30 ticks. loop: ticks a second the page\'s own loop holds while healing, on whichever it found faster.', ladder }, null, 1) + '\n');
  console.log(`data/fps.json written · ${boot.adapter} · ${machine}`);
} finally { await b.close(); srv.close(); }
