// blueprint.mjs — THE STRONG CONTROL, AND THE ONLY FILE IN THE BUILD THAT STORES A SHAPE. The stored-blueprint arm is
// handed the answer: before the cut it keeps a copy of the whole body, and afterwards it regrows into the copy, one
// layer of cells a tick. It is here so that the rung law can be measured against a build that was given what the rung
// law has to work out. No other arm calls anything in this file, and a body that is not this arm has no copy.
// Pure given the body; nothing throws.
import { ORG, next, birth, isBody } from './body.mjs';

/** keep(b) → the body keeps a copy of itself: where every cell is, whose lobe it is in, its place, its voltage, and
 *  every organiser's row. */
export function keep(b) {
  if (!isBody(b)) return b;
  b.copy = {
    alive: b.alive.slice(), lobe: b.lobe.slice(), ox: b.ox.slice(), oy: b.oy.slice(), oz: b.oz.slice(), rest: b.rest.slice(), V: b.V.slice(),
    org: b.flag.map((f) => f & ORG),
    rows: b.org.map((o) => ({ site: o.site, born: o.born, level: o.level, r2: o.r2, density: o.density, survival: o.survival, made: o.made.slice(), loud: o.loud.slice(), done: o.done })),
  };
  return b;
}

/** restore(b) → every empty site that held a cell in the copy and touches a living cell now gets that cell back.
 *  Returns how many came back this tick. A body with no copy restores nothing. */
export function restore(b) {
  if (!isBody(b)) return 0;
  const c = b.copy;
  if (!c) return 0;
  const back = [];
  for (let j = 0; j !== b.N; j++) {
    if (b.alive[j] === 1 || c.alive[j] !== 1) continue;
    for (let d = 0; d !== 6; d++) { const n = next(b, j, d); if (n !== -1 && b.alive[n] === 1) { back.push(j); break; } }
  }
  for (const j of back) {
    birth(b, j, { lobe: c.lobe[j], ox: c.ox[j], oy: c.oy[j], oz: c.oz[j], flag: c.org[j], rest: c.rest[j], V: c.V[j] });
    if (c.org[j] !== 0) { const o = b.org[c.lobe[j]], r = c.rows[c.lobe[j]]; if (o && r) { o.site = j; o.born = r.born; o.level = r.level; o.r2 = r.r2; o.density = r.density; o.survival = r.survival; o.done = r.done; o.made = r.made.slice(); o.loud = r.loud.slice(); o.lastBirth = b.tick; } }
  }
  return back.length;
}
