# MorphoLab — pre-registration of the sealed experiment

Written and sealed **before** any sealed seed was run. `node scripts/seal.mjs` hashes this file together with every file
the sealed run imports and the one data file it reads; the digest it prints is recorded in every run file, and the run
refuses to start if any of those files has changed. The commit that adds `SEAL.json` comes before the commit that adds
any sealed number. Whatever the numbers say is published: every miss stays on the page. Date: 2026-12-28.

## 1 · What is tested

A tank in which a body grows itself from the bytes of a file and heals when it is cut. The body is cells on a cubic
lattice whose only connections are gap junctions to their six neighbours. Special cells, organisers, each own a lobe
and speak on a field of 127 channels; a cell reads its place from that field and from a voltage gradient across the
junctions. Growth climbs seven rungs: each rung holds 1.618 times the organisers of the rung before and each organiser
carries 0.618 of the signal, so density times survival is 1 on every rung. There is no stored shape for the body to
grow toward. One arm, the stored blueprint, is handed one on purpose, as the strong control.

**The primary result is the heal.** Each arm is grown to maturity, 30 per cent of the body is cut away, the body is
left to heal for a fixed number of ticks, and the distance from the healed body to the body before the cut is measured.
This is a fresh test made for this build. No frozen harness and no borrowed benchmark is the primary result.

## 2 · The protocol, fixed

- **Tank.** 64 sites a side, 127 channels (a 7-stage maximal-length shift register), 7 rungs, root lobe of squared
  radius 36. Every model number is in `kernel/params.mjs`, which is sealed.
- **Seeds.** 9101, 9102, 9103, 9104, 9105, 9106, 9107, 9108. Seed *n* is the *n*-th file of the build's own generator
  (`kernel/seed.mjs`, `sample(n)`), which cycles through six kinds of file. None of these eight had been run in any arm
  when this file was sealed.
- **One run** (`src/assays.mjs`, `heal`): start from one cell; tick until the body is whole or for 1,200 ticks; record
  the body; cut away the far end of the body at the plane, square to the x axis, that removes the share of cells
  nearest to 30 per cent; let the arm do what it does at a cut; tick 300 more times; measure.
- **The measure.** The Chamfer distance between the healed body and the body before the cut (the mean, both ways, of
  each cell's distance to the nearest cell of the other body, from an exact distance transform), divided by the length
  of the body before the cut: body lengths. 0 is the same body, cell for cell. A body with no cells scores 1.
- **Also recorded on every run:** cells grown, whether it grew whole inside the budget, the same-form score
  (fold-coordinates), the share of the cut cells that came back, and, of the cells the cut took away, how often those
  of lobes at level 4 or deeper (under the survival floor) are still missing after the heal against those of
  shallower lobes (only the cut cells are counted, so where the cut fell cannot decide it), and the worst gap
  between density times survival and 1 over every organiser on every tick.
- **Stopping rule.** The budgets are fixed (1,200 ticks to grow, 300 to heal). Every run is made once. No run is
  repeated, replaced or dropped; no seed is added. A run that did not grow whole is kept and counted as not whole.

## 3 · The arms, matched by construction

Every arm has the same lattice, the same root lobe, the same number of rungs, the same total lobe volume (each lobe's
volume is its share of the root's, and the shares of a rung add up to one), the same step budgets, the same seeds and
the same model numbers. Each is the rung law with exactly one thing taken out.

| Arm | What is taken out |
|---|---|
| rung law | nothing |
| uniform rungs | the golden spacing: the same seven rungs, evenly filled (1, 4, 8, 11, 14, 18, 21 organisers) |
| random rungs | the golden spacing: the same ends, the rungs between at seeded random counts |
| no survival | the tracked survival: every lobe the same share, every organiser at full strength, no floor |
| no junctions | cell-to-cell signalling: every gap junction closed from the first tick |
| flat voltage | the voltage gradient: junctions open, every cell put at one voltage at the cut and held there |
| stored blueprint | nothing, and it is handed the answer: it keeps a copy of the body before the cut and regrows into it |
| scrambled seed | the file's order: the same bytes, shuffled |

Further runs, on the same eight seeds unless said otherwise: the rung law with **63** and with **255** channels; the
**twin** (how far the body of a file is from the body of the same bytes shuffled); the **flat disc** and the flat disc
with no junctions (section 5); one count of the **genomes** of the first 512 files of the generator; the **adapters**
(section 5); the chain mode against twelve known structures and one traced run for the page's diagrams (section 6).

## 4 · The thirteen rulings, with their predictions

**A contest** (`MEASURED` or `VOID`): the first arm beats the second only if its mean is better by a factor of at least
1.25 **and** it is better in at least 6 of the 8 paired seeds. Anything less is `VOID`. If an arm in the contest did not
grow a whole body in at least 6 of 8 seeds, the contest is `UNMEASURABLE` and the arm is named.
**A bar** (`MET` or `RED`): a number must fall inside a range fixed here.
**A pattern** (`HELD`, `DECORATION` or `UNSPARING`): an ablation must break one thing and spare another. `DECORATION`
means it broke nothing; `UNSPARING` means it broke both.
Every ruling is reported with its count of seeds: 3 of 8 is written as 3 of 8.

| # | Question | Rule | Predicted |
|---|---|---|---|
| 1 | Does the rung law heal closer than uniform rungs? | contest on heal distance, lower is better | MEASURED |
| 2 | Does the rung law heal closer than random rungs? | contest on heal distance | MEASURED |
| 3 | Does the rung law heal closer than no junctions? | contest on heal distance | MEASURED |
| 4 | Does closing the junctions break healing and spare growth? | pattern: the rung law beats it on heal distance (broken), and it still grows whole in at least 6 of 8 seeds with at least half the rung law's cells (spared) | HELD |
| 5 | Does the rung law heal closer than the stored blueprint? | contest on heal distance | **VOID** |
| 6 | Does flattening the voltage rebuild the wrong form rather than no form? | pattern: the rung law beats it on heal distance (the form is wrong), and it puts back at least half of the cut cells, on the mean and in at least 6 of 8 seeds (a form is rebuilt) | HELD |
| 7 | Does density times survival stay at 1 on every step of every arm? | bar: the worst gap over every organiser, every tick, every arm and every seed is at most 1e-12 | MET |
| 8 | Is the same file the same genome and the same body on the graphics adapter, the software adapter and the CPU kernel? | bar: 8 of 8 files agree (section 5) | MET |
| 9 | Do distinct files give distinct genomes? | bar: 512 distinct genomes from 512 files | MET |
| 10 | Does a 127-channel field heal closer than 63, and than 255? | contest on heal distance against each; both must be beaten | **VOID** |
| 11 | Do scrambled bytes grow a measurably different body? | bar: the mean twin distance is between 0.01 and 1 body lengths | MET |
| 12 | Does tracked survival predict which cells fail? | contest, higher is more: of the cells the cut took, those under the floor are still missing after the heal more often than those over it, by 1.25 times on the mean and in 6 of 8 seeds | MEASURED |
| 13 | Does the growth rule give the golden angle on a flat disc without being told? | bar: the mean angle between successive organisers is between 134.5 and 140.5 degrees | MET |

Rulings 5 and 10 are predicted to come out `VOID`. A build that is handed the answer heals closer than one that works it
out, and nothing in the design makes 127 channels heal closer than 63 or 255: the count is an engineering choice.

## 5 · How rulings 8 and 13 are measured

**Ruling 8, the adapters.** For each of the eight sealed files, the rung law's run of section 2 is made three ways: by
the CPU kernel in Node; in Chrome with the field's substeps on this machine's graphics adapter; in Chrome with them on
the software adapter. A file agrees when the genome's name, the digest of the body at maturity and the digest of the
body after the heal are identical in all three. The digest covers every site of the tank. If an adapter cannot be
started on this machine, ruling 8 is `RED`, not skipped.

**Ruling 13, the flat disc.** Douady and Couder's dish, made of cells (`kernel/disc.mjs`): a sheet one cell thick, 48
sites across; an organiser rises every 48 ticks on a circle of radius 6 at the point where the inhibitor is least;
organisers are carried outward by a step that falls from the circle's radius to 56/256 of it in eight equal ratios and
is then held; 100 organisers; the angle is the mean, over the last 40, of the angle between successive birthplaces.
The rule holds no angle, no trigonometric function and no golden number; only the measurement turns two rays into
degrees. The band is the 137.5 degrees Douady and Couder report, give or take 3. The same dish with every junction
closed is run beside it and reported: with no field to read, the dice place every organiser.
The dish has no noise of its own. The dice place the first organiser, where every point of the circle is equally
calm, and the field decides every one after it. So the eight seeds are not eight independent dishes: on the four
development seeds there were two distinct runs. Ruling 13 is reported with how many distinct runs the eight seeds gave.

## 6 · Reported, with no ruling

- **The chain mode against real structures.** Twelve small fast-folding proteins (`data/pdb/fast-folders.json`, the
  C-alpha traces read from the Protein Data Bank files whose SHA-256 is recorded there). For each: the RMSD after the
  best superposition of the chain the ladder grows, of the chain grown with the sequence hidden, and the mean over
  eight random self-avoiding walks. The chain mode is not a structure predictor and no bar is set for it.
- **One traced run** (rung law, seed 9101): the counts, the rung sums, the voltage along the body and the outline at
  five moments, for the page's diagrams.

## 7 · What was seen before sealing

Development used seeds 7001 to 7004 only, on the same tank. With the kernels as sealed, on those four seeds:

| Arm | Heal distance, body lengths (mean ± sd of 4) | Just cut | Cells grown | Grew whole | Cut cells back |
|---|---|---|---|---|---|
| rung law | 0.0053 ± 0.0034 | 0.0186 | 3411 | 4 of 4 | 111% |
| uniform rungs | 0.0031 ± 0.0015 | 0.0157 | 3415 | 4 of 4 | 113% |
| random rungs | 0.0033 ± 0.0021 | 0.0171 | 3141 | 4 of 4 | 112% |
| no survival | 0.0027 ± 0.0027 | 0.0157 | 3349 | 4 of 4 | 112% |
| no junctions | 0.0201 ± 0.0035 | 0.0201 | 3133 | 4 of 4 | 0% |
| flat voltage | 0.0248 ± 0.0137 | 0.0186 | 3411 | 4 of 4 | 357% |
| stored blueprint | 0.0000 ± 0.0000 | 0.0186 | 3411 | 4 of 4 | 100% |
| scrambled seed | 0.0030 ± 0.0019 | 0.0163 | 3479 | 4 of 4 | 117% |
| 63 channels | 0.0037 ± 0.0014 | 0.0174 | 3349 | 4 of 4 | 115% |
| 255 channels | 0.0034 ± 0.0012 | 0.0144 | 3577 | 4 of 4 | 114% |

| # | On the development seeds | Predicted | Numbers |
|---|---|---|---|
| 1 | VOID | MEASURED | x0.59 against uniform, 1 of 4 seeds |
| 2 | VOID | MEASURED | x0.63 against random, 1 of 4 seeds |
| 3 | MEASURED | MEASURED | x3.84 against nojunction, 4 of 4 seeds |
| 4 | HELD | HELD | broke: x3.84, 4 of 4; spared: true |
| 5 | VOID | VOID | x0.00 against blueprint, 0 of 4 seeds |
| 6 | HELD | HELD | broke: x4.72, 4 of 4; spared: true |
| 7 | MET | MET | 8.882e-16 (40 values) |
| 8 | not run | MET | not run on the development seeds |
| 9 | not run | MET | not run on the development seeds |
| 10 | VOID | VOID | x0.71 against channels63, 0 of 4 seeds; x0.65 against channels255, 0 of 4 seeds |
| 11 | MET | MET | 0.1361 (4 values) |
| 12 | MEASURED | MEASURED | x7.75 against law, 4 of 4 seeds |
| 13 | MET | MET | 138.4 (4 values) |

Rulings 8 and 9 were not run on the development seeds. Ruling 9's generator was checked on its first 300 files while it was written: 300 genomes.

**Rulings 1 and 2 already point the other way.** On the development seeds the rung law did not heal closer than uniform or
random rungs: it healed less closely than both. The predictions stay as the design made them.

The flat disc on the development seeds: 138.38, 138.49, 138.38, 138.49 degrees (two distinct runs); with junctions closed: 109.4, 75.1, 94.9, 92.4.

The search parameters of the chain mode were fixed while only crambin (PDB 1CRN, not in the set) had been looked at.
The twelve structures were then run once, before this seal, and nothing was changed afterwards: the ladder's chain was
8.27 angstroms from the real structure on the mean, the sequence-blind chain 8.77, random walks 10.30.

The predictions of section 4 are the design's, written before any of this was seen, and they are sealed as designed.
Where the development seeds already point the other way, that is said here, and a miss on the sealed seeds will be
reported as a miss.

## 8 · Honest limits, fixed in advance

- **It is a lattice model.** Cells on a cubic grid, whole-number arithmetic. It reproduces in kind what the papers it
  cites report; it is not a simulation of any organism.
- **The heal is measured on the outline.** Chamfer distance compares where cells are, not which cell is which.
- **The arms are matched on volume, not on organiser count.** The golden ladder has 53 organisers and the uniform
  ladder 77, because both must fill the same total volume.
- **The channel arms grow different bodies.** A body grown on 63 channels is not the body grown on 127, so ruling 10
  compares how close each heals to its own uncut body.
- **Ruling 12 uses one floor.** Level 4 was chosen in development; it is fixed here.
- **The measuring needs a copy of the old outline.** The harness keeps the body before the cut in order to measure the
  distance to it. No kernel is handed that copy except in the stored-blueprint arm, where handing it over is the point.
- **The sealed numbers come from the CPU kernel.** The graphics adapter is held to it value for value
  (`scripts/gpu-parity.mjs`) and by ruling 8.
- **Eight seeds.** Every ruling says how many of the eight went its way. For the flat disc the eight are not
  independent (section 5).
