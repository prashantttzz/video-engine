// Premium hair (opt-in: FrontOpts.premium.hair, see toon.ts). Owner 2026-11-25: "make characters better, especially
// hair". Built like painted toon hair (Proko "locks are ribbons with thickness"; Clip Studio "big shapes first, a few
// stray hairs last"): every hairstyle is a stack of tapered ribbon CLUMPS that radiate from the part and drape over the
// skull, in three layers:
//   back  - darker under-layer (behind the head; long hair also behind the torso)
//   cap   - the crown mass that keeps the silhouette solid
//   front - the fringe / side locks, each its own clump with a separation line near the tip
// Shading: one cel split along the key light per clump (lit / shade), a broken highlight band of small strokes on the
// lit side of the crown, a sheen crescent on the lit edge, a hard-edged cast shadow on the forehead, one or two
// flyaway strands. The ink is ONE outer outline round the union (stroke-behind-fill), thin coloured lines inside.
// Secondary motion: `swing` (radians) bends every clump about its root, more at the tip (a damped lag of the head's
// own tilt, computed by the caller with engine/life.ts `lagOf`), so the hair follows the head a few frames late.
// Pure drawing code, no state: the same inputs give the same pixels in every render chunk.
import type { Pen, Outfit, Blob } from "./toon";

type P2 = [number, number];
const INK = "#241726";
const hex = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, t: number) => { const A = hex(a), B = hex(b); return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); };
const mul = (c: string, k: [number, number, number]) => { const A = hex(c); return toHex(A[0] * k[0], A[1] * k[1], A[2] * k[2]); };
const lum = (c: string) => { const [r, g, b] = hex(c); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/** quadratic bezier point / tangent (c is a true control point) */
const bz = (a: P2, c: P2, b: P2, t: number): P2 => { const s = 1 - t; return [s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]; };
const bzd = (a: P2, c: P2, b: P2, t: number): P2 => [2 * (1 - t) * (c[0] - a[0]) + 2 * t * (b[0] - c[0]), 2 * (1 - t) * (c[1] - a[1]) + 2 * t * (b[1] - c[1])];
const rotAbout = (q: P2, ang: number, o: P2): P2 => { const c = Math.cos(ang), s = Math.sin(ang); return [o[0] + (q[0] - o[0]) * c - (q[1] - o[1]) * s, o[1] + (q[0] - o[0]) * s + (q[1] - o[1]) * c]; };

/** a lock: root -> tip along a quadratic spine, widest just after the root, tapering to a soft point */
export const ribbon = (a: P2, c: P2, b: P2, w: number, n = 16, tipK = 1.6): P2[] => {
  const L: P2[] = [], R: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, q = bz(a, c, b, t), d = bzd(a, c, b, t), l = Math.hypot(d[0], d[1]) || 1;
    const hw = 0.5 * w * Math.pow(Math.max(0, 1 - Math.pow(t, tipK)), 0.85) * (0.82 + 0.18 * Math.sin(Math.PI * Math.min(1, t * 1.6)));
    L.push([q[0] - (d[1] / l) * hw, q[1] + (d[0] / l) * hw]); R.push([q[0] + (d[1] / l) * hw, q[1] - (d[0] / l) * hw]);
  }
  return [...L, ...R.reverse().slice(1)];
};

/** clump in head units: x in head half-widths (a), y in head half-heights (b), from the head centre; w in a */
type Clump = { r: P2; c: P2; t: P2; w: number; sway?: number; tip?: number; dark?: number; sep?: boolean };
type Style = {
  /** crown mass: ellipse radii (a, b units), the y (b units) where it ends at the sides, the fringe line's middle y */
  cap: { rx: number; ry: number; side: number; fringe: number; dy?: number } | null;
  back: Clump[]; front: Clump[]; crown: Clump[]; fly: Clump[];
  /** the long mass behind the torso (long hair): hem y (b units), half width (a units) */
  mass?: { hem: number; w: number; tips: number };
  /** highlight band centre radius and height above the head centre (b units) */
  band: { ry: number; y: number; n: number };
};

const mirrorC = (cl: Clump, s: number): Clump => ({ ...cl, r: [cl.r[0] * s, cl.r[1]], c: [cl.c[0] * s, cl.c[1]], t: [cl.t[0] * s, cl.t[1]] });
const both = (cl: Clump): Clump[] => [cl, mirrorC(cl, -1)];

/** the cast's hairstyles. sw = sweep side (+1 right): asymmetric fringes are written for sw = +1 and mirrored */
const STYLES: Record<string, (sw: number, seed: number) => Style> = {
  // Elias: a full bowl with a side-swept fringe of six locks, a cowlick at the crown, volume over the ears
  bowl: (sw) => ({
    cap: { rx: 1.11, ry: 1.15, side: -0.05, fringe: -0.62, dy: -0.04 },
    back: both({ r: [0.82, -0.62], c: [1.16, -0.32], t: [1.04, 0.1], w: 0.34, sway: 0.6 }),
    front: [
      { r: [-0.55, -0.92], c: [-1.02, -0.7], t: [-0.96, -0.06], w: 0.4, sway: 0.5 },
      { r: [-0.32, -1.0], c: [-0.74, -0.8], t: [-0.66, -0.4], w: 0.42 },
      { r: [-0.18, -1.02], c: [-0.32, -0.8], t: [-0.2, -0.52], w: 0.44 },
      { r: [-0.06, -1.02], c: [0.12, -0.86], t: [0.26, -0.55], w: 0.46 },
      { r: [0.06, -1.0], c: [0.5, -0.9], t: [0.64, -0.46], w: 0.44 },
      { r: [0.22, -0.98], c: [0.98, -0.86], t: [1.0, -0.12], w: 0.4, sway: 0.5 },
    ].map((c) => mirrorC(c as Clump, sw)),
    crown: [mirrorC({ r: [0.02, -0.96], c: [0.1, -1.3], t: [0.42, -1.2], w: 0.2, sway: 1.2 }, sw)],
    fly: [mirrorC({ r: [-0.3, -1.05], c: [-0.45, -1.3], t: [-0.66, -1.22], w: 0.05, sway: 1.5 }, sw)],
    band: { ry: 0.62, y: -0.42, n: 5 },
  }),
  // Tomas (and workers): messy spiky clumps out of the crown in several directions, an uneven fringe
  messy: (sw, seed) => {
    const j = (k: number, s = 0.08) => (rnd(seed, k) - 0.5) * 2 * s;
    const spikes: Clump[] = [-158, -128, -100, -74, -46, -20].map((deg, i) => {
      const a = (deg * Math.PI) / 180 + j(i, 0.12), R = 1.26 + j(i + 9, 0.08), r0 = 0.62;
      return { r: [Math.cos(a) * r0 * 0.7, -0.62 + Math.sin(a) * 0.35], c: [Math.cos(a - 0.25 * sw) * 1.12, Math.sin(a - 0.25 * sw) * 1.12 - 0.04], t: [Math.cos(a) * R, Math.sin(a) * R * 0.98 - 0.02], w: 0.44, sway: 0.9 };
    });
    return {
      cap: { rx: 1.1, ry: 1.13, side: -0.1, fringe: -0.6, dy: -0.04 },
      back: both({ r: [0.8, -0.55], c: [1.18, -0.3], t: [1.12, 0.02], w: 0.3, sway: 0.7 }),
      front: [
        { r: [-0.4, -0.95], c: [-0.86, -0.72], t: [-0.84, -0.3], w: 0.36 },
        { r: [-0.2, -1.0], c: [-0.48, -0.78], t: [-0.48 + j(20), -0.5], w: 0.36 },
        { r: [-0.05, -1.0], c: [-0.1, -0.8], t: [0.02 + j(21), -0.56], w: 0.36 },
        { r: [0.05, -1.0], c: [0.32, -0.82], t: [0.4 + j(22), -0.48], w: 0.36 },
        { r: [0.2, -0.98], c: [0.82, -0.8], t: [0.86, -0.28], w: 0.36 },
      ].map((c) => mirrorC(c as Clump, sw)),
      crown: spikes.map((c) => mirrorC(c, sw)),
      fly: [{ r: [0.2 * sw, -1.08], c: [0.3 * sw, -1.38], t: [0.6 * sw, -1.36], w: 0.05, sway: 1.5 }, { r: [-0.7 * sw, -0.82], c: [-1.02 * sw, -0.98], t: [-1.18 * sw, -0.86], w: 0.04, sway: 1.5 }],
      band: { ry: 0.6, y: -0.4, n: 5 },
    };
  },
  // Harrow: grey, combed back, receding at the temples, a swept forelock wave, full sides over the ears
  slick: (sw) => ({
    cap: { rx: 1.08, ry: 1.1, side: -0.2, fringe: -0.7, dy: -0.02 },
    back: both({ r: [0.74, -0.7], c: [1.18, -0.5], t: [1.06, -0.0], w: 0.4, sway: 0.4 }),
    front: [
      ...both({ r: [0.6, -0.8], c: [1.06, -0.64], t: [1.0, -0.12], w: 0.32, sway: 0.4, tip: 2 }),
      mirrorC({ r: [-0.5, -0.92], c: [0.3, -1.12], t: [0.82, -0.62], w: 0.46, sway: 0.5, tip: 2.2 }, sw),
    ],
    crown: [],
    fly: [mirrorC({ r: [0.1, -1.06], c: [0.2, -1.24], t: [0.44, -1.2], w: 0.04, sway: 1.5 }, sw)],
    band: { ry: 0.66, y: -0.5, n: 4 },
  }),
  // Mira: long chestnut hair, curtain bangs parted a little off centre, face-framing locks to the chest, a clumped hem
  long: (sw) => ({
    cap: { rx: 1.1, ry: 1.08, side: 0.05, fringe: -0.66 },
    back: both({ r: [0.7, -0.75], c: [1.28, -0.2], t: [1.2, 0.85], w: 0.46, sway: 1 }),
    front: [
      ...[
        { r: [0.08, -1.0], c: [-0.58, -0.92], t: [-0.86, -0.24], w: 0.52 },
        { r: [0.02, -1.0], c: [-0.26, -0.82], t: [-0.4, -0.5], w: 0.34 },
        { r: [0.16, -1.0], c: [0.72, -0.92], t: [0.88, -0.26], w: 0.5 },
        { r: [0.2, -0.98], c: [0.36, -0.76], t: [0.26, -0.56], w: 0.28 },
      ].map((c) => mirrorC(c as Clump, sw)),
      ...both({ r: [0.86, -0.5], c: [1.1, 0.7], t: [0.94, 2.0], w: 0.34, sway: 1.4, tip: 1.3 }),
      ...both({ r: [0.98, -0.25], c: [1.3, 0.9], t: [1.2, 1.8], w: 0.3, sway: 1.6, tip: 1.3 }),
    ],
    crown: [],
    fly: [mirrorC({ r: [-0.2, -1.07], c: [-0.35, -1.3], t: [-0.6, -1.24], w: 0.04, sway: 1.6 }, sw)],
    mass: { hem: 2.45, w: 1.36, tips: 6 },
    band: { ry: 0.66, y: -0.4, n: 6 },
  }),
  // Lyra: a round bob to the jaw, a soft clumped fringe, side locks curling in at the jaw, one ahoge strand
  bob: (sw) => ({
    cap: { rx: 1.1, ry: 1.12, side: 0.15, fringe: -0.6, dy: -0.03 },
    back: [
      ...both({ r: [0.62, -0.86], c: [1.2, -0.2], t: [0.96, 0.78], w: 0.5, sway: 0.9, tip: 3.2 }),
      ...both({ r: [0.45, -0.7], c: [1.04, 0.35], t: [0.72, 0.84], w: 0.42, sway: 0.8, tip: 3.2 }),
    ],
    front: [
      ...[
        { r: [-0.5, -0.94], c: [-0.82, -0.7], t: [-0.74, -0.38], w: 0.38 },
        { r: [-0.3, -1.0], c: [-0.46, -0.76], t: [-0.38, -0.44], w: 0.4 },
        { r: [-0.08, -1.02], c: [-0.1, -0.78], t: [0.0, -0.46], w: 0.42 },
        { r: [0.1, -1.0], c: [0.3, -0.78], t: [0.38, -0.44], w: 0.4 },
        { r: [0.32, -0.96], c: [0.74, -0.72], t: [0.76, -0.4], w: 0.38 },
      ].map((c) => mirrorC(c as Clump, sw)),
      ...both({ r: [0.78, -0.72], c: [1.18, 0.0], t: [0.8, 0.72], w: 0.44, sway: 0.9, tip: 2.6 }),
    ],
    crown: [],
    fly: [mirrorC({ r: [0.05, -1.04], c: [0.18, -1.42], t: [0.42, -1.26], w: 0.075, sway: 2 }, sw)],
    band: { ry: 0.64, y: -0.36, n: 6 },
  }),
};

export type HairArgs = { p: Pen; o: Outfit; H: Blob; cx: number; hc: number; light: number; thick: number; ow: number; facing: number; swing?: number; headPts: P2[] };

const tones = (col: string) => {
  // near-black hair gets a little lift so the cel split and the highlight band read (reference: dark brown, not void)
  const base = lum(col) < 0.13 ? mix(col, "#5b4a66", 0.2) : col, L = lum(base);
  return {
    lit: mix(base, "#ffffff", 0.1), base, shade: mul(base, [0.6, 0.6, 0.7]), deep: mul(base, [0.42, 0.42, 0.52]),
    line: mix(mul(base, [0.5, 0.5, 0.6]), INK, 0.35),
    hi: L > 0.45 ? mix(base, "#ffffff", 0.62) : mix(base, "#eef0ff", 0.42),
    sheen: mix(base, "#ffffff", L > 0.45 ? 0.35 : 0.22),
  };
};

const styleOf = (o: Outfit, facing: number, seed: number) => (STYLES[o.hairStyle ?? "bowl"] ?? STYLES.bowl)(facing || 1, seed);

/** clump in canvas units, swung about its root */
const place = (cl: Clump, cx: number, hc: number, a: number, b: number, swing: number) => {
  const r: P2 = [cx + cl.r[0] * a, hc + cl.r[1] * b], c0: P2 = [cx + cl.c[0] * a, hc + cl.c[1] * b], t0: P2 = [cx + cl.t[0] * a, hc + cl.t[1] * b];
  const k = swing * (cl.sway ?? 0.35);
  return { r, c: k ? rotAbout(c0, k * 0.45, r) : c0, t: k ? rotAbout(t0, k, r) : t0, w: cl.w * a };
};

/** crisp cel fill along the light: lit side flat, a short soft step, shade side flat */
const cel = (p: Pen, pts: P2[], lit: string, shade: string, light: number, split = 0.52, soft = 0.1) => {
  const g = p.g, dx = Math.cos(light), dy = Math.sin(light);
  let lo = Infinity, hi = -Infinity, cx = 0, cy = 0;
  for (const [x, y] of pts) { const d = x * dx + y * dy; lo = Math.min(lo, d); hi = Math.max(hi, d); cx += x / pts.length; cy += y / pts.length; }
  const dc = cx * dx + cy * dy, [ax, ay] = p.P(cx + dx * (hi - dc), cy + dy * (hi - dc)), [bx, by] = p.P(cx + dx * (lo - dc), cy + dy * (lo - dc));
  const gr = g.createLinearGradient(ax, ay, bx, by);
  gr.addColorStop(0, lit); gr.addColorStop(Math.max(0, split - soft / 2), lit); gr.addColorStop(Math.min(1, split + soft / 2), shade); gr.addColorStop(1, shade);
  p.path(pts, true); g.fillStyle = gr; g.fill();
};

/** lit edge of a lock: the shape minus itself shifted away from the light, clipped to the shape */
const litEdge = (p: Pen, s: P2[], light: number, d: number, col: string, alpha: number, from = 0.3) => {
  const g = p.g, lx = Math.cos(light), ly = Math.sin(light), sh = s.map(([x, y]) => [x - lx * d, y - ly * d] as P2);
  const n = (s.length - 1) / 2, k = Math.floor(n * from), sub = [...s.slice(k, n + 1), ...s.slice(n + 1, 2 * n - k + 1)]; // the lock past its root
  g.save(); p.path(sub, true); g.clip();
  g.beginPath(); for (const r of [s, sh]) r.forEach(([x0, y0], i) => { const [x, y] = p.P(x0, y0); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  g.globalAlpha = alpha; g.fillStyle = col; g.fill("evenodd"); g.restore();
};
/** vertical-ish locks (long hair) shade across their width: light from the side only */
const sideLight = (light: number) => (Math.cos(light) < 0 ? Math.PI : 0);
const lockFacing = (q: { r: P2; c: P2; t: P2 }, cx: number, hc: number, a: number, b: number, light: number) => {
  const m = bz(q.r, q.c, q.t, 0.3); return Math.max(0, Math.min(1, 0.35 + (((m[0] - cx) / a) * Math.cos(light) + ((m[1] - hc) / b) * Math.sin(light)) * 1.1));
};

/** one outer ink line round a group of shapes: thick strokes first (a little heavier on the shadow side), then fills */
const inkUnder = (p: Pen, shapes: P2[][], ow: number, thick: number) => {
  const g = p.g, ox = Math.cos(thick) * ow * 0.18, oy = Math.sin(thick) * ow * 0.18;
  g.lineJoin = "round"; g.strokeStyle = INK;
  for (const s of shapes) {
    g.lineWidth = ow * 0.9; p.path(s, true); g.stroke();
    g.lineWidth = ow * 0.75; p.path(s.map(([x, y]) => [x + ox, y + oy] as P2), true); g.stroke();
  }
};

/** the crown mass: ellipse over the top down to `side`, closed by a soft fringe line (hidden under the front locks) */
const capPts = (st: Style, cx: number, hc: number, a: number, b: number): P2[] => {
  const C = st.cap!, out: P2[] = [], dy = (C.dy ?? -0.02) * b;
  const s0 = Math.asin(Math.max(-1, Math.min(1, (C.side * b - dy) / (C.ry * b))));
  for (let i = 0; i <= 28; i++) { const t = Math.PI - s0 + ((Math.PI + 2 * s0) * i) / 28; out.push([cx + Math.cos(t) * C.rx * a, hc + dy + Math.sin(t) * C.ry * b]); }
  // out runs from the left side over the top to the right side; close along the fringe line
  const R = out[out.length - 1], L = out[0], m: P2 = [cx, hc + C.fringe * b];
  for (let i = 1; i < 12; i++) { const t = i / 12; out.push(bz(R, [cx + 0.6 * a, m[1] + 0.1 * b], m, t)); }
  for (let i = 0; i < 12; i++) { const t = i / 12; out.push(bz(m, [cx - 0.6 * a, m[1] + 0.1 * b], L, t)); }
  return out;
};

/** the long mass behind the shoulders (Mira), drawn before the torso: a bell from the crown to a hem of tapered tips */
export const hairMassPremium = (A: HairArgs) => {
  const { p, o, H, cx, hc, light, thick, ow, facing, swing = 0 } = A;
  if (!o.hair) return;
  const st = styleOf(o, facing, H.seed); if (!st.mass) return;
  const a = H.a, b = H.b, T = tones(o.hair), M = st.mass, shapes: P2[][] = [];
  const body: P2[] = [];
  for (let i = 0; i <= 20; i++) { const t = Math.PI + (Math.PI * i) / 20; body.push([cx + Math.cos(t) * 1.06 * a, hc - 0.1 * b + Math.sin(t) * 1.1 * b]); }
  body.push([cx + 1.2 * a, hc + 0.6 * b], [cx + M.w * a, hc + (M.hem - 0.5) * b], [cx - M.w * a, hc + (M.hem - 0.5) * b], [cx - 1.2 * a, hc + 0.6 * b]);
  shapes.push(body);
  const hemTips: P2[][] = [];
  for (let i = 0; i < M.tips; i++) {
    const k = (i + 0.5) / M.tips, x = -M.w * 0.92 + 2 * M.w * 0.92 * k, len = 0.55 + 0.25 * rnd(H.seed, i + 40);
    const cl = place({ r: [x * 0.86, M.hem - 1.0], c: [x * 1.02, M.hem - 0.45], t: [x * 1.0 + 0.06 * (k - 0.5), M.hem - 0.5 + len], w: (2 * M.w * 0.92) / M.tips * 1.35, sway: 1.5 }, cx, hc, a, b, swing);
    hemTips.push(ribbon(cl.r, cl.c, cl.t, cl.w, 14, 2));
  }
  shapes.push(...hemTips);
  inkUnder(p, shapes, ow, thick);
  cel(p, body, T.base, T.deep, sideLight(light), 0.5, 0.5);
  for (const s of hemTips) cel(p, s, T.base, T.deep, sideLight(light), 0.5, 0.5);
  p.clip(body, () => { // long flow lines down the mass
    p.g.globalAlpha = 0.55;
    for (const k of [-0.7, -0.35, 0.35, 0.7]) p.stroke([[cx + k * a * 0.9, hc + 0.3 * b], [cx + k * a * 1.05, hc + 1.2 * b], [cx + k * a * 1.1, hc + (M.hem - 0.3) * b]], 1.5 * (2 * a / 100), T.line);
    p.g.globalAlpha = 1;
  });
};

/** the under-layer behind the head (bob sides, side volume, long hair's upper fall) */
export const hairBackPremium = (A: HairArgs) => {
  const { p, o, H, cx, hc, light, thick, ow, facing, swing = 0 } = A;
  if (!o.hair) return;
  const st = styleOf(o, facing, H.seed), a = H.a, b = H.b, T = tones(o.hair);
  const shapes = st.back.map((cl) => { const q = place(cl, cx, hc, a, b, swing); return ribbon(q.r, q.c, q.t, q.w, 16, cl.tip ?? 1.6); });
  if (!shapes.length) return;
  inkUnder(p, shapes, ow, thick);
  for (const s of shapes) cel(p, s, T.shade, T.deep, sideLight(light), 0.5, 0.3);
};

/** cap + crown clumps + front locks + highlight band + forehead shadow + flyaways (after the head fill) */
export const hairFrontPremium = (A: HairArgs) => {
  const { p, o, H, cx, hc, light, thick, ow, facing, swing = 0, headPts } = A;
  if (!o.hair) return;
  const st = styleOf(o, facing, H.seed), a = H.a, b = H.b, u = (2 * a) / 100, T = tones(o.hair), g = p.g;
  const cap = st.cap ? capPts(st, cx, hc, a, b) : null;
  const crown = st.crown.map((cl) => { const q = place(cl, cx, hc, a, b, swing); return ribbon(q.r, q.c, q.t, q.w, 14, cl.tip ?? 1.5); });
  const fr = st.front.map((cl) => ({ cl, q: place(cl, cx, hc, a, b, swing) }));
  const front = fr.map(({ cl, q }) => ribbon(q.r, q.c, q.t, q.w, 18, cl.tip ?? 1.6));
  // 1. cast shadow on the forehead / cheeks: the front shapes pushed down and away from the light, hard-edged (cel)
  const sx = -Math.cos(light) * 2.5 * u, sy = 6.5 * u;
  p.clip(headPts, () => {
    g.globalAlpha = 0.2;
    for (const s of [...(cap ? [cap] : []), ...front]) p.poly(s.map(([x, y]) => [x + sx, y + sy] as P2), "#3a2858", 0);
    g.globalAlpha = 1;
  });
  // 2. ink + fills: crown clumps, cap, then each front lock over it
  const all = [...crown, ...(cap ? [cap] : []), ...front];
  inkUnder(p, all, ow, thick);
  crown.forEach((s, i) => { cel(p, s, T.base, T.shade, light, 0.5); const q = place(st.crown[i], cx, hc, a, b, swing), k = lockFacing(q, cx, hc, a, b, light); if (k > 0.15) litEdge(p, s, light, Math.max(2.2 * u, q.w * 0.16), T.hi, 0.55 * k); });
  if (cap) cel(p, cap, T.lit, T.shade, light, 0.56, 0.14);
  // the crown clumps' roots blend into the cap: soft separation strokes over the cap toward the part
  if (cap) p.clip(cap, () => {
    g.globalAlpha = 0.5;
    for (const { q } of fr) { const m = bz(q.r, q.c, q.t, 0.35); p.stroke([q.r, [(q.r[0] + m[0]) / 2, (q.r[1] + m[1]) / 2 - 2 * u], m], 1.3 * u, T.line); }
    g.globalAlpha = 1;
  });
  if (cap && o.hairStyle === "slick") p.clip(cap, () => { // comb grooves running back from the hairline
    g.globalAlpha = 0.55;
    for (const k of [-0.62, -0.34, -0.06, 0.22, 0.5]) p.stroke([[cx + k * a, hc - 0.66 * b], [cx + (k * 0.9 - 0.06) * a, hc - 0.92 * b], [cx + (k * 0.7 - 0.1) * a, hc - 1.12 * b]], 1.3 * u, T.line);
    g.globalAlpha = 1;
  });
  fr.forEach(({ q }, i) => {
    const s = front[i], long = Math.hypot(q.t[0] - q.r[0], q.t[1] - q.r[1]) > 1.2 * b;
    if (long) cel(p, s, T.lit, T.shade, sideLight(light), 0.5, 0.25); else cel(p, s, T.lit, T.shade, light, 0.55, 0.1);
    const k = lockFacing(q, cx, hc, a, b, light);
    if (k > 0.15) litEdge(p, s, long ? sideLight(light) : light, Math.max(2.2 * u, q.w * 0.16), T.hi, 0.55 * k);
    // separation line on the shade-side edge, from mid-lock to the tip (where clumps part)
    const n = (s.length + 1) / 2, side = Math.cos(light) * (q.t[0] - q.r[0]) > 0 ? 0 : 1;
    const edge = side ? s.slice(n - 1).reverse() : s.slice(0, n);
    g.globalAlpha = 0.85; p.stroke(edge.slice(Math.floor(n * 0.35)), 1.25 * u, T.line); g.globalAlpha = 1;
    // dark root where the lock tucks under the cap
    g.globalAlpha = 0.35; p.stroke(edge.slice(0, Math.floor(n * 0.3)), 2.2 * u, T.deep); g.globalAlpha = 1;
  });
  // 3. gloss: each lock facing the light already has its lit edge (above); the cap gets one soft band near the crown
  const top = [...(cap ? [cap] : []), ...front, ...crown];
  const clipAll = (fn: () => void) => { g.save(); g.beginPath(); for (const s of top) s.forEach(([x0, y0], i) => { const [x, y] = p.P(x0, y0); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.clip("nonzero"); fn(); g.restore(); };
  clipAll(() => {
    if (cap) { // broad crown band, lit side
      const ry = st.band.ry, y0 = hc + st.band.y * b;
      const pts: P2[] = [];
      for (let i = 0; i <= 16; i++) { const t = Math.PI * (1.18 + 0.64 * (i / 16)); pts.push([cx + Math.cos(t) * ry * a, y0 + Math.sin(t) * 0.3 * b]); }
      g.globalAlpha = 0.28; p.stroke(pts, 7 * u, T.hi); g.globalAlpha = 1;
    }
    g.globalAlpha = 1;
    // 4. sheen crescent on the lit rim of the cap: S minus S shifted away from the light
    if (cap) {
      const d = 4 * u, sh = cap.map(([x, y]) => [x - Math.cos(light) * d, y - Math.sin(light) * d] as P2);
      g.save(); p.path(cap, true); g.clip();
      g.beginPath(); for (const s of [cap, sh]) s.forEach(([x0, y0], i) => { const [x, y] = p.P(x0, y0); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.globalAlpha = 0.55; g.fillStyle = T.sheen; g.fill("evenodd"); g.globalAlpha = 1; g.restore();
    }
  });
  // 5. flyaways: a stray hair or two, thin ink with the hair colour inside
  for (const cl of st.fly) {
    const q = place(cl, cx, hc, a, b, swing);
    const s = ribbon(q.r, q.c, q.t, Math.max(q.w, 2.2 * u), 10, 1.2);
    p.poly(s, T.base, 1.1 * u);
  }
};

// ---------------- side view (facing screen right) ----------------
/** side hair: the mass over the back and top of the skull, locks sweeping back to the nape, one or two forward over the
 *  brow; long and bob get their fall behind the ear. Same shading rules as the front. */
export const hairSidePremium = (A: HairArgs) => {
  const { p, o, H, cx, hc, light, thick, ow, swing = 0, headPts } = A;
  if (!o.hair) return;
  const st = o.hairStyle ?? "bowl", a = H.a, b = H.b, u = (2 * a) / 100, T = tones(o.hair), g = p.g;
  const len = st === "long" ? 2.1 : st === "bob" ? 0.85 : st === "slick" ? 0.1 : 0.25;
  const cap: P2[] = [];
  const front0 = st === "slick" ? -0.82 : -0.72;
  for (let i = 0; i <= 26; i++) { const t = -Math.PI * 0.42 - (Math.PI * 1.05 * i) / 26; cap.push([cx + Math.cos(t) * 1.08 * a - 0.04 * a, hc + Math.sin(t) * 1.08 * b]); }
  // cap runs from the forehead over the crown to the back of the head; close under the ear back to the brow
  // hairline: down the back of the head, in behind the ear, up the temple, forward to the brow
  const back0: P2 = [cx - 0.98 * a, hc + Math.max(0.35, Math.min(0.6, len)) * b];
  cap.push(back0, ...[0.25, 0.5, 0.75, 1].map((t) => bz(back0, [cx - 0.42 * a, hc + 0.45 * b], [cx - 0.36 * a, hc - 0.05 * b], t)),
    ...[0.33, 0.66, 1].map((t) => bz([cx - 0.36 * a, hc - 0.05 * b], [cx - 0.3 * a, hc - 0.5 * b], [cx + 0.3 * a, hc + front0 * b], t)));
  const backLocks: Clump[] = [
    { r: [-0.2, -1.0], c: [-1.15, -0.9], t: [-1.08, len * 0.9 + 0.1], w: 0.5, sway: 1 },
    { r: [-0.5, -0.9], c: [-1.25, -0.4], t: [-1.0, len + 0.15], w: 0.45, sway: 1.2 },
    { r: [-0.1, -0.7], c: [-0.75, -0.3], t: [-0.62, Math.min(len, 0.5) + 0.05], w: 0.38, sway: 0.8 },
  ];
  const fwd: Clump[] = st === "slick"
    ? [{ r: [-0.4, -1.02], c: [0.1, -1.12], t: [0.42, -0.84], w: 0.36, sway: 0.5 }]
    : st === "messy"
      ? [{ r: [-0.4, -1.0], c: [0.25, -1.05], t: [0.55, -0.62], w: 0.4 }, { r: [-0.6, -0.95], c: [-0.2, -1.4], t: [0.15, -1.3], w: 0.34, sway: 1 }, { r: [-0.8, -0.8], c: [-1.2, -1.1], t: [-1.3, -0.95], w: 0.3, sway: 1 }]
      : [{ r: [-0.45, -1.0], c: [0.25, -1.04], t: [0.56, -0.56], w: 0.44 }, { r: [-0.25, -0.95], c: [0.3, -0.85], t: [0.42, -0.48], w: 0.34 }];
  const bl = backLocks.map((cl) => { const q = place(cl, cx, hc, a, b, swing); return ribbon(q.r, q.c, q.t, q.w, 16, st === "bob" ? 2.2 : 1.6); });
  const fl = fwd.map((cl) => { const q = place(cl, cx, hc, a, b, swing); return ribbon(q.r, q.c, q.t, q.w, 16); });
  p.clip(headPts, () => { g.globalAlpha = 0.18; for (const s of [cap, ...fl]) p.poly(s.map(([x, y]) => [x + 2 * u, y + 6 * u] as P2), "#3a2858", 0); g.globalAlpha = 1; });
  inkUnder(p, [...bl, cap, ...fl], ow, thick);
  for (const s of bl) cel(p, s, T.base, T.shade, light, 0.48);
  cel(p, cap, T.lit, T.shade, light, 0.55, 0.14);
  for (const s of fl) cel(p, s, T.lit, T.shade, light, 0.55);
  p.clip(cap, () => {
    g.globalAlpha = 0.55; for (const k of [0.3, 0.55, 0.8]) p.stroke([[cx - 0.1 * a, hc - 0.95 * b], [cx - (0.5 + 0.5 * k) * a, hc - (0.6 - 0.5 * k) * b], [cx - (0.7 + 0.3 * k) * a, hc + (0.1 + 0.3 * k) * b]], 1.3 * u, T.line);
    g.globalAlpha = 0.85;
    for (let i = 0; i < 4; i++) { const ang = -Math.PI * (0.62 + 0.11 * i), x = cx + Math.cos(ang) * 0.66 * a, y = hc - 0.3 * b + Math.sin(ang) * 0.42 * b;
      p.poly(ribbon([x + 2 * u, y - 5 * u], [x, y], [x - 3 * u, y + 6 * u], (3 + 1.2 * (i % 2)) * u, 6, 1.3), T.hi, 0); }
    g.globalAlpha = 1;
  });
};

// ---------------- back view ----------------
/** back of the head: locks radiating from the crown whorl down to a tapered nape (or the bob / long fall) */
export const hairBackViewPremium = (A: HairArgs) => {
  const { p, o, H, cx, hc, light, thick, ow, swing = 0 } = A;
  if (!o.hair) return;
  const st = o.hairStyle ?? "bowl", a = H.a, b = H.b, u = (2 * a) / 100, T = tones(o.hair);
  const len = st === "long" ? 2.2 : st === "bob" ? 0.85 : st === "slick" ? 0.62 : 0.74, whorl: P2 = [0.15, -0.72];
  const locks: Clump[] = [];
  for (let i = 0; i < 7; i++) {
    const k = i / 6, x = -1.0 + 2 * k, end = len + 0.12 * Math.sin(i * 2.1) + (st === "long" || st === "bob" ? 0.1 * (1 - Math.abs(x)) : -0.25 * Math.abs(x));
    locks.push({ r: whorl, c: [x * 1.25, -0.4], t: [x * (st === "bob" ? 1.08 : 0.95), end], w: 0.5, sway: 1 });
  }
  const shapes = locks.map((cl) => { const q = place(cl, cx, hc, a, b, swing); return ribbon(q.r, q.c, q.t, q.w, 16, st === "bob" || st === "long" ? 2.2 : 3); });
  const cb = st === "long" || st === "bob" ? 0.9 : len - 0.06, cap: P2[] = [];
  for (let i = 0; i <= 30; i++) { const t = (Math.PI * 2 * i) / 30; cap.push([cx + Math.cos(t) * 1.06 * a, Math.min(hc + cb * b, hc - 0.08 * b + Math.sin(t) * 1.04 * b)]); }
  inkUnder(p, [cap, ...shapes], ow, thick);
  cel(p, cap, T.base, T.shade, light, 0.5, 0.2);
  for (const s of shapes) cel(p, s, T.base, T.shade, light, 0.52);
  p.g.globalAlpha = 0.6; for (const s of shapes) p.stroke(s.slice(Math.floor(s.length * 0.2), Math.floor(s.length * 0.48)), 1.2 * u, T.line); p.g.globalAlpha = 1;
};
