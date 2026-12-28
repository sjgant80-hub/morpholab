// device.mjs — WHICH TANK A DEVICE GETS. The rungs are konomi-mesh's device ladder (laptop, phone, tiny CPU node), cut
// out of its pinned file: the same build, one rung smaller each time. Here a rung is a tank: how many sites across,
// and how big the root lobe is. The ladder the body climbs keeps all seven of its rungs on every device; only the
// body's size changes. A tank can also be asked for by name, whatever the device.
//   TANKS            the three tanks, largest first
//   tankOf(id)       the tank of a rung; the largest for a name that is not a rung
//   pick(facts)      { rung, field, why }: the rung a device starts on, and who steps its field
// Pure and total.
import { RUNGS, ORDER } from '../vendor/konomi-mesh/rungs-core.mjs';
import { MODEL } from './params.mjs';

// sites across, and the squared radius of the root lobe. The first is the tank the sealed run is measured in.
const SIZE = Object.freeze({ laptop: [64, 36], phone: [48, 25], node: [40, 16] });
export const TANKS = Object.freeze(ORDER.map((id) => Object.freeze({ id, title: RUNGS[id].title, G: SIZE[id][0], r1sq: SIZE[id][1], rungs: MODEL.RUNGS })));
export const FEW_CORES = 4, NARROW = 700;

/** tankOf(id) → { id, title, G, r1sq, rungs }: the tank of a rung of the device ladder. A name that is not a rung gets
 *  the largest tank. */
export function tankOf(id) { return TANKS.find((t) => t.id === id) || TANKS[0]; }

/** pick(facts) → { rung, field, why }. facts: { gpu: the device has a graphics adapter the field can run on,
 *  cores: its logical processor count, touch: its main pointer is a finger, width: its screen width in CSS pixels }.
 *    node    no graphics adapter and at most FEW_CORES processors: the smallest tank, the field on the CPU kernel
 *    phone   a finger for a pointer and a screen under NARROW pixels wide: the middle tank
 *    laptop  everything else: the whole tank
 *  The field runs on the graphics adapter when there is one, and on the CPU kernel when there is not: the numbers are
 *  the same either way. What is not known about a device counts as the larger device. */
export function pick(facts) {
  const f = facts instanceof Object ? facts : {}, gpu = f.gpu === true, field = gpu ? 'gpu' : 'cpu';
  const cores = Number.isInteger(f.cores) && f.cores > 0 ? f.cores : Infinity, width = typeof f.width === 'number' && f.width > 0 ? f.width : Infinity;
  if (!gpu && cores <= FEW_CORES) return { rung: 'node', field, why: `no graphics adapter and ${cores} processors: the small tank, on the CPU kernel` };
  if (f.touch === true && width < NARROW) return { rung: 'phone', field, why: gpu ? 'a phone: the middle tank, on its graphics adapter' : 'a phone with no graphics adapter: the middle tank, on the CPU kernel' };
  return { rung: 'laptop', field, why: gpu ? 'the whole tank, on the graphics adapter' : 'no graphics adapter: the whole tank, on the CPU kernel' };
}
