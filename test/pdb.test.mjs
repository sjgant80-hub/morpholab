// pdb.test.mjs — a sequence, and a known structure, read from text; and a trace written back out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LETTERS, THREE, residues, looksLikeSequence, calpha, tracePdb } from '../kernel/pdb.mjs';

// one ATOM (or HETATM) line, in the fixed columns of the format
const atom = (o) => {
  const q = { rec: 'ATOM', serial: 1, name: 'CA', alt: ' ', res: 'ALA', chain: 'A', seq: 1, icode: ' ', x: '   1.000', y: '   2.000', z: '   3.000', ...o };
  return `${q.rec.padEnd(6)}${String(q.serial).padStart(5)} ${q.name.length === 4 ? q.name : ' ' + q.name.padEnd(3)}${q.alt}${q.res.padStart(3)} ${q.chain}${String(q.seq).padStart(4)}${q.icode}   ${q.x}${q.y}${q.z}  1.00 10.00           C`;
};

test('the twenty letters and their three-letter names', () => {
  assert.equal(LETTERS, 'ACDEFGHIKLMNPQRSTVWY'); assert.equal(Object.keys(THREE).length, 20);
  assert.equal(Object.values(THREE).sort().join(''), LETTERS); assert.equal(THREE.TRP, 'W'); assert.equal(THREE.GLN, 'Q'); assert.ok(Object.isFrozen(THREE));
});

test('residues: a FASTA file or bare letters, the twenty standard letters and nothing else', () => {
  assert.equal(residues('>sp|P01542|CRAM_CRAAB Crambin\nTTCCPSIVAR\nSNFNVCRLPG\n'), 'TTCCPSIVARSNFNVCRLPG');
  assert.equal(residues('ttccp sivar\r\nsnf-nvc*rl pg 123'), 'TTCCPSIVARSNFNVCRLPG');                       // case, spaces, gaps, stops, digits, CRLF
  assert.equal(residues('ABCDEFGHIJKLMNOPQRSTUVWXYZ'), 'ACDEFGHIKLMNPQRSTVWY');                                // B J O U X Z are not standard residues
  assert.equal(residues('>one\nACD\n>two\nEFG\n'), 'ACDEFG');                                                // every name line is skipped
  assert.equal(residues('AC>DE'), 'ACDE');                                                                   // a > that does not start a line is just dropped
  for (const bad of [null, undefined, 7, {}, ['ACD'], '']) assert.equal(residues(bad), '');
  assert.equal(residues('A'.repeat(5000)).length, 4096); assert.equal(residues('A'.repeat(4096)).length, 4096); assert.equal(residues('A'.repeat(4095)).length, 4095);
  assert.equal(residues(' '.repeat(399999) + 'ACD'), 'A');                                                   // only the first 400,000 characters are read
});

test('looksLikeSequence: at least twelve residues, and nearly nothing else', () => {
  assert.equal(looksLikeSequence('ACDEFGHIKLMN'), true); assert.equal(looksLikeSequence('ACDEFGHIKLM'), false);          // twelve, eleven
  assert.equal(looksLikeSequence('>name line with anything in it 123 !!\nACDEFGHIKLMN\n'), true);
  assert.equal(looksLikeSequence('ACDEFGHIKLMNPQRSTVW1'), true);                                           // 19 of 20: exactly 0.95
  assert.equal(looksLikeSequence('ACDEFGHIKLMNPQRSTV12'), false);                                          // 18 of 20
  assert.equal(looksLikeSequence('ACDE FGHI KLMN\n PQRS'), true);                                            // space is not counted against it
  assert.equal(looksLikeSequence('The quick brown fox jumps over the lazy dog, twice over.'), false);
  assert.equal(looksLikeSequence('ACDE'), false);                                                            // all letters, but too few
  for (const bad of [null, undefined, 7, '', '>only a name\n']) assert.equal(looksLikeSequence(bad), false);
});

test('calpha: the C-alpha trace of the first chain of the first model', () => {
  const file = [
    'HEADER    TEST', 'TER',                                                                               // a TER before any atom ends nothing
    atom({ name: 'N', x: '   9.000' }), atom({ x: '   1.500', y: '  -2.250', z: '  30.125' }), atom({ name: 'C', x: '   9.000' }),
    atom({ seq: 2, res: 'TRP', alt: 'A', x: '   4.000' }), atom({ seq: 2, res: 'TRP', alt: 'B', x: '   5.000' }),   // two positions: the first is kept
    atom({ rec: 'HETATM', seq: 3, res: ' CA', name: 'CA', x: '   7.000' }),                                    // a calcium ion is not a residue
    atom({ seq: 3, res: 'MSE', x: '   6.000' }),                                                               // a residue with no standard letter
    atom({ seq: 4, res: 'GLY', x: '        ' }), atom({ seq: 5, res: 'GLY', y: '    abc ' }), atom({ seq: 6, res: 'GLY', z: '        ' }),   // a coordinate missing: skipped
    atom({ seq: 7, res: 'LYS', x: '   8.000', y: '   0.000', z: '   0.000' }),
    atom({ seq: 7, icode: 'A', res: 'LEU', x: '   9.000' }),                                                   // an insertion is a residue of its own
    atom({ seq: 7, icode: 'A', res: 'LEU', x: '   9.500' }),                                                   // the same residue again: skipped
    atom({ seq: 8, chain: 'B', res: 'VAL', x: '  10.000' }),                                                   // the second chain: the trace stops
    atom({ seq: 9, res: 'VAL', x: '  11.000' }),
  ].join('\n');
  const t = calpha(file);
  assert.deepEqual(t.points, [[1.5, -2.25, 30.125], [4, 2, 3], [6, 2, 3], [8, 0, 0], [9, 2, 3]]); assert.equal(t.letters, 'AWXKL'); assert.equal(t.chain, 'A');
  // a TER after atoms ends the chain, ENDMDL ends the model; CRLF line ends are read
  const two = [atom({}), atom({ seq: 2, res: 'GLY' }), 'TER', atom({ seq: 3, res: 'SER' })].join('\r\n'); assert.equal(calpha(two).letters, 'AG');
  const models = ['MODEL        1', atom({}), 'ENDMDL', 'MODEL        2', atom({ seq: 2, res: 'GLY' }), 'ENDMDL'].join('\n'); assert.equal(calpha(models).letters, 'A');
  const lower = [atom({ chain: 'b', res: 'GLY' }), atom({ chain: 'b', seq: 2, res: 'ILE' }), atom({ chain: 'B', seq: 3 })].join('\n'); assert.deepEqual([calpha(lower).letters, calpha(lower).chain], ['GI', 'b']);
  for (const bad of [null, undefined, 7, {}, '', 'ATOM', 'no atoms here\nat all']) assert.deepEqual(calpha(bad), { points: [], letters: '', chain: null });
});

test('tracePdb: a trace written as C-alpha atoms, and read back as the same trace', () => {
  const points = [[0, 0, 0], [3.8, 0, 0], [3.8, -3.8, 0], [3.8, -3.8, 11.4]], text = tracePdb(points, 'AWKL', 'a test chain');
  assert.equal(text, [
    'REMARK   1 a test chain', 'REMARK   2 C-ALPHA TRACE ON A CUBIC LATTICE, 3.8 ANGSTROMS A STEP. NOT A PREDICTED STRUCTURE.',
    'ATOM      1  CA  ALA A   1       0.000   0.000   0.000  1.00  0.00           C',
    'ATOM      2  CA  TRP A   2       3.800   0.000   0.000  1.00  0.00           C',
    'ATOM      3  CA  LYS A   3       3.800  -3.800   0.000  1.00  0.00           C',
    'ATOM      4  CA  LEU A   4       3.800  -3.800  11.400  1.00  0.00           C', 'TER', 'END', ''].join('\n'));
  assert.deepEqual(calpha(text), { points, letters: 'AWKL', chain: 'A' });
  // what is not a point is left out and the numbering carries on; a residue with no letter is written as glycine
  const holes = tracePdb([[1, 2, 3], 'x', [1, 2], [1, NaN, 3], [1, 2, '3'], null, [4, 5, 6], [7, 8, 9, 10]], 'AC', 'n');
  assert.deepEqual(calpha(holes).points, [[1, 2, 3], [4, 5, 6]]); assert.equal(calpha(holes).letters, 'AG'); assert.match(holes, /ATOM      2  CA  GLY A   2 /);
  assert.equal(holes.split('\n').filter((l) => l.startsWith('ATOM')).length, 2);
  // the name: printable characters only, sixty of them; with none, the tank's own
  assert.match(tracePdb([], '', 'caf\u00e9 \u2603\nx'), /^REMARK   1 caf\? \?\?x\n/); assert.match(tracePdb([], '', 'n'.repeat(80)), /^REMARK   1 n{60}\n/);
  for (const none of ['', null, undefined, 7]) assert.match(tracePdb([], '', none), /^REMARK   1 morpholab chain\n/);
  for (const bad of [null, undefined, 'x', 7, {}]) assert.equal(tracePdb(bad, bad, 'n'), 'REMARK   1 n\nREMARK   2 C-ALPHA TRACE ON A CUBIC LATTICE, 3.8 ANGSTROMS A STEP. NOT A PREDICTED STRUCTURE.\nTER\nEND\n');
  assert.equal(calpha(tracePdb([[-12.3456, 100.5, -0.0004]], 'W', 'n')).points[0].join(','), '-12.346,100.5,0');
});
