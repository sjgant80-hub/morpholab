// cut.mjs — THE CUT. Cells die and the hole is real: every array is emptied where the cut passed, and an organiser that
// was in it is forgotten by its own row. What is left knows only that a junction it had is gone. The cells that lost a
// junction fire, and the firing is what starts the healing. A cell with no junctions lost none, so it never fires.
// Pure given the body; nothing throws.
import { ACT, FIRE, next, death, restOf } from './body.mjs';

const int = (x) => Number.isInteger(x);

/** planeFor(b, pct) → the x at which cutting away every cell with x >= that x removes the share of cells nearest to
 *  pct per cent. { x, removed, cells }. An empty body gives x = G. */
export function planeFor(b, pct) {
  const G = b.G, col = new Array(G).fill(0);
  for (let i = 0; i !== b.N; i++) if (b.alive[i] === 1) col[i % G] += 1;
  const want = (b.cells * (typeof pct === 'number' && pct > 0 && pct < 100 ? pct : 30)) / 100;
  let best = G, removed = 0, gap = want, run = 0;
  for (let x = G - 1; x >= 0; x--) { run += col[x]; const g = Math.abs(run - want); if (g < gap) { gap = g; best = x; removed = run; } }
  return { x: best, removed, cells: b.cells };
}

/** excise(b, sites) → the cells at those sites die. The living cells that had a junction to one of them fire. Returns
 *  how many cells died. */
export function excise(b, sites) {
  const gone = new Set();
  for (const i of Array.isArray(sites) || sites instanceof Int32Array ? sites : []) if (int(i) && i >= 0 && i < b.N && b.alive[i] === 1) gone.add(i);
  const fire = [];
  for (const i of gone) for (let d = 0; d !== 6; d++) { const n = next(b, i, d); if (n !== -1 && b.alive[n] === 1 && !gone.has(n) && ((b.jm[n] >> (d ^ 1)) & 1) === 1) fire.push(n); }
  for (const i of gone) death(b, i);
  for (const n of fire) b.flag[n] |= ACT | FIRE;
  b.cut = true;
  return gone.size;
}

/** cutPlane(b, pct) → cut away every cell on the far side of the plane planeFor finds. { x, removed }. */
export function cutPlane(b, pct) {
  const p = planeFor(b, pct), sites = [];
  for (let i = 0; i !== b.N; i++) if (b.alive[i] === 1 && i % b.G >= p.x) sites.push(i);
  return { x: p.x, removed: excise(b, sites) };
}

/** cutSide(b, axis, at, far) → cut away every cell on one side of a plane square to an axis (0 x, 1 y, 2 z): the cells
 *  whose coordinate on that axis is >= at when far is true, < at when it is not. Returns how many cells died. */
export function cutSide(b, axis, at, far) {
  const a = axis === 1 || axis === 2 ? axis : 0, G = b.G, sites = [];
  if (!int(at)) return 0;
  for (let i = 0; i !== b.N; i++) {
    if (b.alive[i] !== 1) continue;
    const x = i % G, y = ((i - x) / G) % G, z = (i - x - G * y) / (G * G), v = a === 0 ? x : a === 1 ? y : z;
    if (far === true ? v >= at : v < at) sites.push(i);
  }
  return excise(b, sites);
}

/** cutBall(b, x, y, z, r2) → cut away every cell within squared distance r2 of the site (x, y, z): the hole a brush
 *  paints. Returns how many cells died. */
export function cutBall(b, x, y, z, r2) {
  if (!int(x) || !int(y) || !int(z) || !int(r2) || r2 < 0) return 0;
  const G = b.G, sites = [];
  let r = 0; while ((r + 1) * (r + 1) <= r2) r++;
  for (let c = z - r; c <= z + r; c++) for (let e = y - r; e <= y + r; e++) for (let a = x - r; a <= x + r; a++) {
    if (a < 0 || e < 0 || c < 0 || a >= G || e >= G || c >= G) continue;
    if ((a - x) * (a - x) + (e - y) * (e - y) + (c - z) * (c - z) <= r2 && b.alive[a + G * (e + G * c)] === 1) sites.push(a + G * (e + G * c));
  }
  return excise(b, sites);
}

/** flatten(b) → every cell is put at one voltage, the rest of the body's middle level, and rests there from now on:
 *  the gradient is gone, the junctions stay open. Returns the level it was flattened to. */
export function flatten(b) {
  let sum = 0, n = 0;
  for (let i = 0; i !== b.N; i++) if (b.alive[i] === 1) { const o = b.org[b.lobe[i]]; if (o) { sum += o.level; n += 1; } }
  const level = n === 0 ? 0 : Math.floor((2 * sum + n) / (2 * n));
  b.flat = true; b.flatRest = restOf(level);
  for (let i = 0; i !== b.N; i++) if (b.alive[i] === 1) b.V[i] = b.flatRest;
  return level;
}
