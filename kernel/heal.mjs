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
import { ORG, NAIVE, ACT, FIRE, DX, DY, DZ, frontier, living, birth, death, levelOf, shapeOf, isBody } from './body.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';
import { enthrone, chance } from './grow.mjs';

const REGROW = 0x72656772;

/** wave(b) → the firing moves one junction on. Returns how many cells fired this tick. */
export function wave(b) {
  if (!isBody(b)) return 0;
  const { flag, jm, nb } = b, fire = [], hot = [];
  for (const i of living(b)) {
    if ((flag[i] & FIRE) !== 0) hot.push(i);
    if ((flag[i] & ACT) !== 0) continue;                    // it has fired already: once is enough
    for (let d = 0; d !== 6; d++) if ((jm[i] >> d) & 1) { if ((flag[nb[i * 6 + d]] & FIRE) !== 0) { fire.push(i); break; } }
  }
  for (const i of hot) flag[i] &= ~FIRE;
  for (const i of fire) flag[i] |= ACT | FIRE;
  return fire.length;
}

/** inside(b, i, x, y, z) → would a site at place (x, y, z) be inside the lobe, as the cell at site i reads it? The
 *  lobe's size and its shape are those of the level the cell's voltage reads as. A blind body has one size. */
export function inside(b, i, x, y, z) {
  if (!isBody(b)) return false;
  if (!Number.isInteger(i)) return false;
  if (!Number.isInteger(x)) return false;
  if (!Number.isInteger(y)) return false;
  if (!Number.isInteger(z)) return false;
  const level = levelOf(b.V[i], b.r2ByLevel.length - 1), w = shapeOf(b, level);
  return w[0] * x * x + w[1] * y * y + w[2] * z * z <= 4 * (b.r2ByLevel[b.blind ? 0 : level] | 0);
}

// heart(o, x, y, z) → is the place (x, y, z) the empty centre of the lobe of organiser row o, which has lost its organiser
function heart(o, x, y, z) {
  if (o.site !== -1) return false;
  if (x !== 0) return false;
  if (y !== 0) return false;
  return z === 0;
}

/** regrow(b) → awake cells put naive cells into the empty sites inside their lobes. Returns how many were born. A site
 *  two lobes could fill goes to the older organiser's, unless it is the empty centre of a lobe with no organiser:
 *  that goes to the lobe whose centre it is. */
export function regrow(b) {
  if (!isBody(b)) return 0;
  if (!b.junctions) return 0;                          // a place is told across a junction: with none, nothing is told
  const { alive, flag, lobe, ox, oy, oz, V, nb, org } = b, born = [], top = b.r2ByLevel.length - 1;
  for (const j of frontier(b)) {
    // the cell it would grow from, as one number: a lobe whose empty centre this is comes first, then the oldest
    // lobe, then the lowest face. No cell: Infinity.
    let from = Infinity;
    for (let d = 0; d !== 6; d++) {
      const i = nb[j * 6 + d];
      if (alive[i] !== 1) continue;
      if ((flag[i] & ACT) === 0) continue;
      const o = org[lobe[i]];
      if (!o) continue;                                     // a cell that is in no lobe has no place to tell
      const a = ox[i] - DX[d], c = oy[i] - DY[d], e = oz[i] - DZ[d];
      if (!inside(b, i, a, c, e)) continue;
      from = Math.min(from, ((heart(o, a, c, e) ? 0 : LATER) + lobe[i]) * 8 + d);
    }
    if (from !== Infinity && chance(uni(b.key, b.tick, j, REGROW), MODEL.GROW_P)) born.push(j, from % 8);
  }
  for (let n = 0; n !== born.length; n += 2) {
    const j = born[n], d = born[n + 1], i = nb[j * 6 + d];
    const a = ox[i] - DX[d], c = oy[i] - DY[d], e = oz[i] - DZ[d];
    birth(b, j, { lobe: lobe[i], ox: a, oy: c, oz: e, flag: NAIVE | ACT, rest: levelOf(V[i], top), V: V[i] });
    // the cell at the centre of a lobe that has lost its organiser takes its place, at the level its voltage reads
    if (heart(org[lobe[i]], a, c, e)) enthrone(b, j, lobe[j], levelOf(V[j], top));
  }
  return born.length / 2;
}
const LATER = 1 << 15;                                 // more than any lobe's number: a lobe with no claim on the centre comes after one with

/** starve(b) → awake cells that have not heard their own lobe above the floor for STARVE ticks die. Returns how many
 *  died. A blind body tracks no survival and has no floor: nothing starves in it. */
export function starve(b) {
  if (!isBody(b)) return 0;
  if (b.blind) return 0;
  const { flag, amp, hunger } = b, dead = [];
  for (const i of living(b)) {
    if ((flag[i] & ACT) === 0) continue;
    if ((flag[i] & ORG) !== 0) continue;
    if (amp[i] < MODEL.HEAR_MIN) { hunger[i] += 1; if (hunger[i] >= MODEL.STARVE) dead.push(i); } else hunger[i] = 0;
  }
  for (const i of dead) death(b, i);
  return dead.length;
}
