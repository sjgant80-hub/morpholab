// heal.mjs — HOW A BODY HEALS. Nothing here knows what was cut away. Everything a regrown cell is, it is told across a
// gap junction.
//   WAVE     a cell that loses a neighbour fires; the firing passes from cell to cell through the junctions, one cell a
//            tick, and every cell it passes is awake from then on. With no junctions there is no wave and nothing wakes.
//   REGROW   an awake cell puts a new cell into an empty site touching it when that site is inside its lobe. The new
//            cell's place is the neighbour's place plus one step: the place is told across the junction, as positional
//            values are in a regenerating limb. How big the lobe is, is NOT told by descent: the radius is looked up by
//            LEVEL, and the level is read from the VOLTAGE: the new cell reads its neighbour's voltage once, in the
//            tick it is born, and rests at that level from then on. It is naive: it runs no program of descent.
//            A regrown cell that finds itself at the centre of a lobe with no organiser becomes its organiser.
//   STARVE   an awake cell that cannot hear its own lobe above the floor, for long enough, dies.
// Whole lobes that were lost come back through grow.mjs: their parent stops hearing them and induces them again.
// Pure given the body; nothing throws.
import { MODEL } from './params.mjs';
import { ORG, NAIVE, ACT, FIRE, DX, DY, DZ, box, birth, death, crown, levelOf, shapeOf } from './body.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';

const REGROW = 0x72656772;

/** wave(b) → the firing moves one junction on. Returns how many cells fired this tick. */
export function wave(b) {
  const { G, alive, flag, jm, nb } = b, fire = [], hot = [], [x0, x1, y0, y1, z0, z1] = box(b);
  for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = x + G * (y + G * z);
    if (alive[i] !== 1) continue;
    if ((flag[i] & FIRE) !== 0) hot.push(i);
    if ((flag[i] & ACT) !== 0 || jm[i] === 0) continue;
    for (let d = 0; d !== 6; d++) if ((jm[i] >> d) & 1) { const n = nb[i * 6 + d]; if (n !== -1 && (flag[n] & FIRE) !== 0) { fire.push(i); break; } }
  }
  for (const i of hot) flag[i] &= ~FIRE;
  for (const i of fire) flag[i] |= ACT | FIRE;
  return fire.length;
}

/** inside(b, i, x, y, z) → would a site at place (x, y, z) be inside the lobe, as the cell at site i reads it? The
 *  lobe's size and its shape are those of the level the cell's voltage reads as. A blind body has one size. */
export function inside(b, i, x, y, z) {
  const level = levelOf(b.V[i], b.r2ByLevel.length - 1), w = shapeOf(b, level);
  return w[0] * x * x + w[1] * y * y + w[2] * z * z <= 4 * (b.r2ByLevel[b.blind ? 0 : level] | 0);
}

/** regrow(b) → awake cells put naive cells into the empty sites inside their lobes. Returns how many were born. A site
 *  two lobes could fill goes to the older organiser's. */
export function regrow(b) {
  if (!b.junctions) return 0;                          // a place is told across a junction: with none, nothing is told
  const { G, alive, flag, lobe, ox, oy, oz, V, nb } = b, born = [], [x0, x1, y0, y1, z0, z1] = box(b), top = b.r2ByLevel.length - 1;
  for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const j = x + G * (y + G * z);
    if (alive[j] === 1) continue;
    let best = -1, bd = 0;
    for (let d = 0; d !== 6; d++) {
      const i = nb[j * 6 + d];
      if (i === -1 || alive[i] !== 1 || (flag[i] & ACT) === 0) continue;
      const a = ox[i] - DX[d], c = oy[i] - DY[d], e = oz[i] - DZ[d];
      if (!inside(b, i, a, c, e)) continue;
      if (best === -1 || lobe[i] < lobe[best]) { best = i; bd = d; }
    }
    if (best !== -1 && uni(b.key, b.tick, j, REGROW) < MODEL.GROW_P) born.push(j, best, bd);
  }
  for (let n = 0; n !== born.length; n += 3) {
    const j = born[n], i = born[n + 1], d = born[n + 2], o = b.org[lobe[i]];
    const a = ox[i] - DX[d], c = oy[i] - DY[d], e = oz[i] - DZ[d];
    birth(b, j, { lobe: lobe[i], ox: a, oy: c, oz: e, flag: NAIVE | ACT, rest: levelOf(V[i], top), V: V[i] });
    // the cell at the centre of a lobe that has lost its organiser takes its place, at the level its voltage reads
    if (o && o.site === -1 && a === 0 && c === 0 && e === 0) { const level = levelOf(V[j], top); crown(b, j, lobe[j], level, b.r2ByLevel[b.blind ? 0 : level]); }
  }
  return born.length / 3;
}

/** starve(b) → awake cells that have not heard their own lobe above the floor for STARVE ticks die. Returns how many
 *  died. A blind body tracks no survival and has no floor: nothing starves in it. */
export function starve(b) {
  if (b.blind) return 0;
  const { G, alive, flag, amp, hunger } = b, dead = [], [x0, x1, y0, y1, z0, z1] = box(b);
  for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = x + G * (y + G * z);
    if (alive[i] !== 1 || (flag[i] & ACT) === 0 || (flag[i] & ORG) !== 0) continue;
    if (amp[i] < MODEL.HEAR_MIN) { hunger[i] += 1; if (hunger[i] >= MODEL.STARVE) dead.push(i); } else hunger[i] = 0;
  }
  for (const i of dead) death(b, i);
  return dead.length;
}
