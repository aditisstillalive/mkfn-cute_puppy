# Strategy

## What makes it read as cute at a glance

The judge picks the cuter of two images at first glance, so the picture is built around one face and one moment:

- **Baby proportions.** The head is nearly as wide as the body, the eyes are large and set low, and the muzzle is short and round. Big paws, a chubby sit and long floppy ears finish the puppy look.
- **Eyes that carry the face.** Dark brown irises with a white rim, one large and one small catch-light, and a raised eyebrow dot. They stay readable at thumbnail size.
- **One clear moment.** A soap bubble has landed on the puppy's nose, and it has gone cross-eyed looking down at it. Pink tongue out, blushing cheeks, and a tail mid-wag with two motion arcs.
- **Warm, uncluttered setting.** Morning sky with a sun glow, a soft lawn, and a few drifting bubbles that echo the one on the nose. A red collar and gold tag add a spot of colour near the face. Nothing else competes with the puppy.

## How it is drawn

All in code, with no assets, no network and no dependencies beyond Node:

- `art/raster.ts` is a small signed-distance-field rasterizer written for this entry. Every shape (circle, ellipse, tapered capsule, polygon, Bézier stroke) is a distance function. It supports smooth unions, clipping, rotation, anti-aliased edges and feathered glows and shadows, and dithers the output so gradients don't band.
- `art/png.ts` encodes the PNG with adaptive row filters and `node:zlib`.
- `main.ts` composes the scene back to front: sky, bubbles, lawn, tail, body, legs and paws, collar, head, ears, eyes, muzzle, then the bubble on the nose and the grass in front. It writes `/output/entry.png` at 1024×1024 and about 450 KB, and refuses to write anything over the 1 MiB gate.

## How it was checked

After every change I rendered the image and looked at it, both at full size and as a thumbnail, and fixed what read wrong:

- A flank patch spilled outside the body.
- The legs merged into the chest.
- A tuft on the crown looked like a crown.
- The first bubble floated between the eyes instead of sitting on the nose.
- A cream tail vanished against the sky.

An independent reviewer's notes (bubble on the nose tip below eye level, a filled tail attached behind the haunch, splayed front legs, grass in front of the paws) went in the same way: change, re-render, look again.
