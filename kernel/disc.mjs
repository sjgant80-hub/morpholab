// disc.mjs — THE FLAT DISC: Douady and Couder's dish, made of cells. A sheet of tissue one cell thick. On a circle
// near its centre a new organiser rises, once every plastochron, at the point of that circle where the inhibitor is
// LEAST. The inhibitor is the organisers' own signal arriving through the junctions (field.mjs, unchanged), and the
// rule that picks the point is the tank's rule: least inhibitor. Between births every organiser is carried outward
// along its own ray, as the drops in the dish were, by a step that is made smaller as the run goes on. An organiser
// carried off the sheet is retired. That is all of it. No angle is written anywhere in this file except where the
// result is MEASURED: the angle, seen from the centre, between each organiser's birthplace and the next one's.
//   startDisc(o)      the sheet                 stepDisc(b)    one tick
//   divergences(b)    the angle between successive birthplaces, in degrees (0 to 180)
// Pure given the body; nothing throws.
import { MODEL } from './params.mjs';
import { ORG, newBody, siteOf, birth, living, restOf, isBody } from './body.mjs';
import { fieldTick } from './field.mjs';
import { part } from './phi.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';

const PICK = 0x7069636b;
const int = (x) => Number.isInteger(x);
const clamp = (v, lo, hi, d) => (int(v) && v >= lo && v <= hi ? v : d);

/** startDisc(o) → the sheet, with no organiser on it yet. o: { key, G, junctions, count (organisers to raise), r0 (the
 *  radius of the circle they rise on), plasto (ticks between one and the next), first and last (the outward step a
 *  plastochron, in 256ths of r0, at the start of the run and from the hold on), hold (how many of the last organisers
 *  rise at the last step) }. The sheet reaches two sites short of the tank's wall. */
export function startDisc(o) {
  const q = o instanceof Object ? o : {}, count = clamp(q.count, 2, 120, 100);
  const nodes = [{ ord: 0, rung: 0, parent: -1, slot: 0, young: false, kids: count, level: 0, share: part(1), density: 1, survival: 1, r2: 0 }];
  for (let n = 1; n <= count; n++) nodes.push({ ord: n, rung: 1, parent: 0, slot: 0, young: false, kids: 0, level: 1, share: part(count), density: count, survival: 1 / count, r2: 0 });
  const b = newBody({ G: q.G, stages: q.stages, tree: { kind: 'fan', rungs: 2, counts: [1, count], nodes }, key: q.key, junctions: q.junctions, blind: false, r2ByLevel: [0, 0], loudByLevel: [0, MODEL.AMP] });
  const mid = b.G >> 1, rout = mid - 2, r0 = clamp(q.r0, 2, rout - 2, Math.min(6, rout - 2));
  b.disc = { r0, rout, plasto: clamp(q.plasto, 1, 4096, 48), first: clamp(q.first, 1, 1024, 256), last: clamp(q.last, 1, 1024, 16), hold: clamp(q.hold, 0, count, 30), count, made: 0, births: [], rows: [] };
  for (let y = -rout; y <= rout; y++) for (let x = -rout; x <= rout; x++) if (x * x + y * y <= rout * rout) birth(b, siteOf(b, mid + x, mid + y, mid), { lobe: 0, ox: x, oy: y, oz: 0, flag: 0, rest: 0, V: restOf(0) });
  return b;
}

/** stepOf(d, n) → the outward step, in sites, that follows the n-th birth: it falls from first/256 of r0 to last/256 of
 *  r0 in eight equal ratios over the births before the hold, and stays at the last step through it. */
export function stepOf(d, n) {
  if (!(d instanceof Object)) return 0;
  if (typeof n !== 'number') return 0;
  if (!Number.isFinite(d.first / d.last)) return 0;
  if (!(d.first > 0)) return 0;
  const ramp = Math.max(1, d.count - d.hold - 1), t = Math.min(1, Math.max(0, n) / ramp);
  const ratio = Math.sqrt(Math.sqrt(Math.sqrt(d.last / d.first)));        // the eighth root, by square roots alone
  let f = d.first / 256;
  for (let k = 0; k < Math.round(t * 8); k++) f *= ratio;
  return f * d.r0;
}

/** circle(b) → where an organiser may rise, with the inhibitor read there: [{ site, x, y, e }]. A lattice circle is
 *  not round: some of its cells stand further out than others, and a cell that stands out feels less of everything
 *  inside it. So each cell within half a site of the circle is moved along its own ray onto the circle, and the
 *  inhibitor is read THERE, between the four cells around that point, each weighted by its nearness. Every candidate
 *  is then at one distance from the centre. Only a square root is used. */
export function circle(b) {
  if (!isBody(b)) return [];
  if (!(b.disc instanceof Object)) return [];
  const d = b.disc, mid = b.G >> 1, out = [];
  const rho = d.r0, eAt = (x, y) => { const i = siteOf(b, mid + x, mid + y, mid); return i === -1 ? 0 : b.E[i]; };
  for (let y = -rho; y !== rho + 1; y++) for (let x = -rho; x !== rho + 1; x++) {
    const r = Math.sqrt(x * x + y * y);
    if (Math.round(r) !== rho) continue;                               // within half a site of the circle
    const i = siteOf(b, mid + x, mid + y, mid);
    if (!free(b, i)) continue;
    const px = (x * rho) / r, py = (y * rho) / r, x0 = Math.floor(px), y0 = Math.floor(py), fx = px - x0, fy = py - y0;
    out.push({ site: i, x: x / r, y: y / r, e: (1 - fx) * (1 - fy) * eAt(x0, y0) + fx * (1 - fy) * eAt(x0 + 1, y0) + (1 - fx) * fy * eAt(x0, y0 + 1) + fx * fy * eAt(x0 + 1, y0 + 1) });
  }
  return out;
}

/** calmest(b, spots) → the spot with the least inhibitor. When several are equally calm, the dice of (key, tick, how
 *  many there are) choose among them, in the order they were found. null for an empty list. */
export function calmest(b, spots) {
  if (!isBody(b)) return null;
  const list = Array.isArray(spots) ? spots : [];
  let least = Infinity;
  for (const s of list) least = Math.min(least, s.e);
  const ties = list.filter((s) => s.e === least);
  if (ties.length === 0) return null;
  return ties[Math.floor(uni(b.key, b.tick, ties.length, PICK) * ties.length)];
}

// a cell an organiser may stand on: a living cell of the sheet that no organiser stands on already
function free(b, i) {
  if (b.alive[i] !== 1) return false;
  return (b.flag[i] & ORG) === 0;
}
const seat = (b, row, on) => { if (row.site !== -1) { b.flag[row.site] = on ? ORG : 0; b.lobe[row.site] = on ? row.ord : 0; const o = b.org[row.ord]; o.site = on ? row.site : -1; o.level = 1; } };

/** stepDisc(b) → one tick. On a plastochron tick: every organiser is carried one step outward along its ray (one that
 *  is carried off the sheet, or onto a cell another organiser stands on, is retired), and a new one rises at the
 *  calmest free point of the circle. Then the field takes its substeps. Returns { born } (the new organiser's ord, or 0). */
export function stepDisc(b) {
  if (!isBody(b)) return { born: 0 };
  if (!(b.disc instanceof Object)) return { born: 0 };
  const d = b.disc, mid = b.G >> 1;
  let born = 0;
  if (d.made < d.count && b.tick % d.plasto === 0) {
    const step = stepOf(d, d.made);
    for (const row of d.rows) {
      if (row.site === -1) continue;
      seat(b, row, false);
      row.r += step;
      const to = siteOf(b, mid + Math.round(row.x * row.r), mid + Math.round(row.y * row.r), mid);
      row.site = free(b, to) ? to : -1;
      seat(b, row, true);
    }
    const spot = calmest(b, circle(b));
    if (spot !== null) {
      const row = { ord: d.made + 1, x: spot.x, y: spot.y, r: d.r0, site: spot.site };
      d.rows.push(row); d.births.push([spot.x, spot.y]);
      seat(b, row, true);
      d.made += 1; born = row.ord;
    }
  }
  fieldTick(b, living(b));
  b.tick += 1;
  return { born };
}

/** divergences(b) → the angles, in degrees between 0 and 180, between each birthplace and the next, seen from the
 *  centre: the angle between the two unit rays. */
export function divergences(b) {
  const p = b instanceof Object && b.disc instanceof Object && Array.isArray(b.disc.births) ? b.disc.births : [], out = [];
  for (let n = 1; n < p.length; n++) { const dot = Math.max(-1, Math.min(1, p[n][0] * p[n - 1][0] + p[n][1] * p[n - 1][1])); out.push(Math.acos(dot) * (180 / Math.PI)); }
  return out;
}
