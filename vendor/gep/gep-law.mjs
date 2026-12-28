// gep-law.mjs — THE MIND-LAW'S MEASURES. Pure and total: nodes in, divergence and verdict out.
// No fs, no net, no clock, and no import of GEP itself — the decider is handed in.
//
// Powered by the Konomi architecture, created by Thomas Frumkin.
// DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.
//
// ══ WHAT THIS IS ════════════════════════════════════════════════════════════
//
// Konomi is the BODY; GEP is the MIND-LAW. The boot reads the socket map and the estate and reports
// which bits are live — that is the body PROPOSING. GEP is the JUDGEMENT, and it has been on disk in
// bes-inward/src/gep.mjs the whole time, built from Gary W. Floyd's two papers, pure, total, with 172
// tests of its own. Every binding is an action: a repository claiming a socket is an action taken
// against the estate, and GEP decides ALLOW, THROTTLE, STEP_UP, BLOCK or ISOLATE on it exactly as it
// would on any other action.
//
// Gary's governing sentence, from the BES paper: "Alignment does not override entropy. High alignment
// cannot rescue high-entropy operations." Applied here: a repository's declaration, however well-formed
// and however well it matches the estate's vocabulary, does not light a bit if its claim diverges from
// what the estate actually is. The seam proves the record is REAL; GEP decides whether the claim
// BELONGS. Those are different questions, and until this wire existed only the first was being asked.
//
// Nothing here re-implements GEP. gep-wire.mjs imports it and hands it to judge().
//
// ══ WHY IT IS A FILE OF ITS OWN ═════════════════════════════════════════════
//
// These three functions were tangled with the disk reads and the printing, so the mutation gate could
// not reach them: the quantities that decide which bits of the signature light up were the one part of
// the mind-law nobody had checked. Pulled out, every one of them is gated, and judge() can be handed a
// stub decider so a test can read the exact metric object that reaches GEP.

export const V = 'gep-law/1';

/** 1/phi — the estate's own fixed point, and so its own tolerance.
 *
 *  ⚑ eps IS THE TOLERANCE, NOT A DIAL. gep.mjs states that "within bounds" (E at most 1.5·theta, which
 *  is one half) is exactly the condition that d is at most eps; and sigmoid(0) is one half; so E is at
 *  most one half exactly when d is at most eps. The tolerance this estate states for ITSELF is its own
 *  fixed point, kappa. An earlier version of this wire picked 0.25 out of the air, which was authoring
 *  a number the framework already sets. */
export const KAPPA = 0.6180339887498949;

/** The metric object GEP is handed for one claim. Fixed because a declaration is a single action with
 *  no history behind it: it shifts nothing (dS and dSess are zero) and it escalates nothing (grad is
 *  zero, so the rapid-escalation row can never fire on it). Amin and k are OURS, not Gary's — his
 *  papers set neither. */
export const METRICS = Object.freeze({ eps: KAPPA, k: 6, Amin: 0.35, kA: 0.5, dS: 0, dSess: 0, budget: 10, beta: 0.5, grad: 0 });

const WORD = /[a-z]{4,}/g;
const list = (x) => (Array.isArray(x) ? x : []);
const fin = (x, dflt) => (Number.isFinite(x) ? x : dflt);
// a node is an object with a description on it; anything else describes itself with nothing
const descOf = (n) => (n !== null && typeof n === 'object' ? String(n.desc || '') : '');
const wordsOf = (n) => descOf(n).toLowerCase().match(WORD) || [];

/** The estate's baseline: what a repository in this estate normally looks like, measured, not assumed.
 *  Description lengths give the mean and the spread; the descriptions themselves give the estate's own
 *  vocabulary and, from it, the estate's own mean surprisal — what an average word of this estate costs
 *  to say. That last number is the yardstick every repository's divergence is measured against. */
export function baseline(nodes) {
  const ns = list(nodes);
  const lens = ns.map((n) => descOf(n).length).filter((x) => x > 0);
  const mean = lens.reduce((a, b) => a + b, 0) / (lens.length || 1);
  const sd = Math.sqrt(lens.reduce((a, b) => a + (b - mean) ** 2, 0) / (lens.length || 1));
  const freq = new Map();
  let total = 0;
  for (const n of ns) for (const w of wordsOf(n)) { freq.set(w, (freq.get(w) || 0) + 1); total++; }
  let ms = 0, mn = 0;
  for (const n of ns) for (const w of wordsOf(n)) { ms += -Math.log(((freq.get(w) || 0) + 1) / (total + freq.size)); mn++; }
  return { mean, sd: sd || 1, freq, total, n: ns.length, meanSurprisal: mn ? ms / mn : 0 };
}

/** Divergence of one repository from the estate's own history — the quantity GEP's salience term asks
 *  for, as "similarity to the operator's history".
 *
 *  ⚑ THE FIRST VERSION OF THIS WAS WRONG AND IT IS RECORDED, NOT DELETED. It summed p·log(p/q) with p
 *  the repository's own one-over-n over about ten words and q the estate's probability over 3,166. Those
 *  two distributions are not comparable: the ratio is enormous by construction, so every repository came
 *  back at kl between 4 and 5, hence A of about 0.005 for ALL of them, hence BLOCK for all of them at
 *  any threshold. A mind-law that refuses 100% of its inputs has measured nothing — the fault was the
 *  measure, not the estate.
 *
 *  The well-defined quantity is RELATIVE SURPRISAL: the mean surprisal of this repository's words under
 *  the estate's own distribution, minus the estate's own mean surprisal. It is near zero for a
 *  repository that talks like the estate, positive for one that does not, and it does not scale with how
 *  long the text is or how big the vocabulary is. */
export function divergence(node, base) {
  const b = base !== null && typeof base === 'object' ? base : {};
  const freq = b.freq instanceof Map ? b.freq : new Map();
  const total = fin(b.total, 0);
  const mean = fin(b.mean, 0);
  const sd = fin(b.sd, 1) || 1;
  const meanSurprisal = fin(b.meanSurprisal, 0);

  const words = wordsOf(node);
  if (!words.length) return { kl: 2, d: 1, words: 0 };
  let surprisal = 0;
  for (const w of words) {
    const q = ((freq.get(w) || 0) + 1) / (total + freq.size);
    surprisal += -Math.log(q);
  }
  // excess surprisal over the estate's own average word, in nats; floored at zero, because being more
  // typical than typical is not a divergence
  const kl = Math.max(0, surprisal / words.length - meanSurprisal);
  // divergence of its size from the estate's, in standard deviations, squashed into the unit interval
  const z = Math.abs(descOf(node).length - mean) / sd;
  return { kl, d: Math.min(1, z / 3), words: words.length };
}

/** judge(node, base, gep) — GEP's verdict on one repository's claim to a socket.
 *  gep is the decider, handed in rather than imported, so nothing here depends on where GEP lives. */
export function judge(node, base, gep) {
  const { kl, d, words } = divergence(node, base);
  const decide = gep !== null && typeof gep === 'object' ? gep.decide : null;
  // GEP's own convention when a measure cannot be read is to fail toward step-up. A missing decider is
  // the same kind of failure, answered the same way, rather than thrown.
  if (typeof decide !== 'function') {
    return { verdict: 'STEP_UP', E: null, A: null, part: null, row: 'no decider', why: 'GEP was not handed to the law — fails toward step-up', kl: +kl.toFixed(4), d: +d.toFixed(4), words };
  }
  const v = gep.decide({ ...METRICS, d, kl });
  return { ...v, kl: +kl.toFixed(4), d: +d.toFixed(4), words };
}
