// chrome.mjs — (konomi-colony's driver, unchanged but for the name of its throwaway profile.) drive the installed Google Chrome over the DevTools protocol for the page tests, the frame-rate
// measurement, the walkthrough and the PDFs. Chrome only (the path comes from live-weights' driver, which refuses any
// other browser), a throwaway profile deleted on close, the repository served on 127.0.0.1 only, nothing downloaded.
// It adds to the vendored driver what a page test needs and that one does not have: the console, a screenshot, a PDF,
// a real key and a real pointer.   openChrome({ headless, args, width, height }) → { page(url), close() }
import { spawn } from 'node:child_process';
import { get } from 'node:http';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browserPath } from '../vendor/live-weights/browser.mjs';
import { serveRepo } from './serve.mjs';
export const serve = serveRepo;

export async function openChrome(opt = {}) {
  const exe = browserPath(); if (!exe) throw new Error('no Google Chrome on this machine');
  const dir = mkdtempSync(join(tmpdir(), 'ml-chrome-')), W = opt.width || 1600, H = opt.height || 900;
  // a profile an earlier run could not delete (its browser still held a file when it closed) is deleted now, once it is
  // two hours old: nothing of this build's is left behind in the temp folder
  for (const d of readdirSync(tmpdir())) {
    if (!d.startsWith('ml-chrome-') || join(tmpdir(), d) === dir) continue;
    try { if (Date.now() - statSync(join(tmpdir(), d)).mtimeMs > 7200000) rmSync(join(tmpdir(), d), { recursive: true, force: true }); } catch { /* still held: the next run takes it */ }
  }
  const args = [...(opt.headless === false ? [] : ['--headless=new']), `--user-data-dir=${dir}`, '--remote-debugging-port=0', '--enable-unsafe-webgpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-sync', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', `--window-size=${W},${H}`, '--hide-scrollbars', ...(process.env.ML_CHROME_ARGS ? process.env.ML_CHROME_ARGS.split(' ') : []), ...(opt.args || []), 'about:blank'];
  const proc = spawn(exe, args, { stdio: 'ignore', windowsHide: true });
  let port = null;
  for (let i = 0; i < 600 && !port; i++) { await new Promise((r) => setTimeout(r, 100)); try { port = readFileSync(join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
  const kill = () => { if (process.platform === 'win32') spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }).unref(); else { try { proc.kill('SIGKILL'); } catch {} } };
  if (!port) { kill(); throw new Error('Chrome did not start'); }
  const ver = await new Promise((ok, no) => get({ host: '127.0.0.1', port: +port, path: '/json/version', agent: false }, (r) => { let d = ''; r.on('data', (c) => (d += c)); r.on('end', () => ok(JSON.parse(d))); }).on('error', no));
  const ws = new WebSocket(ver.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0; const wait = new Map(), listeners = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); } else if (m.method && listeners.has(m.sessionId)) listeners.get(m.sessionId)(m); };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const i = ++id; wait.set(i, { ok, no }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  const page = async (url, o = {}) => {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const log = [];
    listeners.set(sessionId, (m) => {
      if (m.method === 'Runtime.consoleAPICalled') log.push({ kind: m.params.type, text: m.params.args.map((a) => a.value !== undefined ? String(a.value) : a.description || '').join(' ') });
      else if (m.method === 'Runtime.exceptionThrown') log.push({ kind: 'exception', text: (m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text });
      else if (m.method === 'Log.entryAdded') log.push({ kind: m.params.entry.level, text: m.params.entry.text + (m.params.entry.url ? ' ' + m.params.entry.url : '') });
    });
    const S = (method, params) => send(method, params, sessionId);
    await S('Runtime.enable'); await S('Page.enable'); await S('Log.enable');
    await S('Emulation.setDeviceMetricsOverride', { width: o.width || W, height: o.height || H, deviceScaleFactor: o.scale || 1, mobile: !!o.mobile });
    if (o.touch) await S('Emulation.setTouchEmulationEnabled', { enabled: true });
    await S('Page.navigate', { url });
    for (let i = 0; i < 400; i++) { const r = await S('Runtime.evaluate', { expression: 'document.readyState === "complete"', returnByValue: true }); if (r.result.value) break; await new Promise((r2) => setTimeout(r2, 50)); }
    const evaluate = async (expression, ms = 60000) => {
      let timer; const r = await Promise.race([S('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }), new Promise((_, no) => { timer = setTimeout(() => no(new Error('timeout: ' + expression.slice(0, 80))), ms); })]).finally(() => clearTimeout(timer));
      if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
      return r.result.value;
    };
    const key = async (code, k, text) => { const base = { code, key: k || code, windowsVirtualKeyCode: (k || code).length === 1 ? (k || code).toUpperCase().charCodeAt(0) : 0 }; await S('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, text }); await S('Input.dispatchKeyEvent', { type: 'keyUp', ...base }); };
    const mouse = (type, x, y, extra = {}) => S('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'mouse', ...extra });
    return {
      eval: evaluate, log, key, send: S,
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      click: async (x, y) => { await mouse('mouseMoved', x, y, { buttons: 0, button: 'none' }); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); },
      drag: async (x0, y0, x1, y1, steps = 8) => { await mouse('mousePressed', x0, y0); for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps); await mouse('mouseReleased', x1, y1); },
      wheel: (x, y, dy) => S('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy }),
      shot: async (file) => { const r = await S('Page.captureScreenshot', { format: 'png' }); writeFileSync(file, Buffer.from(r.data, 'base64')); return file; },
      pdf: async (file, p = {}) => { const r = await S('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, ...p }); writeFileSync(file, Buffer.from(r.data, 'base64')); return file; },
      offline: (on) => S('Network.enable').then(() => S('Network.emulateNetworkConditions', { offline: on, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })),
      close: () => send('Target.closeTarget', { targetId }),
    };
  };
  proc.unref();
  const close = async () => { try { const done = new Promise((r) => { ws.onclose = r; setTimeout(r, 2000).unref(); }); ws.close(); await done; } catch {} kill(); await new Promise((r) => setTimeout(r, 900)); try { rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 500 }); } catch {} };   // the throwaway profile goes with the browser
  return { page, close };
}
