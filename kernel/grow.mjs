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
import { ORG, NAIVE, ACT, DX, DY, DZ, frontier, living, birth, crown, restOf, levelOf, shapeOf, isBody } from './body.mjs';
import { hear } from './mseq.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';
import { PHI, KAPPA } from './phi.mjs';

const FILL = 0x66696c6c, PICK = 0x7069636b;

/** chance(u, p) → does a throw u of the dice (0 up to 1) fall under the chance p: the whole part of u over p is nought. */
export function chance(u, p) {
  if (typeof u !== 'number') return false;
  if (typeof p !== 'number') return false;
  return Math.floor(u / p) === 0;
}

/** ledgerOf(b, level) → { density, survival }: the two tracked numbers of an organiser at that level, each carried
 *  forward by its own multiplications: density by PHI a level and survival by KAPPA a level on the golden ladder; on the
 *  others the rung's count and one over it. Their product is one, to rounding, and the tank checks it on every tick. */
export function ledgerOf(b, level) {
  const none = { density: NaN, survival: NaN };
  if (!isBody(b)) return none;
  if (!Number.isInteger(level)) return none;
  if (level > 64) return none;
  if (b.tree.kind !== 'golden') { const c = b.tree.counts[level] || 1; return { density: c, survival: 1 / c }; }
  let density = 1, survival = 1;
  for (let l = 0; l < level; l++) { density *= PHI; survival *= KAPPA; }
  return { density, survival };
}

/** enthrone(b, at, ord, level) → the living cell at site `at` becomes organiser `ord` at that level: its lobe takes the
 *  level's radius, and its row starts the level's ledger. Returns true when it was crowned. */
export function enthrone(b, at, ord, level) {
  if (!isBody(b)) return false;
  if (!Number.isInteger(level)) return false;
  if (!crown(b, at, ord, level, b.r2ByLevel[b.blind ? 0 : level])) return false;
  const l = ledgerOf(b, level);
  b.org[ord].density = l.density; b.org[ord].survival = l.survival;
  return true;
}

/** fill(b) → every lobe still being laid down grows by the sites that may be filled this tick. Returns how many cells
 *  were born. A site two lobes could fill goes to the older organiser; a site inside the radius is filled with chance
 *  GROW_P, by the dice of (key, tick, site). */
export function fill(b) {
  if (!isBody(b)) return 0;
  const { alive, lobe, flag, ox, oy, oz, org, nb } = b, born = [];
  for (const j of frontier(b)) {
    // the cell it would grow from, as one number: the oldest lobe first, then the lowest face. No cell: Infinity.
    let from = Infinity;
    for (let d = 0; d !== 6; d++) {
      const i = nb[j * 6 + d];
      if (alive[i] !== 1) continue;
      if ((flag[i] & NAIVE) !== 0) continue;
      const o = org[lobe[i]];
      if (!o || o.done || o.site === -1) continue;
      // the empty site is one step from i, against direction d
      const a = ox[i] - DX[d], c = oy[i] - DY[d], e = oz[i] - DZ[d], w = shapeOf(b, o.level);
      if (w[0] * a * a + w[1] * c * c + w[2] * e * e > 4 * o.r2) continue;
      from = Math.min(from, lobe[i] * 8 + d);
    }
    if (from !== Infinity && chance(uni(b.key, b.tick, j, FILL), MODEL.GROW_P)) born.push(j, from % 8);
  }
  for (let n = 0; n !== born.length; n += 2) {
    const j = born[n], d = born[n + 1], i = nb[j * 6 + d], o = org[lobe[i]];
    birth(b, j, { lobe: lobe[i], ox: ox[i] - DX[d], oy: oy[i] - DY[d], oz: oz[i] - DZ[d], flag: flag[i] & ACT, rest: o.level, V: b.flat ? b.flatRest : restOf(o.level) });
    o.lastBirth = b.tick;
  }
  return born.length / 2;
}

/** exposed(b) → every living cell that is not an organiser and touches an empty site: the body's skin. */
export function exposed(b) {
  if (!isBody(b)) return [];
  const { alive, flag, nb } = b, out = [];
  for (const i of living(b)) {
    if ((flag[i] & ORG) !== 0) continue;
    for (let d = 0; d !== 6; d++) if (alive[nb[i * 6 + d]] === 0) { out.push(i); break; }
  }
  return out;
}

// least(b, sites, value) → among the sites whose value is the least, the one the dice of (key, tick, site) give the
// smallest throw; −1 for no sites
function least(b, sites, value) {
  const vals = sites.map(value);
  let low = Infinity;
  for (const v of vals) low = Math.min(low, v);
  const ties = sites.filter((_, n) => vals[n] === low);
  if (ties.length === 0) return -1;
  const dice = ties.map((i) => uni(b.key, b.tick, i, PICK));
  let small = Infinity;
  for (const r of dice) small = Math.min(small, r);
  return ties[dice.indexOf(small)];
}

/** quietest(b, sites, o) → the site among them that feels the least inhibitor; equal inhibitors are settled by the dice
 *  of (key, tick, site). When an organiser row o is given, its genome's pulls count: each site along the pull of o's
 *  level, and along the body's lean, is worth PULL less inhibitor. −1 for an empty list. */
export function quietest(b, sites, o) {
  if (!isBody(b)) return -1;
  const p = o && b.pulls[o.level] ? b.pulls[o.level] : null, l = o ? b.lean : null;
  return least(b, Array.isArray(sites) ? sites : [], (i) => (p === null ? b.E[i] : b.E[i] - MODEL.PULL * (p.gain * (p.x * b.ox[i] + p.y * b.oy[i] + p.z * b.oz[i]) + l.gain * (l.x * b.ox[i] + l.y * b.oy[i] + l.z * b.oz[i]))));
}

/** cradle(b, skin, o) → where organiser row o's next child rises: the quietest cell of the skin of its own lobe. A lobe
 *  that has been grown over has no skin: then it is the skin cell, anywhere, that hears this organiser loudest (and
 *  with no junctions to hear through, whichever the dice give). −1 when the body has no skin at all. */
export function cradle(b, skin, o) {
  if (!isBody(b)) return -1;
  if (!Array.isArray(skin)) return -1;
  if (!(o instanceof Object)) return -1;
  const own = skin.filter((i) => b.lobe[i] === o.ord);
  if (own.length > 0) return quietest(b, own, o);
  return least(b, skin, (i) => -hear(b.S, b.slot[i] * b.C, b.base, o.ord));
}

/** spawn(b) → every living organiser listens for its children, and those that owe one and are ready induce it.
 *  Returns the ords induced this tick. */
export function spawn(b) {
  if (!isBody(b)) return [];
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
      o.loud[q] = Math.max(o.loud[q], a);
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
    enthrone(b, at, kid.ord, level);
    skin = skin.filter((i) => i !== at);
    o.made[q] = true; o.lastSpawn = b.tick; o.steady[q] = 0;
    made.push(kid.ord);
  }
  return made;
}

/** whole(b) → the body has finished growing: every organiser the ladder names is alive, has made its children, and
 *  has finished its lobe. */
export function whole(b) {
  if (!isBody(b)) return false;
  return b.org.length > 0 && b.org.every((o) => o.site !== -1 && o.done && o.made.every((m) => m === true));
}
