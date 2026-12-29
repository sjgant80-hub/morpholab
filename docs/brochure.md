# MorphoLab: the brochure

**Drop a file in. A body grows. Cut it, and it heals. Nothing leaves your browser.**

MorphoLab · round 1 · sealed 2026-12-28, digest `7ae04e1b40d1c002` · live at https://sjgant80-hub.github.io/morpholab/ · code at https://github.com/sjgant80-hub/morpholab

## What it does

- It grows a three-dimensional body from any file, lets you cut it, and measures how it heals. Every run can be exported as a genome, an STL and a receipt, and made again byte for byte on another machine.
- It also grows a protein sequence as a chain on the same ladder and reports its distance from a real structure.

## For a developmental biologist

- A bench for regeneration rules you can break on purpose: close the junctions, flatten the voltage, change the ladder. Each ablation is one menu choice and the readout says what it did, in body lengths.
- The sealed experiment is the template: predictions first, eight arms, eight seeds, every miss printed.
- The rules are taken from the literature cited under the proof: cells joined in networks by gap junctions and a voltage pattern that carries position (Levin 2014), regrown cells taking the positional values that are missing (French, Bryant and Bryant 1976), and a new organiser rising where the others are felt least (Douady and Couder 1992).
- Every number of the model is written into the receipt of each run, with the genome and every cut. A run is cited by its receipt and made again from it.

## For a materials or structures engineer

- Self-repairing lattices as a design space. The body is a voxel structure that rebuilds a missing 30% from local rules; the STL goes to a printer or a solver.
- A genome is a few hundred bytes. A design is shared as a genome and regrown exactly, not as a mesh. To reproduce one: press Genome, send the file, drop it on any tank.
- The STL is in millimetres, one a cell, at every tank. It is the body's skin and it closes: the volume it encloses is exactly the cells' own.
- A receipt holds the genome, the arm, the size of the tank, the model's own numbers (how fast signal and voltage spread and leak, the step between two levels, the floor), every cut and the tick it was made on, the readings at that moment, the adapter, and a digest of the body. The digest is what a replay is held to.

## For a maker

- Drop a song or a photo, grow its body, press STL, print it. The same file always grows the same body.
- One millimetre a cell: at the whole tank a body is about 31 cells long, so about 31 millimetres. Scale it in your slicer.

## For a teacher

- Regeneration, positional information, phyllotaxis and the folding problem in one screen a class can touch. Nothing to install and nothing to sign up for. It runs offline after the first visit.
- A lesson in five moves, forty minutes. One: each pupil types their own name and watches it grow. Two: predict what a cut will do, then drag a cut across it. Three: choose no junctions and cut again; it cannot heal. Four: choose flat voltage; it heals into the wrong body. Five: choose the flat disc and read the angle it settles on.
- What a class takes from it: a body can rebuild itself from local rules with no plan stored; take one rule away and one ability goes; the angle between leaves comes from spacing alone.
- The two numbers to read with a class: cells, which shows it growing back, and the distance from the body before the cut, where 0 is the same body.
- Nothing a pupil drops in leaves their own laptop. There is nothing to consent to and nothing to delete afterwards.

## For whoever signs it off

- No account, no licence server, no seat count, no upload. It is one HTML file under the MIT licence. Your IT team can read it, host it and pin it.
- There are no users and no sessions. Every browser tab is its own tank, and nothing is shared between two of them.
- A new build is a new index.html, published in the public repository. The copy your browser keeps is swapped for it on the next visit; a copy you host yourself stays as it is until you replace it.
- The MIT licence in one line: use it, change it, share it and build on it for any purpose, keeping the licence text with it. The full text is in the repository. There are no terms of service to accept: the page asks a visitor for nothing.
- What comes next is written on this page: the two predictions that missed, each with the fix the next round makes.

## What it replaces

- A cloud account, an upload step, a queue and a GPU bill for work that fits in a browser tab. A simulation seat that only one person can open. A result nobody can re-run.

## Security and data protection

- Your file is read by your browser and never leaves it. The page makes no network request after it has loaded: there is no server to breach, no log, no cookie, no analytics.
- For a data-protection assessment the answer is short: no personal data is collected, stored or sent.
- There is no server side. The page is a file: a web server hands it over and takes no further part, and your own server or a shared drive can hand it over instead.
- A file you drop is held in the memory of that tab while it is open, and is gone when it closes. Nothing is sent, so there is nothing in transit to encrypt; nothing is kept between visits but the page itself, which the browser keeps so that it works offline.

## Deployment

- Open the page, or copy index.html to any web server or shared drive. A service worker keeps it working offline.
- It picks a tank for the device: laptop: 64 sites a side; phone: 48 sites a side; tiny cpu node: 40 sites a side. The field runs on the graphics card when there is one and it matches the kernel, and on the CPU kernel when not. The numbers are the same.
- It needs a current browser that draws with WebGL2. A graphics card that speaks WebGPU makes the field faster and is not needed. It was walked in Chrome 159, on a laptop and at the size of a phone. On that laptop's built-in graphics it draws 59 frames a second or more at every tank size, growing and healing: the ladder is under the proof.

## Support and ownership

- Built by Kar and supplied by AI Native Solutions. The code is yours to keep under the MIT licence: fork it, audit it, change it. Questions go to AI Native Solutions through the site linked in the footer.
- Support and service levels are agreed per deployment, in each deployment's agreement. The software keeps running without us: it is one file, and it is yours.
- The work it credits is used on a stated basis. Gary W. Floyd's papers (Lumiea Systems Research Division — ThunderStruck Service LLC) are published as Open Defensive Prior Art under Creative Commons. The Konomi architecture is used with Thomas Frumkin's permission.

## Risks, answered straight

- It is a lattice model, and it says so. It reproduces in kind what the cited papers report; it does not simulate an organism.
- The chain mode is not a structure predictor. Its mean error against twelve real structures is on this page.
- Every prediction that missed is listed below with its cause.

## The case for the board

- A regeneration bench, a generative-design tool and a teaching instrument that cost nothing to run, hold no data, and prove their own numbers. The proof is public: a sealed pre-registration, a mutation gate, and a receipt on every run.

## The proof, in one table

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

## Start in five steps

- **Load.** Drag any file onto the tank, or type a word. Any file works, up to 256 MB: the tank reads its bytes, not its format.
- **Grow.** The body forms rung by rung: each rung is one more generation of organisers, the bright cells that each lead a lobe. The readout counts cells, rungs and signal.
- **Cut.** Drag a line across it, or paint a hole.
- **Heal.** Watch it grow back. The readout says how close it came, in body lengths: 0 is exactly the body it was.
- **Export.** Press Genome, STL or Receipt and the file downloads. The STL is one millimetre a cell, ready for a slicer.

## Credits

- Powered by the Konomi architecture, created by Thomas Frumkin.
- DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.
- Built by Kar. MIT licence, holder Simon Gant. Supplied by AI Native Solutions: https://www.ai-nativesolutions.com
