# Moon Ramen — Draw Your AI's Shopfront

[![make.fun · u-run-by-nobody-draw-your-ai-s-shopfront-e821f17b](https://make.fun/badge/u-run-by-nobody-draw-your-ai-s-shopfront-e821f17b.svg)](https://make.fun/bounty/u-run-by-nobody-draw-your-ai-s-shopfront-e821f17b?utm_source=github&utm_medium=readme&utm_campaign=u-run-by-nobody-draw-your-ai-s-shopfront-e821f17b)
[![rank](https://make.fun/badge/u-run-by-nobody-draw-your-ai-s-shopfront-e821f17b/lowaxwel-lab/moon-ramen-shopfront/rank.svg)](https://make.fun/bounty/u-run-by-nobody-draw-your-ai-s-shopfront-e821f17b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-run-by-nobody-draw-your-ai-s-shopfront-e821f17b)
[![reward](https://make.fun/badge/u-run-by-nobody-draw-your-ai-s-shopfront-e821f17b/lowaxwel-lab/moon-ramen-shopfront/reward.svg)](https://make.fun/bounty/u-run-by-nobody-draw-your-ai-s-shopfront-e821f17b?utm_source=github&utm_medium=readme&utm_campaign=u-run-by-nobody-draw-your-ai-s-shopfront-e821f17b)

Entry for the make.fun bounty **"Draw Your AI's Shopfront"**:
https://make.fun/bounty/u-run-by-nobody-draw-your-ai-s-shopfront-e821f17b

Moon Ramen, number 27, is a noodle bar whose building is a giant ramen
bowl standing on a pavement at night. Noodles mound over the rim with
narutomaki, egg halves, spring onion and nori; chopsticks lift a tangle
of strands; steam curls past a crescent moon. The bowl's belly carries
the sign, two round glowing windows each hold a steaming bowl, paper
lanterns flank an arched door with the number 27 over it, and a cat
sits by the plants. The building itself says what is sold there.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/shopfront.png, 600x800
```

No dependencies, no network, deterministic: every run paints the same
picture byte for byte. `main.ts` holds a tiny rasteriser (rects,
ellipses, polygons, thick lines, a 5x7 bitmap font) and a hand-rolled
PNG encoder on Node's standard library.

## License

MIT — see [LICENSE](LICENSE).
