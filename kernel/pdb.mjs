// pdb.mjs — A SEQUENCE, AND A KNOWN STRUCTURE, READ FROM TEXT. Two formats, and nothing guessed:
//   residues(text)   the amino-acid letters of a sequence: FASTA (lines starting with > are names) or bare letters.
//                    Only the twenty standard letters are kept.
//   calpha(text)     the C-alpha trace of a PDB file: the first model, the first chain, one point a residue, in
//                    angstroms, with the residue letters. Alternate positions other than the first are skipped.
//   tracePdb(points, letters, name)   a trace written back out as PDB text, C-alpha atoms only.
// Pure and total: nothing here throws, whatever it is given.
export const LETTERS = 'ACDEFGHIKLMNPQRSTVWY';
export const THREE = Object.freeze({ ALA: 'A', CYS: 'C', ASP: 'D', GLU: 'E', PHE: 'F', GLY: 'G', HIS: 'H', ILE: 'I', LYS: 'K', LEU: 'L', MET: 'M', ASN: 'N', PRO: 'P', GLN: 'Q', ARG: 'R', SER: 'S', THR: 'T', VAL: 'V', TRP: 'W', TYR: 'Y' });
const ONE = Object.freeze(Object.fromEntries(Object.entries(THREE).map(([k, v]) => [v, k])));
const str = (x) => (typeof x === 'string' ? x : '');
const field = (s) => (s.trim() === '' ? NaN : Number(s));        // a coordinate column: an empty one is not a nought

/** residues(text) → the sequence as a string of standard one-letter codes. Name lines (>) are skipped, case is
 *  ignored, and every character that is not one of the twenty letters is dropped. At most 4,096 residues are read. */
export function residues(text) {
  let out = '';
  for (const line of str(text).slice(0, 400000).split(/\r?\n/)) {
    if (line.startsWith('>')) continue;
    for (const ch of line.toUpperCase()) if (LETTERS.includes(ch) && out.length < 4096) out += ch;
  }
  return out;
}

/** looksLikeSequence(text) → is this text a protein sequence: at least 12 residues, and nearly all of what is not
 *  space or a name line is one of the twenty letters. */
export function looksLikeSequence(text) {
  const body = str(text).slice(0, 400000).split(/\r?\n/).filter((l) => !l.startsWith('>')).join('').replace(/\s+/g, ''), seq = residues(text);
  return seq.length >= 12 && seq.length / body.length >= 0.95;
}

/** calpha(text) → { points, letters, chain }: the C-alpha atoms of the first chain of the first model. A file with no
 *  such atoms gives no points. */
export function calpha(text) {
  const points = [];
  let letters = '', chain = null, last = null;
  for (const line of str(text).slice(0, 8000000).split(/\r?\n/)) {
    if (line.startsWith('ENDMDL')) break;
    if (line.startsWith('TER') && points.length > 0) break;
    if (!line.startsWith('ATOM') || line.slice(12, 16).trim() !== 'CA') continue;
    const alt = line[16], id = line[21], res = line.slice(17, 20).trim(), seq = line.slice(22, 27);
    if (alt !== ' ' && alt !== 'A') continue;
    if (chain === null) chain = id;
    if (id !== chain) break;
    if (seq === last) continue;
    const x = field(line.slice(30, 38)), y = field(line.slice(38, 46)), z = field(line.slice(46, 54));
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
    last = seq; points.push([x, y, z]); letters += THREE[res] || 'X';
  }
  return { points, letters, chain };
}

const pad = (s, n) => (' '.repeat(n) + s).slice(-n);
/** tracePdb(points, letters, name) → the trace as PDB text: one C-alpha ATOM line a residue, chain A. */
export function tracePdb(points, letters, name) {
  const p = Array.isArray(points) ? points : [], l = str(letters);
  const head = `REMARK   1 ${str(name).replace(/[^\x20-\x7e]/g, '?').slice(0, 60) || 'morpholab chain'}\nREMARK   2 C-ALPHA TRACE ON A CUBIC LATTICE, 3.8 ANGSTROMS A STEP. NOT A PREDICTED STRUCTURE.\n`;
  let out = head, n = 0;
  for (let i = 0; i !== p.length; i++) {
    const q = p[i];
    if (!Array.isArray(q) || q.length !== 3 || !q.every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
    n += 1;
    out += `ATOM  ${pad(String(n), 5)}  CA  ${ONE[l[i]] || 'GLY'} A${pad(String(n), 4)}    ${pad(q[0].toFixed(3), 8)}${pad(q[1].toFixed(3), 8)}${pad(q[2].toFixed(3), 8)}  1.00  0.00           C\n`;
  }
  return out + 'TER\nEND\n';
}
