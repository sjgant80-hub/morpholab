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
  const l = Math.floor((MODEL.VTOP - (int(v) ? v : MODEL.VTOP) + (MODEL.VSTEP >> 1)) / MODEL.VSTEP), hi = int(top) && top >= 0 ? top : 0;
  return l < 0 ? 0 : l > hi ? hi : l;
}

const pullOf = (p) => (p instanceof Object && int(p.x) && int(p.y) && int(p.z) && int(p.gain) ? { x: p.x, y: p.y, z: p.z, gain: p.gain } : { x: 0, y: 0, z: 0, gain: 0 });
/** shapeOf(b, level) → the three weights [wx, wy, wz] of a lobe of that level: a site at (x, y, z) from the organiser
 *  is inside the lobe when wx·x² + wy·y² + wz·z² <= 4 · (the lobe's squared radius). A level with no shape is round. */
export function shapeOf(b, level) { return b.shapes[level] || ROUND; }
const ROUND = Object.freeze([4, 4, 4]);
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
  for (const n of nodes) if (n.parent >= 0 && kidsOf[n.parent]) kidsOf[n.parent].push(n.ord);
  return {
    G, N, C, stages, base: sequence(stages), nb: faces(G), key: int(q.key) ? q.key | 0 : 0, tick: 0,
    junctions: q.junctions !== false, blind: q.blind === true, flat: false, flatRest: 0, cut: false, copy: null,
    alive: new Uint8Array(N), lobe: new Int16Array(N).fill(-1), ox: new Int8Array(N), oy: new Int8Array(N), oz: new Int8Array(N),
    flag: new Uint8Array(N), rest: new Uint8Array(N), jm: new Uint8Array(N), V: new Int32Array(N), V2: new Int32Array(N), hunger: new Uint8Array(N),
    slot: new Int32Array(N).fill(-1), spare: [], used: 0, S: new Int32Array(1024 * C), S2: new Int32Array(1024 * C), E: new Int32Array(N), amp: new Int32Array(N),
    tree: q.tree instanceof Object ? q.tree : { kind: 'golden', rungs: 0, counts: [], nodes: [] },
    org: nodes.map((n) => ({ ord: n.ord, site: -1, born: -1, level: n.level, r2: n.r2 | 0, kids: kidsOf[n.ord], made: kidsOf[n.ord].map(() => false), loud: kidsOf[n.ord].map(() => 0), last: kidsOf[n.ord].map(() => 0), steady: kidsOf[n.ord].map(() => 0), lastSpawn: -1e9, lastBirth: -1, done: false })),
    r2ByLevel: Array.isArray(q.r2ByLevel) ? q.r2ByLevel.slice() : [], loudByLevel: Array.isArray(q.loudByLevel) ? q.loudByLevel.slice() : [],
    shapes: Array.isArray(q.shapes) ? q.shapes.map((w) => (Array.isArray(w) && w.length === 3 && w.every((v) => int(v) && v > 0) ? w.slice() : [4, 4, 4])) : [],
    pulls: Array.isArray(q.pulls) ? q.pulls.map(pullOf) : [], lean: pullOf(q.lean),
    lo: [G, G, G], hi: [-1, -1, -1],                      // the box every cell born so far has been inside
    cells: 0, births: 0, deaths: 0,
  };
}

/** siteOf(b, x, y, z) → the site index, or −1 outside the tank. */
export function siteOf(b, x, y, z) {
  const G = b.G;
  return int(x) && int(y) && int(z) && x >= 0 && y >= 0 && z >= 0 && x < G && y < G && z < G ? x + G * (y + G * z) : -1;
}
/** next(b, i, d) → the site touching site i across face d (0 to 5), or −1 at the wall or for a site that is not one. */
export function next(b, i, d) { return int(i) && i >= 0 && i < b.N && int(d) && d >= 0 && d < 6 ? b.nb[i * 6 + d] : -1; }
/** xyz(b, i) → [x, y, z] of site i. */
export function xyz(b, i) { const G = b.G, x = i % G, y = ((i - x) / G) % G; return [x, y, (i - x - G * y) / (G * G)]; }

/** box(b) → the sites of the box one site wider than every cell born so far, as [x0, x1, y0, y1, z0, z1] inside the
 *  tank: what a rule has to look at. An empty tank gives an empty box. */
export function box(b) {
  if (b.hi[0] < 0) return [0, -1, 0, -1, 0, -1];
  const G = b.G, c = (v) => (v < 0 ? 0 : v > G - 1 ? G - 1 : v);
  return [c(b.lo[0] - 1), c(b.hi[0] + 1), c(b.lo[1] - 1), c(b.hi[1] + 1), c(b.lo[2] - 1), c(b.hi[2] + 1)];
}

/** room(b) → a free place in the signal field for one more cell: one a dead cell left, or a new one (the field is
 *  doubled when it is full). */
export function room(b) {
  if (b.spare.length > 0) return b.spare.pop();
  if ((b.used + 1) * b.C > b.S.length) { const S = new Int32Array(b.S.length * 2), S2 = new Int32Array(b.S.length * 2); S.set(b.S); S2.set(b.S2); b.S = S; b.S2 = S2; }
  return b.used++;
}
/** fieldAt(b, i) → where the C channels of the cell at site i start in b.S, or −1 for a site with no cell. */
export function fieldAt(b, i) { return int(i) && i >= 0 && i < b.N && b.slot[i] !== -1 ? b.slot[i] * b.C : -1; }

/** birth(b, j, c) → a cell at empty site j. c: { lobe, ox, oy, oz, flag, rest, V }. With junctions on, a junction forms to
 *  every living cell touching it, on both sides. Returns true when a cell was born. */
export function birth(b, j, c) {
  if (!int(j) || j < 0 || j >= b.N || b.alive[j] === 1) return false;
  b.slot[j] = room(b);
  b.alive[j] = 1; b.lobe[j] = c.lobe; b.ox[j] = c.ox | 0; b.oy[j] = c.oy | 0; b.oz[j] = c.oz | 0; b.flag[j] = c.flag | 0; b.rest[j] = c.rest | 0; b.V[j] = c.V | 0; b.hunger[j] = 0;
  if (b.junctions) for (let d = 0; d !== 6; d++) { const n = b.nb[j * 6 + d]; if (n !== -1 && b.alive[n] === 1) { b.jm[j] |= 1 << d; b.jm[n] |= 1 << (d ^ 1); } }
  const p = xyz(b, j);
  for (let a = 0; a !== 3; a++) { if (p[a] < b.lo[a]) b.lo[a] = p[a]; if (p[a] > b.hi[a]) b.hi[a] = p[a]; }
  b.cells += 1; b.births += 1;
  return true;
}

/** death(b, i) → the cell at site i is gone and so is everything it held: no array keeps a trace of it. Its neighbours
 *  lose their junction to it. An organiser's row forgets where it was. Returns true when a cell died. */
export function death(b, i) {
  if (!int(i) || i < 0 || i >= b.N || b.alive[i] !== 1) return false;
  if ((b.flag[i] & ORG) !== 0) { const o = b.org[b.lobe[i]]; if (o && o.site === i) { o.site = -1; o.born = -1; o.done = false; o.lastBirth = -1; o.lastSpawn = -1e9; o.made.fill(false); o.loud.fill(0); o.last.fill(0); o.steady.fill(0); } }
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
  const o = b.org[ord];
  if (!o || !int(i) || i < 0 || i >= b.N || b.alive[i] !== 1 || o.site !== -1) return false;
  b.lobe[i] = ord; b.ox[i] = 0; b.oy[i] = 0; b.oz[i] = 0; b.flag[i] = (b.flag[i] & ACT) | ORG; b.rest[i] = level; b.V[i] = b.flat ? b.flatRest : restOf(level);
  o.site = i; o.born = b.tick; o.level = level; o.r2 = r2 | 0; o.done = false; o.lastBirth = b.tick; o.lastSpawn = -1e9; o.made.fill(false); o.loud.fill(0); o.last.fill(0); o.steady.fill(0);
  return true;
}

/** living(b) → the sites that hold a cell, in order. */
export function living(b) {
  const out = new Int32Array(b.cells), [x0, x1, y0, y1, z0, z1] = box(b), G = b.G;
  let n = 0;
  for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) { const row = G * (y + G * z); for (let x = x0; x <= x1; x++) if (b.alive[row + x] === 1) out[n++] = row + x; }
  return out;
}
