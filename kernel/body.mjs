// body.mjs — THE TANK AND WHAT IS IN IT. A cube of G x G x G sites. A site is empty or holds one cell. A cell's only
// edges are its gap junctions: one to each of the six cells touching its faces, kept as six bits. Every array here is
// what the body IS; nothing here, and nothing anywhere else in the build but blueprint.mjs, holds a shape the body is
// meant to have.
//   alive    1 where there is a cell                   lobe    the ord of the organiser whose lobe the cell is in
//   ox,oy,oz the cell's own place in its lobe: counted by descent while the lobe is laid down, or told across a
//            junction when the cell is regrown
//   flag     ORG the cell is an organiser · NAIVE it was regrown, so it runs no program of descent ·
//            ACT a wound wave has reached it · FIRE the wave is passing through it this tick
//   rest     the level whose voltage the cell rests at: its lobe's level by descent, or, for a regrown cell, the
//            level it read off its neighbour's voltage in the tick it was born
//   jm       the six junction bits (+x −x +y −y +z −z)  V       membrane voltage, a whole number
//   S        the signal field: C channels a cell, held only for the cells that are alive (slot says where)
//   E, amp   the inhibitor a cell feels; how loud it hears its own lobe
// Pure given its inputs; the functions that change a body change only that body. Nothing throws on a bad site.
import { sequence, channelsOf } from './mseq.mjs';
import { MODEL } from './params.mjs';

export const ORG = 1, NAIVE = 2, ACT = 4, FIRE = 8;
export const DX = Object.freeze([1, -1, 0, 0, 0, 0]), DY = Object.freeze([0, 0, 1, -1, 0, 0]), DZ = Object.freeze([0, 0, 0, 0, 1, -1]);
const int = (x) => Number.isInteger(x);

/** restOf(level) → the voltage a cell of that level rests at. */
export function restOf(level) { return MODEL.VTOP - (int(level) ? level : 0) * MODEL.VSTEP; }
/** levelOf(v, top) → the level a voltage reads as: the nearest rest, held between 0 and top. */
export function levelOf(v, top) {
  const l = Math.floor((MODEL.VTOP - (int(v) ? v : MODEL.VTOP) + (MODEL.VSTEP >> 1)) / MODEL.VSTEP), hi = int(top) ? Math.max(0, top) : 0;
  return Math.min(hi, Math.max(0, l));
}

const pullOf = (p) => (p instanceof Object && int(p.x) && int(p.y) && int(p.z) && int(p.gain) ? { x: p.x, y: p.y, z: p.z, gain: p.gain } : { x: 0, y: 0, z: 0, gain: 0 });
/** shapeOf(b, level) → the three weights [wx, wy, wz] of a lobe of that level: a site at (x, y, z) from the organiser
 *  is inside the lobe when wx·x² + wy·y² + wz·z² <= 4 · (the lobe's squared radius). A level with no shape is round. */
export function shapeOf(b, level) { return isBody(b) && int(level) && b.shapes[level] ? b.shapes[level] : ROUND; }
const ROUND = Object.freeze([4, 4, 4]);
const SIGNS = new Map();
/** signs(stages) → for every code shift and every channel, +1 where that shift speaks on that channel and −1 where it
 *  does not: one Int8Array, C a shift. It is mseq.lit() written out as a table, so that hearing is one sum. */
export function signs(stages) {
  const C = channelsOf(stages);
  if (!SIGNS.has(stages)) { const base = sequence(stages), t = new Int8Array(C * C); for (let s = 0; s !== C; s++) for (let c = 0; c !== C; c++) t[s * C + c] = base[(c + s) % C] === 1 ? 1 : -1; SIGNS.set(stages, t); }
  return SIGNS.get(stages);
}
const TABLES = new Map();
/** faces(G) → for every site of a G-cube, the six sites touching its faces (−1 at the wall), as one Int32Array of 6 a site. */
export function faces(G) {
  if (!int(G) || G < 1 || G > 128) return new Int32Array(0);
  if (!TABLES.has(G)) {
    const t = new Int32Array(G * G * G * 6);
    for (let z = 0; z !== G; z++) for (let y = 0; y !== G; y++) for (let x = 0; x !== G; x++) {
      const i = x + G * (y + G * z);
      for (let d = 0; d !== 6; d++) { const a = x + DX[d], b = y + DY[d], c = z + DZ[d]; t[i * 6 + d] = a >= 0 && b >= 0 && c >= 0 && a < G && b < G && c < G ? a + G * (b + G * c) : -1; }
    }
    TABLES.set(G, t);
  }
  return TABLES.get(G);
}

/** newBody(o) → an empty tank. o: { G, stages, tree (a sized ladder tree), key (the dice key), junctions, blind,
 *  r2ByLevel (squared lobe radius for each level), loudByLevel (signal strength for each level), shapes (the three
 *  weights of each level's lobes), pulls (each level's pull on its children), lean (the pull of the whole body) }. */
export function newBody(o) {
  const q = o instanceof Object ? o : {};
  const G = int(q.G) && q.G >= 4 && q.G <= 128 ? q.G : MODEL.G, N = G * G * G;
  const stages = channelsOf(q.stages) ? q.stages : MODEL.STAGES, C = channelsOf(stages);
  const nodes = q.tree instanceof Object && Array.isArray(q.tree.nodes) ? q.tree.nodes : [];
  const kidsOf = nodes.map(() => []);
  for (const n of nodes) if (kidsOf[n.parent]) kidsOf[n.parent].push(n.ord);                // the root's parent is no node
  return {
    G, N, C, stages, base: sequence(stages), nb: faces(G), key: int(q.key) ? q.key | 0 : 0, tick: 0,
    junctions: q.junctions !== false, blind: q.blind === true, flat: false, flatRest: 0, cut: false, copy: null,
    alive: new Uint8Array(N), lobe: new Int16Array(N).fill(-1), ox: new Int8Array(N), oy: new Int8Array(N), oz: new Int8Array(N),
    flag: new Uint8Array(N), rest: new Uint8Array(N), jm: new Uint8Array(N), V: new Int32Array(N), V2: new Int32Array(N), hunger: new Uint8Array(N),
    // place 0 of the signal field belongs to no cell and stays silent: a missing neighbour is read there
    slot: new Int32Array(N).fill(-1), spare: [], used: 1, S: new Int32Array(1024 * C), S2: new Int32Array(1024 * C), E: new Int32Array(N), amp: new Int32Array(N),
    sign: signs(stages),
    tree: q.tree instanceof Object ? q.tree : { kind: 'golden', rungs: 0, counts: [], nodes: [] },
    org: nodes.map((n) => ({ ord: n.ord, site: -1, born: -1, level: n.level, r2: n.r2 | 0, kids: kidsOf[n.ord], made: kidsOf[n.ord].map(() => false), loud: kidsOf[n.ord].map(() => 0), last: kidsOf[n.ord].map(() => 0), steady: kidsOf[n.ord].map(() => 0), lastSpawn: -1e9, lastBirth: -1, done: false, density: NaN, survival: NaN })),
    r2ByLevel: Array.isArray(q.r2ByLevel) ? q.r2ByLevel.slice() : [], loudByLevel: Array.isArray(q.loudByLevel) ? q.loudByLevel.slice() : [],
    shapes: Array.isArray(q.shapes) ? q.shapes.map((w) => (Array.isArray(w) && w.length === 3 && w.every((v) => int(v) && v > 0) ? w.slice() : [4, 4, 4])) : [],
    pulls: Array.isArray(q.pulls) ? q.pulls.map(pullOf) : [], lean: pullOf(q.lean),
    lo: [G, G, G], hi: [-1, -1, -1],                      // the box every cell born so far has been inside
    cells: 0, births: 0, deaths: 0,
  };
}

// what a tank is made of: an array for every site, the field's buffers, and its lists
const BY_SITE = Object.freeze({ alive: Uint8Array, flag: Uint8Array, rest: Uint8Array, jm: Uint8Array, hunger: Uint8Array, ox: Int8Array, oy: Int8Array, oz: Int8Array, V: Int32Array, V2: Int32Array, E: Int32Array, amp: Int32Array, slot: Int32Array, lobe: Int16Array });
const BUFFERS = Object.freeze({ S: Int32Array, S2: Int32Array, nb: Int32Array, sign: Int8Array, base: Uint8Array });
const LISTS = Object.freeze(['org', 'spare', 'r2ByLevel', 'loudByLevel', 'shapes', 'pulls', 'lo', 'hi']);
// one check at a time: the first that fails ends it
function shaped(b) {
  if (!int(b.G)) return false;
  if (!int(b.C)) return false;
  if (b.N !== b.G * b.G * b.G) return false;
  for (const k of Object.keys(BY_SITE)) { if (!(b[k] instanceof BY_SITE[k])) return false; if (b[k].length !== b.N) return false; }
  for (const k of Object.keys(BUFFERS)) if (!(b[k] instanceof BUFFERS[k])) return false;
  if (b.nb.length !== b.N * 6) return false;
  if (b.base.length !== b.C) return false;
  for (const k of LISTS) if (!Array.isArray(b[k])) return false;
  if (!(b.tree instanceof Object)) return false;
  if (!Array.isArray(b.tree.nodes)) return false;
  if (!Array.isArray(b.tree.counts)) return false;
  return b.lean instanceof Object;
}
/** isBody(b) → is this a tank: a cube of the size it says, with every array a tank has and a row for each organiser?
 *  Every function that takes a tank asks this first and does nothing to what is not one. Something whose parts cannot
 *  even be read is not a tank. */
export function isBody(b) {
  if (!(b instanceof Object)) return false;
  try { return shaped(b); } catch { return false; }
}

/** siteOf(b, x, y, z) → the site index, or −1 outside the tank. */
export function siteOf(b, x, y, z) {
  if (!isBody(b)) return -1;
  const G = b.G;
  return int(x) && int(y) && int(z) && x >= 0 && y >= 0 && z >= 0 && x < G && y < G && z < G ? x + G * (y + G * z) : -1;
}
/** next(b, i, d) → the site touching site i across face d (0 to 5), or −1 at the wall or for a site that is not one. */
export function next(b, i, d) {
  if (!isBody(b)) return -1;
  if (!int(i)) return -1;
  if (!int(d)) return -1;
  if (i < 0) return -1;
  if (i >= b.N) return -1;
  if (d < 0) return -1;
  if (d >= 6) return -1;
  return b.nb[i * 6 + d];
}
/** xyz(b, i) → [x, y, z] of site i. */
export function xyz(b, i) {
  if (!isBody(b)) return [0, 0, 0];
  if (!int(i)) return [0, 0, 0];
  const G = b.G, x = i % G, y = ((i - x) / G) % G;
  return [x, y, (i - x - G * y) / (G * G)];
}

/** box(b) → the sites of the box one site wider than every cell born so far, as [x0, x1, y0, y1, z0, z1] inside the
 *  tank: what a rule has to look at. An empty tank gives an empty box. */
export function box(b) {
  if (!isBody(b)) return [0, -1, 0, -1, 0, -1];
  if (b.hi[0] === -1) return [0, -1, 0, -1, 0, -1];                       // nothing was ever born
  const G = b.G, c = (v) => Math.min(G - 1, Math.max(0, v));
  return [c(b.lo[0] - 1), c(b.hi[0] + 1), c(b.lo[1] - 1), c(b.hi[1] + 1), c(b.lo[2] - 1), c(b.hi[2] + 1)];
}

/** room(b) → a free place in the signal field for one more cell: one a dead cell left, or a new one (the field is
 *  doubled when it is full). */
export function room(b) {
  if (!isBody(b)) return 0;
  if (b.spare.length > 0) return b.spare.pop();
  if ((b.used + 1) * b.C > b.S.length) { const S = new Int32Array(b.S.length * 2), S2 = new Int32Array(b.S.length * 2); S.set(b.S); S2.set(b.S2); b.S = S; b.S2 = S2; }
  return b.used++;
}
/** fieldAt(b, i) → where the C channels of the cell at site i start in b.S, or −1 for a site with no cell. */
export function fieldAt(b, i) {
  if (!isBody(b)) return -1;
  if (!int(i)) return -1;
  const at = b.slot[i];                                   // a site that is not one has no place: undefined
  return int(at) && at !== -1 ? at * b.C : -1;
}

/** birth(b, j, c) → a cell at empty site j. c: { lobe, ox, oy, oz, flag, rest, V }. With junctions on, a junction forms to
 *  every living cell touching it, on both sides. Returns true when a cell was born. */
export function birth(b, j, c) {
  if (!isBody(b)) return false;
  if (!(c instanceof Object)) return false;
  if (!int(j)) return false;
  if (b.alive[j] !== 0) return false;                      // a cell is there already, or there is no such site
  b.slot[j] = room(b);
  b.alive[j] = 1; b.lobe[j] = int(c.lobe) ? c.lobe : -1; b.ox[j] = c.ox | 0; b.oy[j] = c.oy | 0; b.oz[j] = c.oz | 0; b.flag[j] = c.flag | 0; b.rest[j] = c.rest | 0; b.V[j] = c.V | 0; b.hunger[j] = 0;
  if (b.junctions) for (let d = 0; d !== 6; d++) { const n = b.nb[j * 6 + d]; if (n !== -1 && b.alive[n] === 1) { b.jm[j] |= 1 << d; b.jm[n] |= 1 << (d ^ 1); } }
  const p = xyz(b, j);
  for (let a = 0; a !== 3; a++) { b.lo[a] = Math.min(b.lo[a], p[a]); b.hi[a] = Math.max(b.hi[a], p[a]); }
  b.cells += 1; b.births += 1;
  return true;
}

/** death(b, i) → the cell at site i is gone and so is everything it held: no array keeps a trace of it. Its neighbours
 *  lose their junction to it. An organiser's row forgets where it was. Returns true when a cell died. */
export function death(b, i) {
  if (!isBody(b)) return false;
  if (!int(i)) return false;
  if (b.alive[i] !== 1) return false;                      // no cell there, or no such site
  if ((b.flag[i] & ORG) !== 0) { const o = b.org[b.lobe[i]], mine = o instanceof Object ? o.site === i : false; if (mine) { o.site = -1; o.born = -1; o.done = false; o.lastBirth = -1; o.lastSpawn = -1e9; o.made.fill(false); o.loud.fill(0); o.last.fill(0); o.steady.fill(0); } }
  for (let d = 0; d !== 6; d++) { const n = b.nb[i * 6 + d]; if (n !== -1) b.jm[n] &= ~(1 << (d ^ 1)); }
  b.alive[i] = 0; b.lobe[i] = -1; b.ox[i] = 0; b.oy[i] = 0; b.oz[i] = 0; b.flag[i] = 0; b.rest[i] = 0; b.jm[i] = 0; b.V[i] = 0; b.V2[i] = 0; b.hunger[i] = 0; b.E[i] = 0; b.amp[i] = 0;
  const C = b.C, at = b.slot[i] * C;
  b.S.fill(0, at, at + C); b.S2.fill(0, at, at + C);
  b.spare.push(b.slot[i]); b.slot[i] = -1;
  b.cells -= 1; b.deaths += 1;
  return true;
}

/** crown(b, i, ord, level, r2) → the living cell at site i becomes organiser `ord`: the centre of a lobe. */
export function crown(b, i, ord, level, r2) {
  if (!isBody(b)) return false;
  if (!int(i)) return false;
  if (!int(ord)) return false;
  if (!int(level)) return false;
  const o = b.org[ord];
  if (!o) return false;
  if (b.alive[i] !== 1) return false;                      // no cell there, or no such site
  if (o.site !== -1) return false;
  b.lobe[i] = ord; b.ox[i] = 0; b.oy[i] = 0; b.oz[i] = 0; b.flag[i] = (b.flag[i] & ACT) | ORG; b.rest[i] = level; b.V[i] = b.flat ? b.flatRest : restOf(level);
  o.site = i; o.born = b.tick; o.level = level; o.r2 = Number.isFinite(r2) ? Math.floor(r2) : 0; o.done = false; o.lastBirth = b.tick; o.lastSpawn = -1e9; o.made.fill(false); o.loud.fill(0); o.last.fill(0); o.steady.fill(0);
  return true;
}

const MARKS = new WeakMap();
/** frontier(b) → the empty sites that touch a living cell, in order: the only places a cell can be born into. */
export function frontier(b) {
  if (!isBody(b)) return new Int32Array(0);
  if (!MARKS.has(b)) MARKS.set(b, new Uint8Array(b.N));
  const mark = MARKS.get(b), out = [];
  for (const i of living(b)) for (let d = 0; d !== 6; d++) {
    const n = b.nb[i * 6 + d];
    if (b.alive[n] !== 0) continue;                        // a cell, or the wall
    if (mark[n] === 1) continue;
    mark[n] = 1; out.push(n);
  }
  for (const n of out) mark[n] = 0;
  return Int32Array.from(out).sort();
}

/** living(b) → the sites that hold a cell, in order. */
export function living(b) {
  if (!isBody(b)) return new Int32Array(0);
  const out = new Int32Array(b.cells), [x0, x1, y0, y1, z0, z1] = box(b), G = b.G;
  let n = 0;
  for (let z = z0; z !== z1 + 1; z++) for (let y = y0; y !== y1 + 1; y++) { const row = G * (y + G * z); for (let x = x0; x !== x1 + 1; x++) if (b.alive[row + x] === 1) out[n++] = row + x; }
  return out;
}
