// Premium FLOW hair (default for FrontOpts.premium.hair). Owner 2026-11-25, after the clump version: "hair is looking
// awful than before", then sent a pencil study of long wavy hair as the target. What that study does, and what this
// draws: one smooth silhouette (the cast's own shapes, never spiky), the hair shaded as a VOLUME (dark at the roots and
// in the under-layer, a soft light band where it turns over the crown), and many fine strand lines that follow the
// flow from the part to the ends; long hair falls in soft S-waves that end in rounded curls. Pure drawing, no state.
import type { Pen } from "./toon";

type P2 = [number, number];
const INK = "#241726";
const hex = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (v: number[]) => "#" + v.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, t: number) => { const A = hex(a), B = hex(b); return toHex(A.map((x, i) => x + (B[i] - x) * t)); };
const mul = (c: string, k: number[]) => toHex(hex(c).map((x, i) => x * k[i]));
const lum = (c: string) => { const [r, g, b] = hex(c); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const bz = (a: P2, c: P2, b: P2, n = 12): P2[] => { const o: P2[] = []; for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; o.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]); } return o; };
const lerp2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export const flowTones = (col: string) => {
  const base = lum(col) < 0.13 ? mix(col, "#5b4a66", 0.18) : col, L = lum(base);
  return {
    base, lit: mix(base, "#ffffff", 0.12), shade: mul(base, [0.62, 0.62, 0.7]), root: mul(base, [0.42, 0.42, 0.5]),
    strand: mix(mul(base, [0.45, 0.45, 0.52]), INK, 0.2), hi: L > 0.45 ? mix(base, "#ffffff", 0.6) : mix(base, "#f2ecff", 0.4),
  };
};

/** clip to a polygon and run fn */
const within = (p: Pen, pts: P2[], fn: () => void) => p.clip(pts, fn);

/** soft volume fill: smooth gradient along the light, darker roots at the part, a darker band along `under` */
const volume = (p: Pen, pts: P2[], T: ReturnType<typeof flowTones>, light: number, part: P2, R: number, under: P2[] | null, u: number) => {
  p.gradFill(pts, T.lit, T.shade, light, 0.25);
  within(p, pts, () => {
    const g = p.g, [px, py] = p.P(part[0], part[1]), gr = g.createRadialGradient(px, py, 0, px, py, R);
    gr.addColorStop(0, T.root); gr.addColorStop(1, T.root + "00");
    g.globalAlpha = 0.55; p.path(pts, true); g.fillStyle = gr; g.fill();
    if (under) { g.globalAlpha = 0.32; p.stroke(under, 10 * u, T.root); g.globalAlpha = 0.25; p.stroke(under, 18 * u, T.root); }
    g.globalAlpha = 1;
  });
};

/** fine strands: polylines drawn thin and dark, every third one light through its middle (the sheen) */
const strands = (p: Pen, lines: P2[][], T: ReturnType<typeof flowTones>, u: number, seed: number, dark = 0.42) => {
  const g = p.g;
  lines.forEach((l, i) => {
    const w = (0.7 + 0.5 * rnd(seed, i)) * u;
    g.globalAlpha = dark * (0.6 + 0.4 * rnd(seed, i + 50)); p.stroke(l, w, T.strand);
    if (i % 3 === 1) { const a = Math.floor(l.length * 0.15), b = Math.floor(l.length * (0.45 + 0.2 * rnd(seed, i + 9))); g.globalAlpha = 0.6; p.stroke(l.slice(a, b), w * 0.9, T.hi); }
  });
  g.globalAlpha = 1;
};

/** the light band where the hair turns over the crown: two soft wide arcs, on the lit side */
const band = (p: Pen, cx: number, cy: number, rx: number, ry: number, light: number, T: ReturnType<typeof flowTones>, u: number) => {
  const lx = Math.cos(light), a0 = Math.PI * (1.12 + 0.12 * Math.max(0, lx)), a1 = Math.PI * (1.88 - 0.12 * Math.max(0, -lx));
  const arc: P2[] = []; for (let i = 0; i <= 20; i++) { const t = a0 + ((a1 - a0) * i) / 20; arc.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]); }
  const g = p.g; g.globalAlpha = 0.16; p.stroke(arc, 14 * u, T.hi); g.globalAlpha = 0.2; p.stroke(arc, 7 * u, T.hi); g.globalAlpha = 1;
};

/** short / fringe hair (all styles' front cap): the cast's smooth outline `pts` with its hairline `edge`, shaded as a
 *  volume with strands from the part to the hairline and over the crown */
export const flowCap = (p: Pen, pts: P2[], edge: P2[], col: string, cx: number, hc: number, a: number, b: number, light: number, thick: number, ow: number, sw: number, seed: number, headPts: P2[]) => {
  const u = (2 * a) / 100, T = flowTones(col), part: P2 = [cx + sw * 0.28 * a, hc - 1.02 * b];
  // cast shadow on the forehead: the fringe edge pushed down, soft
  p.clip(headPts, () => { p.g.globalAlpha = 0.18; p.poly(pts.map(([x, y]) => [x + 1.5 * u, y + 6 * u] as P2), "#3c2a5a", 0); p.g.globalAlpha = 0.1; p.poly(pts.map(([x, y]) => [x + 2 * u, y + 10 * u] as P2), "#3c2a5a", 0); p.g.globalAlpha = 1; });
  volume(p, pts, T, light, part, 0.7 * a, edge, u);
  within(p, pts, () => {
    band(p, cx - 0.04 * a, hc - 0.36 * b, 0.66 * a, 0.42 * b, light, T, u);
    // strands: from points along the part to samples of the outline, bowing outward over the skull
    const lines: P2[][] = [], n = pts.length, N = 46;
    for (let i = 0; i < N; i++) {
      const e = pts[Math.floor((i / N) * n) % n], j = (rnd(seed, i) - 0.5) * 0.12 * a;
      const s: P2 = [part[0] + (e[0] - part[0]) * 0.3 + j, part[1] + 4 * u + Math.abs(e[0] - part[0]) * 0.12]; // the part is a line, not a point
      const m = lerp2(s, e, 0.5), dx = m[0] - cx, dy = m[1] - (hc - 0.1 * b), d = Math.hypot(dx, dy) || 1;
      const c: P2 = [m[0] + (dx / d) * 0.2 * a, m[1] + (dy / d) * 0.16 * b];
      lines.push(bz(s, c, lerp2(e, [cx, hc], 0.02), 14).slice(2));
    }
    strands(p, lines, T, u, seed);
  });
  p.inkRing(pts, ow * 0.85, thick);
};

/** long hair: the wavy mass behind the shoulders, from the crown to a hem of rounded curls (drawn before the torso) */
export const flowLongMass = (p: Pen, col: string, cx: number, hc: number, a: number, b: number, light: number, thick: number, ow: number, swing: number, seed: number) => {
  const u = (2 * a) / 100, T = flowTones(col);
  const side = (s: number) => { // outer edge from the temple to the hem, a soft S wave that grows toward the ends
    const o: P2[] = [];
    for (let i = 0; i <= 24; i++) { const t = i / 24, w = Math.sin(t * Math.PI * 2.3 + 0.6) * 0.1 * a * t;
      o.push([cx + s * (1.02 * a + 0.26 * a * Math.sin(t * Math.PI * 0.9)) + s * w + swing * 40 * u * t * t, hc - 0.25 * b + t * 2.55 * b]); }
    return o;
  };
  const L = side(-1), R = side(1), hemY = hc + 2.3 * b;
  const pts: P2[] = [...L];
  // hem: three rounded curl lobes from left to right
  const lobes = 3, x0 = L[L.length - 1][0], x1 = R[R.length - 1][0];
  for (let k = 0; k < lobes; k++) {
    const a0: P2 = [x0 + ((x1 - x0) * k) / lobes, hemY + 0.25 * b], a1: P2 = [x0 + ((x1 - x0) * (k + 1)) / lobes, hemY + 0.25 * b];
    pts.push(...bz(a0, [(a0[0] + a1[0]) / 2 + swing * 20 * u, hemY + 0.62 * b + 0.06 * b * Math.sin(k * 2.1 + seed)], a1, 8).slice(1));
  }
  pts.push(...R.slice().reverse().slice(1));
  pts.push(...bz(R[0], [cx, hc - 1.42 * b], L[0], 16).slice(1, -1));
  p.g.lineJoin = "round";
  volume(p, pts, { ...T, lit: T.base, shade: T.root }, Math.cos(light) < 0 ? Math.PI : 0, [cx, hc - 0.9 * b], 1.6 * a, null, u);
  within(p, pts, () => {
    const lines: P2[][] = [];
    for (let k = 0; k <= 30; k++) {
      const f = k / 30, l: P2[] = [];
      for (let i = 0; i <= 24; i++) l.push(lerp2(L[i], R[i], 0.04 + 0.92 * f));
      lines.push(l);
    }
    strands(p, lines, T, u, seed + 3, 0.5);
    const g = p.g; g.globalAlpha = 0.3; p.stroke(bz([x0, hemY + 0.15 * b], [cx, hemY + 0.5 * b], [x1, hemY + 0.15 * b], 12), 22 * u, T.root); g.globalAlpha = 1; // dark ends
  });
  p.inkRing(pts, ow * 0.85, thick);
};

/** one face-framing lock over the shoulder: an S-wave ribbon from the temple, ending in a soft curl (s = side) */
export const flowLock = (p: Pen, col: string, cx: number, hc: number, a: number, b: number, s: number, len: number, light: number, thick: number, ow: number, swing: number, seed: number, wide = 0.4) => {
  const u = (2 * a) / 100, T = flowTones(col), n = 26, spine: P2[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n;
    spine.push([cx + s * (0.82 * a + 0.22 * a * Math.sin(t * Math.PI * 0.8) + 0.08 * a * Math.sin(t * Math.PI * 2.6 + 1) * t) + swing * 34 * u * t * t, hc - 0.55 * b + t * len * b]); }
  const L: P2[] = [], R: P2[] = [];
  spine.forEach((q, i) => {
    const t = i / n, A = spine[Math.max(0, i - 1)], B = spine[Math.min(n, i + 1)], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1;
    const w = wide * a * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, 0.25 + t))) * (t > 0.85 ? Math.sqrt(Math.max(0, (1 - t) / 0.15)) * 0.7 + 0.3 : 1);
    L.push([q[0] - (dy / l) * w / 2, q[1] + (dx / l) * w / 2]); R.push([q[0] + (dy / l) * w / 2, q[1] - (dx / l) * w / 2]);
  });
  const end = spine[n], tip: P2 = [end[0] + s * 0.1 * a, end[1] + 0.06 * b]; // the end turns outward: a soft curl
  const pts: P2[] = [...L, ...bz(L[n], [tip[0], tip[1] + 0.08 * b], R[n], 8).slice(1, -1), ...R.reverse()];
  p.gradFill(pts, T.lit, T.shade, Math.cos(light) < 0 ? Math.PI : 0, 0.3);
  within(p, pts, () => {
    const lines: P2[][] = [];
    for (let k = 0; k <= 9; k++) { const f = k / 9, l: P2[] = []; for (let i = 0; i <= n; i++) l.push(lerp2(L[i], pts[pts.length - 1 - i], 0.08 + 0.84 * f)); lines.push(l); }
    strands(p, lines, T, u, seed + 7 + (s > 0 ? 1 : 0), 0.5);
    const g = p.g; g.globalAlpha = 0.28; p.stroke(spine.slice(Math.floor(n * 0.8)), wide * a * 0.7, T.root); g.globalAlpha = 1;
  });
  p.inkRing(pts, ow * 0.7, thick);
};

/** bob: the rounded mass behind the head down to the jaw, ends curling under (Lyra) */
export const flowBob = (p: Pen, col: string, cx: number, hc: number, a: number, b: number, light: number, thick: number, ow: number, swing: number, seed: number) => {
  const u = (2 * a) / 100, T = flowTones(col), pts: P2[] = [];
  for (let i = 0; i <= 30; i++) { const t = Math.PI + (Math.PI * i) / 30; pts.push([cx + Math.cos(t) * 1.12 * a, hc - 0.05 * b + Math.sin(t) * 1.1 * b]); }
  const r0: P2 = [cx + 1.12 * a, hc - 0.05 * b], l0: P2 = [cx - 1.12 * a, hc - 0.05 * b], sx = swing * 18 * u;
  pts.push(...bz(r0, [cx + 1.24 * a + sx, hc + 0.5 * b], [cx + 0.92 * a + sx, hc + 0.88 * b], 10).slice(1));
  pts.push(...bz([cx + 0.92 * a + sx, hc + 0.88 * b], [cx + 0.7 * a, hc + 0.78 * b], [cx + 0.6 * a, hc + 0.62 * b], 6).slice(1)); // curls under
  pts.push(...bz([cx - 0.6 * a, hc + 0.62 * b], [cx - 0.7 * a, hc + 0.78 * b], [cx - 0.92 * a + sx, hc + 0.88 * b], 6));
  pts.push(...bz([cx - 0.92 * a + sx, hc + 0.88 * b], [cx - 1.24 * a + sx, hc + 0.5 * b], l0, 10).slice(1, -1));
  volume(p, pts, { ...T, lit: T.base, shade: T.root }, light, [cx, hc - 0.9 * b], 1.2 * a, null, u);
  within(p, pts, () => {
    const lines: P2[][] = [];
    for (let k = 0; k < 28; k++) { const f = k / 27, s = f < 0.5 ? -1 : 1, x = cx + (f - 0.5) * 2.1 * a;
      lines.push(bz([cx + (f - 0.5) * 0.4 * a, hc - 1.05 * b], [x + s * 0.3 * a, hc - 0.3 * b], [x * 0.98 + cx * 0.02 + sx * Math.abs(f - 0.5) * 2, hc + 0.85 * b], 14)); }
    strands(p, lines, T, u, seed + 11, 0.5);
  });
  p.inkRing(pts, ow * 0.85, thick);
};
