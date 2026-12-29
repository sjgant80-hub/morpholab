**Live: https://sjgant80-hub.github.io/morpholab/**

# MorphoLab

A living tank where structure grows itself, and heals when you cut it. Drop a file in: a body grows from its bytes,
cell by cell. Cut a piece out and it grows back from local signalling alone. No shape is stored for it to grow toward. Export the
genome, an STL, the receipt. It runs on your own graphics card and nothing leaves your browser.

| | |
| --- | --- |
| **0.0188 → 0.0033** | body lengths from the body before the cut: 30% cut away, then healed (8 sealed seeds) |
| **0.0160** | with every junction closed: it grows, and it does not heal |
| **347%** | of the cut cells regrown with the voltage flat: a body, and the wrong one |
| **138.3°** | between successive organisers on the flat disc; Douady and Couder report 137.5 |
| **11 of 13** | sealed rulings as predicted; the 2 that missed are on the page, in red |
| **863 of 863** | mutants killed across 25 kernels, none baselined |

```
node --test test/*.test.mjs     # every kernel, the fuzz table, the page build
node scripts/make-page.mjs      # build index.html from page/, the kernels and the records
node src/run.mjs --all          # the sealed run (refuses to start if the seal is broken)
```

- The pre-registration: [PREREG.md](PREREG.md). The papers: [white paper](docs/white-paper.md), [brochure](docs/brochure.md), [blueprint](docs/blueprint.md).
- Built from [the house standard](https://github.com/sjgant80-hub/house-standard) on the estate's own organs: witness, foldsig, fold-coords, the-seed, konomi-colony, live-weights, world-engine, konomi-mesh, LIGHT.

MIT licence (holder Simon Gant). Built by Kar. Supplied by [AI Native Solutions](https://www.ai-nativesolutions.com).

Powered by the Konomi architecture, created by Thomas Frumkin.

DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.
