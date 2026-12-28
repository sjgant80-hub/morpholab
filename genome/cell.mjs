// cell.mjs — this build's three answers for the estate genome's birth check (seed.json, genome/).
//
// judge  a receipt of a run in the tank: verified when the receipt is whole (its id is the hash of what it says, its
//        genome is the one it is named for) AND the run, made again from the genome, ends with the body the receipt
//        names; unverified when the receipt was changed or the body comes out another; refused when it is no receipt.
// lane   in lane when what is given is a MorphoLab receipt.
// health the repository cannot see its page's visitors or callers from inside it, so it says so.
import { V, check } from '../kernel/receipt.mjs';
import { replay } from '../kernel/replay.mjs';

export async function inLane(input) {
  return input instanceof Object && input.v === V;
}

export async function judge(input) {
  if (!(await inLane(input))) return 'refused';
  const c = check(JSON.stringify(input));
  if (!c.ok) return 'unverified';
  const r = replay(c.receipt);
  return r.ok && r.same ? 'verified' : 'unverified';
}

export async function health() {
  return { used: null, dependedOn: null, lastEarned: null };
}
