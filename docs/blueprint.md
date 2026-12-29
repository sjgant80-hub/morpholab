# MorphoLab: the blueprint

**How it is built, organ by organ, and how to check every part of it yourself.**

MorphoLab · round 1 · sealed 2026-12-28, digest `7ae04e1b40d1c002` · live at https://sjgant80-hub.github.io/morpholab/ · code at https://github.com/sjgant80-hub/morpholab

## One file

- The page is a single `index.html`. Every kernel is inlined in it byte for byte, each in its own scope: the code the mutation gate mutates is the code your browser runs.
- The ticking is done beside the page, by a worker made of that same kernel text (`page/sim.js`). It holds the body and sends it back whole after its ticks; the page draws, measures and exports its own copy, so the picture never waits for a tick. The heal distance is measured by a second worker. Where a worker cannot be made the page ticks the body itself, a piece at a time between frames: the walk holds both paths to the kernel, site for site.
- A service worker caches the page and its typefaces on the first visit. After that it runs with no network.
- The page asks the network for nothing. There is no server.

## The estate organs it stands on

| Organ | What it does here | Pinned at |
| --- | --- | --- |
| fold-coords | the one metric that says whether two bodies are the same form | `4513b6ddde` |
| foldsig | the genome IS a foldsig: canonical text, content name, a recipe that closes | `e4158d1bb0` |
| mind-law-predicts | the gated law file the constant 0.618 is read from, never retyped | `e2c38a9ed4` |
| konomi-colony | the ruling rules, the dice doors, the card-against-kernel battery, the shader gate method, the frame-rate ladder | `260e7c39f8` |
| konomi-mesh | the device ladder: laptop, phone, tiny CPU node | `f57474e83a` |
| LIGHT (konomi-tongue) | the codec the replay file is written in | `0af3b4a301` |
| live-weights | the Chrome driver and the shader mutant generator | `598fdb2bc0` |
| the-seed | exact whole-number arithmetic: every rung is added up with no rounding | `38ca90e71e` |
| witness | the mutation gate every kernel is held to | `4fdce18942` |
| world-engine | the counter-hash dice: the same throw on every machine | `869d4ef37f` |
| genome-fold | the shape of the pre-registration | its PREREG.md |
| estate-genome | the cell this repository answers the estate with: it judges a receipt by making the run again | v1 |

Each is vendored byte for byte and pinned by SHA-256 in its `SOURCE.json`. `node scripts/vendor.mjs --check` fails if one byte drifts.

## The kernels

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

- `params` holds the model's numbers and the eight arms and no logic; it is pinned by its own test, not gated.
- `blueprint` is the only file that stores a shape: the strong control, which is handed the answer on purpose.

## The tanks

- **Laptop**: 64 sites a side, root lobe of squared radius 36, 7 rungs.
- **Phone**: 48 sites a side, root lobe of squared radius 25, 7 rungs.
- **Tiny CPU node**: 40 sites a side, root lobe of squared radius 16, 7 rungs.
- The page picks one from the device and says which. The field runs on the graphics card when there is one and it gives the kernel's numbers, and on the CPU kernel when not.

## The files a run leaves

- **The genome**: a foldsig, about 460 bytes of canonical text. Dropped on any tank it grows the same body.
- **The STL**: one cube a cell, one millimetre a cell. Closed, and its volume is exactly the cell count.
- **The receipt**: the genome, the arm, every model number, the tank, the adapter, every cut with its tick, every number the readout showed, and the SHA-256 of the body. Its id is the hash of all of it.
- **The replay file**: the receipt in LIGHT. Dropped on a tank, the run is made again and the body's digest is held to the receipt's.

## Check it yourself

```
node --test test/*.test.mjs        # every kernel, the fuzz table, the page build, the sealed run made again
node scripts/seal.mjs --check      # nothing that can change a result has changed since the seal
node scripts/gates.mjs --jobs 4    # the mutation gate, every kernel
node scripts/gpu-parity.mjs        # the graphics card against the kernel, in headless Chrome
node scripts/walk.mjs              # the built page, walked with a real pointer
node src/run.mjs --all             # the sealed run (it refuses to start if the seal is broken)
```

## The flat disc

- Douady and Couder's dish, made of cells: 48 sites across, an organiser every 48 ticks on a circle of radius 6 at the point of least inhibitor, 100 organisers, the last 40 measured.
- The rule holds no angle, no trigonometric function and no golden number. A test reads the file to prove it.

## Credits

- Powered by the Konomi architecture, created by Thomas Frumkin.
- DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.
- Built by Kar. MIT licence, holder Simon Gant. Supplied by AI Native Solutions.
