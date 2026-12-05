// Tiny signed-distance-field rasterizer: shapes are distance functions, painted with
// analytic anti-aliasing (or wide feathering for glows and shadows) into a float RGB buffer.
// No dependencies beyond Node itself; encodePng() lives in png.ts.

export type RGB = readonly [number, number, number];
export type BBox = readonly [number, number, number, number]; // x0, y0, x1, y1
export interface Shape {
  sdf(x: number, y: number): number;
  bbox: BBox;
}

export const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mixRGB = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const smooth = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
export function hex(s: string): RGB {
  const n = parseInt(s.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// ---------- primitives ----------
export function circle(cx: number, cy: number, r: number): Shape {
  return { sdf: (x, y) => Math.hypot(x - cx, y - cy) - r, bbox: [cx - r, cy - r, cx + r, cy + r] };
}

/** Ellipse, using the gradient-normalised approximation (exact on the boundary, good for AA). */
export function ellipse(cx: number, cy: number, rx: number, ry: number): Shape {
  return {
    sdf: (x, y) => {
      const px = x - cx, py = y - cy;
      const k0 = Math.hypot(px / rx, py / ry);
      const k1 = Math.hypot(px / (rx * rx), py / (ry * ry));
      return k1 === 0 ? -Math.min(rx, ry) : (k0 * (k0 - 1)) / k1;
    },
    bbox: [cx - rx, cy - ry, cx + rx, cy + ry],
  };
}

export function rect(x0: number, y0: number, x1: number, y1: number, r = 0): Shape {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2 - r, hy = (y1 - y0) / 2 - r;
  return {
    sdf: (x, y) => {
      const qx = Math.abs(x - cx) - hx, qy = Math.abs(y - cy) - hy;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
    },
    bbox: [x0, y0, x1, y1],
  };
}

/** Capsule from a to b whose radius tapers from ra to rb. */
export function capsule(ax: number, ay: number, bx: number, by: number, ra: number, rb = ra): Shape {
  const dx = bx - ax, dy = by - ay, dd = dx * dx + dy * dy || 1e-9;
  const r = Math.max(ra, rb);
  return {
    sdf: (x, y) => {
      const px = x - ax, py = y - ay;
      const h = clamp((px * dx + py * dy) / dd);
      return Math.hypot(px - dx * h, py - dy * h) - mix(ra, rb, h);
    },
    bbox: [Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r],
  };
}

/** Polygon (any simple polygon), exact distance; `round` inflates it for soft corners. */
export function poly(pts: ReadonlyArray<readonly [number, number]>, round = 0): Shape {
  const n = pts.length;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return {
    sdf: (x, y) => {
      let d = Infinity, s = 1;
      for (let i = 0, j = n - 1; i < n; j = i, i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[j];
        const ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
        const h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey));
        d = Math.min(d, Math.hypot(wx - ex * h, wy - ey * h));
        const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx;
        if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
      }
      return s * d - round;
    },
    bbox: [x0 - round, y0 - round, x1 + round, y1 + round],
  };
}

/** A stroked polyline: the union of tapered capsules along the points. */
export function stroke(pts: ReadonlyArray<readonly [number, number]>, w0: number, w1 = w0): Shape {
  const segs: Shape[] = [];
  for (let i = 1; i < pts.length; i++) {
    const t0 = (i - 1) / (pts.length - 1), t1 = i / (pts.length - 1);
    segs.push(capsule(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], mix(w0, w1, t0) / 2, mix(w0, w1, t1) / 2));
  }
  return union(...segs);
}

/** Points along a cubic Bezier. */
export function bezier(p0: readonly [number, number], p1: readonly [number, number], p2: readonly [number, number], p3: readonly [number, number], n = 24): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    out.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
  }
  return out;
}

// ---------- combinators ----------
function boxUnion(boxes: BBox[]): BBox {
  return [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))];
}
export function union(...s: Shape[]): Shape {
  return {
    sdf: (x, y) => {
      let d = Infinity;
      for (const sh of s) {
        const b = sh.bbox;
        // Cheap reject: outside a shape's box its distance is at least the box distance.
        const bx = Math.max(b[0] - x, x - b[2], 0), by = Math.max(b[1] - y, y - b[3], 0);
        if (bx + by > 0 && Math.hypot(bx, by) >= d) continue;
        d = Math.min(d, sh.sdf(x, y));
      }
      return d;
    },
    bbox: boxUnion(s.map((x) => x.bbox)),
  };
}
/** Smooth union (polynomial smooth-min) with blend radius k. */
export function blend(a: Shape, b: Shape, k: number): Shape {
  return {
    sdf: (x, y) => {
      const d1 = a.sdf(x, y), d2 = b.sdf(x, y);
      const h = clamp(0.5 + (0.5 * (d2 - d1)) / k);
      return mix(d2, d1, h) - k * h * (1 - h);
    },
    bbox: boxUnion([a.bbox, b.bbox]),
  };
}
export function subtract(a: Shape, b: Shape): Shape {
  return { sdf: (x, y) => Math.max(a.sdf(x, y), -b.sdf(x, y)), bbox: a.bbox };
}
export function intersect(a: Shape, b: Shape): Shape {
  const A = a.bbox, B = b.bbox;
  return { sdf: (x, y) => Math.max(a.sdf(x, y), b.sdf(x, y)), bbox: [Math.max(A[0], B[0]), Math.max(A[1], B[1]), Math.min(A[2], B[2]), Math.min(A[3], B[3])] };
}
/** The band between the shape's edge and `width` pixels inside it. */
export function rim(a: Shape, width: number): Shape {
  return { sdf: (x, y) => { const d = a.sdf(x, y); return Math.max(d, -(d + width)); }, bbox: a.bbox };
}
/** Offset the distance by fn(x, y): bumps and fluff along an edge. `margin` grows the box. */
export function warp(a: Shape, fn: (x: number, y: number) => number, margin: number): Shape {
  const b = a.bbox;
  return { sdf: (x, y) => a.sdf(x, y) + fn(x, y), bbox: [b[0] - margin, b[1] - margin, b[2] + margin, b[3] + margin] };
}
/** Rotate a shape by `ang` radians around (cx, cy). */
export function rotate(a: Shape, ang: number, cx: number, cy: number): Shape {
  const c = Math.cos(ang), s = Math.sin(ang);
  const b = a.bbox;
  const corners = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
  return {
    sdf: (x, y) => a.sdf(cx + (x - cx) * c + (y - cy) * s, cy - (x - cx) * s + (y - cy) * c),
    bbox: [Math.min(...corners.map((p) => p[0])), Math.min(...corners.map((p) => p[1])), Math.max(...corners.map((p) => p[0])), Math.max(...corners.map((p) => p[1]))],
  };
}

// ---------- canvas ----------
/** Paint: a flat colour, or a function of the pixel and its distance returning RGB or RGBA. */
export type Paint = RGB | ((x: number, y: number, d: number) => readonly number[]);
export type Mode = "normal" | "multiply" | "screen";
export interface FillOpts {
  alpha?: number;
  /** Width of the edge ramp in pixels: 1 is a crisp anti-aliased edge, larger is a soft feather. */
  soft?: number;
  mode?: Mode;
}

export class Canvas {
  readonly data: Float32Array;
  readonly w: number;
  readonly h: number;
  shapesDrawn = 0;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Float32Array(w * h * 3);
  }

  fill(shape: Shape, paint: Paint, opts: FillOpts = {}): void {
    const soft = opts.soft ?? 1, alpha = opts.alpha ?? 1, mode = opts.mode ?? "normal";
    const pad = soft;
    const [bx0, by0, bx1, by1] = shape.bbox;
    const x0 = Math.max(0, Math.floor(bx0 - pad)), y0 = Math.max(0, Math.floor(by0 - pad));
    const x1 = Math.min(this.w - 1, Math.ceil(bx1 + pad)), y1 = Math.min(this.h - 1, Math.ceil(by1 + pad));
    const flat = typeof paint === "function" ? null : paint;
    const D = this.data;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const d = shape.sdf(px, py);
        let a = clamp(0.5 - d / soft) * alpha;
        if (a <= 0) continue;
        const col = flat ?? (paint as (x: number, y: number, d: number) => readonly number[])(px, py, d);
        if (col.length > 3) a *= col[3];
        if (a <= 0) continue;
        const i = (y * this.w + x) * 3;
        for (let k = 0; k < 3; k++) {
          const dst = D[i + k], src = col[k];
          const out = mode === "multiply" ? dst * src : mode === "screen" ? 1 - (1 - dst) * (1 - src) : src;
          D[i + k] = dst + (out - dst) * a;
        }
      }
    }
    this.shapesDrawn++;
  }

  /** Fill every pixel from a function (backgrounds). */
  wash(fn: (x: number, y: number) => RGB): void {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = fn(x + 0.5, y + 0.5), i = (y * this.w + x) * 3;
      this.data[i] = c[0]; this.data[i + 1] = c[1]; this.data[i + 2] = c[2];
    }
    this.shapesDrawn++;
  }

  /** 8-bit RGB with ordered dithering, so soft gradients do not band. */
  toRGB8(): Uint8Array {
    const out = new Uint8Array(this.w * this.h * 3);
    const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const t = (bayer[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5;
      const i = (y * this.w + x) * 3;
      for (let k = 0; k < 3; k++) out[i + k] = clamp(Math.round(this.data[i + k] * 255 + t * 0.9), 0, 255);
    }
    return out;
  }
}
