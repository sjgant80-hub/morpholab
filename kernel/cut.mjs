// cut.mjs — THE CUT. Cells die and the hole is real: every array is emptied where the cut passed, and an organiser that
// was in it is forgotten by its own row. What is left knows only that a junction it had is gone. The cells that lost a
// junction fire, and the firing is what starts the healing. A cell with no junctions lost none, so it never fires.
// A cut is written down as a record, so a run can be made again from its receipt:
//   { kind: 'share', pct }                        the far end of the body, by share of its cells (the sealed cut)
//   { kind: 'half', px, py, pz, nx, ny, nz }      every cell on the side of a plane its normal points to (a dragged line)
//   { kind: 'ball', x, y, z, r2 }                 every cell within a squared distance of a site (one dab of the brush)
// Whole numbers only: a cut is the same cut on every machine. Pure given the body; nothing throws.
import { ACT, FIRE, next, death, restOf, isBody } from './body.mjs';

const int = (x) => Number.isInteger(x);
const LIMIT = 1 << 20;                     // a cut's numbers are sites and directions: far inside what whole-number arithmetic holds exactly
function safe(x) {
  if (!int(x)) return false;
  if (x < -LIMIT) return false;
  return x <= LIMIT;
}

/** planeFor(b, pct) → the x at which cutting away every cell with x >= that x removes the share of cells nearest to
 *  pct per cent. { x, removed, cells }. An empty body gives x = G. */
export function planeFor(b, pct) {
  if (!isBody(b)) return { x: 0, removed: 0, cells: 0 };
  const G = b.G, col = new Array(G).fill(0);
  for (let i = 0; i !== b.N; i++) if (b.alive[i] === 1) col[i % G] += 1;
  const want = (b.cells * (typeof pct === 'number' && pct > 0 && pct < 100 ? pct : 30)) / 100;
  let best = G, removed = 0, gap = want, run = 0;
  for (let k = 0; k !== G; k++) { const x = G - 1 - k; run += col[x]; const g = Math.abs(run - want); if (g < gap) { gap = g; best = x; removed = run; } }
  return { x: best, removed, cells: b.cells };
}

/** excise(b, sites) → the cells at those sites die. The living cells that had a junction to one of them fire. Returns
 *  how many cells died. */
export function excise(b, sites) {
  if (!isBody(b)) return 0;
  const gone = new Set();
  for (const i of Array.isArray(sites) || sites instanceof Int32Array ? sites : []) if (int(i) && b.alive[i] === 1) gone.add(i);
  const fire = [];
  for (const i of gone) for (let d = 0; d !== 6; d++) { const n = next(b, i, d); if (n !== -1 && b.alive[n] === 1 && !gone.has(n) && ((b.jm[n] >> (d ^ 1)) & 1) === 1) fire.push(n); }
  for (const i of gone) death(b, i);
  for (const n of fire) b.flag[n] |= ACT | FIRE;
  b.cut = true;
  return gone.size;
}

// the test a cut record puts to a cell's place, or null when the record is not a cut
function testOf(b, cut) {
  if (cut.kind === 'share') { const at = planeFor(b, cut.pct).x; return (x) => x >= at; }
  if (cut.kind === 'half') {
    const { px, py, pz, nx, ny, nz } = cut;
    if (!safe(px) || !safe(py) || !safe(pz) || !safe(nx) || !safe(ny) || !safe(nz)) return null;
    if (nx === 0 && ny === 0 && nz === 0) return null;
    return (x, y, z) => (x - px) * nx + (y - py) * ny + (z - pz) * nz >= 0;
  }
  if (cut.kind === 'ball') {
    const { x, y, z, r2 } = cut;
    if (!safe(x) || !safe(y) || !safe(z) || !safe(r2)) return null;
    return (a, e, c) => (a - x) * (a - x) + (e - y) * (e - y) + (c - z) * (c - z) <= r2;
  }
  return null;
}

/** taken(b, cut) → the sites of the living cells a cut record takes, in site order. A record that is not one of the
 *  three kinds, or whose numbers are not whole, takes nothing; so does a plane with no direction. */
export function taken(b, cut) {
  const sites = [];
  if (!isBody(b) || !(cut instanceof Object)) return sites;
  const G = b.G, test = testOf(b, cut);
  if (test === null) return sites;
  for (let i = 0; i !== b.N; i++) {
    if (b.alive[i] !== 1) continue;
    const x = i % G, y = ((i - x) / G) % G, z = (i - x - G * y) / (G * G);
    if (test(x, y, z)) sites.push(i);
  }
  return sites;
}

/** cutPlane(b, pct) → cut away every cell on the far side of the plane planeFor finds. { x, removed }. */
export function cutPlane(b, pct) {
  if (!isBody(b)) return { x: 0, removed: 0 };
  return { x: planeFor(b, pct).x, removed: excise(b, taken(b, { kind: 'share', pct })) };
}

/** cutHalf(b, px, py, pz, nx, ny, nz) → cut away every cell on the side of a plane that its normal points to: the
 *  cells at (x, y, z) with (x − px)·nx + (y − py)·ny + (z − pz)·nz >= 0. Returns how many cells died. */
export function cutHalf(b, px, py, pz, nx, ny, nz) { return excise(b, taken(b, { kind: 'half', px, py, pz, nx, ny, nz })); }

/** cutBall(b, x, y, z, r2) → cut away every cell within squared distance r2 of the site (x, y, z): the hole a brush
 *  paints. Returns how many cells died. */
export function cutBall(b, x, y, z, r2) { return excise(b, taken(b, { kind: 'ball', x, y, z, r2 })); }

/** flatten(b) → every cell is put at one voltage, the rest of the body's middle level, and rests there from now on:
 *  the gradient is gone, the junctions stay open. Returns the level it was flattened to. */
export function flatten(b) {
  if (!isBody(b)) return 0;
  let sum = 0, n = 0;
  for (let i = 0; i !== b.N; i++) if (b.alive[i] === 1) { const o = b.org[b.lobe[i]]; if (o) { sum += o.level; n += 1; } }
  const level = n === 0 ? 0 : Math.floor((2 * sum + n) / (2 * n));
  b.flat = true; b.flatRest = restOf(level);
  for (let i = 0; i !== b.N; i++) if (b.alive[i] === 1) b.V[i] = b.flatRest;
  return level;
}
