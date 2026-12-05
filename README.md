# mkfn-cute_puppy

[![bounty](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)
[![rank](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/aditisstillalive/mkfn-cute_puppy/rank.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)
[![reward](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/aditisstillalive/mkfn-cute_puppy/reward.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)

Entry for the make.fun bounty **Draw the Cutest Puppy**: one puppy, drawn entirely with code.

A soap bubble has just landed on a floppy-eared puppy's nose, and the puppy has gone cross-eyed watching it. Sunny lawn, a red collar with a gold tag, more bubbles drifting by.

- `main.ts` composes the picture and writes `/output/entry.png` (1024×1024 PNG, under 1 MiB).
- `art/raster.ts` is a small signed-distance-field rasterizer (anti-aliased shapes, smooth unions, feathered glows) written for these entries.
- `art/png.ts` encodes the PNG with `node:zlib`. No other dependencies, no network, no image assets.

```sh
node main.ts                     # writes /output/entry.png
OUTPUT_DIR=./out node main.ts    # writes ./out/entry.png for a local look
```

License: MIT.
