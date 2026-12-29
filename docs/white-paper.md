# MorphoLab: the white paper

**A living tank where structure grows itself from a file and heals when it is cut. What was built, what a sealed run measured, and every prediction that missed.**

MorphoLab · round 1 · sealed 2026-12-28, digest `7ae04e1b40d1c002` · live at https://sjgant80-hub.github.io/morpholab/ · code at https://github.com/sjgant80-hub/morpholab

## The result

- **The heal.** 30% of the body is cut away. Just cut, it is 0.0188 body lengths from the body it was. After 300 ticks it is **0.0033**. No shape is stored for it to grow toward.
- **Junctions carry it.** With every gap junction closed the body still grows (3,330 cells) and does not heal: 0.0160 body lengths, where it was cut.
- **Voltage is the map.** With the voltage flattened at the cut, 347% of the cut cells come back, as another body: 0.0252 body lengths away.
- **The golden angle, untold.** On a flat disc the same growth rule settles at 138.3 degrees between successive organisers. Douady and Couder report 137.5.
- **The tally.** 11 of 13 rulings came out as predicted; 2 did not. Every miss is below with its cause.

## What it is

- A tank of cells on a cubic lattice. A cell's only connections are gap junctions to the six cells it touches.
- Organisers are cells that own a lobe and speak on a field of 127 channels, one shift-register code each. The codes do not overlap, so any cell reads any organiser's loudness exactly.
- Growth climbs seven rungs. Each rung holds 1.618 times the organisers of the rung before (1, 2, 3, 5, 8, 13, 21) and each organiser carries 0.618 of the signal. Density times survival is 1 on every rung, and the tank checks it on every tick.
- The constant 0.618… is read from the estate's own gated law file, never retyped.
- Everything is whole-number arithmetic, so the CPU kernel, a graphics card and a software adapter give the same body, site for site.

## How it grows, cuts and heals

- **1 · A file becomes a genome.** The SHA-256 of your file's bytes is read as twelve folds: ten that shape the body and two that close the recipe. That is the genome: a foldsig of about 460 bytes.
- **2 · One cell.** The root organiser is planted in the middle of the tank. It owns a lobe: the cells within its radius.
- **3 · Lobes fill.** A cell divides into an empty neighbouring site if that site is inside its organiser's lobe. The genome decides how each level's lobe is drawn out.
- **4 · Organisers speak.** Each organiser adds its signal on the chips of its own code, one of 127. The signal spreads through junctions and leaks. A cell reads any organiser's loudness exactly, because the codes do not overlap.
- **5 · The voltage.** Every cell holds a voltage. It settles toward the resting value of its own level and spreads through the junctions, so across the body it draws a map: the deeper the level, the lower the voltage.
- **6 · Children are induced.** An organiser with a finished lobe raises its next child at the skin cell that hears the least of everyone else. A ripe organiser has two children, a young one has one: 1, 2, 3, 5, 8, 13, 21.
- **7 · The ledger.** Each level multiplies density by 1.618 and survival by 0.618. The page checks the product against one on every tick.
- **8 · The cut.** Cells are taken away, cleanly: nothing is left damaged. A cell that lost a junction fires, and the firing spreads one junction a tick.
- **9 · The heal.** A woken cell divides into an empty neighbour. The new cell takes its place from its parent's place plus one step, and its level from the voltage it is born into. A lobe with no organiser crowns the cell at its centre.
- **10 · The floor.** A woken cell that cannot hear its own lobe above the floor dies. Deep levels carry the least signal, so they fail first.

## The sealed experiment

- Pre-registered in one file, [PREREG.md](../PREREG.md): predictions, arms, seeds, bounds, stopping rule. sealed 2026-12-28, digest `7ae04e1b40d1c002`.
- Seeds 9101 to 9108, eight of them, never run before the seal. Tank 64 sites a side, 1200 ticks to grow, a 30 per cent cut, 300 ticks to heal.
- A contest is MEASURED only when the mean is better by 1.25 times **and** it is better in 6 of 8 seeds. Otherwise VOID. An arm that grew no whole body leaves its contest UNMEASURABLE.

| # | Question | Predicted | Ruling | What the numbers were |
| --- | --- | --- | --- | --- |
| 1 | does the golden spacing of the rungs heal closer than even spacing | MEASURED | **VOID** (missed) | The rung law 0.0033 body lengths, even rungs 0.0034: ×1.04, closer in 3 of 8 seeds. |
| 2 | does the golden spacing heal closer than random spacing | MEASURED | **VOID** (missed) | The rung law 0.0033 body lengths, random rungs 0.0041: ×1.25, closer in 4 of 8 seeds. |
| 3 | does a body with junctions heal closer than one with none | MEASURED | **MEASURED** | The rung law 0.0033 body lengths, no junctions 0.0160: ×4.90, closer in 8 of 8 seeds. |
| 4 | does closing the junctions break healing and spare growth | HELD | **HELD** | Healing broke: 0.0160 against 0.0033 (×4.90, 8 of 8 seeds). Growth spared: 3,330 cells, whole in 8 of 8. |
| 5 | does local signalling heal closer than a build that kept a copy of the answer | VOID | **VOID** | The rung law 0.0033 body lengths, the stored blueprint 0.0000: ×0.00, closer in 0 of 8 seeds. |
| 6 | does flattening the voltage rebuild the wrong form, rather than no form | HELD | **HELD** | Wrong form: 0.0252 against 0.0033 (×7.70, 8 of 8 seeds). A form was rebuilt: 347% of the cut cells back. |
| 7 | does density x survival stay at one, on every tick of every arm | MET | **MET** | Worst gap from 1: 8.9 × 10⁻¹⁶, over 80 runs. The bar is 10⁻¹². |
| 8 | is the genome and the body byte-identical on the graphics card, on the software adapter and on the CPU kernel | MET | **MET** | 8 of 8 files: the same genome and body on all three. |
| 9 | does every file of the test set get a genome of its own | MET | **MET** | 512 genomes from 512 files. |
| 10 | does a 127-channel field heal closer than 63, and than 255 | VOID | **VOID** | The rung law 0.0033; 63 channels 0.0033 (×1.00, 3 of 8 seeds); 255 channels 0.0039 (×1.19, 4 of 8 seeds). |
| 11 | do the same bytes in a shuffled order grow a measurably different body | MET | **MET** | The shuffled twin's body is 0.1443 body lengths away. The bar is 0.01. |
| 12 | do the cells under the survival floor fail more often than the cells over it | MEASURED | **MEASURED** | Of the cut cells, 26% under the floor stayed missing and 2% over it: ×15.5, in 7 of 8 seeds. |
| 13 | does the angle between successive organisers on the flat disc settle at the golden angle, 137.5 degrees | MET | **MET** | 138.3 degrees; the band is 134.5 to 140.5. Junctions closed: 98.2. 4 distinct runs in 8 seeds. |

### Every arm

| Arm | What is taken out | Heal distance, body lengths | Just cut | Same form | Cells grown | Grew whole | Cut cells back |
| --- | --- | --- | --- | --- | --- | --- | --- |
| the rung law | nothing | 0.0033 ± 0.0023 | 0.0188 | 0.98 | 3,436 | 8 of 8 | 114% |
| even rungs | the golden spacing | 0.0034 ± 0.0021 | 0.0186 | 0.98 | 3,447 | 8 of 8 | 116% |
| random rungs | the golden spacing | 0.0041 ± 0.0032 | 0.0190 | 0.98 | 3,413 | 8 of 8 | 111% |
| no survival | the tracked survival | 0.0053 ± 0.0030 | 0.0170 | 0.96 | 3,434 | 8 of 8 | 113% |
| no junctions | cell-to-cell signalling | 0.0160 ± 0.0056 | 0.0160 | 0.90 | 3,330 | 8 of 8 | 0% |
| flat voltage | the voltage gradient | 0.0252 ± 0.0114 | 0.0188 | 0.84 | 3,436 | 8 of 8 | 347% |
| the stored blueprint | nothing, and it is handed the answer | 0.0000 ± 0.0000 | 0.0188 | 1.00 | 3,436 | 8 of 8 | 100% |
| a scrambled seed | the file's order | 0.0027 ± 0.0018 | 0.0173 | 0.98 | 3,548 | 8 of 8 | 114% |
| 63 channels | nothing; the field has 63 channels | 0.0033 ± 0.0027 | 0.0205 | 0.98 | 3,387 | 8 of 8 | 110% |
| 255 channels | nothing; the field has 255 channels | 0.0039 ± 0.0041 | 0.0193 | 0.97 | 3,589 | 8 of 8 | 110% |

Heal distance, in plain words: for every cell of one body, how far away the nearest cell of the other body is; the average of that, taken both ways, divided by the longest side of the uncut body. It is the Chamfer distance. 0 is the same body, cell for cell. The stored blueprint is handed the answer.

## The chain mode

- A protein sequence grows as a chain on a cubic lattice, 3.8 angstroms a step, up the same seven rungs. Each rung covers 0.618 of the chain that is left and holds 1.618 times the candidate shapes of the rung before; at the top of a rung it keeps 24.
- Levinthal's point is that a chain has more shapes than could ever be tried. The ladder makes the search discrete and bounded: a chain of 35 residues tries about 3,800 shapes of about 10²².
- **It is not a structure predictor.** Against twelve real structures from the Protein Data Bank its error is:

| Protein | Residues | The ladder's chain, angstroms | Sequence hidden | Random walks |
| --- | --- | --- | --- | --- |
| chignolin (5AWL) | 10 | 3.35 | 3.35 | 5.15 |
| Trp-cage (2JOF) | 20 | 5.61 | 5.75 | 6.81 |
| BBA (1FME) | 28 | 7.65 | 8.19 | 7.54 |
| villin headpiece (2F4K) | 33 | 7.66 | 7.56 | 8.09 |
| WW domain (1E0L) | 37 | 8.45 | 9.56 | 11.83 |
| NTL9 (2HBA) | 52 | 8.44 | 8.90 | 10.33 |
| BBL (2WXC) | 47 | 8.54 | 7.97 | 11.43 |
| protein B (1PRB) | 53 | 10.48 | 10.02 | 9.93 |
| homeodomain (2P6J) | 52 | 9.64 | 9.19 | 11.12 |
| protein G (1PGA) | 56 | 9.52 | 10.18 | 12.96 |
| alpha3D (2A3D) | 73 | 10.08 | 12.31 | 15.24 |
| lambda repressor (1LMB) | 87 | 9.84 | 12.24 | 13.23 |
| **mean of 12** | | **8.27** | **8.77** | **10.30** |

- What it offers beside the cloud predictors is sovereignty: it runs on your own machine and your sequence goes nowhere.

## Every miss, with its cause and the next round's fix

- **Ruling 1 came out VOID; MEASURED was predicted.** The rung law 0.0033 body lengths, even rungs 0.0034: ×1.04, closer in 3 of 8 seeds.
  - Cause: The heal uses two rules and neither reads the ladder: a new cell takes its place from its neighbour and its level from the voltage. So every arm with junctions heals alike, and almost exactly: the rung law ends 0.10 of one cell's width from the old body on the mean, even rungs 0.10, random rungs 0.12. The measure has no room left to tell them apart. The golden ladder's own property, shares that nest exactly (an organiser's share is the sum of its children's), was tracked and never used to steer the heal.
  - Next round: Round 2 changes the topology of healing: a parent compares what it hears from below with its own share and re-induces until the two are equal. Only a ladder whose shares nest can do that. The cut is made harder until the measure has room (half the body, then 70%, then a second cut after the first heal), and rulings 1 and 2 are sealed again on fresh seeds.
- **Ruling 2 came out VOID; MEASURED was predicted.** The rung law 0.0033 body lengths, random rungs 0.0041: ×1.25, closer in 4 of 8 seeds.
  - Cause: The same cause as ruling 1: nothing in the regrowth rule reads the spacing of the rungs, and every arm with junctions heals to within a fraction of one cell.
  - Next round: The same fix as ruling 1: healing by the nesting of the shares and harder cuts, then a fresh seal.

## Where it stops

- It is a lattice model in whole numbers. It reproduces in kind what the papers below report. It does not simulate any organism.
- A cell is one site of a lattice: alive or not, an organiser or not. There are no cell types, and any cell can divide.
- The heal is measured on the outline: where cells are, not which cell is which.
- To measure the heal, the readout keeps the outline the body had before its first cut. No kernel is handed that copy, except in the stored-blueprint arm, where handing it over is the test.
- The sealed numbers come from the CPU kernel at 64 sites a side. The graphics card is held to it value for value and by ruling 8.
- The arms are matched on volume, not on organiser count: the golden ladder has 53 organisers and the even ladder 77.
- The chain mode is the oldest honest model of folding there is, a two-letter lattice chain. It is not a structure predictor.
- Eight seeds. Every ruling says how many of the eight went its way.
- A cell is told two things across a junction: its place, counted in steps from its organiser, and the voltage. The design asked for the voltage to be the only map. Voltage alone gives a cell its level and no place in three dimensions, so the place is handed on at birth, as positional values are in a regenerating limb. Flatten the voltage and the body heals into the wrong form: ruling 6.
- Ruling 12 counts only the cells the cut took, against one floor.
- The flat disc is the dish of Douady and Couder: organisers are carried outward and each new one rises where the others are quietest. Its seeds are not independent, and ruling 13 says how many distinct runs they gave.
- 63 and 255 channels grow different bodies from the same file. Ruling 10 compares the arms on the mean. The count sets how many organisers a cell can tell apart; it does not change how closely the body heals.
- The shader gate ran on the software adapter. The card-against-kernel battery ran on the hardware adapter and the software one.

## How it is held

- **The mutation gate.** 863 of 863 mutants killed across 25 kernels, none baselined. A kernel whose mutant survived was rewritten until no such mutant exists.
- **The fuzz table.** Every function every kernel exports is called with each argument replaced by each of twenty hostile values. None may throw.
- **The graphics card.** The card's field step equals the kernel's on 24,302,192 numbers across 18 scenes, worst gap 0 (intel gen-12lp); on the software adapter 24,302,192 numbers. Its own mutation gate: 154 of 154 mutants of the shader file caught, 0 unexplained.
- **Three engines.** 8 of 8 sealed files give the same genome and the same body on the CPU kernel, on intel gen-12lp and on google swiftshader (software).
- **The page, walked.** 52 of 52 checks passed in headless Chrome with a real pointer.

### Kernel by kernel

| Kernel | What it is | Mutants killed |
| --- | --- | --- |
| blueprint | the strong control: the one file that stores a shape | 10 of 10 |
| body | the body: cells, junctions, the field's places | 129 of 129 |
| chain | the chain mode | 41 of 41 |
| chamfer | the heal distance, exact | 39 of 39 |
| cut | the cut, written down as a record | 52 of 52 |
| device | which tank a device gets | 13 of 13 |
| disc | the flat disc | 39 of 39 |
| engine | one tick, and the run around it | 32 of 32 |
| field | the signal and the voltage, in whole numbers | 18 of 18 |
| genome | the genome: a foldsig read off the hash | 26 of 26 |
| grow | growth: lobes fill, organisers induce their children | 71 of 71 |
| heal | healing: the wave, regrowth by place, the floor | 30 of 30 |
| kabsch | how far one chain is from another | 20 of 20 |
| ladder | the three ladders: golden, even, random | 64 of 64 |
| measure | what is counted, and how | 25 of 25 |
| mseq | the 127 channels: one shift-register code an organiser | 16 of 16 |
| pdb | sequences and structures, read and written | 28 of 28 |
| phi | the two constants and exact arithmetic on them | 34 of 34 |
| receipt | the receipt and the body digest | 28 of 28 |
| replay | a run made again from its receipt | 25 of 25 |
| seed | a file's bytes, its hash, the built-in files | 26 of 26 |
| shape | the same-form score | 17 of 17 |
| stl | the STL export | 33 of 33 |
| verdict | the thirteen rulings and their rules | 26 of 26 |
| wire | the body laid out for a graphics card | 21 of 21 |

## The frame-rate ladder

| Tank | Cells | Frames a second, growing | Frames a second, healing | Ticks a second, card finished | Ticks a second, CPU kernel | Ticks a second, the whole loop |
| --- | --- | --- | --- | --- | --- | --- |
| laptop: 64 sites a side | 3,683 | **60.1** | **59.9** | 40.8 | 20.7 | 12.6 (on the card) |
| phone: 48 sites a side | 2,298 | **60.2** | **60.0** | 17.7 | 26.7 | 18.3 (on the card) |
| tiny cpu node: 40 sites a side | 1,170 | **60.1** | **60.0** | 52.7 | 55.3 | 25.5 (on the card) |

Measured on intel gen-12lp, Chrome/159.0.0.0 headless, 2026-12-28, with the ticking done by a worker beside the page. 12th Gen Intel(R) Core(TM) i7-1255U, 12 logical processors, 15.7 GB of memory. Just before the run the processors were 87 per cent busy with other work and 5.4 GB of memory was free; just after, 100 per cent and 4 GB. Also on the machine at the time: 27 browser processes and 90 script processes that were not this run's.

## The science, figure by figure

A script looked for each figure's own words in the record of its source on 2026-12-28 (scripts/science.mjs). Every one was found. Two citations in common use were corrected against the record: Okabe 2015 is Scientific Reports 5:15358, and Swinton and colleagues counted 657 sunflowers.

| What the source says | Source | Checked in |
| --- | --- | --- |
| cells form networks through gap junctions, and the voltage pattern across a tissue sets polarity and triggers regeneration | [Levin 2014, Mol Biol Cell 25:3835-3850](https://doi.org/10.1091/mbc.E13-12-0708) | Europe PMC abstract |
| changing gap-junction and neural signals makes a planarian grow a head at a tail wound | [Oviedo et al. 2010, Dev Biol 339:188-199](https://doi.org/10.1016/j.ydbio.2009.12.012) | Europe PMC abstract |
| blocking gap junctions for a while after decapitation gave one flatworm species the head shapes of three others | [Emmons-Bell et al. 2015, Int J Mol Sci 16:27865-27896](https://doi.org/10.3390/ijms161126065) | Europe PMC abstract |
| membrane voltage controls which end a regenerating planarian makes | [Beane et al. 2011, Chem Biol 18:77-89](https://doi.org/10.1016/j.chembiol.2010.11.012) | Europe PMC abstract |
| a brief change to the voltage pattern permanently rewrites what a worm regrows, with no change to its genome | [Durant et al. 2017, Biophys J 112:2231-2243](https://doi.org/10.1016/j.bpj.2017.04.011) | Europe PMC abstract |
| a gap-junction blocker often gave two-headed worms | [Nogi & Levin 2005, Dev Biol 287:314-335](https://doi.org/10.1016/j.ydbio.2005.09.002) | Europe PMC abstract |
| changing the voltage of cells far from the head made whole eyes grow there | [Pai et al. 2012, Development 139:313-323](https://doi.org/10.1242/dev.073759) | Europe PMC abstract |
| gap junctions set up the connectivity that lets a tissue build a body plan | [Mathews & Levin 2017, Dev Neurobiol 77:643-673](https://doi.org/10.1002/dneu.22405) | Europe PMC abstract |
| in antlers, planaria and crabs an injury in the right place changes, stably, what is regrown | [Lobo et al. 2014, J R Soc Interface 11:20130918](https://doi.org/10.1098/rsif.2013.0918) | Europe PMC abstract |
| cells in a regenerating limb hold positional values and intercalate the ones that are missing: the rule a regrown cell follows here | [French, Bryant & Bryant 1976, Science 193:969-981](https://doi.org/10.1126/science.948762) | Europe PMC abstract |
| chemicals reacting and diffusing through a tissue are enough to make a pattern | [Turing 1952, Phil Trans R Soc B 237:37-72](https://doi.org/10.1098/rstb.1952.0012) | Crossref abstract |
| the theory of pattern from a local activator and a wider inhibitor | [Gierer & Meinhardt 1972, Kybernetik 12:30-39](https://doi.org/10.1007/BF00289234) | Crossref record |
| a review of where reaction-diffusion patterning has been shown in animals | [Kondo & Miura 2010, Science 329:1616-1620](https://doi.org/10.1126/science.1179047) | Europe PMC abstract |
| three molecules interacting set where the digits form | [Raspopovic et al. 2014, Science 345:566-570](https://doi.org/10.1126/science.1252960) | Europe PMC abstract |
| the dose of Hox genes sets how far apart the digits are | [Sheth et al. 2012, Science 338:1476-1480](https://doi.org/10.1126/science.1226804) | Europe PMC abstract |
| mixed cells sort into tissues by how strongly they stick, with nothing telling them where to go | [Steinberg 1963, Science 141:401-408](https://doi.org/10.1126/science.141.3579.401) | Crossref record |
| drops placed one at a time where the others repel them least arrange themselves as plants do, converging on the golden mean | [Douady & Couder 1992, Phys Rev Lett 68:2098-2101](https://doi.org/10.1103/PhysRevLett.68.2098) | OpenAlex abstract |
| which spiral appears depends on one number: how fast new elements appear | [Douady & Couder 1992, Phys Rev Lett 68:2098-2101](https://doi.org/10.1103/PhysRevLett.68.2098) | OpenAlex abstract |
| the full account of the iterative model | [Douady & Couder 1996, J Theor Biol 178:255-273](https://doi.org/10.1006/jtbi.1996.0024) | Crossref record |
| leaves arise at a fixed divergence angle, typically the golden angle | [Okabe 2015, Sci Rep 5:15358](https://doi.org/10.1038/srep15358) | Europe PMC abstract |
| in a real shoot, auxin gathers only at a least distance from existing leaves, and that is where the next one forms | [Reinhardt et al. 2003, Nature 426:255-260](https://doi.org/10.1038/nature02081) | Europe PMC abstract |
| an expanding tip and a spacing rule are enough | [Mitchison 1977, Science 196:270-275](https://doi.org/10.1126/science.196.4287.270) | Europe PMC abstract |
| counted by the public | [Swinton et al. 2016, R Soc Open Sci 3:160091](https://doi.org/10.1098/rsos.160091) | Europe PMC abstract |
| and the rest were not: it cuts both ways | [Swinton et al. 2016, R Soc Open Sci 3:160091](https://doi.org/10.1098/rsos.160091) | Europe PMC abstract |
| reported systematically for the first time | [Swinton et al. 2016, R Soc Open Sci 3:160091](https://doi.org/10.1098/rsos.160091) | Europe PMC abstract |
| designs made in a computer, then built from frog cells | [Kriegman et al. 2020, PNAS 117:1853-1859](https://doi.org/10.1073/pnas.1910837117) | Europe PMC abstract |
| frog cells self-organise into moving bodies with no scaffold, and those bodies heal | [Blackiston et al. 2021, Sci Robot 6:eabf1571](https://doi.org/10.1126/scirobotics.abf1571) | Europe PMC abstract |
| by gathering loose cells into new bodies | [Kriegman et al. 2021, PNAS 118:e2112672118](https://doi.org/10.1073/pnas.2112672118) | Europe PMC abstract |
| the principle the folding problem starts from | [Anfinsen 1973, Science 181:223-230](https://doi.org/10.1126/science.181.4096.223) | Crossref record |
| so a protein must be led to its fold by a sequence of events | [Levinthal 1968, J Chim Phys 65:44-45](https://doi.org/10.1051/jcp/1968650044) | OpenAlex abstract |
| a random search takes an enormously long time; a bias of a few kT against wrong local shapes makes it short | [Zwanzig, Szabo & Bagchi 1992, PNAS 89:20-22](https://doi.org/10.1073/pnas.89.1.20) | Europe PMC abstract |
| the statistical mechanics of a rugged landscape | [Bryngelson & Wolynes 1987, PNAS 84:7524-7528](https://doi.org/10.1073/pnas.84.21.7524) | Europe PMC abstract |
| a rugged, funnel-like landscape biased toward the native structure | [Onuchic, Luthey-Schulten & Wolynes 1997, Annu Rev Phys Chem 48:545-600](https://doi.org/10.1146/annurev.physchem.48.1.545) | Europe PMC abstract |
| what is the code, how is it so fast, can a computer predict it | [Dill & MacCallum 2012, Science 338:1042-1046](https://doi.org/10.1126/science.1219021) | Europe PMC abstract |
| in atom-level simulation, from 100 microseconds to a millisecond each | [Lindorff-Larsen et al. 2011, Science 334:517-520](https://doi.org/10.1126/science.1208351) | Europe PMC abstract |
| the first method to predict protein structures regularly at atomic accuracy | [Jumper et al. 2021, Nature 596:583-589](https://doi.org/10.1038/s41586-021-03819-2) | Europe PMC abstract |
| proteins with nucleic acids, small molecules, ions and modified residues | [Abramson et al. 2024, Nature 630:493-500](https://doi.org/10.1038/s41586-024-07487-w) | Europe PMC abstract |
| two kinds of bead on a lattice: the model the chain mode is built on | [Lau & Dill 1989, Macromolecules 22:3986-3997](https://doi.org/10.1021/ma00200a030) | Crossref record |
| the hydropathy scale the chain mode reads a sequence with | [Kyte & Doolittle 1982, J Mol Biol 157:105-132](https://doi.org/10.1016/0022-2836(82)90515-0) | Crossref record |
| the family of codes the 127-channel field belongs to | [Gold 1967, IEEE Trans Inf Theory 13:619-621](https://doi.org/10.1109/TIT.1967.1054048) | Crossref record |
| the distance transform the heal distance is measured with | [Felzenszwalb & Huttenlocher 2012, Theory of Computing 8:415-428](https://doi.org/10.4086/toc.2012.v008a019) | OpenAlex abstract |
| trained on a target picture, which this tank is not: here nothing is trained and no target is kept | [Mordvintsev et al. 2020, Distill 5:e23](https://doi.org/10.23915/distill.00023) | Crossref record |
| Levinthal's 1969 talk "How to fold graciously" is cited everywhere and indexed nowhere: no paper in Europe PMC has that title. His 1968 paper, above, is the record. | Europe PMC title search | Europe PMC search |

## Credits

- Powered by the Konomi architecture, created by Thomas Frumkin.
- DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.
- Built by Kar. MIT licence, holder Simon Gant. Supplied by AI Native Solutions.
