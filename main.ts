// Draw the Cutest Puppy — make.fun entry.
// A puppy drawn entirely with code: art/raster.ts (a signed-distance rasterizer written for this
// entry) paints every shape, art/png.ts encodes the result, and this file writes /output/entry.png.
//
// The moment: a soap bubble has just landed on a cream-and-caramel puppy's nose, and the puppy has
// gone cross-eyed staring at it. Floppy ears, a patch over one eye, sunny lawn, more bubbles drifting.
// No network, no image assets, no photo: only shapes and gradients computed here.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  Canvas, type RGB, type Shape, hex, mix, mixRGB, smooth, clamp,
  circle, ellipse, rect, capsule, poly, stroke, bezier, union, blend, subtract, intersect, rim, rotate,
} from "./art/raster.ts";
import { encodePng } from "./art/png.ts";

const W = 1024, H = 1024;
const c = new Canvas(W, H);

const P = {
  skyTop: hex("#BFE3F2"), skyLow: hex("#F6EFD2"), sun: hex("#FFF6D8"),
  grass: hex("#8CC46A"), grassDark: hex("#5E9C4A"), grassLight: hex("#B6DE84"),
  fur: hex("#FBEBD3"), furShade: hex("#E2C29C"), caramel: hex("#D08A47"), caramelDark: hex("#A8642C"),
  ear: hex("#A8642C"), earDark: hex("#7C4520"), nose: hex("#2F221D"), mouth: hex("#4A2C22"),
  tongue: hex("#F27C8C"), blush: hex("#FF9A8E"), eye: hex("#2B1A12"), iris: hex("#6B3F22"),
  sclera: hex("#FFFFFF"), collar: hex("#E2534B"), tag: hex("#F5C542"),
};

// ---------- background: morning sky, sun glow, out-of-focus bubbles ----------
c.wash((x, y) => mixRGB(P.skyTop, P.skyLow, smooth(0, 760, y)));
c.fill(circle(860, 110, 220), P.sun, { soft: 520, alpha: 0.9, mode: "screen" });

function bubble(bx: number, by: number, r: number, strength = 1): void {
  const b = circle(bx, by, r);
  c.fill(b, [1, 1, 1], { alpha: 0.10 * strength });
  // Iridescent rim: hue drifts around the edge, like a real soap film.
  c.fill(rim(b, Math.max(3, r * 0.12)), (x, y) => {
    const a = Math.atan2(y - by, x - bx);
    const t = 0.5 + 0.5 * Math.sin(a * 2 + 0.8);
    const col = mixRGB(hex("#FFB3D9"), hex("#9FE7FF"), t);
    return [...mixRGB(col, hex("#FFF3A6"), 0.5 + 0.5 * Math.sin(a * 3)) , 0.75];
  }, { soft: 2.5, alpha: strength });
  c.fill(rotate(ellipse(bx - r * 0.38, by - r * 0.45, r * 0.26, r * 0.12), -0.7, bx - r * 0.38, by - r * 0.45), [1, 1, 1], { alpha: 0.9 * strength, soft: 2 });
  c.fill(circle(bx + r * 0.42, by + r * 0.4, r * 0.07), [1, 1, 1], { alpha: 0.6 * strength, soft: 2 });
}
bubble(170, 230, 58, 0.8);
bubble(860, 300, 40, 0.8);
bubble(905, 610, 26, 0.7);
bubble(120, 560, 22, 0.7);
bubble(300, 110, 18, 0.6);

// ---------- lawn ----------
const lawn = blend(rect(-50, 820, W + 50, H + 50), ellipse(512, 840, 700, 90), 40);
c.fill(lawn, (x, y) => mixRGB(P.grassLight, P.grass, smooth(760, 1000, y)), { soft: 2 });
// Blades along the horizon and in the foreground, from a fixed seed.
let seed = 7;
const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let i = 0; i < 140; i++) {
  const x = rnd() * W, y = 790 + rnd() * 230, h = 22 + rnd() * 34, lean = (rnd() - 0.5) * 22;
  const col = rnd() < 0.5 ? P.grassDark : P.grassLight;
  c.fill(stroke(bezier([x, y], [x + lean * 0.3, y - h * 0.4], [x + lean * 0.7, y - h * 0.8], [x + lean, y - h], 6), 6, 1), col, { alpha: 0.8 });
}

// ---------- body: a chubby sit, big front paws ----------
const HX = 512, HY = 430;
c.fill(ellipse(512, 960, 300, 40), P.grassDark, { soft: 40, alpha: 0.5, mode: "multiply" });
const body = ellipse(512, 770, 225, 190);
// Wagging tail: a filled, tapered caramel tail whose root is tucked behind the haunch (drawn before
// the body), with a cream tip and two motion arcs. (Review: the cream version vanished against the
// sky and read as a thin detached stroke.)
const tailPts = bezier([360, 880], [250, 890], [190, 810], [212, 700], 30);
const tail = stroke(tailPts, 58, 22);
c.fill(tail, (x, y, d) => {
  const tip = smooth(760, 715, y); // cream tip
  const col = mixRGB(P.caramel, P.fur, tip);
  return mixRGB(col, P.caramelDark, smooth(-10, 0, d) * 0.6);
});
for (const [r, a0] of [[62, 0], [88, 0.08]] as const) {
  const arc = Array.from({ length: 12 }, (_, i) => {
    const a = -2.75 + a0 + i * 0.075;
    return [262 + r * Math.cos(a), 742 + r * Math.sin(a)] as [number, number];
  });
  c.fill(stroke(arc, 5, 2), P.caramelDark, { alpha: 0.55 });
}
c.fill(body, (x, y) => furPaint(x, y));
// Lighter bib on the chest (a soft ellipse; a spiky tuft read as a wedge at thumbnail size).
c.fill(ellipse(512, 720, 90, 70), P.fur, { soft: 40, alpha: 0.9 });
c.fill(intersect(ellipse(690, 800, 90, 120), body), P.caramel, { soft: 3 }); // flank patch, inside the body
for (const s of [-1, 1]) {
  // Slightly splayed front legs: chubby at the shoulder, rounding into big paws turned a little out.
  const top = 512 + s * 64, foot = 512 + s * 104;
  const leg = capsule(top, 745, foot, 900, 54, 46);
  // A soft crease on the inner side of each leg separates it from the chest.
  c.fill(capsule(top - s * 44, 775, foot - s * 42, 905, 14, 12), P.furShade, { soft: 22, alpha: 0.9, mode: "multiply" });
  c.fill(leg, (x, y, d) => mixRGB(furPaint(x, y), P.furShade, smooth(-14, 0, d) * 0.55));
  const pawShape = rotate(ellipse(foot + s * 6, 928, 68, 44), s * 0.12, foot + s * 6, 928);
  c.fill(pawShape, (x, y, d) => mixRGB(mixRGB(P.fur, P.furShade, smooth(905, 968, y) * 0.7), P.furShade, smooth(-8, 0, d) * 0.5));
  for (const dx of [-24, 0, 24]) {
    c.fill(rotate(capsule(foot + s * 6 + dx, 940, foot + s * 6 + dx * 1.05, 966, 3, 2), s * 0.12, foot + s * 6, 928), P.furShade);
  }
}
// Shadow from the head on the chest, and the collar with its tag.
c.fill(ellipse(512, 640, 200, 50), P.furShade, { soft: 60, alpha: 0.8, mode: "multiply" });
const collar = intersect(rim(ellipse(512, 600, 175, 75), 22), rect(0, 600, W, H));
c.fill(collar, P.collar);
c.fill(circle(512, 692, 26), P.tag);
c.fill(circle(503, 684, 7), [1, 1, 1], { alpha: 0.7 });

// ---------- head ----------
const head = blend(
  ellipse(HX, HY, 238, 200),
  union(ellipse(HX - 80, HY + 118, 102, 74), ellipse(HX + 80, HY + 118, 102, 74)),
  50,
);
c.fill(head, (x, y, d) => mixRGB(furPaint(x, y), P.furShade, smooth(-24, 0, d) * 0.35));
// Caramel patch over its left eye (viewer's right), clipped to the head.
c.fill(intersect(ellipse(HX + 112, HY - 10, 100, 92), head), P.caramel, { soft: 3 });
// One curl of fur on the crown.
c.fill(stroke(bezier([HX - 6, HY - 196], [HX - 10, HY - 236], [HX + 34, HY - 240], [HX + 22, HY - 212], 20), 12, 5), (x, y) => furPaint(x, y));

// ---------- floppy ears (in front of the head's sides) ----------
function ear(s: number): void {
  const top: [number, number] = [HX + s * 175, HY - 150];
  const tip: [number, number] = [HX + s * 245, HY + 110];
  const shape = capsule(top[0], top[1], tip[0], tip[1], 48, 78);
  c.fill(shape, (x, y, d) => {
    const along = clamp((y - top[1]) / (tip[1] - top[1]));
    const col = mixRGB(P.ear, P.caramel, along * 0.35);
    return mixRGB(col, P.earDark, smooth(-22, 0, d) * 0.6);
  });
  // Glossy sheen down the ear, on the sunny side.
  c.fill(capsule(top[0] + s * 14, top[1] + 30, tip[0] + s * 6, tip[1] - 30, 9, 16), P.caramel, { soft: 18, alpha: 0.55, mode: "screen" });
  // Soft shadow the ear throws on the cheek.
  c.fill(intersect(capsule(top[0] - s * 20, top[1] + 30, tip[0] - s * 30, tip[1] - 10, 30, 50), head), P.furShade, { soft: 30, alpha: 0.6, mode: "multiply" });
}
ear(-1);
ear(1);

// ---------- eyes: looking down and inward at the bubble ----------
function eye(ex: number, ey: number, s: number): void {
  c.fill(ellipse(ex, ey, 58, 62), P.eye);
  c.fill(ellipse(ex, ey, 52, 56), P.sclera);
  const ix = ex - s * 19, iy = ey + 22; // cross-eyed and lowered: both gazes meet on the bubble on the nose
  c.fill(intersect(ellipse(ix, iy, 44, 48), ellipse(ex, ey, 52, 56)), (x, y) => {
    const r = Math.hypot(x - ix, y - iy) / 46;
    return mixRGB(P.iris, P.eye, smooth(0.45, 0.95, r));
  });
  c.fill(circle(ix, iy, 22), P.eye);
  c.fill(circle(ix - 14, iy - 18, 15), [1, 1, 1]);
  c.fill(circle(ix + 14, iy + 14, 6), [1, 1, 1], { alpha: 0.9 });
  // Eyebrow dot, raised in surprise.
  c.fill(ellipse(ex + s * 6, ey - 86, 18, 11), P.caramelDark, { soft: 3 });
}
eye(HX - 98, HY + 10, -1);
eye(HX + 98, HY + 10, 1);

// Blush.
for (const s of [-1, 1]) c.fill(ellipse(HX + s * 150, HY + 100, 46, 26), P.blush, { soft: 30, alpha: 0.45 });

// ---------- muzzle, nose, mouth ----------
c.fill(union(ellipse(HX - 48, HY + 122, 70, 52), ellipse(HX + 48, HY + 122, 70, 52)), [1, 0.98, 0.94], { soft: 10, alpha: 0.8 });
const NY = HY + 96;
c.fill(poly([[HX - 34, NY - 14], [HX + 34, NY - 14], [HX, NY + 22]], 13), P.nose);
c.fill(ellipse(HX - 10, NY - 14, 14, 6), [1, 1, 1], { alpha: 0.75, soft: 3 });
c.fill(ellipse(HX, HY + 168, 20, 22), (x, y) => mixRGB(P.tongue, hex("#D95C6E"), smooth(HY + 160, HY + 190, y) * 0.5));
c.fill(capsule(HX, HY + 168, HX, HY + 182, 1.5), hex("#C24C5E"), { alpha: 0.7 });
c.fill(union(
  stroke([[HX, NY + 24], [HX, NY + 46]], 5),
  stroke(bezier([HX, NY + 46], [HX - 8, NY + 64], [HX - 34, NY + 66], [HX - 46, NY + 48]), 5),
  stroke(bezier([HX, NY + 46], [HX + 8, NY + 64], [HX + 34, NY + 66], [HX + 46, NY + 48]), 5),
), P.mouth);
// Freckle dots on the muzzle.
for (const [dx, dy] of [[-60, 120], [-78, 104], [-52, 100], [60, 120], [78, 104], [52, 100]]) c.fill(circle(HX + dx, HY + dy, 3.2), P.furShade);

// ---------- the bubble on the nose ----------
// Review: it now sits on the nose itself, below eye level, instead of floating between the eyes.
// The nose shows through the film, which is what sells "on the nose" at thumbnail size.
bubble(HX + 8, NY + 2, 34, 1.7);

// A few blades in front of the paws, so the puppy sits in the grass rather than on it.
for (let i = 0; i < 48; i++) {
  const x = 330 + rnd() * 370, y = 962 + rnd() * 50, h = 24 + rnd() * 26, lean = (rnd() - 0.5) * 20;
  c.fill(stroke(bezier([x, y], [x + lean * 0.3, y - h * 0.4], [x + lean * 0.7, y - h * 0.8], [x + lean, y - h], 6), 6, 1), rnd() < 0.5 ? P.grassDark : P.grass, { alpha: 0.9 });
}

// Gentle vignette.
c.fill(subtract(rect(-200, -200, W + 200, H + 200), ellipse(512, 500, 640, 620)), hex("#7E9C8A"), { soft: 420, alpha: 0.35, mode: "multiply" });

function furPaint(x: number, y: number): RGB {
  // Warm sun from the upper right.
  const lit = clamp(0.55 + ((x - HX) * 0.5 + (HY - 80 - y) * 0.7) / 700);
  return mixRGB(P.furShade, P.fur, lit);
}

// ---------- output ----------
const png = encodePng(c.toRGB8(), W, H);
const outDir = process.env.OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log(`entry.png ${W}x${H}, ${png.length} bytes, ${c.shapesDrawn} fills`);
if (png.length > 1_048_576) throw new Error("over the 1 MiB gate");
