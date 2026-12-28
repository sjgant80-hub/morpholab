// _fuzz-table.mjs — good arguments for every function every kernel exports (used by fuzz.test.mjs and by the timing probe).
import { build, sized } from '../kernel/ladder.mjs';
import { sequence } from '../kernel/mseq.mjs';
import { genomeOf, write } from '../kernel/genome.mjs';
import { bytesOf } from '../kernel/seed.mjs';
import { share as phiShare } from '../kernel/phi.mjs';
import { living } from '../kernel/body.mjs';
import { exposed } from '../kernel/grow.mjs';
import { startDisc, stepDisc } from '../kernel/disc.mjs';
import { receipt as makeReceipt, text as receiptText } from '../kernel/receipt.mjs';
import { toStl } from '../kernel/stl.mjs';
import { tracePdb } from '../kernel/pdb.mjs';
import { open as openRun } from '../kernel/replay.mjs';
import { grown, small } from './_tank.mjs';

const body = () => grown({});                                   // a whole small body, a fresh copy each time
const mask = () => { const m = new Uint8Array(64); m[21] = 1; m[22] = 1; return m; };
const tree = () => sized(build('golden', 3, 0), 9, false);
const sig = () => genomeOf(bytesOf('fuzz'));
const disc = () => { const b = startDisc({ key: 1, G: 16, count: 4, r0: 3, plasto: 2 }); for (let t = 0; t !== 5; t++) stepDisc(b); return b; };
const cellOf = () => ({ lobe: 0, ox: 0, oy: 0, oz: 0, flag: 0, rest: 0, V: 0 });
const run = () => makeReceipt({ genome: write(sig()), arm: 'law', G: 8, channels: 127, rungs: 2, r1sq: 4, ticks: 3, cuts: [{ tick: 1, kind: 'ball', x: 4, y: 4, z: 4, r2: 0 }] });

// name of the kernel file → name of the export → a function returning fresh, good arguments
export const GOOD = {
  phi: { zadd: () => [[1, 2], [3, 4]], zmul: () => [[1, 2], [3, 4]], zscale: () => [[1, 2], 3], zpow: () => [[0, 1], 5], zeq: () => [[1, 2], [1, 2]], zval: () => [[1, 2]], fib: () => [9], share: () => [3], part: () => [3], shareValue: () => [phiShare(2)], conserved: () => [[phiShare(1), phiShare(2)]], drift: () => [2, 0.5] },
  mseq: { channelsOf: () => [7], stagesOf: () => [127], sequence: () => [7], lit: () => [sequence(7), 3, 5], hear: () => [new Int32Array(127), 0, sequence(7), 3] },
  ladder: { counts: () => ['random', 7, 5], build: () => ['uniform', 5, 5], radius2Ratio: () => [1, 4, 36], radius2Golden: () => [3, 36], loudnessGolden: () => [3, 1 << 20], loudnessRatio: () => [4, 1 << 20], sized: () => [build('golden', 4, 0), 36, false], rungShares: () => [build('golden', 4, 0), [0, 1]] },
  seed: { bytesOf: () => ['word'], digest: () => [Uint8Array.from([1, 2])], digestHex: () => [Uint8Array.from([1, 2])], scramble: () => [Uint8Array.from([1, 2, 3, 4]), 7], sample: () => [3] },
  genome: { closing: () => [20], genomeOf: () => [Uint8Array.from([1, 2])], traits: () => [sig()], write: () => [sig()], read: () => [write(sig())], nameOf: () => [sig()] },
  body: {
    restOf: () => [2], levelOf: () => [12000, 7], shapeOf: () => [body(), 1], signs: () => [7], faces: () => [4], newBody: () => [{ G: 6, tree: tree(), key: 1 }], isBody: () => [body()],
    siteOf: () => [body(), 3, 3, 3], next: () => [body(), 5, 2], xyz: () => [body(), 77], box: () => [body()], room: () => [body()], fieldAt: () => [body(), 77],
    frontier: () => [body()], birth: () => [body(), 3, cellOf()], death: () => { const b = body(); return [b, living(b)[4]]; }, crown: () => { const b = body(); b.org[5].site = -1; return [b, living(b)[9], 5, 1, 4]; }, living: () => [body()],
  },
  field: { mix: () => [800, 2400, 2], pull: () => [1000, 2600, 2, 900], strength: () => { const b = body(); return [b, b.org[1]]; }, substep: () => { const b = body(); return [b, living(b)]; }, readings: () => { const b = body(); return [b, living(b)]; }, fieldTick: () => { const b = body(); return [b, living(b)]; } },
  grow: {
    chance: () => [0.3, 0.5], ledgerOf: () => [body(), 2], enthrone: () => { const b = body(); b.org[5].site = -1; return [b, living(b)[9], 5, 1]; }, fill: () => [small({})], exposed: () => [body()],
    quietest: () => { const b = body(); return [b, exposed(b), b.org[0]]; }, cradle: () => { const b = body(); return [b, exposed(b), b.org[1]]; }, spawn: () => [body()], whole: () => [body()],
  },
  heal: { wave: () => [body()], inside: () => { const b = body(); return [b, b.org[0].site, 1, 1, 0]; }, regrow: () => [body()], starve: () => [body()] },
  cut: { planeFor: () => [body(), 30], excise: () => { const b = body(); return [b, [...living(b)].slice(0, 9)]; }, taken: () => [body(), { kind: 'half', px: 10, py: 10, pz: 10, nx: 1, ny: 0, nz: 0 }], cutPlane: () => [body(), 30], cutHalf: () => [body(), 11, 10, 10, 1, 1, 0], cutBall: () => [body(), 10, 10, 10, 4], flatten: () => [body()] },
  blueprint: { keep: () => [body()], restore: () => [body()] },
  engine: { levels: () => [tree(), 9, false], loudness: () => [tree(), false], start: () => [{ arm: 'uniform', key: 3, G: 8, rungs: 2, r1sq: 4 }], step: () => [body()], stepBody: () => [body()], tock: () => [body()], growTo: () => [body(), 5], cutWith: () => [body(), { kind: 'ball', x: 10, y: 10, z: 10, r2: 4 }], wound: () => [body(), 30], ledger: () => [body()], census: () => [body()] },
  disc: { startDisc: () => [{ key: 1, G: 12, count: 3, r0: 3 }], stepOf: () => [{ r0: 6, first: 256, last: 16, count: 100, hold: 30 }, 12], circle: () => [disc()], calmest: () => { const b = disc(); return [b, [{ site: 1, e: 2 }, { site: 2, e: 1 }]]; }, stepDisc: () => [disc()], divergences: () => [disc()] },
  chamfer: { isMask: () => [mask(), 4], squared: () => [mask(), 4], bodyLength: () => [mask(), 4], chamfer: () => [mask(), mask(), 4], healDistance: () => [mask(), mask(), 4] },
  shape: { signature: () => [mask(), 4], sameForm: () => [mask(), mask(), 4], commonForm: () => [[mask(), mask()], 4] },
  stl: { faces: () => [mask(), 4], toStl: () => [mask(), 4, 1, 'name'], volumeOf: () => [toStl(mask(), 4, 1, 'n')] },
  receipt: { bodyDigest: () => [body()], receipt: () => [{ genome: write(sig()), arm: 'law', G: 8, channels: 127, ticks: 3, cuts: [{ tick: 1, kind: 'plane' }], numbers: { a: 1 } }], text: () => [makeReceipt({})], check: () => [receiptText(makeReceipt({}))] },
  measure: { stats: () => [[1, 2, 3]], failure: () => [mask(), mask(), mask(), 4], regrownShare: () => [70, 90, 30], spread: () => [[1, 2, 3]] },
  verdict: { share: () => [[1, 2, 3], (x) => x > 1], bodied: () => [{ law: { whole: [1, 1] } }, 'law'], stillGrows: () => [{ law: { grown: [1], whole: [1] } }, 'law'], stillRegrows: () => [{ flat: { regrownShare: [1] } }, 'flat'], judge: () => [{ law: { heal: [1, 2] } }] },
  params: {},
  wire: { wiring: () => [body()], absorb: () => { const b = body(), n = b.used; return [b, { used: n, S: new Int32Array(n * b.C), V: new Int32Array(n), E: new Int32Array(n), amp: new Int32Array(n) }]; } },
  kabsch: { centred: () => [[[1, 2, 3], [3, 4, 5]]], largest: () => [[4, 0, 0, 0, 0, 3, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1]], rmsd: () => [[[0, 0, 0], [1, 0, 0], [1, 1, 0]], [[0, 0, 0], [0, 1, 0], [1, 1, 0]]] },
  pdb: { residues: () => ['>name\nACDEFG'], looksLikeSequence: () => ['ACDEFGHIKLMNPQ'], calpha: () => [tracePdb([[0, 0, 0], [3.8, 0, 0]], 'AC', 'n')], tracePdb: () => [[[0, 0, 0], [3.8, 0, 0]], 'AC', 'name'] },
  chain: { hydropathy: () => ['I'], shuns: () => ['I'], rungOf: () => [5, 20], widthOf: () => [3], fold: () => ['NLYIQWLKDG'], blind: () => ['NLYIQWLKDG'], walk: () => ['NLYIQWLKDG', 4] },
  device: { tankOf: () => ['phone'], pick: () => [{ gpu: true, cores: 8, touch: false, width: 1200 }] },
  replay: { open: () => [run()], turn: () => [openRun(run()).run, 2], verdict: () => [openRun(run()).run], replay: () => [run()] },
};

