// grow.mjs — HOW A BODY GROWS. Two rules, and neither holds a shape.
//   FILL    a cell that descends from its lobe's organiser knows its own place in the lobe (it counted its way there).
//           While the lobe is still being laid down, it divides into an empty site touching it if that site is inside
//           the lobe's radius. This needs no junction: it is the cell's own program.
//   SPAWN   an organiser whose lobe is finished, and which still owes the ladder a child, induces one: the cell on the
//           surface of its lobe that feels the LEAST inhibitor becomes the new organiser. The inhibitor is every
//           organiser's signal, summed, as it arrives through the junctions. There is no angle and no position in this
//           rule: where the children go falls out of where the signals are weakest.
// When a wound wave has reached an organiser it also LISTENS: a child whose code has faded to an eighth of what it used
// to hear is counted as lost and is induced again, and a child induced then takes its level from the voltage at the
// cell it rises from, not from the ladder. Pure given the body; nothing throws.
import { MODEL } from './params.mjs';
import { ORG, NAIVE, ACT, DX, DY, DZ, box, birth, crown, restOf, levelOf, shapeOf } from './body.mjs';
import { hear } from './mseq.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';

const FILL = 0x66696c6c, PICK = 0x7069636b;

/** fill(b) → every lobe still being laid down grows by the sites that may be filled this tick. Returns how many cells
 *  were born. A site two lobes could fill goes to the older organiser; a site inside the radius is filled with chance
 *  GROW_P, by the dice of (key, tick, site). */
export function fill(b) {
  const { G, alive, lobe, flag, ox, oy, oz, org, nb } = b, born = [], [x0, x1, y0, y1, z0, z1] = box(b);
  for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const j = x + G * (y + G * z);
    if (alive[j] === 1) continue;
    let best = -1, bd = 0;
    for (let d = 0; d !== 6; d++) {
      const i = nb[j * 6 + d];
      if (i === -1 || alive[i] !== 1 || (flag[i] & NAIVE) !== 0) continue;
      const o = org[lobe[i]];
      if (!o || o.done || o.site === -1) continue;
      // the empty site is one step from i, against direction d
      const a = ox[i] - DX[d], c = oy[i] - DY[d], e = oz[i] - DZ[d], w = shapeOf(b, o.level);
      if (w[0] * a * a + w[1] * c * c + w[2] * e * e > 4 * o.r2) continue;
      if (best === -1 || lobe[i] < lobe[best]) { best = i; bd = d; }
    }
    if (best !== -1 && uni(b.key, b.tick, j, FILL) < MODEL.GROW_P) born.push(j, best, bd);
  }
  for (let n = 0; n !== born.length; n += 3) {
    const j = born[n], i = born[n + 1], d = born[n + 2], o = org[lobe[i]];
    birth(b, j, { lobe: lobe[i], ox: ox[i] - DX[d], oy: oy[i] - DY[d], oz: oz[i] - DZ[d], flag: flag[i] & ACT, rest: o.level, V: b.flat ? b.flatRest : restOf(o.level) });
    o.lastBirth = b.tick;
  }
  return born.length / 3;
}

/** exposed(b) → every living cell that is not an organiser and touches an empty site: the body's skin. */
export function exposed(b) {
  const { G, alive, flag, nb } = b, out = [], [x0, x1, y0, y1, z0, z1] = box(b);
  for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = x + G * (y + G * z);
    if (alive[i] !== 1 || (flag[i] & ORG) !== 0) continue;
    for (let d = 0; d !== 6; d++) { const n = nb[i * 6 + d]; if (n !== -1 && alive[n] === 0) { out.push(i); break; } }
  }
  return out;
}

/** quietest(b, sites, o) → the site among them that feels the least inhibitor; equal inhibitors are settled by the dice
 *  of (key, tick, site). When an organiser row o is given, its genome's pulls count: each site along the pull of o's
 *  level, and along the body's lean, is worth PULL less inhibitor. −1 for an empty list. */
export function quietest(b, sites, o) {
  const p = o && b.pulls[o.level] ? b.pulls[o.level] : null, l = o ? b.lean : null;
  let best = -1, be = Infinity, br = Infinity;
  for (const i of Array.isArray(sites) ? sites : []) {
    let e = b.E[i];
    if (p !== null) e -= MODEL.PULL * (p.gain * (p.x * b.ox[i] + p.y * b.oy[i] + p.z * b.oz[i]) + l.gain * (l.x * b.ox[i] + l.y * b.oy[i] + l.z * b.oz[i]));
    const r = uni(b.key, b.tick, i, PICK);
    if (e < be || (e === be && r < br)) { best = i; be = e; br = r; }
  }
  return best;
}

/** cradle(b, skin, o) → where organiser row o's next child rises: the quietest cell of the skin of its own lobe. A lobe
 *  that has been grown over has no skin: then it is the skin cell, anywhere, that hears this organiser loudest (and
 *  with no junctions to hear through, whichever the dice give). −1 when the body has no skin at all. */
export function cradle(b, skin, o) {
  const own = skin.filter((i) => b.lobe[i] === o.ord);
  if (own.length > 0) return quietest(b, own, o);
  let best = -1, ba = -1, br = Infinity;
  for (const i of skin) {
    const a = hear(b.S, b.slot[i] * b.C, b.base, o.ord), r = uni(b.key, b.tick, i, PICK);
    if (a > ba || (a === ba && r < br)) { best = i; ba = a; br = r; }
  }
  return best;
}

/** spawn(b) → every living organiser listens for its children, and those that owe one and are ready induce it.
 *  Returns the ords induced this tick. */
export function spawn(b) {
  const { org, tree, C, base } = b, made = [], top = b.r2ByLevel.length - 1;
  let skin = null;
  for (const o of org) {
    if (o.site === -1) continue;
    const woken = (b.flag[o.site] & ACT) !== 0;
    if (!o.done && b.tick - o.lastBirth >= MODEL.QUIET) o.done = true;
    for (let q = 0; q !== o.kids.length; q++) {
      const a = b.junctions ? hear(b.S, b.slot[o.site] * C, base, o.kids[q]) : 0;
      o.steady[q] = a >= MODEL.HEAR_MIN && a >= o.last[q] ? o.steady[q] + 1 : 0;
      o.last[q] = a;
      if (a > o.loud[q]) o.loud[q] = a;
      // a child it once heard and now hears at an eighth of that, or not at all, is lost
      if (woken && o.made[q] && o.loud[q] >= MODEL.HEAR_MIN && (a < MODEL.HEAR_MIN || a < (o.loud[q] >> MODEL.LOST_SH))) { o.made[q] = false; o.loud[q] = 0; }
      // a child it never made but hears, steadily, is alive somewhere: it is counted, not made twice
      if (woken && !o.made[q] && o.steady[q] >= 3) o.made[q] = true;
    }
    if (!o.done || b.tick - o.lastSpawn < MODEL.PLASTO) continue;
    const q = o.made.indexOf(false);
    if (q === -1) continue;
    const kid = org[o.kids[q]];
    if (!kid || kid.site !== -1) continue;              // one organiser to a code: a child that lives unheard is waited for
    if (skin === null) skin = exposed(b);
    const at = cradle(b, skin, o);
    if (at === -1) continue;
    let level = tree.nodes[kid.ord].level;
    if (woken) {
      // regeneration: the level is read from the voltage where the child rises, plus the step its slot takes
      const here = levelOf(b.V[at], top), parent = tree.nodes[o.ord];
      level = Math.min(top, tree.kind === 'golden' ? (parent.young ? here : here + 1 + q) : here + 1);
    }
    crown(b, at, kid.ord, level, b.r2ByLevel[b.blind ? 0 : level]);
    skin = skin.filter((i) => i !== at);
    o.made[q] = true; o.lastSpawn = b.tick; o.steady[q] = 0;
    made.push(kid.ord);
  }
  return made;
}

/** whole(b) → the body has finished growing: every organiser the ladder names is alive, has made its children, and
 *  has finished its lobe. */
export function whole(b) {
  return b.org.length > 0 && b.org.every((o) => o.site !== -1 && o.done && o.made.every((m) => m === true));
}
