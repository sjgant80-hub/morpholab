// stl.mjs — THE BODY AS A SOLID YOU CAN PRINT. A binary STL: every face of a cell that looks onto an empty site becomes
// two triangles, wound so their normal points out of the body. Faces between two cells are not written, so the file is
// the body's skin and nothing inside it. The surface closes: the volume the triangles enclose is exactly the number of
// cells times the cube of the cell size, which is what volumeOf() checks.
//   toStl(mask, G, size, name)  the file's bytes       faces(mask, G)  how many skin faces a body has
//   volumeOf(bytes)             the volume a binary STL encloses (signed tetrahedra), and its triangle count
// Pure and total: nothing here throws.
import { isMask } from './chamfer.mjs';

// the four corners of each of the six faces of a unit cube, in an order that winds outward (+x −x +y −y +z −z)
const FACE = [
  [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
  [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]],
];
const NORMAL = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const good = isMask;
// does face d of the cell at (x, y, z) look onto an empty site or the wall of the tank
function open(mask, G, x, y, z, d) {
  const a = x + NORMAL[d][0], b = y + NORMAL[d][1], c = z + NORMAL[d][2];
  if (a < 0) return true;
  if (b < 0) return true;
  if (a >= G) return true;
  if (b >= G) return true;
  return mask[a + G * (b + G * c)] !== 1;              // above the top plane and below the bottom one there is no site at all
}

/** faces(mask, G) → the number of cell faces that look onto an empty site (or onto the wall of the tank). */
export function faces(mask, G) {
  if (!good(mask, G)) return 0;
  let n = 0;
  for (let z = 0; z !== G; z++) for (let y = 0; y !== G; y++) for (let x = 0; x !== G; x++) if (mask[x + G * (y + G * z)] === 1) for (let d = 0; d !== 6; d++) if (open(mask, G, x, y, z, d)) n++;
  return n;
}

/** toStl(mask, G, size, name) → a binary STL of the body as a Uint8Array: an 80-byte header carrying `name`, the
 *  triangle count, then 50 bytes a triangle. size is the edge of one cell in millimetres (1 when left out). A body with
 *  no cells is a valid file with no triangles. */
export function toStl(mask, G, size, name) {
  const s = typeof size === 'number' && size > 0 && Number.isFinite(size) ? size : 1, n = faces(mask, G) * 2;
  const out = new Uint8Array(84 + 50 * n), view = new DataView(out.buffer);
  const head = (typeof name === 'string' ? name : 'morpholab').replace(/[^\x20-\x7e]/g, '?').slice(0, 79);
  for (let i = 0; i !== head.length; i++) out[i] = head.charCodeAt(i);
  view.setUint32(80, n, true);
  if (n === 0) return out;
  let at = 84;
  const put = (nrm, a, b, c) => { for (const v of [nrm, a, b, c]) for (let k = 0; k !== 3; k++) { view.setFloat32(at, v[k], true); at += 4; } at += 2; };
  for (let z = 0; z !== G; z++) for (let y = 0; y !== G; y++) for (let x = 0; x !== G; x++) {
    if (mask[x + G * (y + G * z)] !== 1) continue;
    for (let d = 0; d !== 6; d++) {
      if (!open(mask, G, x, y, z, d)) continue;
      const p = FACE[d].map((c) => [(x + c[0]) * s, (y + c[1]) * s, (z + c[2]) * s]);
      put(NORMAL[d], p[0], p[1], p[2]); put(NORMAL[d], p[0], p[2], p[3]);
    }
  }
  return out;
}

/** volumeOf(bytes) → { triangles, volume, ok }: the volume a binary STL encloses, as the sum of the signed tetrahedra
 *  its triangles make with the origin. ok is false for bytes that are not a whole binary STL. */
export function volumeOf(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 84) return { triangles: 0, volume: 0, ok: false };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), n = view.getUint32(80, true);
  if (bytes.length !== 84 + 50 * n) return { triangles: 0, volume: 0, ok: false };
  let v = 0;
  for (let t = 0; t !== n; t++) {
    const at = 84 + 50 * t + 12, p = [];
    for (let k = 0; k !== 9; k++) p.push(view.getFloat32(at + 4 * k, true));
    v += (p[0] * (p[4] * p[8] - p[5] * p[7]) - p[1] * (p[3] * p[8] - p[5] * p[6]) + p[2] * (p[3] * p[7] - p[4] * p[6])) / 6;
  }
  return { triangles: n, volume: v, ok: true };
}
