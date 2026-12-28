// verdict-core.mjs — CUT, not written: num, list, MARGIN, versus, rule, band, dissociation taken by name out of vendor/konomi-colony/verdict.mjs (pinned in SOURCE.json).
// Regenerate with node scripts/vendor.mjs; test/vendor.test.mjs fails if this file is anything else.
const num = (x) => typeof x === 'number' && Number.isFinite(x);
const list = (x) => (Array.isArray(x) ? x.filter(num) : []);
const MARGIN = 1.25, WINS = 0.75;        // a win is 25 % better on the mean AND better in three seeds of four
function versus(circuit, control, higherIsBetter) {
  const a = list(circuit), b = list(control), n = Math.min(a.length, b.length);
  if (n === 0 || a.length !== b.length) return { n: 0, ratio: NaN, wins: NaN, beats: false };
  const ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
  const up = higherIsBetter === true;
  let won = 0;
  for (let i = 0; i !== n; i++) if (up ? a[i] > b[i] : a[i] < b[i]) won += 1;
  const ratio = up ? ma / mb : mb / ma;                                  // a control that scored nothing gives Infinity, or NaN when both did
  const wins = won / n;
  return { n, ratio, wins, beats: ratio >= MARGIN && wins >= WINS };
}
function rule(results) {
  const r = Array.isArray(results) ? results : [];
  if (r.length === 0) return 'VOID';
  return r.every((x) => x && x.beats === true) ? 'MEASURED' : 'VOID';
}
function band(value, lo, hi) {
  if (!num(value) || !num(lo) || !num(hi)) return 'RED';
  return value >= lo && value <= hi ? 'MET' : 'RED';
}
function dissociation(broke, spared) {
  if (broke !== true) return 'DECORATION';
  return spared === true ? 'HELD' : 'UNSPARING';
}
export { MARGIN, WINS, versus, rule, band, dissociation };
