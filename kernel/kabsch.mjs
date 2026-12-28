// kabsch.mjs — HOW FAR ONE CHAIN IS FROM ANOTHER. Two lists of points, one point a residue. Each is moved to its own
// centre, one is turned onto the other as closely as a turn can bring it, and what is left is the root-mean-square
// distance between matching points: the RMSD, in the units the points are in. The best turn is found without trying
// turns: Horn's quaternion form, whose largest eigenvalue is the answer, worked out by Jacobi rotations. Pure and total.
const num = (x) => typeof x === 'number' && Number.isFinite(x);
const good = (p) => Array.isArray(p) && p.length === 3 && num(p[0]) && num(p[1]) && num(p[2]);

/** centred(points) → the points moved so their mean is the origin. Points that are not three finite numbers are left out. */
export function centred(points) {
  const p = (Array.isArray(points) ? points : []).filter(good), n = p.length;
  if (n === 0) return [];
  const c = [0, 0, 0];
  for (const q of p) { c[0] += q[0]; c[1] += q[1]; c[2] += q[2]; }
  return p.map((q) => [q[0] - c[0] / n, q[1] - c[1] / n, q[2] - c[2] / n]);
}

const SWEEPS = 16;                                   // a 4 x 4 is turned to its diagonal, to the last bit, in far fewer
/** largest(m) → the largest eigenvalue of a symmetric 4 x 4 matrix (given as 16 numbers, row by row), by Jacobi
 *  rotations: each turns one pair of axes so that the entry between them is nought, and after SWEEPS rounds of every
 *  pair nothing is left off the diagonal. The angle of each turn comes straight from the three entries it touches. */
export function largest(m) {
  if (!Array.isArray(m)) return NaN;
  if (m.length !== 16) return NaN;
  if (!m.every(num)) return NaN;
  const a = m.slice();
  for (let sweep = 0; sweep !== SWEEPS; sweep++) for (let p = 0; p !== 3; p++) for (let q = p + 1; q !== 4; q++) {
    const turn = 0.5 * Math.atan2(2 * a[p * 4 + q], a[q * 4 + q] - a[p * 4 + p]), c = Math.cos(turn), s = Math.sin(turn);
    for (let k = 0; k !== 4; k++) { const kp = a[k * 4 + p], kq = a[k * 4 + q]; a[k * 4 + p] = c * kp - s * kq; a[k * 4 + q] = s * kp + c * kq; }
    for (let k = 0; k !== 4; k++) { const pk = a[p * 4 + k], qk = a[q * 4 + k]; a[p * 4 + k] = c * pk - s * qk; a[q * 4 + k] = s * pk + c * qk; }
  }
  return Math.max(a[0], a[5], a[10], a[15]);
}

/** rmsd(P, Q) → the root-mean-square distance between two chains of the same length after the best turn of one onto
 *  the other. Chains of different lengths, or of no points, have no RMSD: NaN. A mirror image is NOT allowed: a chain
 *  and its reflection are different chains. */
export function rmsd(P, Q) {
  if (!Array.isArray(P)) return NaN;
  if (!Array.isArray(Q)) return NaN;
  const p = centred(P), q = centred(Q), n = p.length;
  if (n === 0) return NaN;
  if (P.length !== n) return NaN;                      // a point of P that was not a point
  if (Q.length !== n) return NaN;                      // another length
  if (q.length !== n) return NaN;                      // a point of Q that was not a point
  let sxx = 0, sxy = 0, sxz = 0, syx = 0, syy = 0, syz = 0, szx = 0, szy = 0, szz = 0, e = 0;
  for (let i = 0; i !== n; i++) {
    const a = p[i], b = q[i];
    sxx += a[0] * b[0]; sxy += a[0] * b[1]; sxz += a[0] * b[2]; syx += a[1] * b[0]; syy += a[1] * b[1]; syz += a[1] * b[2]; szx += a[2] * b[0]; szy += a[2] * b[1]; szz += a[2] * b[2];
    e += a[0] * a[0] + a[1] * a[1] + a[2] * a[2] + b[0] * b[0] + b[1] * b[1] + b[2] * b[2];
  }
  const lambda = largest([sxx + syy + szz, syz - szy, szx - sxz, sxy - syx, syz - szy, sxx - syy - szz, sxy + syx, szx + sxz, szx - sxz, sxy + syx, -sxx + syy - szz, syz + szy, sxy - syx, szx + sxz, syz + szy, -sxx - syy + szz]);
  return Math.sqrt(Math.max(0, (e - 2 * lambda) / n));
}
