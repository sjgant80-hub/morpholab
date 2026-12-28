// disc.mjs — THE FLAT DISC. The same two things the tank does, on a sheet one cell thick: tissue is laid down at the rim
// of a growing disc, and every few ticks the rim cell that feels the LEAST inhibitor becomes a new organiser. The
// inhibitor is the organisers' own signal, arriving through the junctions (field.mjs, unchanged). That is the whole
// rule. No angle is written anywhere in it. What is measured afterwards is the angle, seen from the centre, between
// each organiser and the next: Douady and Couder's experiment, on a lattice of cells.
//   startDisc(o)      an empty sheet with its centre cell          stepDisc(b)   one tick
//   divergences(b)    the angle between successive organisers, in degrees (0 to 180)
// Pure given the body; nothing throws.
import { MODEL } from './params.mjs';
import { ORG, newBody, siteOf, birth, crown, living, xyz, restOf } from './body.mjs';
import { fieldTick } from './field.mjs';
import { uni } from '../vendor/konomi-colony/dice-core.mjs';
import { part } from './phi.mjs';

const PICK = 0x7069636b;
const int = (x) => Number.isInteger(x);
const clamp = (v, lo, hi, d) => (int(v) && v >= lo && v <= hi ? v : d);

/** startDisc(o) → a sheet holding its centre cell. o: { key, G, junctions, count (organisers to induce), r0 (the first
 *  radius), every (ticks between one ring and the next), plasto (the fewest ticks between one organiser and the next),
 *  theta (the inhibitor a rim cell must be under for an organiser to rise there; left out, any cell will do), settle
 *  (ticks a new ring is given for the signal to reach it) }. */
export function startDisc(o) {
  const q = o instanceof Object ? o : {}, count = clamp(q.count, 1, 120, 60);
  const nodes = [{ ord: 0, rung: 0, parent: -1, slot: 0, young: false, kids: count, level: 0, share: part(1), density: 1, survival: 1, r2: 0 }];
  for (let n = 1; n <= count; n++) nodes.push({ ord: n, rung: 1, parent: 0, slot: n - 1, young: false, kids: 0, level: 1, share: part(count), density: count, survival: 1 / count, r2: 0 });
  // the centre keeps silent: only the organisers on the sheet speak, each at full strength
  const b = newBody({ G: q.G, stages: q.stages, tree: { kind: 'fan', rungs: 2, counts: [1, count], nodes }, key: q.key, junctions: q.junctions, blind: false, r2ByLevel: [0, 0], loudByLevel: [0, MODEL.AMP] });
  b.disc = { r0: clamp(q.r0, 1, 60, 3), every: clamp(q.every, 1, 4096, 2), plasto: clamp(q.plasto, 1, 4096, 4), theta: clamp(q.theta, 1, 2 ** 30, 2 ** 30), settle: clamp(q.settle, 0, 4096, 16), count, made: 0, radius: 0, last: -1e9, ring: -1e9 };
  const mid = b.G >> 1, at = siteOf(b, mid, mid, mid);
  birth(b, at, { lobe: 0, ox: 0, oy: 0, oz: 0, flag: ORG, rest: 0, V: restOf(0) });
  crown(b, at, 0, 0, 0);
  return b;
}

/** rim(b) → where an organiser may rise, with the inhibitor read there: [{ site, e }]. A lattice disc is not round:
 *  some of its edge cells stick out further than others, and a cell that sticks out feels less of everything behind
 *  it. So the inhibitor is not read at the edge cells themselves. Each cell within half a site of the circle one site
 *  inside the edge is moved along its own ray onto that circle, and the inhibitor is read THERE, between the four
 *  cells around the point (their values weighted by nearness). Every candidate is then at the same distance from the
 *  centre and none is favoured for where the lattice happens to put it. Only a square root is used: no angle. */
export function rim(b) {
  const d = b.disc, mid = b.G >> 1, out = [], rho = d ? d.radius - 1 : 0;
  if (!d || rho < 1) return out;
  const eAt = (x, y) => { const i = siteOf(b, mid + x, mid + y, mid); return i === -1 ? 0 : b.E[i]; };
  for (let y = -rho - 1; y <= rho + 1; y++) for (let x = -rho - 1; x <= rho + 1; x++) {
    const r = Math.sqrt(x * x + y * y);
    if (!(r >= rho - 0.5 && r < rho + 0.5)) continue;
    const i = siteOf(b, mid + x, mid + y, mid);
    if (i === -1 || b.alive[i] !== 1 || (b.flag[i] & ORG) !== 0) continue;
    const px = (x * rho) / r, py = (y * rho) / r, x0 = Math.floor(px), y0 = Math.floor(py), fx = px - x0, fy = py - y0;
    out.push({ site: i, e: (1 - fx) * (1 - fy) * eAt(x0, y0) + fx * (1 - fy) * eAt(x0 + 1, y0) + (1 - fx) * fy * eAt(x0, y0 + 1) + fx * fy * eAt(x0 + 1, y0 + 1) });
  }
  return out;
}

/** calmest(b, spots) → the spot with the least inhibitor; equal ones are settled by the dice of (key, tick, site).
 *  null for an empty list. */
export function calmest(b, spots) {
  let best = null, br = Infinity;
  for (const s of Array.isArray(spots) ? spots : []) { const r = uni(b.key, b.tick, s.site, PICK); if (best === null || s.e < best.e || (s.e === best.e && r < br)) { best = s; br = r; } }
  return best;
}

/** stepDisc(b) → one tick: an organiser is induced if one is due, the disc is laid down out to its radius of this
 *  tick, and the field takes its substeps. An organiser is due when the last one is at least `plasto` ticks old, the
 *  newest ring has had `settle` ticks for the signal to reach it, and the quietest rim cell is under the threshold.
 *  Returns { radius, induced } (induced is the new organiser's ord, or 0). */
export function stepDisc(b) {
  const d = b.disc, mid = b.G >> 1;
  if (!d) return { radius: 0, induced: 0 };
  let induced = 0;
  if (d.made < d.count && b.tick - d.last >= d.plasto && b.tick - d.ring >= d.settle) {
    const at = calmest(b, rim(b));
    if (at !== null && at.e < d.theta && crown(b, at.site, d.made + 1, 1, 0)) { d.made += 1; d.last = b.tick; induced = d.made; }
  }
  const radius = Math.min(mid - 2, d.r0 + Math.floor(b.tick / d.every));
  if (radius > d.radius) {
    for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++) {
      if (x * x + y * y > radius * radius) continue;
      birth(b, siteOf(b, mid + x, mid + y, mid), { lobe: 0, ox: x, oy: y, oz: 0, flag: 0, rest: 0, V: restOf(0) });
    }
    d.radius = radius; d.ring = b.tick;
  }
  fieldTick(b, living(b));
  b.tick += 1;
  return { radius, induced };
}

/** divergences(b) → the angles, in degrees between 0 and 180, between each organiser on the sheet and the next one
 *  induced, as seen from the centre. */
export function divergences(b) {
  const mid = b.G >> 1, ang = [];
  for (let n = 1; n < b.org.length; n++) { const o = b.org[n]; if (o.site === -1) break; const p = xyz(b, o.site); ang.push(Math.atan2(p[1] - mid, p[0] - mid)); }
  const out = [];
  for (let n = 1; n < ang.length; n++) { let a = Math.abs(ang[n] - ang[n - 1]) * (180 / Math.PI); if (a > 180) a = 360 - a; out.push(a); }
  return out;
}
