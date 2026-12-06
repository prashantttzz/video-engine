// Our own flat 2D cartoon cast (riflemen, officer, townsfolk, kid, parent) + 2D effects, drawn on a canvas.
// Construction v2 (characters.md, our own cast): superellipse heads (pointed crown 1.75 / full jaw 2.3, chin taper,
// seeded side bulge + tilt), bean torsos, single-stroke limbs with ink-dot hands, a thick-thin plum outline weighted
// away from the light, soft painted crescents, deadpan lidded eyes, no blush, no catchlights.
// Design space 600 x 1000 units (soles at y = 975); the canvas transform scales it.
export const INK = "#241726";
export const SKIN = "#ffffff"; // PDF rule: pure white heads, never skin-coloured
export const LIMB = "#1a1a2e"; // PDF rule: arms and legs are solid black marker sticks
const WHITE = "#ffffff";
const MOUTH = "#5a1e28";
const TONGUE = "#e86e78";
type C3 = [number, number, number];
const SH_CLOTH: C3 = [0.64, 0.66, 0.74]; // torsos: lit side -> far side ~0.65
const SH_FELT: C3 = [0.62, 0.62, 0.7];
const SHOE = "#1d1820";
/** face drawing: "thumb" = the series thumbnail (big ringed white eyes, heavy brows, tiny mouth, no nose/ears, smooth blunt
 *  hair, pale shaded head, thin outline); "real" = almond eyes with iris, nose, ears, lashes */
/** "ref" = characters.md construction (user choice 2026-11-22, reference image): bean torso, single-stroke limbs, ink-dot
 *  hands, bean head with a soft crescent and a thick-thin plum ring, lidded deadpan eyes, tapered brows, small mouths */
export const FACE_STYLE = "ref" as "thumb" | "real" | "ref";
const TH = FACE_STYLE === "thumb";
const REF = FACE_STYLE === "ref";
const SMOOTH = FACE_STYLE !== "real"; // smooth blunt-fringe hair (thumb + ref)
/** the thumbnail's pale shaded heads (user choice 2026-11-22: thumbnail design, white heads) */
const HEAD = REF ? "#fbf8f4" : "#ece9ee"; // ref: characters.md "townsfolk white" head; the scene light tints it

export type Build = "adult" | "stout" | "kid";
export type Outfit = {
  jacket: string; pants: string; boots: string; hat?: string | null; belt?: string | null; buttons?: string; rifle?: boolean;
  sash?: string; sword?: boolean; moustache?: string; skin?: string; head?: number; cap?: string; hair?: string; dress?: string;
  build?: Build;
  /** THE LAST FORMULA additions: thin rectangular glasses, an open coat over a waistcoat, a lapel badge, shoulder-length hair */
  glasses?: boolean; vest?: string; badge?: boolean; longHair?: boolean;
  /** v3 (Part 2+): hair silhouette, tie colour, shoe colour, coat cut */
  hairStyle?: "bowl" | "messy" | "bob" | "long" | "slick"; tie?: string; shoes?: string; coat?: "open" | "buttoned" | "lab"; iris?: string; lashes?: boolean; lips?: string;
  /** anime-cute face (user request 2026-11-22: the girls): big glossy eyes, lashes, blush, soft chin, pointed bangs */
  cute?: boolean;
  /** a scarf wrapped round the neck, one tail hanging (Lyra's red scarf, always on) */
  scarf?: string;
  /** Ep 03+: a small white bandage on the right fingertip (Elias, from the blood drop on) */
  bandage?: boolean;
};
import type { Mood } from "./mood";
import { facePremium } from "./face";
import { flowCap, flowLongMass, flowLock, flowBob } from "./hairflow";
import { armPremium } from "./limbs";
import { hairMassPremium, hairBackPremium, hairFrontPremium, hairSidePremium, hairBackViewPremium } from "./hair";
type P2 = [number, number];

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const mul = (c: string, m: C3) => {
  const n = parseInt(c.slice(1), 16);
  const ch = (v: number, k: number) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, "0");
  return `#${ch((n >> 16) & 255, m[0])}${ch((n >> 8) & 255, m[1])}${ch(n & 255, m[2])}`;
};
export const shade = (c: string, k: number) => mul(c, [k, k, k]);
export const mix = (a: string, b: string, t: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};
/** deterministic per-character random in [0, 1) */
const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const rotPts = (pts: P2[], a: number, cx: number, cy: number): P2[] =>
  pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
const rotAbout = (q: P2, a: number, c: P2): P2 => rotPts([q], a, c[0], c[1])[0];
export const lerp2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** smooth curve from a through (near) k to b, as a polyline */
export const curve = (a: P2, k: P2, b: P2, n = 10): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]);
  }
  return out;
};

export const RIFLEMAN: Outfit = { jacket: "#357650", pants: "#3d4440", boots: INK, hat: "shako", belt: "#f1efe6", buttons: "#d9dde0", rifle: true };
export const OFFICER: Outfit = { ...RIFLEMAN, hat: "shako_tall", buttons: "#e8c45a", sash: "#c0353a", sword: true, moustache: "#4a3020", rifle: false, belt: null, build: "stout" };
export const KID: Outfit = { jacket: "#f08a2c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#e2453c", build: "kid" };
export const PARENT: Outfit = { jacket: "#7b5ac9", pants: "#3b3f52", boots: "#5a3b2a", hat: "hair", hair: "#5a3b2a" };
export const SKINS = [SKIN, SKIN, SKIN, SKIN];

/** THE LAST FORMULA cast (series bible, part VII): one fixed outfit per character, never redesigned between shots */
export const OUTFITS = {
  elias: { skin: HEAD, iris: "#3e2a1e", jacket: "#7a4a2b", vest: "#2b2530", tie: "#16121c", pants: "#2f2b38", boots: SHOE, shoes: "#1d1820", hat: "hair", hair: "#1c1620", hairStyle: "bowl", glasses: true, badge: true, bandage: true } as Outfit,
  mira: { skin: HEAD, iris: "#3f8a5e", lashes: true, cute: true, lips: "#c8676e", jacket: "#3f6fb0", dress: "#3f6fb0", pants: "#2f2b38", boots: SHOE, shoes: "#3a2a2a", hat: "hair", hair: "#3b2318", hairStyle: "long" } as Outfit,
  lyra: { skin: HEAD, iris: "#7a4a2a", cute: true, lashes: true, scarf: "#d4352f", jacket: "#efe3c8", vest: "#c9b48c", coat: "buttoned", buttons: "#a8875a", pants: "#3a3550", boots: SHOE, shoes: "#7a4a2b", hat: "hair", hair: "#1f1822", hairStyle: "bob", build: "kid" } as Outfit,
  harrow: { skin: HEAD, iris: "#56606a", jacket: "#5d6470", vest: "#3a3f48", tie: "#7a2630", pants: "#3a3f48", boots: SHOE, hat: "hair", hair: "#a7acb4", hairStyle: "slick", moustache: "#5d6168", build: "stout" } as Outfit,
  tomas: { skin: HEAD, iris: "#2e2016", jacket: "#d6dde6", vest: "#3d5a73", coat: "lab", pants: "#3a3f52", boots: SHOE, shoes: "#2a2430", hat: "hair", hair: "#6b4a2e", hairStyle: "messy" } as Outfit,
  worker: (v = 0): Outfit => ({ skin: HEAD, jacket: ["#5a5f6e", "#6b5040", "#48606a", "#5e5a48"][v % 4], coat: "buttoned", pants: "#34323f", boots: SHOE, hat: v % 2 ? "cap" : "hair",
    hairStyle: "messy", cap: "#3a3d47", hair: "#2a2430" }),
};

/** a Nameless: a building-sized dark humanoid with one human eye (cold open). Same 600x1000 design canvas, soles at 975.
 *  eye 0 = closed .. 1 = open; turn -1..1 slides the face; wave 0..1 raises the right arm (they imitate human gestures). */
export const nameless = (p: Pen, opts: { eye?: number; turn?: number; wave?: number; seed?: number; sway?: number; back?: boolean } = {}) => {
  // The series thumbnail's Nameless: a perfectly round, pure-black head with ONE big green human eye, a black body, no
  // outline and no glow (user 2026-11-22). The wave is slow and wrong, not cartoonish: one very long, thin arm rises
  // from behind the shoulder, an open hand with five long, thin, slightly bent fingers (the thumb low), swaying a few
  // degrees from the wrist (sway -1..1). Head centre stays at y 175 (1.728 x scale in metres). Feet dissolve into mist.
  const { eye: eo = 1, turn = 0, wave = 0, seed = 3, sway = 0 } = opts;
  const g = p.g, sole = 975, hc = 175, R = 108, up = clamp(wave, 0, 1), black = "#07070a";
  void seed;
  for (const s2 of [-1, 1]) p.stroke(curve([300 + s2 * 34, 820], [300 + s2 * 46, 900], [300 + s2 * 40, sole]), 18, black);
  // body
  const body: P2[] = [
    ...curve([300 - 70, 250], [300, 262], [300 + 70, 250], 8),
    ...curve([300 + 70, 250], [300 + 140, 280], [300 + 140, 360], 8).slice(1),
    ...curve([300 + 140, 360], [300 + 150, 600], [300 + 160, 830], 10).slice(1),
    ...curve([300 + 160, 830], [300, 880], [300 - 160, 830], 10).slice(1),
    ...curve([300 - 160, 830], [300 - 150, 600], [300 - 140, 360], 10).slice(1),
    ...curve([300 - 140, 360], [300 - 140, 280], [300 - 70, 250], 8).slice(1, -1),
  ];
  // the raised arm: shoulder -> elbow -> wrist, long and thin, tapering; drawn behind the body at rest, rising beside it
  if (up > 0.01) {
    const sh: P2 = [300 + 120, 330], el: P2 = lerp2([300 + 175, 560], [300 + 222, 250], up), wr: P2 = lerp2([300 + 165, 800], [300 + 186, 118], up); // the raised hand stays inside the 600 x 1000 card (fingertips ~y 45)
    const arm = curve(sh, el, wr, 16);
    arm.forEach((q, i) => { if (i) p.stroke([arm[i - 1], q], 26 - 14 * (i / arm.length), black); }); // taper 26 -> 12
    // the hand: a narrow palm and five long, thin, jointed fingers fanned upward; the whole hand sways from the wrist
    const ang = Math.atan2(wr[1] - el[1], wr[0] - el[0]) + rad(12 * sway), c = Math.cos(ang), sn = Math.sin(ang);
    const L = (dx: number, dy: number): P2 => [wr[0] + dx * c - dy * sn, wr[1] + dx * sn + dy * c]; // hand-local: +x along the arm
    p.poly([L(-6, -11), L(30, -15), L(36, 0), L(30, 15), L(-6, 11)], black, 0);
    const fingers: [number, number, number][] = [[-0.62, 30, -16], [-0.28, 58, -9], [0, 66, -3], [0.27, 60, 4], [0.52, 50, 10]]; // [spread rad, length, base offset]
    for (const [a, len, off] of fingers) {
      const b = L(28, off), dir = ang + a + rad(4 * sway), k1: P2 = [b[0] + Math.cos(dir) * len * 0.5, b[1] + Math.sin(dir) * len * 0.5];
      const tip: P2 = [k1[0] + Math.cos(dir + 0.22) * len * 0.5, k1[1] + Math.sin(dir + 0.22) * len * 0.5]; // a slight inward bend at the middle joint
      p.stroke([b, k1], 7.5, black); p.stroke([k1, tip], 5.5, black);
    }
  }
  p.poly(body, black, 0);
  p.poly(ellPts(300, hc, R, R, 0, 360, 0, 64), black, 0);
  if (opts.back) { // Ep 04: seen from behind (walking away from the lens): no face
    g.save(); g.globalCompositeOperation = "destination-out";
    const fb = g.createLinearGradient(0, 860, 0, sole + 10); fb.addColorStop(0, "rgba(0,0,0,0)"); fb.addColorStop(1, "rgba(0,0,0,0.95)");
    g.fillStyle = fb; g.fillRect(0, 840, 600, 200); g.restore();
    return;
  }
  // ONE big green human eye
  const ex = 300 + 10 * turn, ey = hc + 4, rx = 38, ry = 33 * clamp(eo, 0.06, 1);
  p.ell(ex, ey, rx, ry, "#f4f1ea", 0);
  if (eo > 0.15) p.clip(ellPts(ex, ey, rx, ry), () => {
    const [ix, iy] = p.P(ex + 9 * turn, ey), gi = g.createRadialGradient(ix, iy - 6, 2, ix, iy, 21);
    gi.addColorStop(0, "#9fe07a"); gi.addColorStop(0.6, "#3f9e4a"); gi.addColorStop(1, "#1d5a2a");
    p.path(ellPts(ex + 9 * turn, ey, 21, 21, 0, 360, 0, 28), true); g.fillStyle = gi; g.fill();
    p.dot(ex + 9 * turn, ey, 9, "#040404"); p.dot(ex + 9 * turn - 7, ey - 7, 4, "#ffffff");
    g.globalAlpha = 0.35; p.ell(ex, ey - ry * 0.75, rx, ry * 0.4, "#000000", 0); g.globalAlpha = 1;
  });
  p.arc(ex, ey - ry + 1, rx * 1.06, 6, 190, 350, 4, "#000000");
  g.save(); g.globalCompositeOperation = "destination-out";
  const fade = g.createLinearGradient(0, 860, 0, sole + 10); fade.addColorStop(0, "rgba(0,0,0,0)"); fade.addColorStop(1, "rgba(0,0,0,0.95)");
  g.fillStyle = fade; g.fillRect(0, 840, 600, 200); g.restore();
};

export const soldier = (v = 0, extra: Partial<Outfit> = {}): Outfit => {
  const o: Outfit = { ...RIFLEMAN, skin: SKINS[v % 4] };
  if (v % 4 === 1) o.moustache = "#4a3426";
  if (v % 4 === 3) o.moustache = "#2a201a";
  return { ...o, ...extra };
};

export const townsfolk = (v = 0): Outfit => {
  const coats = ["#3f6fb5", "#8c3b4a", "#5d7a3a", "#b5653f", "#2f5f6a", "#7b5ac9"];
  const o: Outfit = { jacket: coats[v % 6], pants: "#3b3f52", boots: "#4a3426", skin: SKINS[v % 4] };
  return v % 2 ? { ...o, hat: "bonnet", dress: ["#d9a441", "#c25a7a", "#5a8fc2"][v % 3] } : { ...o, hat: "tophat" };
};

export class Pen {
  g: CanvasRenderingContext2D;
  ol = 12;
  /** [angle, cx, cy] rotation about (cx, cy), optional post-translation [.., dx, dy] */
  rot: number[] | null = null;
  constructor(g: CanvasRenderingContext2D) { this.g = g; }
  P(x: number, y: number): P2 {
    if (!this.rot) return [x, y];
    const r = this.rot, a = r[0], cx = r[1], cy = r[2], dx = r.length > 3 ? r[3] : 0, dy = r.length > 4 ? r[4] : 0, c = Math.cos(a), s = Math.sin(a);
    return [cx + (x - cx) * c - (y - cy) * s + dx, cy + (x - cx) * s + (y - cy) * c + dy];
  }
  path(pts: P2[], close: boolean) {
    const g = this.g;
    g.beginPath();
    pts.forEach((p, i) => { const [x, y] = this.P(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    if (close) g.closePath();
  }
  /** filled shape with an ink outline; fill=null draws the outline only */
  poly(pts: P2[], fill: string | null, ol?: number) {
    const g = this.g, w = ol ?? this.ol;
    this.path(pts, true);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(); }
  }
  ell(cx: number, cy: number, rx: number, ry: number, fill: string | null, ol?: number, a0 = 0, a1 = 360, rot = 0) {
    this.poly(ellPts(cx, cy, rx, ry, a0, a1, rot), fill, ol);
  }
  /** thick round-capped limb with an ink rim (effects, rope) */
  line(pts: P2[], fill: string, w: number, ink = true) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    if (ink) { this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * this.ol * 0.9; g.stroke(); }
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  stroke(pts: P2[], w: number, fill = INK) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w: number, fill = INK) {
    const pts: P2[] = [];
    for (let i = 0; i <= 24; i++) pts.push([cx + rx * Math.cos(rad(a0 + ((a1 - a0) * i) / 24)), cy + ry * Math.sin(rad(a0 + ((a1 - a0) * i) / 24))]);
    this.stroke(pts, w, fill);
  }
  dot(cx: number, cy: number, r: number, fill = INK) {
    const [x, y] = this.P(cx, cy);
    this.g.beginPath(); this.g.arc(x, y, r, 0, Math.PI * 2); this.g.fillStyle = fill; this.g.fill();
  }
  /** draw with a closed shape as clip */
  clip(pts: P2[], fn: () => void) { const g = this.g; g.save(); this.path(pts, true); g.clip(); fn(); g.restore(); }
  /** flat fill + soft crescent on the side away from the light (light = canvas angle the light comes FROM).
   *  Radial ramp centred `shift` R toward the light: flat out to ~0.6 R on the far side, full shadow by ~0.8 R. */
  shadedFill(pts: P2[], base: string, shadow: string, light: number, R: number, shift = 0.45, r0 = 1.05, r1 = 1.25) {
    const g = this.g, n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const [gx, gy] = this.P(cx + Math.cos(light) * shift * R, cy + Math.sin(light) * shift * R);
    const gr = g.createRadialGradient(gx, gy, 0, gx, gy, r1 * R);
    gr.addColorStop(0, base); gr.addColorStop(r0 / r1, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** broad gradient across a shape along the light: lit edge = base, far edge = shadow (torsos, coats) */
  gradFill(pts: P2[], base: string, shadow: string, light: number, flat = 0.22) {
    const g = this.g, dx = Math.cos(light), dy = Math.sin(light), n = pts.length;
    let cx = 0, cy = 0, lo = Infinity, hi = -Infinity;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; const d = x * dx + y * dy; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    const dc = cx * dx + cy * dy;
    const [ax, ay] = this.P(cx + dx * (hi - dc), cy + dy * (hi - dc)), [bx, by] = this.P(cx + dx * (lo - dc), cy + dy * (lo - dc));
    const gr = g.createLinearGradient(ax, ay, bx, by);
    gr.addColorStop(0, base); gr.addColorStop(flat, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** thick-thin ink ring: w(θ) = w0 (1 + k cos(θ − thick)), θ from the contour centroid (canvas angles) */
  inkRing(pts: P2[], w0: number, thick: number, k = 0.45, col = INK) {
    const n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const out: P2[] = [], inn: P2[] = [];
    pts.forEach((q, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      let nx = b[1] - a[1], ny = a[0] - b[0]; // outward normal for clockwise-on-screen contours
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const h = 0.5 * w0 * (1 + k * Math.cos(Math.atan2(q[1] - cy, q[0] - cx) - thick));
      out.push([q[0] + nx * h, q[1] + ny * h]); inn.push([q[0] - nx * h, q[1] - ny * h]);
    });
    const g = this.g;
    const trace = (r: P2[]) => { r.forEach(([x0, y0], i) => { const [x, y] = this.P(x0, y0); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); };
    g.beginPath(); trace(out); trace(inn.reverse());
    g.fillStyle = col; g.fill("evenodd");
  }
  /** flat strap with a thin ink rim (cross belts, sash, rifle, handles) */
  band(pts: P2[], fill: string, w: number, rim: number, cap: CanvasLineCap = "butt") {
    const g = this.g; g.lineCap = cap; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * rim; g.stroke();
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
    g.lineCap = "round";
  }
}

export const ellPts = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = 360, rot = 0, n = 48): P2[] => {
  const r = rad(rot), pts: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(a0 + ((a1 - a0) * i) / n), x = rx * Math.cos(a), y = ry * Math.sin(a);
    pts.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]);
  }
  return pts;
};

const rrect = (x0: number, y0: number, x1: number, y1: number, r: number, n = 8): P2[] => {
  const pts: P2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]])
    for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(rad(a + (90 * i) / n)), cy + r * Math.sin(rad(a + (90 * i) / n))]);
  return pts;
};

/** tapered stroke, thick end at a: brows, moustache halves */
const taper = (p: Pen, a: P2, b: P2, wa: number, wb: number, col = INK) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  p.poly([[a[0] + nx * wa / 2, a[1] + ny * wa / 2], [b[0] + nx * wb / 2, b[1] + ny * wb / 2],
    [b[0] - nx * wb / 2, b[1] - ny * wb / 2], [a[0] - nx * wa / 2, a[1] - ny * wa / 2]], col, 0);
  p.dot(a[0], a[1], wa / 2, col); p.dot(b[0], b[1], wb / 2, col);
};

// ---------------- contours ----------------
export type Blob = { a: number; b: number; nTop: number; nBot: number; egg: number; asym: number; rot: number; noise: number; seed: number };

/** superellipse "bean": separate crown / jaw exponents, egg taper (neg = narrower chin), one-side bulge, soft noise.
 *  Points run right -> down -> left -> up (clockwise on screen). */
export const blobPts = (cx: number, cy: number, B: Blob, n = 72): P2[] => {
  const ph = [rnd(B.seed, 11), rnd(B.seed, 12), rnd(B.seed, 13)].map((v) => v * Math.PI * 2);
  const pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (s < 0 ? B.nTop : B.nBot);
    let X = Math.sign(c) * Math.abs(c) ** e;
    const Y = Math.sign(s) * Math.abs(s) ** e;
    X *= (1 + B.egg * Y) * (1 + B.asym * Math.sign(X));
    const r = 1 + B.noise * (Math.cos(2 * t + ph[0]) + 0.7 * Math.cos(3 * t + ph[1]) + 0.5 * Math.cos(4 * t + ph[2]));
    const x = B.a * X * r, y = B.b * Y * r;
    pts.push([cx + x * Math.cos(B.rot) - y * Math.sin(B.rot), cy + x * Math.sin(B.rot) + y * Math.cos(B.rot)]);
  }
  return pts;
};

/** measured head: H/W 0.94, slightly pointed crown (1.75), fuller jaw (2.3), chin taper -0.12, 8 % bulge to the facing side */
export const headBlob = (seed: number, a = 118, facing = 0): Blob => ({
  a, b: a * (0.94 + 0.08 * (rnd(seed, 1) - 0.5)),
  nTop: 1.75 + 0.3 * (rnd(seed, 2) - 0.5), nBot: 2.3 + 0.3 * (rnd(seed, 3) - 0.5),
  egg: -0.12 + 0.06 * (rnd(seed, 4) - 0.5),
  asym: (0.06 + 0.04 * rnd(seed, 5)) * (facing || (rnd(seed, 6) < 0.5 ? -1 : 1)),
  rot: rad(8 * (rnd(seed, 7) - 0.5)), noise: 0.008, seed,
});

/** thickest outline direction: away from the light, pulled toward the ground (64 deg measured for upper-left light) */
export const thickAngle = (light: number) => Math.atan2(-Math.sin(light) + 0.8, -Math.cos(light));
const DEF_LIGHT = rad(-120);

// ---------------- faces ----------------
export type Expr = "neutral" | "stern" | "grin" | "laugh" | "whistle" | "nervous" | "shock" | "relief" | "relief_open" | "dazed"
  | "pained" | "smile" | "smile_closed" | "lick" | "sad" | "rage";
type EyeK = "dot" | "small" | "lid" | "slit" | "happy" | "dash" | "squeeze" | "shock" | "shockHalf" | "spiral";
type MouthK = "dash" | "frown" | "smirk" | "smile" | "smileWide" | "grin" | "laugh" | "o" | "O" | "wave" | "teeth" | "lick";
/** eyes [back, front], brows [inner, outer] offsets in u (+ = down), mouth kind */
const FACE: Record<Expr, { eye: [EyeK, EyeK]; brow: [number, number]; mouth: MouthK }> = {
  neutral: { eye: ["lid", "lid"], brow: [0, -1], mouth: "dash" },
  stern: { eye: ["lid", "lid"], brow: [3, -2], mouth: "frown" },
  grin: { eye: ["happy", "happy"], brow: [-3, -3], mouth: "grin" },
  laugh: { eye: ["squeeze", "squeeze"], brow: [-4, -4], mouth: "laugh" },
  whistle: { eye: ["dash", "dash"], brow: [-2, -4], mouth: "o" },
  nervous: { eye: ["small", "small"], brow: [-3, 2], mouth: "wave" },
  shock: { eye: ["shock", "shock"], brow: [-7, -6], mouth: "O" },
  relief: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "smileWide" },
  relief_open: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "grin" },
  dazed: { eye: ["spiral", "spiral"], brow: [-3, 2], mouth: "wave" },
  pained: { eye: ["squeeze", "lid"], brow: [-3, 2], mouth: "teeth" },
  smile: { eye: ["dot", "dot"], brow: [0, -1], mouth: "smirk" },
  smile_closed: { eye: ["happy", "happy"], brow: [0, -1], mouth: "smile" },
  lick: { eye: ["dot", "dot"], brow: [0, -1], mouth: "lick" },
  // tender sadness (a sick child's quiet line): both eyes open and soft, inner brows lifted, small downturned mouth.
  // "pained" is a physical wince (one eye shut, gritted teeth) and read as a creepy wink on Lyra in Ep 05.
  sad: { eye: ["lid", "lid"], brow: [-4, 3], mouth: "frown" },
  // furious, both eyes open and level (no wink): brows driven hard down toward the nose, hard frown (speaks with a round mouth)
  rage: { eye: ["lid", "lid"], brow: [7, -3], mouth: "frown" },
};
const halfLid = (k: EyeK): EyeK => (k === "dot" || k === "small" ? "lid" : k === "lid" ? "slit" : k === "shock" ? "shockHalf" : k);
/** thumbnail style: resting eyes are fully open round eyes; "lid" (deadpan) reads as open, "slit" as a heavy lid */
const thumbEye = (k: EyeK): EyeK => (TH ? (k === "lid" ? "dot" : k === "slit" ? "lid" : k) : k);
const eyeKind = (k0: EyeK, lid: number): EyeK => { const k = thumbEye(k0); return eyeKind0(k, lid); };
const eyeKind0 = (k: EyeK, lid: number): EyeK =>
  lid >= 1 && k !== "happy" && k !== "squeeze" && k !== "spiral" ? "dash" : lid > 0 ? halfLid(k) : k;
const lidOf = (b: boolean | number | undefined) => (b === true ? 1 : Number(b) || 0);

// ---------------- v3 faces: almond eyes (iris, pupil, catchlight, lids), shaped brows in the hair colour, a small nose,
// mouths with corners / lips / teeth, cheek creases on smiles ----------------
type FaceLook = { iris: string; brow: string; lashes?: boolean; lips?: string };
const LASH = "#1b1420";
/** almond eye outline: inner -> upper lid -> outer -> lower lid. open 1 = normal, 0 = shut; up/low are lid heights in u */
const almond = (x: number, ey: number, u: number, side: number, open: number, up = 6.4, low = 4.2): P2[] => {
  const xi = x - side * 8.6 * u, xo = x + side * 9.4 * u, pts: P2[] = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12, xx = xi + (xo - xi) * t; pts.push([xx, ey - 0.6 * u * t - up * u * open * Math.sin(Math.PI * Math.pow(t, 0.85))]); }
  for (let i = 11; i >= 1; i--) { const t = i / 12, xx = xi + (xo - xi) * t; pts.push([xx, ey + low * u * open * Math.sin(Math.PI * Math.pow(t, 1.1))]); }
  return pts;
};
const eye = (p: Pen, kind: EyeK, x: number, ey: number, u: number, side: number, look: number, _skin: string, fl: FaceLook = { iris: "#4a3426", brow: INK }) => {
  const lw = 3.6 * u;
  if (TH && kind !== "happy" && kind !== "dash" && kind !== "squeeze" && kind !== "spiral") { // big white eye, thick black ring, black pupil
    const big = kind === "shock" || kind === "shockHalf", rx = (big ? 10 : kind === "small" ? 7.2 : 8.4) * u, ry = (big ? 11.5 : kind === "small" ? 8.6 : 10) * u;
    const pts = ellPts(x, ey, rx, ry, 0, 360, 0, 40);
    p.poly(pts, "#fbfbfc", 3.3 * u);
    p.clip(pts, () => p.dot(x + look * 2.4 * u, ey + 0.6 * u, (big ? 2.9 : 3.6) * u, "#0e0b10"));
    if (kind === "lid" || kind === "slit" || kind === "shockHalf") { // heavy upper lid in skin colour, with its line
      const k = kind === "slit" ? 0.7 : kind === "lid" ? 0.42 : 0.3, yl = ey - ry + 2 * ry * k;
      p.clip(pts, () => p.poly([[x - rx - 2, ey - ry - 2], [x + rx + 2, ey - ry - 2], [x + rx + 2, yl], [x - rx - 2, yl]], _skin, 0));
      p.stroke([[x - rx * 0.98, yl], [x + rx * 0.98, yl]], 3.2 * u, "#0e0b10");
      p.poly(pts, null, 3.3 * u);
    }
    return;
  }
  const open = kind === "dot" ? 1 : kind === "small" ? 0.85 : kind === "lid" ? 0.62 : kind === "slit" ? 0.32 : kind === "shock" ? 1.45 : kind === "shockHalf" ? 0.75 : 0;
  if (open > 0) {
    const pts = almond(x, ey, u, side, open, kind === "shock" ? 7.4 : 6.4, kind === "shock" ? 5.6 : 4.2);
    p.poly(pts, "#fbfbfd", 0);
    const ir = (kind === "shock" ? 3.9 : kind === "small" ? 4.2 : 4.9) * u, ix = x + look * 2.6 * u, iy = ey + 0.2 * u;
    p.clip(pts, () => {
      const g = p.g, [gx, gy] = p.P(ix, iy), gr = g.createRadialGradient(gx, gy - ir * 0.3, 0, gx, gy, ir);
      gr.addColorStop(0, mix(fl.iris, "#ffffff", 0.18)); gr.addColorStop(0.7, fl.iris); gr.addColorStop(1, shade(fl.iris, 0.6));
      g.beginPath(); g.arc(gx, gy, ir, 0, Math.PI * 2); g.fillStyle = gr; g.fill();
      p.dot(ix, iy, ir * 0.45, "#0b080c");
      p.dot(ix - 1.5 * u, iy - 1.7 * u, 1.05 * u, "#ffffff");
      p.g.globalAlpha = 0.18; p.stroke(pts.slice(0, 13), 3 * u, "#3c2a5a"); p.g.globalAlpha = 1; // lid shadow on the white
    });
    const top = pts.slice(0, 13);
    p.stroke(top, (kind === "lid" || kind === "slit" ? 3.0 : 2.5) * u, LASH);
    const o = top[12];
    p.stroke([o, [o[0] + side * 2.6 * u, o[1] - 1.6 * u]], 1.8 * u, LASH); // outer flick
    if (fl.lashes && !TH) for (const k of [8, 10, 12]) { const q = top[k]; p.stroke([q, [q[0] + side * (k - 6) * 0.45 * u, q[1] - 3.4 * u]], 1.4 * u, LASH); }
    p.g.globalAlpha = 0.35; p.stroke(pts.slice(14, 21), 1.2 * u, LASH); p.g.globalAlpha = 1; // lower lid
    if (kind === "lid" || kind === "slit") { p.g.globalAlpha = 0.35; p.stroke(top.map(([a, b]) => [a, b - 3 * u] as P2).slice(2, 11), 1.2 * u, LASH); p.g.globalAlpha = 1; } // heavy lid crease
    return;
  }
  switch (kind) {
    case "happy": p.arc(x, ey + 3 * u, 8.5 * u, 5.5 * u, 200, 340, lw, LASH); p.g.globalAlpha = 0.4; p.arc(x, ey + 7.5 * u, 6 * u, 2.5 * u, 20, 160, 1.3 * u, LASH); p.g.globalAlpha = 1; break;
    case "dash": p.arc(x, ey - 1 * u, 9 * u, 2 * u, 10, 170, 3.2 * u, LASH); break;
    case "squeeze": p.stroke([[x + 6 * u * side, ey - 5 * u], [x - 6 * u * side, ey], [x + 6 * u * side, ey + 5 * u]], lw, LASH); break;
    default: {
      const s: P2[] = [];
      for (let t = 1; t < 15; t++) s.push([x + Math.cos(t * 0.9) * t * 0.55 * u, ey + Math.sin(t * 0.9) * t * 0.55 * u]);
      p.stroke(s, 2.4 * u);
    }
  }
};

/** shaped brow: thick at the inner end, arched, tapering out; in the hair colour */
const brow = (p: Pen, x: number, by: number, u: number, side: number, dI: number, dO: number, col: string) => {
  if (TH) { taper(p, [x - side * 7 * u, by + dI * 0.9 * u], [x + side * 7.5 * u, by + dO * 0.9 * u], 5.2 * u, 3.4 * u, "#191419"); return; }
  const a: P2 = [x - side * 9 * u, by + dI * u], b: P2 = [x + side * 9.5 * u, by + dO * u + 1.2 * u], k: P2 = [x + side * 1.5 * u, Math.min(a[1], b[1]) - 2.6 * u + (dI - dO) * 0.25 * u];
  const c = curve(a, k, b, 10), top: P2[] = [], bot: P2[] = [];
  c.forEach(([cx, cy], i) => { const w = (4.4 - 2.8 * (i / 10)) * u; top.push([cx, cy - w / 2]); bot.push([cx, cy + w / 2]); });
  p.poly([...top, ...bot.reverse()], col, 0);
};

const mouth = (p: Pen, kind: MouthK, mx: number, my: number, u: number, k = 1) => {
  const L = MOUTH, ink = LASH, crease = () => { p.g.globalAlpha = 0.32; for (const s of [-1, 1]) p.arc(mx + s * 15 * u * k, my - 5 * u, 4 * u, 7 * u, s > 0 ? 300 : 120, s > 0 ? 400 : 220, 1.5 * u, ink); p.g.globalAlpha = 1; };
  const lowerLip = (w: number, y: number) => { p.g.globalAlpha = 0.22; p.arc(mx, y, w, 2.2 * u, 20, 160, 2.2 * u, "#7a4a5a"); p.g.globalAlpha = 1; };
  switch (kind) {
    case "dash": p.stroke(curve([mx - 7 * u * k, my], [mx, my + 0.6 * u], [mx + 7 * u * k, my - 0.6 * u], 8), 3 * u, ink); lowerLip(4 * u, my + 2.5 * u); break;
    case "frown": p.stroke(curve([mx - 7.5 * u * k, my + 2.8 * u], [mx, my - 1.2 * u], [mx + 7.5 * u * k, my + 2.8 * u], 8), 3.2 * u, ink); lowerLip(3.5 * u, my + 3.5 * u); break;
    case "smirk": p.stroke(curve([mx - 7 * u * k, my + 0.5 * u], [mx + 2 * u * k, my + 1.4 * u], [mx + 9 * u * k, my - 3.5 * u], 8), 3.2 * u, ink);
      p.arc(mx + 11 * u * k, my - 5.5 * u, 2.6 * u, 3.2 * u, 300, 420, 1.5 * u, ink); lowerLip(4 * u, my + 3 * u); break;
    case "smile": p.stroke(curve([mx - 9 * u * k, my - 2.6 * u], [mx, my + 3.6 * u], [mx + 9 * u * k, my - 2.6 * u], 10), 3.2 * u, ink);
      for (const s of [-1, 1]) p.stroke([[mx + s * 9 * u * k, my - 2.6 * u], [mx + s * 10.6 * u * k, my - 3.8 * u]], 1.8 * u, ink); crease(); break;
    case "smileWide": p.stroke(curve([mx - 12 * u * k, my - 4 * u], [mx, my + 5 * u], [mx + 12 * u * k, my - 4 * u], 10), 3.4 * u, ink); crease(); break;
    case "grin": case "laugh": {
      const w = (kind === "laugh" ? 14 : 11.5) * u * k, d = (kind === "laugh" ? 12 : 8.5) * u;
      const top = curve([mx - w, my - 3 * u], [mx, my - 1.2 * u], [mx + w, my - 3 * u], 10), bot = curve([mx + w, my - 3 * u], [mx, my - 3 * u + d * 1.25], [mx - w, my - 3 * u], 12);
      const shape = [...top, ...bot.slice(1)];
      p.poly(shape, L, 0);
      p.clip(shape, () => { p.poly([[mx - w, my - 4 * u], [mx + w, my - 4 * u], [mx + w, my + 0.6 * u], [mx - w, my + 0.6 * u]], "#fbfbfd", 0);
        if (kind === "laugh") p.ell(mx + 2 * u, my - 3 * u + d * 0.95, w * 0.42, d * 0.32, TONGUE, 0); });
      p.poly(shape, null, 2.8 * u); crease(); break;
    }
    case "o": p.ell(mx + 3 * u, my, 3.6 * u, 4.4 * u, L, 2.6 * u); break;
    case "O": { p.ell(mx, my + 2 * u, 8.5 * u * k, 11 * u, L, 3 * u); p.clip(ellPts(mx, my + 2 * u, 8.5 * u * k, 11 * u), () => p.poly([[mx - 9 * u, my - 10 * u], [mx + 9 * u, my - 10 * u], [mx + 9 * u, my - 6 * u], [mx - 9 * u, my - 6 * u]], "#fbfbfd", 0)); break; }
    case "wave": { const s: P2[] = []; for (let i = 0; i <= 14; i++) s.push([mx - 9 * u * k + i * 1.3 * u * k, my + 1.4 * u * Math.sin(i * 1.25)]); p.stroke(s, 2.8 * u, ink); break; }
    case "teeth":
      p.poly([[mx - 11 * u * k, my - 3.5 * u], [mx + 11 * u * k, my - 3.5 * u], [mx + 10 * u * k, my + 4 * u], [mx - 10 * u * k, my + 4 * u]], "#fbfbfd", 2.6 * u);
      p.stroke([[mx - 10.5 * u * k, my + 0.2 * u], [mx + 10.5 * u * k, my + 0.2 * u]], 1.2 * u, ink);
      for (const j of [-1, 0, 1]) p.stroke([[mx + j * 5.5 * u * k, my - 3.5 * u], [mx + j * 5.5 * u * k, my + 4 * u]], 1.1 * u, ink);
      break;
    case "lick": p.stroke(curve([mx - 9 * u * k, my - 2.6 * u], [mx, my + 3.6 * u], [mx + 9 * u * k, my - 2.6 * u], 10), 3.2 * u, ink); p.ell(mx + 6 * u * k, my + 3 * u, 3.4 * u, 4.4 * u, TONGUE, 2 * u); break;
  }
};

/** the mouth for this frame: the expression's mouth, or a natural speaking mouth when talk > 0. Small shapes only (we
 *  never gape): M closed lips, E wide and thin, O small and round, A a modest open; the opening grows a little with the
 *  voice level. Lips tint (when given) under closed mouths. */
export type Vis = "M" | "E" | "O" | "A";
const speak = (p: Pen, kind: MouthK, mx: number, my: number, u: number, talk: number, lips?: string, k = 1, vis: Vis = "A") => {
  const open = kind === "grin" || kind === "laugh" || kind === "O" || kind === "o" || kind === "teeth";
  if (talk > 0.1 && !open && vis !== "M") {
    const t = Math.min(1, talk);
    const [w0, h0] = vis === "E" ? [7.6 + 1.2 * t, 0.9 + 1.8 * t] : vis === "O" ? [3.6 + 1.1 * t, 2.4 + 2.4 * t] : [5.6 + 1.4 * t, 1.4 + 3.4 * t];
    const w = w0 * u * k, h = h0 * u, y0 = my - 0.8 * u;
    const shape = vis === "O" ? ellPts(mx, y0 + h * 0.5, w, h, 0, 360, 0, 28)
      : [...curve([mx - w, y0], [mx, y0 - 0.9 * u - h * 0.25], [mx + w, y0], 8), ...curve([mx + w, y0], [mx, y0 + 1.7 * h], [mx - w, y0], 10).slice(1)];
    if (lips) { p.g.globalAlpha = 0.5; p.poly(shape.map(([x, y]) => [mx + (x - mx) * 1.22, y0 + (y - y0) * 1.3 + (vis === "O" ? 0 : -0.4 * u)] as P2), lips, 0); p.g.globalAlpha = 1; }
    p.poly(shape, MOUTH, 0);
    if (vis !== "O" && t > 0.35) p.clip(shape, () => p.poly([[mx - w, y0 - 3 * u], [mx + w, y0 - 3 * u], [mx + w, y0 + 0.9 * u], [mx - w, y0 + 0.9 * u]], "#f4f2f0", 0)); // a sliver of top teeth
    p.poly(shape, null, 2.2 * u);
    return;
  }
  if (talk > 0.1 && !open && vis === "M") { // lips pressed while speaking (m, b, p)
    if (lips) { p.g.globalAlpha = 0.55; p.ell(mx, my + 0.3 * u, 6.2 * u * k, 2.4 * u, lips, 0); p.g.globalAlpha = 1; }
    p.stroke(curve([mx - 6 * u * k, my], [mx, my + 0.8 * u], [mx + 6 * u * k, my], 8), 3 * u, LASH);
    return;
  }
  if (lips && !open) { p.g.globalAlpha = 0.5; p.ell(mx, my + 1.6 * u, 6.5 * u * k, 2.6 * u, lips, 0); p.ell(mx, my - 1 * u, 6 * u * k, 1.4 * u, lips, 0); p.g.globalAlpha = 1; }
  mouth(p, kind, mx, my, u, k);
};

const nose = (p: Pen, x: number, y: number, u: number, facing: number) => {
  const s = facing || 1;
  p.g.globalAlpha = 0.14; p.ell(x - s * 2.5 * u, y + 2 * u, 3.6 * u, 4.5 * u, "#5a4878", 0); p.g.globalAlpha = 1;
  p.stroke(curve([x + s * 1.2 * u, y - 4 * u], [x + s * 3.2 * u, y + 2.6 * u], [x - s * 1.6 * u, y + 3.8 * u], 8), 1.7 * u, LASH);
};

const faceFront = (p: Pen, cx: number, cy: number, W: number, expr: Expr, facing: number, look: number, lid: number, brim: boolean,
  skin: string, moustache?: string, stout = false, glasses = false, fl: FaceLook = { iris: "#4a3426", brow: INK }, talk = 0, vis: Vis = "A") => {
  const u = W / 100, F = FACE[expr], fx = cx + 7 * u * facing;
  const ex = (TH ? 14.5 : 13) * u, ey = cy + (TH ? 3 : 0) * u;
  for (const side of [-1, 1]) {
    const x = fx + side * ex;
    const kind = eyeKind(F.eye[(facing ? side === facing : side > 0) ? 1 : 0], lid);
    eye(p, kind, x, ey, u, side, look, skin, fl);
    const [dI, dO] = F.brow, by = ey - (TH ? 13.5 : brim ? 17 : 19.5) * u;
    brow(p, x, by - (kind === "shock" || kind === "shockHalf" ? 5 * u : 0), u, side, dI * 0.8, dO * 0.8, fl.brow);
  }
  if (expr === "stern" || expr === "pained" || expr === "rage") { p.g.globalAlpha = 0.3; for (const s of [-1, 1]) p.stroke([[fx + s * 2 * u, ey - 19 * u], [fx + s * 1.2 * u, ey - 13 * u]], 1.3 * u, LASH); p.g.globalAlpha = 1; }
  if (glasses && TH) { // thick rounded black frames around the ringed eyes
    for (const side of [-1, 1]) p.poly(rrect(fx + side * ex - 12.5 * u, ey - 11.5 * u, fx + side * ex + 12.5 * u, ey + 11 * u, 4.5 * u), null, 3.8 * u);
    p.stroke([[fx - ex + 12.5 * u, ey - 3 * u], [fx + ex - 12.5 * u, ey - 3 * u]], 3.4 * u);
  } else if (glasses) {
    for (const side of [-1, 1]) {
      const r = rrect(fx + side * ex - 11.5 * u, ey - 8.5 * u, fx + side * ex + 11.5 * u, ey + 8 * u, 3 * u);
      p.g.globalAlpha = 0.1; p.poly(r, "#cfe8ff", 0); p.g.globalAlpha = 1; // faint lens tint
      p.poly(r, null, 2.6 * u);
    }
    p.stroke(curve([fx - ex + 11.5 * u, ey - 2.5 * u], [fx, ey - 4.5 * u], [fx + ex - 11.5 * u, ey - 2.5 * u], 6), 2.4 * u);
  }
  if (!TH) nose(p, fx + 1.5 * u * facing, cy + 9 * u, u, facing);
  const mx = cx + 8 * u * facing, my = cy + (TH ? 24 : 21) * u;
  if (TH) { speak(p, F.mouth === "wave" ? "frown" : F.mouth, mx, my, u, talk, undefined, 0.72, vis); }
  else if (fl.lashes) { p.g.globalAlpha = 0.16; for (const s of [-1, 1]) p.ell(fx + s * 21 * u, cy + 11 * u, 7 * u, 4.5 * u, "#e0607a", 0); p.g.globalAlpha = 1; } // blush
  if (!TH) speak(p, F.mouth, mx, my, u, talk, fl.lips, 1, vis);
  if (moustache && TH) { // heavy brush moustache
    for (const s of [-1, 1]) taper(p, [mx + s * 1 * u, cy + 16 * u], [mx + s * (stout ? 15 : 12) * u, cy + 20 * u], 7.5 * u, 3.5 * u, moustache);
  } else if (moustache) for (const s of [-1, 1])
    taper(p, [mx + s * 1.5 * u, cy + 15 * u], [mx + s * (stout ? 18 : 14) * u, cy + (stout ? 13.5 : 17) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(cx + 40 * u * (facing || 1), cy - 22 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

const faceSide = (p: Pen, hx: number, hy: number, W: number, expr: Expr, lid: number, brim: boolean, skin: string, moustache?: string, stout = false,
  glasses = false, fl: FaceLook = { iris: "#4a3426", brow: INK }, talk = 0, vis: Vis = "A") => {
  const u = W / 100, F = FACE[expr], ex = hx + 27 * u, ey = hy;
  const kind = eyeKind(F.eye[1], lid);
  eye(p, kind, ex, ey, u, 1, 0.7, skin, fl);
  const by = ey - (brim ? 15 : 16.5) * u, [dI, dO] = F.brow;
  brow(p, ex, by - (kind === "shock" ? 5 * u : 0), u, 1, dI, dO, fl.brow);
  if (glasses) { p.poly(rrect(ex - 10.5 * u, ey - 8 * u, ex + 10.5 * u, ey + 8 * u, 3 * u), null, 2.6 * u); p.stroke([[ex - 10.5 * u, ey - 3 * u], [hx - 20 * u, ey - 5 * u]], 2.2 * u); }
  p.stroke(curve([hx + 41 * u, hy + 1 * u], [hx + 46 * u, hy + 9 * u], [hx + 40 * u, hy + 11 * u], 8), 1.8 * u, LASH); // nose hook at the front edge
  speak(p, F.mouth, hx + 33 * u, hy + 22 * u, u, talk, fl.lips, 0.62, vis);
  if (moustache) taper(p, [hx + 41 * u, hy + 15.5 * u], [hx + 25 * u, hy + (stout ? 13.5 : 18) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(hx - 30 * u, hy - 24 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

const faceLook = (o: Outfit): FaceLook => ({ iris: o.iris ?? "#4a3426", brow: o.hair ? mix(shade(o.hair, 0.95), o.skin ?? "#ffffff", 0.18) : INK, lashes: o.lashes, lips: o.lips });

// ---------------- hats ----------------
const BONNET_BRIM = "#d6b46a";
const hatOn = (p: Pen, o: Outfit, hp: P2[], H: Blob, cx: number, hc: number, light: number, seed: number, facing: number, side: boolean) => {
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, crown = hc - H.b, ow = 0.85 * 5 * u;
  const a = H.rot + rad(4 * (rnd(seed, 20) - 0.5)); // tilt with the head, +-2 deg extra
  const R = (pts: P2[]) => rotPts(pts, a, cx, hc);
  const sag = (yb: number, wb: number): P2[] => {
    const base: P2[] = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; base.push([cx + wb * (2 * t - 1), yb + 3 * u * (1 - (2 * t - 1) ** 2)]); }
    return base;
  };
  if (o.hat === "shako" || o.hat === "shako_tall") {
    const tall = o.hat === "shako_tall", yb = crown + 0.25 * HH, ht = (tall ? 0.66 : 0.56) * HH, wb = 46 * u, wt = 52 * u;
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, "#3a3d47", "#24262d", light, wt, 0.4);
    if (tall) p.clip(body, () => p.band(R([[cx - wt - 5 * u, yb - ht + 0.07 * HH], [cx + wt + 5 * u, yb - ht + 0.07 * HH]]), "#e8c45a", 0.06 * HH, 1.5 * u));
    p.poly(body, null, ow);
    const deg = (a * 180) / Math.PI;
    if (side) {
      p.poly(R([[cx + 36 * u, yb - 1 * u], [cx + 60 * u, yb + 8 * u], [cx + 34 * u, yb + 6 * u]]), "#16171b", 2.5 * u);
      const [tx, ty] = R([[cx + 24 * u, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u);
    } else {
      const [px, py] = R([[cx + 3 * u * facing, yb + 3 * u]])[0];
      p.ell(px, py, 34 * u, 0.045 * HH, "#16171b", 2.5 * u, 0, 180, deg); // peak
      const [bx, by] = R([[cx, yb - 0.45 * ht]])[0];
      p.ell(bx, by, 7 * u, 6 * u, tall ? "#e8c45a" : "#c9ccd2", 2 * u, 0, 360, deg); // badge plate
      p.arc(bx, by, 3.5 * u, 2.8 * u, 200, 500, 1.6 * u);
      const [tx, ty] = R([[cx, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u); // green tuft
    }
  } else if (o.hat === "cap" || o.hat === "hair") {
    const cut = crown + (o.hat === "cap" ? 0.3 : side ? 0.3 : 0.42) * HH; // profile: hairline above the brow so the eye reads
    const keep = (x: number, y: number) => y < cut || (side && o.hat === "hair" && x < cx - 6 * u && y < hc + 0.42 * H.b);
    // start the arc at the first kept point after a dropped one, so the kept run is contiguous and the cut closes it
    const n = hp.length, startIdx = Math.max(0, hp.findIndex(([x, y], i) => keep(x, y) && !keep(hp[(i + n - 1) % n][0], hp[(i + n - 1) % n][1])));
    const arc = [...hp.slice(startIdx), ...hp.slice(0, startIdx)].filter(([x, y]) => keep(x, y))
      .map(([x, y]) => [cx + (x - cx) * 1.03, hc + (y - hc) * 1.03] as P2);
    if (arc.length < 3) return;
    if (o.hat === "hair") { // scalloped lower edge
      const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0];
      for (let i = 1; i < 6; i++) arc.push([x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6 + (i % 2 ? 4 * u : 0)]);
    }
    const col = o.hat === "cap" ? o.cap! : o.hair!;
    p.shadedFill(arc, col, mul(col, SH_FELT), light, H.a, 0.35);
    p.poly(arc, null, ow);
    if (o.hat === "hair") {
      const s = side ? -1 : facing || 1;
      p.stroke([[cx + s * 10 * u, cut - 30 * u], [cx + s * 2 * u, cut - 12 * u]], 1.2 * u);
    }
    if (o.hat === "cap") {
      const deg = (a * 180) / Math.PI;
      if (side) p.poly(R([[cx + 40 * u, cut - 2 * u], [cx + 74 * u, cut + 4 * u], [cx + 40 * u, cut + 6 * u]]), shade(col, 0.8), ow);
      else {
        const s = facing || (rnd(seed, 21) < 0.5 ? -1 : 1), [px, py] = R([[cx + s * 4 * u, cut + 1.5 * u]])[0];
        p.ell(px, py, 32 * u, 0.06 * HH, shade(col, 0.8), ow, 0, 180, deg);
      }
    }
  } else if (o.hat === "tophat") {
    const yb = crown + 0.22 * HH, ht = 0.8 * HH, wb = 0.31 * W, wt = 0.33 * W, col = "#2e2a36";
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, col, mul(col, SH_FELT), light, wt, 0.4);
    p.clip(body, () => p.band(R([[cx - wt - 4 * u, yb - 0.13 * HH], [cx + wt + 4 * u, yb - 0.13 * HH]]), shade(o.jacket, 0.9), 0.14 * HH, 0.8 * u));
    p.poly(body, null, ow);
    const [bx, by] = R([[cx, yb + 1 * u]])[0];
    p.ell(bx, by, 0.45 * W, 0.05 * HH, "#1d1b22", ow, 0, 360, (a * 180) / Math.PI);
  } else if (o.hat === "bonnet") {
    const [bx, by] = R([[cx + (side ? 6 * u : 0), crown + 0.16 * HH]])[0];
    p.arc(bx, by, 0.5 * W, 0.2 * HH, 200, 340, 7 * u, BONNET_BRIM);
    p.arc(bx, by, 0.5 * W + 3.5 * u, 0.2 * HH + 3.5 * u, 200, 340, 1.2 * u);
    const cy = hc + H.b * 0.98;
    p.stroke([[cx - 14 * u, cy - 4 * u], [cx, cy + 2 * u], [cx + 14 * u, cy - 4 * u]], 2 * u, BONNET_BRIM);
  }
};

// ---------------- bodies ----------------
export type Arms = [P2[], P2[]];
/** held prop; for the hammer the number is the strike 0 (raised) .. 1 (struck) */
export type Prop = null | "icecream" | "shako" | "book" | "paper" | "drawing" | ["hammer", number];

const BUILD: Record<Build, { a: number; torso: number; legs: number; tw: number }> = {
  // v3: thumbnail proportions (bigger heads, shorter legs): adult ~3.05 head-heights, kid ~2.55
  adult: REF ? { a: 118, torso: 1.1, legs: 1.4, tw: 0.8 } : { a: 132, torso: 1.0, legs: 1.05, tw: 0.8 },   // ref: characters.md 2.1
  stout: REF ? { a: 118, torso: 1.15, legs: 1.32, tw: 0.92 } : { a: 132, torso: 1.05, legs: 0.98, tw: 0.92 },
  kid: REF ? { a: 112, torso: 0.85, legs: 1.0, tw: 0.72 } : { a: 124, torso: 0.78, legs: 0.77, tw: 0.74 },
};

export type FrontOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stroll" | "stand" | "sit" | "fall"; look?: number; blink?: boolean | number; lift?: number;
  prop?: Prop; tilt?: number; headTilt?: number; wave?: number;
  /** v3 acting poses */
  gesture?: "point" | "cross" | "think" | "hold" | "open" | "shrug" | "lift" | "fists";
  /** speaking: voice level 0..1 and the current mouth shape */
  talk?: number; vis?: Vis;
  /** canvas angle the key light comes FROM (painted crescent + thick outline side) */
  light?: number; facing?: -1 | 0 | 1; seed?: number;
  /** continuous face (engine/mood.ts): overrides the expression's face (ref style only) */
  mood?: Mood;
  /** premium drawing (opt-in, ref style only): clumped hair (engine/hair.ts), richer faces, bendy arms with hands */
  premium?: Premium;
};
/** premium card drawing, every part opt-in so earlier episodes stay bit-exact.
 *  hair: layered clump hair; swing: hair lag in radians (engine/life.ts lagOf of the head tilt);
 *  face: lidded white eyes, cheeks, nose, mouth shapes, extras (needs `mood`); arms: tapered bendy arms + shaped hands;
 *  chin: soft shadow of the head on the torso */
export type Premium = { hair?: boolean | "clump"; swing?: number; face?: boolean; arms?: boolean; chin?: boolean; hands?: string };

export type SideOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stand" | "swing" | "push"; blink?: boolean | number; stomp?: number; pose?: number;
  /** step length as a multiple of 0.8 m (370 units): matches 1.6 m/s at 2 steps/s; scale by the view's foreshortening */
  stride?: number; light?: number; seed?: number;
  /** push mode: where the hands land at pose 1, in final canvas units (e.g. the swing kid's back) */
  hand?: [number, number];
  premium?: Premium;
};

/** two-bone leg, knee bending forward (+x) */
const ik = (hip: P2, ank: P2, l1: number, l2: number): P2 => {
  const dx = ank[0] - hip[0], dy = ank[1] - hip[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.atan2(dy, dx) - A;
  return [hip[0] + l1 * Math.cos(k), hip[1] + l1 * Math.sin(k)];
};

/** hip height of the seated kid in `swing` mode (design units); swingKid seats the torso bottom on the plank */
const SWING_HIP = 733;

/** side view facing screen-right; march footfalls land at phase 0 (near foot) and 0.5 (far foot), like the front view.
 *  The stance foot is planted: it slides back at exactly the walking speed while the hip rises and falls over it. */
/** rope + seat + seated kid on a 700 x 2300 canvas; the pivot is design (350, 20); kid drawn at 0.92 scale */
export const swingKid = (p: Pen, o: Outfit, kick: number, expr: Expr, light = DEF_LIGHT, blink: number = 0) => {
  const rope = 1830, k = 1.1, HH = 2 * headBlob(5, BUILD[o.build ?? "adult"].a, 1).b;
  // two ropes from the pivot to the ends of a wide plank, the kid framed between them: a single rope behind the kid
  // ended at the cap and read as a hanging. Far rope behind the kid, near rope drawn over (clear of the face).
  const seat = rope + 18, x0 = 150, x1 = 550;
  p.line([[350, 20], [x0 + 16, seat + 4]], "#a07a4c", 10);
  p.poly(rrect(x0, seat, x1, seat + 36, 10), "#b5653f", 9);
  const g = p.g;
  g.save();
  g.translate(350 - 300 * k, rope + 18 - (SWING_HIP + 0.12 * HH) * k);
  g.scale(k, k);
  bodySide(new Pen(g), o, { expr, mode: "swing", pose: kick, light, seed: 5, blink });
  g.restore();
  p.line([[350, 20], [x1 - 16, seat + 4]], "#a07a4c", 10);
};

// ---------------- effects ----------------
export const fxNote = (p: Pen, kind: number, col = "#1f2a44") => {
  p.ell(70, 200, 46, 34, col, 8, 0, 360, -20);
  p.stroke([[110, 190], [110, 40]], 14);
  if (kind === 0) p.poly([[110, 40], [170, 70], [170, 110], [110, 82]], col, 8);
  else {
    p.ell(150, 170, 40, 30, col, 8, 0, 360, -20);
    p.stroke([[186, 160], [186, 20]], 14);
    p.poly([[110, 40], [186, 20], [186, 50], [110, 70]], col, 8);
  }
};

/** spark / impact star on a 500 x 500 canvas; t in 0..1 */
export const fxBurst = (p: Pen, t: number, col = "#fff3b0", rays = 10, r0 = 40, r1 = 230) => {
  const c = 250, e = 1 - (1 - t) ** 3;
  for (let i = 0; i < rays; i++) {
    const a = rad((i * 360) / rays + 7 * (i % 2)), ra = r0 + (r1 - r0) * e * (0.75 + 0.25 * (i % 2));
    p.poly([[c + r0 * 0.5 * Math.cos(a + 0.18), c + r0 * 0.5 * Math.sin(a + 0.18)], [c + ra * Math.cos(a), c + ra * Math.sin(a)],
      [c + r0 * 0.5 * Math.cos(a - 0.18), c + r0 * 0.5 * Math.sin(a - 0.18)]], col, Math.max(3, 8 * (1 - t)));
  }
  if (t < 0.5) p.ell(c, c, r0 * (1.4 - t), r0 * (1.4 - t), WHITE, 8);
};

/** water splash crown on an 800 x 800 canvas; t in 0..1 */
export const fxSplash = (p: Pen, t: number) => {
  const c = 400, size = 800, rise = Math.sin(Math.min(1, t * 1.3) * Math.PI);
  const blue = "#bfe8ff", deep = "#6cc0f0";
  if (rise > 0.02) {
    const pts: P2[] = [];
    for (let i = 0; i < 19; i++) {
      const h = (i % 2 ? 260 : 130) * rise * (0.7 + 0.3 * Math.sin(i * 1.7));
      pts.push([c - 330 + (660 * i) / 18, size - 120 - h]);
    }
    p.poly([...pts, [c + 330, size - 90], [c - 330, size - 90]], blue, 10);
    p.ell(c, size - 100, 360, 46, deep, 10);
  }
  for (let i = 0; i < 8; i++) {
    const a = rad(200 + i * 18), d = 120 + 380 * t, y = size - 160 + d * Math.sin(a) + 520 * t * t, r = 26 * (1 - t) + 6;
    if (t > 0.08 && y < size - 40) p.ell(c + d * Math.cos(a), y, r, r * 1.25, blue, 7);
  }
};

/** dust puff on a 300 x 300 canvas; t in 0..1 */
export const fxPuff = (p: Pen, t: number) => {
  for (let i = 0; i < 5; i++) {
    const a = rad(160 + i * 55), d = 40 + 70 * t, r = (34 + 20 * (i % 2)) * (1 - 0.6 * t);
    p.ell(150 + d * Math.cos(a), 180 + d * 0.45 * Math.sin(a), r, r * 0.8, `rgba(238,225,205,${(1 - t).toFixed(3)})`, 0);
  }
};

/** circling stars on a 420 x 210 canvas */
export const fxStars = (p: Pen, t: number) => {
  for (let i = 0; i < 4; i++) {
    const a = t * Math.PI * 2 + (i * Math.PI) / 2, x = 210 + 150 * Math.cos(a), y = 110 + 40 * Math.sin(a), pts: P2[] = [];
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 14 : 34, b = rad(k * 36 - 90); pts.push([x + r * Math.cos(b), y + r * Math.sin(b)]); }
    p.poly(pts, "#ffd84a", 6);
  }
};

/** three jittering strain ticks on a 300 x 300 canvas */
export const fxCreak = (p: Pen, t: number) => {
  const j = 6 * Math.sin(t * 40);
  for (const a of [-30, 0, 30]) {
    const b = rad(a - 90);
    p.stroke([[150 + 70 * Math.cos(b) + j, 230 + 70 * Math.sin(b)], [150 + 100 * Math.cos(b) + 10 + j, 230 + 100 * Math.sin(b)],
      [150 + 130 * Math.cos(b) + j, 230 + 130 * Math.sin(b)]], 10);
  }
};

/** flat water ring (drawn top-down) on a 600 x 600 canvas; t in 0..1 */
export const fxRing = (p: Pen, t: number) => {
  // thin light water rings (white crest, pale blue trailing rings), thinning as they spread
  const g = p.g;
  for (let k = 0; k < 3; k++) {
    const u = t - k * 0.22;
    if (u <= 0 || u >= 1) continue;
    g.beginPath(); g.ellipse(300, 300, 60 + 230 * u, 60 + 230 * u, 0, 0, Math.PI * 2);
    g.strokeStyle = k === 0 ? "#f6fcff" : "#cfe8fa"; g.lineWidth = 9 * (1 - u) + 3; g.stroke();
  }
};

/** text-free sign on a 700 x 520 canvas: "no marching in step on the bridge". A bridge (deck + arch + piers), four
 *  identical pairs of marching legs in the same stride (in step), a bold red X over all of it. */
export const fxSign = (p: Pen) => {
  const g = p.g, RED = "#d42f2f";
  p.poly(rrect(14, 14, 686, 506, 40), "#f6ecd2", 0);
  p.poly(rrect(14, 14, 686, 506, 40), null, 14);
  // bridge: deck, stone arch underneath, two piers
  p.poly(rrect(70, 352, 630, 384, 8), "#8a5a3a", 9);
  g.beginPath(); g.moveTo(112, 470); g.quadraticCurveTo(350, 300, 588, 470);
  g.strokeStyle = INK; g.lineWidth = 16; g.lineCap = "round"; g.stroke();
  for (const x of [88, 612]) p.poly(rrect(x - 16, 384, x + 16, 470, 4), "#8a5a3a", 9);
  // four identical soldiers' legs mid-stride: same leg forward on every one = in step
  for (const x of [150, 278, 406, 534]) {
    p.poly(rrect(x - 30, 150, x + 30, 214, 14), "#357650", 9);                  // coat hem
    p.stroke([[x - 8, 210], [x + 34, 262], [x + 46, 338]], 15, INK);           // front leg
    p.stroke([[x + 6, 210], [x - 12, 274], [x - 36, 336]], 15, INK);           // back leg
    p.poly(rrect(x + 30, 330, x + 74, 350, 9), INK, 0);                          // boots point forward
    p.poly(rrect(x - 52, 328, x - 8, 348, 9), INK, 0);
  }
  // big red X
  for (const [a, b] of [[[96, 70], [604, 452]], [[604, 70], [96, 452]]] as [[number, number], [number, number]][]) {
    p.stroke([a, b], 58, "#ffffff");
    p.stroke([a, b], 42, RED);
  }
};

/** soft cartoon cloud on a 600 x 300 canvas */
export const fxCloud = (p: Pen, seed: number) => {
  const blobs: [number, number, number][] = [[150, 190, 80], [250, 150, 105], [360, 160, 95], [450, 195, 70], [300, 210, 90]];
  for (const [x, y, r] of blobs) p.ell(x + ((seed * 37) % 20) - 10, y, r, r * 0.8, "#ffffff", 0);
  p.ell(300, 235, 230, 40, "#ffffff", 0);
};

/** cast shadow on a 128 x 256 canvas: dark soft contact pool at the feet (y 205) and a softer tail that runs up the
 *  canvas = away from the sun, fading with distance; multiply colour (sRGB-encoded linear ratio), white = no change */
export const fxShadow = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 256);
  g.save(); g.filter = "blur(9px)";
  const lg = g.createLinearGradient(0, 205, 0, 22);
  lg.addColorStop(0, mix(col, WHITE, 0.08)); lg.addColorStop(0.55, mix(col, WHITE, 0.3)); lg.addColorStop(1, mix(col, WHITE, 0.85));
  g.fillStyle = lg;
  g.beginPath(); g.moveTo(40, 205); g.bezierCurveTo(36, 120, 46, 50, 64, 30); g.bezierCurveTo(82, 50, 92, 120, 88, 205); g.closePath(); g.fill();
  g.fillStyle = col; g.beginPath(); g.ellipse(64, 205, 30, 17, 0, 0, Math.PI * 2); g.fill();
  g.restore();
};

/** tight contact shadow right under the feet on a 128 x 128 canvas: dark core, short fall-off (multiply colour) */
export const fxContact = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.32, 0.02], [0.5, 0.22], [0.66, 0.58], [0.82, 0.88], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};

/** floating wooden plank, side-on, on a 320 x 110 canvas */
export const fxPlank = (p: Pen) => {
  p.poly(rrect(14, 30, 306, 78, 10), "#a8744a", 9);
  p.line([[40, 46], [150, 44], [270, 50]], "#7d5234", 4);
  p.line([[60, 62], [200, 64], [284, 60]], "#7d5234", 4);
  p.dot(36, 54, 5, INK); p.dot(284, 54, 5, INK);
};

/** floating marching drum (no text) on a 260 x 240 canvas: white shell, red hoops, ink zig-zag cord */
export const fxDrum = (p: Pen) => {
  p.poly(rrect(40, 70, 220, 190, 16), "#f1ece0", 9);
  p.poly(rrect(32, 58, 228, 86, 12), "#c9373a", 8);
  p.poly(rrect(32, 176, 228, 204, 12), "#c9373a", 8);
  p.line([[52, 88], [82, 172], [112, 88], [142, 172], [172, 88], [202, 172]], INK, 6);
  p.ell(130, 58, 98, 18, "#f7f3ea", 8);
};

/** soft ground contact blob on a 128 x 128 canvas, multiply colour (sRGB-encoded linear ratio) in the centre */
export const fxBlob = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  // soft contact shadow: flat core, then a long smooth (roughly gaussian) fall-off to white = no change
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.5, 0.04], [0.64, 0.18], [0.76, 0.42], [0.87, 0.72], [0.95, 0.92], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};

// ======================= v3 characters (Part 2+): shaded heads, real hair, tailored clothes, sleeves + glove hands =======================
/** ink-rimmed tube (sleeve, trouser leg) */
const tube = (p: Pen, pts: P2[], w: number, fill: string, rim: number) => { p.stroke(pts, w + 2 * rim, INK); p.stroke(pts, w, fill); };
/** cartoon glove hand at the wrist, pointing along `ang` (radians, canvas); kind: rest (relaxed mitten), open (wave), fist (holding) */
const glove = (p: Pen, at: P2, ang: number, u: number, kind: "rest" | "open" | "fist" | "point", far = false, mirror = 1, col = "#ffffff") => {
  const fill = far ? mul(col, [0.86, 0.84, 0.9]) : col, ol = 2.1 * u, deg = (ang * 180) / Math.PI;
  const R = (dx: number, dy: number): P2 => [at[0] + dx * Math.cos(ang) - dy * Math.sin(ang), at[1] + dx * Math.sin(ang) + dy * Math.cos(ang)];
  if (kind === "open") {
    for (const [a, l] of [[-0.42, 10], [-0.14, 11.5], [0.14, 11], [0.42, 9]] as const) {
      const base = R(7 * u, a * 10 * u), tip = R((7 + l) * u, a * 16 * u);
      p.stroke([base, tip], 5.4 * u + 2 * ol, INK); p.stroke([base, tip], 5.4 * u, fill);
    }
  }
  if (kind === "point") { const base = R(8 * u, -2 * u), tip = R(22 * u, -2.6 * u); p.stroke([base, tip], 5 * u + 2 * ol, INK); p.stroke([base, tip], 5 * u, fill); }
  const fistish = kind === "fist" || kind === "point";
  const [px, py] = R(fistish ? 5 * u : 7 * u, 0);
  p.ell(px, py, fistish ? 7.2 * u : 8.2 * u, fistish ? 7.4 * u : 7.6 * u, fill, ol, 0, 360, deg);
  const [tx, ty] = R(4.5 * u, -7 * u * mirror);
  p.ell(tx, ty, 4.6 * u, 2.9 * u, fill, ol, 0, 360, deg - 35 * mirror);
  if (kind === "rest") { const a = R(10 * u, -2 * u), b = R(13.5 * u, -1 * u); p.stroke([a, b], 1.3 * u); }
};
/** a sleeve along pts (shoulder .. wrist): coat tube, white shirt cuff for the last 4u, glove at the wrist */
const sleeve = (p: Pen, pts: P2[], w: number, col: string, rim: number, u: number, kind: "rest" | "open" | "fist" | "point", far = false, mirror = 1, skin = "#ffffff") => {
  const a = pts[pts.length - 2], b = pts[pts.length - 1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const c0: P2 = [b[0] - Math.cos(ang) * 4 * u, b[1] - Math.sin(ang) * 4 * u];
  tube(p, [...pts.slice(0, -1), c0], w, col, rim);
  tube(p, [c0, b], w * 0.84, far ? "#dcd8e4" : "#f4f2f6", 1.9 * u);
  glove(p, b, ang, u * 1.22, kind, far, mirror, skin);
};
const shoe = (p: Pen, x: number, y: number, dir: number, u0: number, col = SHOE) => {
  const u = u0 * 1.2;
  p.poly([[x - dir * 6 * u, y - 7 * u], [x + dir * 9 * u, y - 7.5 * u], [x + dir * 15 * u, y - 3 * u], [x + dir * 15 * u, y], [x - dir * 7 * u, y]], col, 2.2 * u);
  p.stroke([[x - dir * 3 * u, y - 5.5 * u], [x + dir * 7 * u, y - 6 * u]], 1.4 * u, mix(col, "#ffffff", 0.25));
};

/** v3 head: soft 3D sphere shading (bright toward the light, cool lavender at the far edge) */
const headFill = (p: Pen, hp: P2[], H: Blob, light: number, skin = "#ffffff") => {
  const g = p.g, n = hp.length;
  if (TH) {
    let x0 = 0, y0 = 0;
    for (const [x, y] of hp) { x0 += x / n; y0 += y / n; }
    const [gx, gy] = p.P(x0 + Math.cos(light) * 0.42 * H.a, y0 + Math.sin(light) * 0.42 * H.a);
    const gr = g.createRadialGradient(gx, gy, 0, gx, gy, 1.5 * H.a);
    gr.addColorStop(0, mix(skin, "#ffffff", 0.45)); gr.addColorStop(0.42, mix(skin, "#ffffff", 0.12)); gr.addColorStop(0.72, mul(skin, [0.86, 0.84, 0.88]));
    gr.addColorStop(1, mul(skin, [0.52, 0.48, 0.56]));
    p.path(hp, true); g.fillStyle = gr; g.fill();
    return;
  }
  let cx = 0, cy = 0;
  for (const [x, y] of hp) { cx += x / n; cy += y / n; }
  const [gx, gy] = p.P(cx + Math.cos(light) * 0.36 * H.a, cy + Math.sin(light) * 0.36 * H.a);
  const gr = g.createRadialGradient(gx, gy, 0, gx, gy, 1.32 * H.a);
  gr.addColorStop(0, mix(skin, "#ffffff", 0.32)); gr.addColorStop(0.5, mix(skin, "#ffffff", 0.1)); gr.addColorStop(0.78, skin); gr.addColorStop(1, mul(skin, [0.78, 0.7, 0.78]));
  p.path(hp, true); g.fillStyle = gr; g.fill();
};
/** ear (front view at the side of the head, side view on the head); skin + an inner fold */
const ear = (p: Pen, x: number, y: number, u: number, s: number, skin: string) => {
  p.ell(x, y, 7.5 * u, 11 * u, mul(skin, [0.95, 0.9, 0.92]), 2.2 * u);
  p.arc(x - s * 0.5 * u, y + 0.5 * u, 3.6 * u, 6.5 * u, s > 0 ? 250 : -70, s > 0 ? 430 : 110, 1.4 * u, mul(skin, [0.62, 0.5, 0.55]));
};

/** v3 hair (front): the skull cap plus a fringe built from soft locks that sweep from a side part; returns the outline,
 *  the flow curves (part -> lock tips) and the part point */
type HairShape = { pts: P2[]; flow: P2[][]; edge: P2[] };
/** ref hair (user 2026-11-22: "curved and smooth, not edgy"): a rounded cap a little larger than the skull, a soft swooping
 *  hairline (curtain bangs for long hair, three round scallops for the bob), rounded side ends tucked toward the temples,
 *  soft round lumps on the crown for "messy" instead of spikes. Only smooth quadratic curves, no tips. */
const smoothHair = (o: Outfit, H: Blob, cx: number, hc: number, facing: number): HairShape => {
  const st = o.hairStyle ?? "bowl", u = (2 * H.a) / 100, a = H.a, b = H.b, sw = facing || 1;
  const C = { bowl: [0.04, 0.36, 0.66, 0.18], messy: [-0.02, 0.4, 0.7, 0.3], slick: [-0.1, 0.5, 0.86, 0.1], long: [0.1, 0.12, 0.8, 0], bob: [0.14, 0.26, 0.52, 0] }[st];
  const cap = blobPts(cx, hc, { ...H, a: a * 1.05, b: b * 1.07, noise: 0, asym: H.asym * 0.5 }), n = cap.length, sideY = hc + C[0] * b;
  let arc: P2[] = [];
  for (let k = Math.floor(n / 4); k <= n + Math.floor(n / 4); k++) { const q = cap[k % n]; if (q[1] <= sideY) arc.push(q); else if (arc.length) break; }
  if (st === "messy") arc = arc.map(([x, y]) => { // soft round lumps on the crown
    const ang = Math.atan2(y - hc, x - cx), up = Math.max(0, -Math.sin(ang)), bump = 5.5 * u * up * Math.max(0, Math.sin(ang * 4 + 0.6 * sw)) ** 2;
    return [x + Math.cos(ang) * bump, y + Math.sin(ang) * bump] as P2;
  });
  const Lp = arc[0], Rp = arc[arc.length - 1], Tr: P2 = [cx + 0.8 * a, hc - C[1] * b], Tl: P2 = [cx - 0.8 * a, hc - C[1] * b], edge: P2[] = [];
  const endR: P2 = [Rp[0] - 10 * u, Rp[1] + 1 * u], endL: P2 = [Lp[0] + 10 * u, Lp[1] + 1 * u];
  edge.push(...curve(Rp, [Rp[0] - 1 * u, Rp[1] + 9 * u], endR, 6).slice(1), ...curve(endR, [Tr[0] - 1 * u, (endR[1] + Tr[1]) / 2], Tr, 6).slice(1));
  if (st === "long") { // curtain bangs parted near the middle
    const M: P2 = [cx + sw * 0.08 * a, hc - C[2] * b];
    edge.push(...curve(Tr, [cx + 0.5 * a, hc - 0.2 * b], M, 10).slice(1), ...curve(M, [cx - 0.5 * a, hc - 0.2 * b], Tl, 10).slice(1));
  } else if (st === "bob") { // three round scallops
    const y0 = hc - C[2] * b, P = [Tr, [cx + 0.27 * a, y0] as P2, [cx - 0.27 * a, y0] as P2, Tl];
    for (let j = 0; j < 3; j++) edge.push(...curve(P[j], [(P[j][0] + P[j + 1][0]) / 2, Math.max(P[j][1], P[j + 1][1]) + 6 * u], P[j + 1], 8).slice(1));
  } else { // one soft swoop, lower on the sweep side
    const midY = hc - C[2] * b;
    edge.push(...curve(Tr, [cx + sw * C[3] * a, midY], Tl, 14).slice(1)); // curve() passes through its middle point
  }
  edge.push(...curve(Tl, [Tl[0] + 1 * u, (endL[1] + Tl[1]) / 2], endL, 6).slice(1), ...curve(endL, [Lp[0] + 1 * u, Lp[1] + 9 * u], Lp, 6).slice(1, -1));
  return { pts: [...arc, ...edge], flow: [], edge };
};
const hairShape = (o: Outfit, H: Blob, cx: number, hc: number, facing: number): HairShape => {
  if (REF) return smoothHair(o, H, cx, hc, facing);
  const st = o.hairStyle ?? "bowl", u = (2 * H.a) / 100, b = H.b, a = H.a, sw = facing || 1;
  const hp = blobPts(cx, hc, { ...H, a: a * 1.05, b: b * 1.06, noise: 0.004 }), n = hp.length;
  const sideY = hc + (REF ? (st === "long" || st === "bob" ? 0.05 : -0.12) : st === "slick" ? 0.0 : st === "messy" ? 0.1 : st === "long" ? -0.05 : 0.16) * b; // ref: hair stays high, forehead and brows clear
  const arc: P2[] = [];
  for (let k = Math.floor(n / 4); k <= n + Math.floor(n / 4); k++) { const q = hp[k % n]; if (q[1] <= sideY) arc.push(q); else if (arc.length) break; }
  const Lp = arc[0], Rp = arc[arc.length - 1];
  const crownPt: P2 = [cx - sw * 0.36 * a, hc - 0.98 * b]; // side part
  const flow: P2[][] = [], edge: P2[] = [];
  const locks = (x0: number, x1: number, yRoot: number, spec: [number, number, number][]) => {
    // spec: [relative width, tip length (u), sweep (u)] from x0 to x1
    const tot = spec.reduce((s, q) => s + q[0], 0);
    let x = x0;
    for (const [w, len, swp] of spec) {
      const xe = x + ((x1 - x0) * w) / tot, xm = (x + xe) / 2, tip: P2 = [xm + swp, yRoot + len * u];
      const d = xe > x ? 1 : -1;
      edge.push(...curve([x, yRoot], [x + swp * 0.35 + d * 1 * u, (yRoot + tip[1]) / 2 + 1.5 * u], [tip[0] - d * 1.6 * u, tip[1] - 0.6 * u], 6).slice(1));
      edge.push([tip[0], tip[1]]);
      edge.push(...curve([tip[0] + d * 1.6 * u, tip[1] - 0.8 * u], [xe + swp * 0.55, (yRoot + tip[1]) / 2 - 1 * u], [xe, yRoot + 1.5 * u], 6));
      flow.push(curve(crownPt, [(crownPt[0] + tip[0]) / 2 + swp * 1.2, (crownPt[1] + tip[1]) / 2 - 4 * u], tip, 10));
      x = xe;
    }
  };
  const xr = cx + 0.84 * a, xl = cx - 0.84 * a;
  if (st === "long" && !SMOOTH) { // middle-side part, the hair sweeps away from the face to both temples, no bangs
    const pt: P2 = [cx + 0.14 * a * sw, hc - 0.72 * b];
    edge.push(...curve([Rp[0] - 6 * u, Rp[1]], [cx + 0.78 * a, hc - 0.55 * b], pt, 10).slice(1), ...curve(pt, [cx - 0.78 * a, hc - 0.55 * b], [Lp[0] + 6 * u, Lp[1]], 10).slice(1, -1));
    for (const s of [-1, 1]) for (const k of [0.35, 0.7]) flow.push(curve([pt[0], pt[1] - 6 * u], [cx + s * k * a, hc - 0.9 * b], [cx + s * (k + 0.25) * a, hc - 0.45 * b], 10));
  } else if (st === "slick") { // receding hairline, combed back, side part
    const fy = hc - 0.56 * b;
    edge.push([Rp[0] - 7 * u, Rp[1]], [cx + 0.72 * a, fy + 0.05 * b]);
    for (let i = 1; i < 10; i++) { const t = i / 10; edge.push([cx + 0.72 * a - 1.44 * a * t, fy - 0.06 * b * Math.sin(Math.PI * t) + 1.2 * u * Math.sin(t * 19)]); }
    edge.push([cx - 0.72 * a, fy + 0.05 * b]);
    for (const k of [-0.5, -0.15, 0.2, 0.55]) flow.push(curve([cx + k * a, fy + 2 * u], [cx + k * a * 1.1 - 6 * u, hc - 0.85 * b], [cx + k * a * 0.9 - 14 * u, hc - 1.02 * b], 10));
  } else {
    const fy = hc - (st === "bob" ? 0.34 : st === "messy" ? 0.38 : 0.4) * b;
    edge.push([Rp[0] - 8 * u, Rp[1]], [xr - 2 * u, fy + 2 * u]);
    const spec: [number, number, number][] =
      st === "bob" ? [[1, 7, 0], [1, 8, 0.5], [1, 7.5, 0], [1, 8.5, -0.5], [1, 7.5, 0], [1, 8, 0.5], [1, 7, 0]]
      : st === "messy" ? [[1, 9, 5], [0.8, 13, -4], [1.1, 10, 6], [0.9, 15, -3], [1, 11, 7], [0.8, 9, -5]]
      : [[0.8, 7, -5 * sw], [1, 10, -6 * sw], [1.1, 13, -7 * sw], [1.2, 15, -8 * sw], [1, 12, -7 * sw]]; // bowl: longer toward the sweep side
    const sp = sw > 0 ? spec : spec.slice().reverse();
    if (o.cute) { // anime bangs: pointed strands hanging to just above the eyes, longer at the sides
      const yR = hc - 0.7 * b, N = 6, len = [19, 25, 21, 27, 22, 18], nd = [6, 8, 5, 7, 6]; // tip lengths / notch depths (u)
      const L = sw > 0 ? len : len.slice().reverse(), dx = (xr - xl - 4 * u) / N;
      let prev: P2 = [xr - 2 * u, yR + 30 * u];
      edge.push(prev);
      for (let i = 0; i < N; i++) {
        const tip: P2 = [xr - 2 * u - (i + 0.5) * dx + sw * 1.5 * u, yR + L[i] * u];
        const nt: P2 = i === N - 1 ? [xl + 2 * u, yR + 30 * u] : [xr - 2 * u - (i + 1) * dx, yR + nd[i] * u];
        edge.push(...curve(prev, [(prev[0] + tip[0]) / 2 + 1 * u, (prev[1] + tip[1]) / 2 - 1.5 * u], tip, 6).slice(1));
        edge.push(...curve(tip, [(tip[0] + nt[0]) / 2 - 1 * u, (tip[1] + nt[1]) / 2 - 1.5 * u], nt, 6).slice(1));
        prev = nt;
      }
    } else if (SMOOTH) { // smooth blunt fringe: one clean curve straight across, a soft dip toward the sweep side
      const fy2 = hc - (REF ? (st === "bob" ? 0.66 : st === "messy" ? 0.7 : 0.72) : st === "bob" ? 0.22 : st === "messy" ? 0.3 : 0.24) * b;
      edge.push(...curve([xr - 2 * u, fy2 - 2 * u], [cx + sw * 0.2 * a, fy2 + 6 * u], [xl + 2 * u, fy2 - 1 * u], 14));
      flow.push(curve(crownPt, [cx, hc - 0.6 * b], [cx + sw * 0.3 * a, fy2], 8));
    } else locks(xr - 2 * u, xl + 2 * u, fy - (st === "bob" ? 2 : 6) * u, sp.map(([w, l, s]) => [w, l, s * u] as [number, number, number]).map(([w, l, s]) => [w, l, s / u]));
    edge.push([xl + 2 * u, fy + 2 * u], [Lp[0] + 8 * u, Lp[1]]);
  }
  let pts = [...arc, ...edge];
  if (st === "messy") { // two soft tufts out of the crown
    const top = arc.reduce((m, q) => (q[1] < m[1] ? q : m), arc[0]), i0 = arc.indexOf(top);
    const tufts: P2[] = [];
    for (const [dx, h] of [[-0.22, 9], [0.18, 12]] as const) tufts.push(...curve([top[0] + dx * a - 6 * u, top[1] + 4 * u], [top[0] + dx * a + 4 * u, top[1] - h * u], [top[0] + dx * a + 14 * u, top[1] + 5 * u], 5));
    pts = [...arc.slice(0, i0), ...tufts, ...arc.slice(i0), ...edge];
  }
  return { pts, flow, edge };
};
const hairFront = (p: Pen, o: Outfit, H: Blob, cx: number, hc: number, light: number, thick: number, ow: number, facing: number, headPts: P2[]) => {
  if (!o.hair) return;
  const col = o.hair, u = (2 * H.a) / 100, { pts, flow, edge } = hairShape(o, H, cx, hc, facing);
  p.clip(headPts, () => { p.g.globalAlpha = 0.16; p.poly(pts.map(([x, y]) => [x + 2 * u, y + 7 * u] as P2), "#3c2a5a", 0); p.g.globalAlpha = 1; }); // fringe shadow
  p.gradFill(pts, mix(col, "#ffffff", 0.14), mul(col, SH_FELT), light, 0.15);
  p.clip(pts, () => {
    const g = p.g, dark = mul(col, [0.5, 0.5, 0.56]), lite = mix(col, "#ffffff", 0.5);
    g.globalAlpha = 0.38; p.stroke(edge, 9 * u, dark); // darker underside along the fringe
    if (!SMOOTH) { g.globalAlpha = 0.55; for (const f of flow) p.stroke(f, 1.3 * u, dark); } // lock separations
    if (!SMOOTH) { g.globalAlpha = 0.42; for (const f of flow.slice(0, 4)) p.stroke(f.slice(2, 6), 3.2 * u, lite); } // highlight streaks
    if (o.cute) { g.globalAlpha = 0.55; p.arc(cx, hc - 0.42 * H.b, 0.72 * H.a, 0.3 * H.b, 200, 340, 5 * u, lite); g.globalAlpha = 1; } // anime shine band
    g.globalAlpha = 0.5; p.arc(cx - 0.06 * H.a, hc - 0.28 * H.b, 0.62 * H.a, 0.5 * H.b, 215, 295, 4.5 * u, lite); // crown sheen
    g.globalAlpha = 1;
  });
  p.inkRing(pts, ow * 0.85, thick);
};

const hairBack = (p: Pen, o: Outfit, H: Blob, cx: number, hc: number, light: number, thick: number, ow: number, side: boolean) => {
  const st = o.hairStyle;
  if (!o.hair || (st !== "bob" && st !== "long")) return;
  const col = o.hair, a = H.a, b = H.b, fill = (pts: P2[]) => { p.gradFill(pts, mix(col, "#ffffff", 0.1), mul(col, SH_FELT), light, 0.2); p.inkRing(pts, ow * 0.85, thick); };
  if (st === "bob") {
    fill(blobPts(cx - (side ? 14 : 0) * (a / 50), hc + 0.06 * b, { ...H, a: a * 1.07, b: b * 0.95, asym: 0, egg: 0.02, nBot: 4.0, noise: 0.006, seed: H.seed + 5 }));
    return;
  }
  // long: full hair falling to the chest; face-framing curtains with soft waves (front) / one long fall down the back (side)
  const u = (2 * a) / 100, wave = (x: number, y: number, i: number): P2 => [x + (REF ? 0 : 2.2 * u * Math.sin(i * 1.3)), y];
  if (side) { fill([[cx - 0.2 * a, hc - 0.9 * b], [cx - 1.12 * a, hc - 0.1 * b], wave(cx - 1.1 * a, hc + 1.4 * b, 1), [cx - 1.0 * a, hc + 2.3 * b], [cx - 0.35 * a, hc + 2.2 * b], [cx - 0.1 * a, hc + 0.5 * b]]); return; }
  for (const s of [-1, 1]) {
    const outer = curve([cx + s * 0.5 * a, hc - 0.78 * b], [cx + s * 1.3 * a, hc + 0.6 * b], [cx + s * 1.16 * a, hc + 2.15 * b], 12).map(([x, y], i) => wave(x, y, i));
    const inner = curve([cx + s * 0.86 * a, hc + 2.2 * b], [cx + s * 0.7 * a, hc + 1.4 * b], [cx + s * 0.8 * a, hc + 0.2 * b], 10).map(([x, y], i) => wave(x, y, i + 3));
    const lock = [...outer, [cx + s * 1.02 * a, hc + 2.32 * b] as P2, ...inner];
    fill(lock);
    p.clip(lock, () => { p.g.globalAlpha = 0.45; for (const k of [0.82, 0.98, 1.1]) p.stroke(curve([cx + s * k * 0.85 * a, hc + 0.1 * b], [cx + s * k * 1.08 * a, hc + 1.1 * b], [cx + s * k * a, hc + 2.1 * b], 10).map(([x, y], i) => wave(x, y, i)), 1.4 * u, mul(col, [0.55, 0.55, 0.6])); p.g.globalAlpha = 1; });
  }
};
/** long hair: the full mass behind the head and shoulders (drawn before the body) */
const hairBackMass = (p: Pen, o: Outfit, H: Blob, cx: number, hc: number, light: number, thick: number, ow: number) => {
  if (!o.hair || o.hairStyle !== "long") return;
  const a = H.a, b = H.b, u = (2 * a) / 100, col = o.hair;
  const pts: P2[] = [...curve([cx - 1.05 * a, hc - 0.2 * b], [cx - 1.42 * a, hc + 1.2 * b], [cx - 1.3 * a, hc + 2.4 * b], 12)];
  if (REF) pts.push(...curve([cx - 1.3 * a, hc + 2.4 * b], [cx, hc + 2.62 * b], [cx + 1.3 * a, hc + 2.4 * b], 12).slice(1, -1)); // one smooth rounded hem
  else for (let i = 0; i <= 10; i++) { const x = cx - 1.3 * a + 2.6 * a * (i / 10); pts.push([x, hc + 2.42 * b + 3.5 * u * Math.sin(i * 1.7)]); }
  pts.push(...curve([cx + 1.3 * a, hc + 2.4 * b], [cx + 1.42 * a, hc + 1.2 * b], [cx + 1.05 * a, hc - 0.2 * b], 12));
  pts.push(...curve([cx + 1.05 * a, hc - 0.2 * b], [cx, hc - 1.25 * b], [cx - 1.05 * a, hc - 0.2 * b], 12).slice(1, -1));
  p.gradFill(pts, mix(col, "#ffffff", 0.08), mul(col, [0.55, 0.55, 0.62]), light, 0.2);
  p.inkRing(pts, ow * 0.85, thick);
};

/** tailored coat silhouette (front): neck, rounded shoulders, slight waist, hem over the hips */
const coatPts = (tcx: number, chin: number, torsoBot: number, Ta: number, HH: number, stout: boolean): P2[] => {
  const sx = (stout ? 1.06 : 0.98) * Ta, sy = chin + 0.1 * HH, wx = (stout ? 1.0 : 0.84) * Ta, wy = torsoBot - 0.32 * HH, hx = (stout ? 1.02 : 0.92) * Ta, hy = torsoBot + 0.1 * HH;
  const half = (s: number): P2[] => [
    ...curve([tcx + s * 0.3 * Ta, chin - 0.02 * HH], [tcx + s * 0.78 * Ta, chin + 0.01 * HH], [tcx + s * sx, sy + 0.06 * HH], 6),
    ...curve([tcx + s * sx, sy + 0.1 * HH], [tcx + s * (wx + 0.04 * Ta), (sy + wy) / 2], [tcx + s * wx, wy], 6),
    ...curve([tcx + s * wx, wy + 0.02 * HH], [tcx + s * hx, (wy + hy) / 2], [tcx + s * hx, hy], 4),
  ];
  const R = half(1), Lh = half(-1).reverse();
  return [...R, ...curve([tcx + hx, hy], [tcx, hy + 0.035 * HH], [tcx - hx, hy], 6).slice(1, -1), ...Lh];
};

export const bodyFront = (p: Pen, o: Outfit, opts: FrontOpts) => {
  if (REF) return bodyFrontRef(p, o, opts);
  const { phase = 0, expr = "neutral", mode = "march", look = 0, blink = false, lift = 60, prop = null, tilt = 0, headTilt = 0, wave,
    light = DEF_LIGHT, facing = 0, seed = 1, gesture, talk = 0, vis = "A" } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink), kid = o.build === "kid", stout = o.build === "stout";
  const H = headBlob(seed, Bd.a, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
  const tall = (1 + Bd.torso + Bd.legs) * HH, sole = 975;
  const bob = mode === "march" ? 0.025 * tall * Math.cos(2 * two * phase) : mode === "stroll" ? 0.015 * tall * Math.cos(2 * two * phase) : 0;
  const torsoBot = mode === "sit" ? sole - 0.2 * HH : sole - Bd.legs * HH + bob;
  const chin = torsoBot - Bd.torso * HH, hc = chin - H.b, hipY = torsoBot - 0.12 * HH;
  const thick = thickAngle(light), ow = 5 * u, rim = 2.2 * u;
  const legW = (kid ? 8.6 : 10.8) * u, slW = (kid ? 9.2 : 11.2) * u, pants = o.pants, shoeC = o.shoes ?? SHOE;
  // ---- legs: trousers + shoes ----
  p.rot = null;
  if (mode === "sit") {
    for (const side of [-1, 1]) {
      const h: P2 = [300 + side * 16 * u, hipY], k: P2 = [300 + side * 34 * u, hipY + 0.22 * HH], f: P2 = [300 + side * 40 * u, sole - 6 * u];
      tube(p, curve(h, k, f), legW, pants, rim); shoe(p, f[0], sole, side, u, shoeC);
    }
  } else if (o.dress && mode !== "fall") {
    for (const side of [-1, 1]) { const fx = 300 + side * 13 * u; tube(p, [[fx, sole - 0.42 * HH], [fx + side * u, sole - 5 * u]], legW * 0.8, pants, rim); shoe(p, fx + side * u, sole, side, u, shoeC); }
  } else {
    const L = mode === "march" ? lift * 1.25 : mode === "stroll" ? lift * 0.55 : 0;
    for (const [side, ph] of [[-1, 0], [1, 0.5]] as const) {
      const up = Math.max(0, Math.sin(two * (phase + ph))) * L;
      const hx = 300 + side * 17 * u, fx = 300 + side * 21 * u, fy = sole - up;
      const k: P2 = [(hx + fx) / 2 + side * (1.5 * u + up * 0.16), (hipY + fy) / 2 - up * 0.08];
      tube(p, curve([hx, hipY - 4 * u], k, [fx, fy - 5 * u]), legW, pants, rim);
      shoe(p, fx, fy, side, u, shoeC);
    }
  }
  // ---- upper body (tilt + step sway about the hips) ----
  const sway = mode === "march" ? 1.6 * Math.sin(two * phase) : mode === "stroll" ? 1.0 * Math.sin(two * phase) : 0;
  const A = tilt + sway;
  p.rot = A ? [rad(A), 300, hipY] : null;
  const Ta = ((Bd.tw / 2) * W) / 1.06, tcx = 300 + 3 * u * facing;
  const sh = (side: number): P2 => [tcx + side * 0.84 * Ta, chin + 0.15 * HH];
  const hang = (side: number, fwd: number): P2[] => {
    const S = sh(side), ex = tcx + side * (1.06 * Ta + 3 * u);
    const hx = ex + side * 2 * u - side * 6 * u * Math.max(0, fwd) + side * 4 * u * Math.max(0, -fwd);
    return curve(S, [ex, S[1] + 0.46 * HH], [hx, chin + 0.98 * HH - Math.abs(fwd) * 9 * u], 8);
  };
  const sw = mode === "march" || mode === "stroll" ? Math.sin(two * phase) : 0;
  type Arm = { pts: P2[]; kind: "rest" | "open" | "fist" | "point"; front: boolean; side: number; late?: boolean };
  const arms: Arm[] = [];
  if (mode === "sit") for (const side of [-1, 1]) arms.push({ pts: curve(sh(side), [tcx + side * (1.05 * Ta + 6 * u), sh(side)[1] + 0.4 * HH], [tcx + side * (0.9 * Ta), torsoBot + 0.02 * HH], 8), kind: "rest", front: true, side });
  else if (gesture === "cross") {
    for (const side of [1, -1]) { const S = sh(side); arms.push({ pts: curve(S, [tcx + side * (1.02 * Ta + 5 * u), S[1] + 0.42 * HH], [tcx - side * 0.5 * Ta, S[1] + 0.3 * HH], 8), kind: "fist", front: true, side }); }
  } else if (gesture === "fists") { // both arms straight down, forearms a little out, fists clenched (rage, a held-in scream)
    for (const side of [-1, 1]) { const S = sh(side); arms.push({ pts: curve(S, [tcx + side * (1.14 * Ta + 3 * u), S[1] + 0.46 * HH], [tcx + side * (1.02 * Ta + 3 * u), S[1] + 0.9 * HH], 8), kind: "fist", front: true, side }); }
  } else if (gesture === "hold" || prop === "paper" || prop === "drawing") {
    for (const side of [-1, 1]) { const S = sh(side); arms.push({ pts: curve(S, [tcx + side * (1.1 * Ta + 6 * u), S[1] + 0.42 * HH], [tcx + side * 0.8 * Ta, S[1] + 0.3 * HH], 8), kind: "fist", front: true, side }); }
  } else {
    arms.push({ pts: hang(-1, -sw), kind: "rest", front: true, side: -1 });
    if (gesture === "point") {
      const S = sh(1);
      arms.push({ pts: curve(S, [tcx + 1.12 * Ta + 16 * u, S[1] + 0.2 * HH], [tcx + 1.2 * Ta + 46 * u, S[1] + 0.08 * HH], 8), kind: "point", front: true, side: 1 });
    } else if (gesture === "think") {
      const S = sh(1);
      arms.push({ pts: curve(S, [tcx + 0.98 * Ta + 4 * u, S[1] + 0.5 * HH], [tcx + 0.3 * Ta + 6 * u * facing, chin + 0.03 * HH], 8), kind: "fist", front: true, side: 1, late: true });
    } else if (wave !== undefined) {
      const S = sh(1);
      arms.push({ pts: curve(S, [tcx + 1.08 * Ta + 12 * u + 3 * u * wave, S[1] - 0.18 * HH], [tcx + 1.14 * Ta + 16 * u + 10 * u * wave, S[1] - 0.56 * HH], 8), kind: "open", front: true, side: 1 });
    } else if (prop === "book") {
      const S = sh(1);
      arms.push({ pts: curve(S, [tcx + 1.02 * Ta + 4 * u, S[1] + 0.44 * HH], [tcx + 0.42 * Ta, S[1] + 0.4 * HH], 8), kind: "fist", front: true, side: 1 });
    } else arms.push({ pts: hang(1, sw), kind: "rest", front: true, side: 1 });
  }
  const drawArm = (a: Arm) => sleeve(p, a.pts, slW, o.dress ?? o.jacket, rim, u, a.kind, false, -a.side, skin);
  // ---- torso / dress ----
  { const Ah0 = A + headTilt, [qx, qy] = rotAbout([300, chin], rad(A), [300, hipY]); const keep = p.rot;
    p.rot = Ah0 ? [rad(Ah0), 300, chin, qx - 300, qy - chin] : null; hairBackMass(p, o, H, 300, hc, light, thick, ow); p.rot = keep; }
  if (o.dress) {
    const wy = torsoBot - 0.34 * HH, hemY = sole - 0.42 * HH, dcol = o.dress;
    const half = (s: number): P2[] => [
      ...curve([300 + s * 0.3 * Ta, chin - 0.02 * HH], [300 + s * 0.78 * Ta, chin + 0.01 * HH], [300 + s * 0.95 * Ta, chin + 0.16 * HH], 6),
      ...curve([300 + s * 0.95 * Ta, chin + 0.2 * HH], [300 + s * 0.8 * Ta, (chin + wy) / 2], [300 + s * 0.68 * Ta, wy], 6),
      ...curve([300 + s * 0.7 * Ta, wy + 0.02 * HH], [300 + s * 0.98 * Ta, (wy + hemY) / 2], [300 + s * 1.28 * Ta, hemY], 6),
    ];
    const dp = [...half(1), ...curve([300 + 1.28 * Ta, hemY], [300, hemY + 0.06 * HH], [300 - 1.28 * Ta, hemY], 8).slice(1, -1), ...half(-1).reverse()];
    p.gradFill(dp, dcol, mul(dcol, SH_CLOTH), light, 0.18);
    p.clip(dp, () => {
      p.band([[300 - 1.2 * Ta, wy], [300 + 1.2 * Ta, wy]], shade(dcol, 0.6), 0.05 * HH, 1.4 * u); // belt
      p.g.globalAlpha = 0.35;
      for (const dx of [-0.6, -0.15, 0.3, 0.75]) p.stroke(curve([300 + dx * Ta * 0.6, wy + 0.06 * HH], [300 + dx * Ta * 0.85, (wy + hemY) / 2], [300 + dx * Ta * 1.15, hemY]), 2.2 * u, mul(dcol, [0.6, 0.6, 0.7]));
      p.g.globalAlpha = 1;
      p.poly([[300 - 0.24 * Ta, chin - 0.02 * HH], [300 + 0.24 * Ta, chin - 0.02 * HH], [300, chin + 0.16 * HH]], mix(dcol, "#ffffff", 0.75), 2 * u); // collar
    });
    p.inkRing(dp, ow, thick);
  } else {
    const cp = coatPts(tcx, chin, torsoBot, Ta, HH, stout);
    p.gradFill(cp, o.jacket, mul(o.jacket, SH_CLOTH), light, 0.18);
    p.clip(cp, () => {
      const top = chin - 0.03 * HH, bot = torsoBot + 0.12 * HH, inner = o.vest ?? shade(o.jacket, 0.8);
      if (o.coat !== "buttoned") {
        p.poly([[tcx - 0.44 * Ta, top], [tcx + 0.44 * Ta, top], [tcx + 0.36 * Ta, bot], [tcx - 0.36 * Ta, bot]], inner, 2 * u); // vest / sweater panel
        p.poly([[tcx - 0.24 * Ta, top], [tcx + 0.24 * Ta, top], [tcx, chin + (o.tie ? 0.36 : 0.22) * HH]], "#f6f4f8", 1.8 * u); // shirt V
        if (o.tie) {
          p.poly([[tcx - 5 * u, chin + 0.02 * HH], [tcx + 5 * u, chin + 0.02 * HH], [tcx + 3.5 * u, chin + 0.08 * HH], [tcx - 3.5 * u, chin + 0.08 * HH]], o.tie, 1.6 * u);
          p.poly([[tcx - 3.5 * u, chin + 0.08 * HH], [tcx + 3.5 * u, chin + 0.08 * HH], [tcx + 6 * u, chin + 0.5 * HH], [tcx, chin + 0.58 * HH], [tcx - 6 * u, chin + 0.5 * HH]], o.tie, 1.6 * u);
        }
        if (o.vest && o.coat !== "lab") for (let i = 0; i < 3; i++) { const y = chin + 0.62 * HH + i * 0.13 * HH; p.dot(tcx, y, 2.6 * u, INK); p.dot(tcx, y, 1.8 * u, "#d9b26a"); }
        for (const s of [-1, 1]) { // lapels + coat front edges
          const lap: P2[] = [[tcx + s * 0.26 * Ta, top], [tcx + s * 0.6 * Ta, chin + 0.06 * HH], [tcx + s * 0.5 * Ta, chin + 0.2 * HH], [tcx + s * 0.42 * Ta, chin + 0.5 * HH]];
          p.poly(lap, mix(o.jacket, "#ffffff", o.coat === "lab" ? 0.25 : 0.12), 2 * u);
          p.stroke([[tcx + s * 0.42 * Ta, chin + 0.5 * HH], [tcx + s * 0.37 * Ta, bot]], 2 * u);
        }
      } else {
        p.poly([[tcx - 0.22 * Ta, top], [tcx + 0.22 * Ta, top], [tcx, chin + 0.16 * HH]], "#f6f4f8", 1.8 * u);
        p.stroke([[tcx + 2 * u * facing, chin + 0.16 * HH], [tcx + 2 * u * facing, bot]], 1.8 * u);
        for (let i = 0; i < 4; i++) { const y = chin + 0.26 * HH + i * 0.19 * HH; p.dot(tcx + 5 * u + 2 * u * facing, y, 2.8 * u, INK); p.dot(tcx + 5 * u + 2 * u * facing, y, 2 * u, o.buttons ?? shade(o.jacket, 0.65)); }
        for (const s of [-1, 1]) p.poly([[tcx + s * 0.22 * Ta, top], [tcx + s * 0.55 * Ta, chin + 0.04 * HH], [tcx + s * 0.3 * Ta, chin + 0.16 * HH]], mix(o.jacket, "#ffffff", 0.12), 1.8 * u);
      }
      p.g.globalAlpha = 0.3; // folds at the waist + pocket flaps
      for (const s of [-1, 1]) {
        p.stroke(curve([tcx + s * 0.8 * Ta, torsoBot - 0.42 * HH], [tcx + s * 0.62 * Ta, torsoBot - 0.3 * HH], [tcx + s * 0.7 * Ta, torsoBot - 0.18 * HH], 6), 2 * u, mul(o.jacket, [0.5, 0.5, 0.6]));
        p.g.globalAlpha = 1;
        p.stroke([[tcx + s * 0.52 * Ta, torsoBot - 0.08 * HH], [tcx + s * 0.8 * Ta, torsoBot - 0.1 * HH]], 1.8 * u);
        p.g.globalAlpha = 0.3;
      }
      p.g.globalAlpha = 1;
      if (o.badge) p.poly(rrect(tcx + 0.5 * Ta, chin + 0.3 * HH, tcx + 0.8 * Ta, chin + 0.38 * HH, 1.5 * u), "#cfd4dc", 1.6 * u);
    });
    p.inkRing(cp, ow, thick);
  }
  for (const a of arms) if (!a.late) drawArm(a);
  if (gesture === "hold" || prop === "paper" || prop === "drawing") { // a sheet held up in both hands, the hands over its edges
    const [lx, ly] = arms[0].pts[arms[0].pts.length - 1], [rx, ry] = arms[1].pts[arms[1].pts.length - 1];
    const cxp = (lx + rx) / 2, pw = Math.abs(rx - lx) - 2 * u, ph = pw * 0.74, cyp = (ly + ry) / 2 - 0.12 * ph; // hands grip the side edges
    const sheet = rrect(cxp - pw / 2, cyp - ph / 2, cxp + pw / 2, cyp + ph / 2, 1.5 * u);
    p.poly(sheet, prop === "drawing" ? "#fbf6e8" : "#f4efe2", 2.2 * u);
    p.clip(sheet, () => {
      if (prop === "drawing") { // Lyra's crayon picture: the wall down the middle, a one-eyed monster outside, a little girl inside
        p.poly([[cxp - pw * 0.03, cyp - ph * 0.3], [cxp + pw * 0.03, cyp - ph * 0.3], [cxp + pw * 0.03, cyp + ph / 2], [cxp - pw * 0.03, cyp + ph / 2]], "#9aa0ac", 1.2 * u);
        p.dot(cxp - pw * 0.27, cyp - ph * 0.12, ph * 0.12, "#2a2433"); p.ell(cxp - pw * 0.27, cyp + ph * 0.16, ph * 0.1, ph * 0.22, "#2a2433", 0);
        p.dot(cxp - pw * 0.25, cyp - ph * 0.13, ph * 0.035, "#ffffff");
        p.dot(cxp + pw * 0.26, cyp + ph * 0.18, ph * 0.06, "#e3ab82"); p.stroke([[cxp + pw * 0.26, cyp + ph * 0.24], [cxp + pw * 0.26, cyp + ph * 0.4]], ph * 0.07, "#efe3c8");
        p.dot(cxp + pw * 0.34, cyp - ph * 0.3, ph * 0.07, "#f2d16b");
      } else for (let i = 0; i < 6; i++) p.stroke([[cxp - pw * 0.38, cyp - ph * 0.3 + i * ph * 0.11], [cxp + pw * (i === 0 ? 0.1 : 0.38), cyp - ph * 0.3 + i * ph * 0.11]], (i === 0 ? 2.4 : 1.2) * u, "#7a7468");
    });
    for (const a of arms) { const q = a.pts, [hx, hy] = q[q.length - 1]; glove(p, [hx, hy], Math.atan2(hy - q[q.length - 2][1], hx - q[q.length - 2][0]), u * 1.22, "fist", false, -a.side, skin); }
  }
  if (prop === "book") { const a = arms[arms.length - 1], [hx, hy] = a.pts[a.pts.length - 1];
    p.poly(rrect(hx - 26 * u, hy - 32 * u, hx + 10 * u, hy + 12 * u, 2 * u), "#7a4a2b", 2.4 * u);
    p.poly(rrect(hx - 21 * u, hy - 27 * u, hx + 6 * u, hy + 7 * u, 1.5 * u), "#f3ead4", 1.6 * u);
    glove(p, [hx - 2 * u, hy], rad(-160), u, "fist", false, 1, skin); }
  // ---- head ----
  const Ah = A + headTilt, [cpx, cpy] = rotAbout([300, chin], rad(A), [300, hipY]);
  p.rot = Ah ? [rad(Ah), 300, chin, cpx - 300, cpy - chin] : null;
  hairBack(p, o, H, 300, hc, light, thick, ow, false);
  p.poly(rrect(300 - 8.5 * u, chin - 0.3 * H.b, 300 + 8.5 * u, chin + 0.07 * HH, 4 * u), mul(skin, [0.86, 0.8, 0.86]), 2 * u); // neck
  if (!TH && o.hairStyle !== "bob" && o.hairStyle !== "long") for (const s of [-1, 1]) ear(p, 300 + s * 0.97 * H.a + 3 * u * facing, hc + 0.1 * H.b, u, s, skin);
  const hp = blobPts(300, hc, TH ? { ...H, nTop: 2, nBot: 2.1, egg: -0.04, asym: 0.03 * facing } : H);
  headFill(p, hp, H, light, skin);
  p.inkRing(hp, TH ? 3.0 * u : ow, thick, TH ? 0.3 : 0.45, TH ? "#2a1f24" : INK);
  if (o.hat === "hair") hairFront(p, o, H, 300, hc, light, thick, ow, facing, hp);
  else hatOn(p, o, hp, H, 300, hc, light, seed, facing, false);
  const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
  faceFront(p, 300, hc, W, expr, facing, look, lid, brim, skin, o.moustache, stout, !!o.glasses, faceLook(o), talk, vis);
  for (const a of arms) if (a.late) { p.rot = A ? [rad(A), 300, hipY] : null; drawArm(a); } // hand on the chin goes over the face
  p.rot = null;
};


/** v3 side hair: the head contour above the hairline plus the back of the head, gradient + sheen, a short fringe in front */
const hairSide = (p: Pen, o: Outfit, H: Blob, cx: number, hc: number, light: number, thick: number, ow: number, headPts: P2[]) => {
  if (!o.hair) return;
  const st = o.hairStyle ?? "bowl", col = o.hair, u = (2 * H.a) / 100, crown = hc - H.b, HH = 2 * H.b;
  const cut = crown + (st === "slick" ? 0.22 : 0.25) * HH; // hairline above the brow so the eye and glasses read
  const back = st === "bob" || st === "long" ? hc + (st === "long" ? 0.9 : 0.5) * H.b : hc + 0.42 * H.b;
  const hp = blobPts(cx, hc, { ...H, a: H.a * 1.05, b: H.b * 1.05, noise: 0.004 });
  const keep = (x: number, y: number) => y < cut || (x < cx - 6 * u && y < back);
  const n = hp.length, i0 = Math.max(0, hp.findIndex(([x, y], i) => keep(x, y) && !keep(hp[(i + n - 1) % n][0], hp[(i + n - 1) % n][1])));
  const arc = [...hp.slice(i0), ...hp.slice(0, i0)].filter(([x, y]) => keep(x, y));
  if (arc.length < 3) return;
  if (st === "long" || st === "bob") { const last = arc[arc.length - 1]; arc.push([last[0] - 8 * u, back + (st === "long" ? 0.5 : 0.1) * H.b], [cx - 1.1 * H.a, back]); }
  // hairline: from the back-bottom, a soft wave forward along the temple, then two locks falling over the brow at the front
  const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0];
  const fy = y0;
  const side: P2[] = [];
  if (REF) side.push(...curve([x0, y0], [x0 - 4 * u, y0 + 10 * u], [x0 - 14 * u, y0 + 6 * u], 6).slice(1), ...curve([x0 - 14 * u, y0 + 6 * u], [(x0 + x1) / 2, fy + 0.1 * H.b], [x1 + 18 * u, y1 + 0.12 * H.b], 10).slice(1));
  else {
  side.push(...curve([x0, y0], [x0 - 6 * u, y0 + 9 * u], [x0 - 14 * u, y0 + 6 * u], 5).slice(1));
  side.push(...curve([x0 - 14 * u, y0 + 6 * u], [x0 - 20 * u, y0 + 14 * u], [x0 - 28 * u, y0 + 8 * u], 5).slice(1));
  side.push(...curve([x0 - 28 * u, y0 + 8 * u], [(x0 + x1) / 2, fy + 0.18 * H.b], [x1 + 18 * u, y1 + 0.12 * H.b], 8).slice(1));
  }
  side.push(...curve([x1 + 18 * u, y1 + 0.12 * H.b], [x1 + 8 * u, y1 + 0.1 * H.b], [x1 + 4 * u, y1], 5).slice(1, -1));
  arc.push(...side);
  if (st === "messy" && !REF) { const top = arc.reduce((m, q) => (q[1] < m[1] ? q : m), arc[0]); const k = arc.indexOf(top);
    arc.splice(k, 0, ...curve([top[0] - 12 * u, top[1] + 3 * u], [top[0] - 4 * u, top[1] - 11 * u], [top[0] + 5 * u, top[1] + 3 * u], 5)); }
  p.clip(headPts, () => { p.g.globalAlpha = 0.14; p.poly(arc.map(([x, y]) => [x + 3 * u, y + 7 * u] as P2), "#3c2a5a", 0); p.g.globalAlpha = 1; });
  p.gradFill(arc, mix(col, "#ffffff", 0.16), mul(col, SH_FELT), light, 0.15);
  p.clip(arc, () => { p.g.globalAlpha = 0.5; p.arc(cx - 0.1 * H.a, hc - 0.2 * H.b, 0.62 * H.a, 0.52 * H.b, 200, 290, 6 * u, mix(col, "#ffffff", 0.55)); p.g.globalAlpha = 1; });
  p.inkRing(arc, ow * 0.85, thick);
};

export const bodySide = (p: Pen, o: Outfit, opts: SideOpts) => {
  if (REF) return bodySideRef(p, o, opts);
  const { phase = 0, expr = "neutral", mode = "march", blink = false, stomp = 1, stride = 1, light = DEF_LIGHT, seed = 1 } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink), kid = o.build === "kid";
  const H: Blob = { ...headBlob(seed, Bd.a, 1), asym: 0.12, rot: rad(3 + 3 * (rnd(seed, 7) - 0.5)) };
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, ankY = sole - 4 * u;
  const thick = thickAngle(light), ow = 5 * u, rim = 2.2 * u;
  const legW = (kid ? 8.6 : 10.8) * u, slW = (kid ? 9.2 : 11.2) * u, shoeC = o.shoes ?? SHOE;
  const legLen = (Bd.legs + 0.12) * HH - 8 * u, l1 = legLen / 2, l2 = legLen / 2;
  type LegS = { ank: P2; pitch: number; near: boolean };
  const legs: LegS[] = [];
  let hipY = ankY - legLen * 0.995, lean = 0, nearFwd = 0;
  if (mode === "march") {
    const S = 370 * stride, liftH = Math.max(22, 40 + 70 * (stomp - 1));
    const stp = (ph: number) => {
      const c = (((phase + ph) % 1) + 1) % 1;
      if (c < 0.5) { const s = c / 0.5; return { x: S / 2 - S * s, h: 0, stance: true, s }; }
      const s = (c - 0.5) / 0.5;
      return { x: -S / 2 + S * s - (S / Math.PI) * Math.sin(2 * Math.PI * s), h: liftH * Math.sin(Math.PI * s), stance: false, s };
    };
    const nL = stp(0), fL = stp(0.5), stance = nL.stance ? nL : fL;
    const Leff = legLen * (1 - 0.035 * Math.sin(Math.PI * stance.s));
    hipY = ankY - Math.sqrt(Math.max(1, Leff * Leff - stance.x * stance.x));
    for (const [L, near] of [[fL, false], [nL, true]] as const)
      legs.push({ ank: [300 + L.x, ankY - L.h], pitch: L.stance ? 0 : rad(35 * Math.sin(Math.PI * L.s) * (1 - 1.6 * L.s)), near });
    lean = 4 + 3 * Math.cos(2 * two * phase);
    nearFwd = nL.x / (S / 2);
  } else {
    legs.push({ ank: [300 - 4 * u, ankY], pitch: 0, near: false }, { ank: [300 + 4 * u, ankY], pitch: 0, near: true });
  }
  const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, hip: P2 = [300, hipY];
  p.rot = null;
  for (const L of legs) {
    const knee = ik(hip, L.ank, l1, l2), hp0: P2 = [300 + (L.near ? 0 : -5 * u), hipY];
    const col = L.near ? o.pants : mix(o.pants, "#5a5470", 0.25);
    tube(p, [hp0, knee, L.ank], legW, col, rim);
    p.rot = L.pitch ? [L.pitch, L.ank[0], L.ank[1] + 4 * u] : null;
    shoe(p, L.ank[0] - 2 * u, L.ank[1] + 4 * u, 1, u, L.near ? shoeC : shade(shoeC, 0.85));
    p.rot = null;
  }
  p.rot = lean ? [rad(lean), 300, hipY] : null;
  const T: Blob = { a: (o.build === "stout" ? 0.38 : 0.33) * W, b: 0.5 * (torsoBot + 0.1 * HH - (chin - 0.22 * HH)), nTop: 2.2, nBot: 3.0, egg: 0.08, asym: 0.06,
    rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 2 * u, tcy = torsoBot + 0.1 * HH - T.b, tp = blobPts(tcx, tcy, T);
  const S: P2 = [tcx + 0.02 * T.a, chin + 0.16 * HH], aLen = 0.92 * HH;
  const swingArm = (ang: number): P2[] => {
    const e: P2 = [S[0] + Math.sin(ang) * aLen * 0.5, S[1] + Math.cos(ang) * aLen * 0.5], a2 = ang + rad(16) * Math.sign(ang || 1);
    return curve(S, e, [e[0] + Math.sin(a2) * aLen * 0.5, e[1] + Math.cos(a2) * aLen * 0.5], 8);
  };
  const near = swingArm(rad(-30) * nearFwd), far = mode === "march" ? swingArm(rad(30) * nearFwd) : null;
  if (far) sleeve(p, far, slW, mix(o.dress ?? o.jacket, "#5a5470", 0.22), rim, u, "rest", true, 1, skin);
  if (o.dress) {
    p.gradFill(tp, o.dress, mul(o.dress, SH_CLOTH), light);
  } else {
    p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light, 0.18);
    p.clip(tp, () => {
      const inner = o.vest ?? shade(o.jacket, 0.8);
      if (o.coat !== "buttoned") {
        p.poly([[tcx + 0.62 * T.a, chin - 0.04 * HH], [tcx + 1.2 * T.a, chin - 0.04 * HH], [tcx + 1.2 * T.a, torsoBot + 0.1 * HH], [tcx + 0.72 * T.a, torsoBot + 0.1 * HH]], inner, 1.8 * u);
        p.poly([[tcx + 0.4 * T.a, chin - 0.02 * HH], [tcx + 0.82 * T.a, chin + 0.04 * HH], [tcx + 0.62 * T.a, chin + 0.44 * HH]], mix(o.jacket, "#ffffff", 0.12), 1.8 * u);
      } else for (let i = 0; i < 3; i++) { const y = chin + 0.2 * HH + i * 0.22 * HH; p.dot(tcx + 0.82 * T.a, y, 2.8 * u, INK); p.dot(tcx + 0.82 * T.a, y, 2 * u, o.buttons ?? shade(o.jacket, 0.65)); }
      p.stroke([[tcx - 0.1 * T.a, torsoBot - 0.06 * HH], [tcx + 0.5 * T.a, torsoBot - 0.08 * HH]], 1.8 * u);
    });
  }
  p.inkRing(tp, ow, thick);
  sleeve(p, near, slW, o.dress ?? o.jacket, rim, u, "rest", false, -1, skin);
  const hx = 300 + 4 * u;
  hairBack(p, o, H, hx, hc, light, thick, ow, true);
  const hpts = blobPts(hx, hc, H);
  headFill(p, hpts, H, light, skin);
  p.inkRing(hpts, ow, thick);
  if (!TH && o.hairStyle !== "bob" && o.hairStyle !== "long") ear(p, hx - 0.06 * H.a, hc + 0.1 * H.b, u, -1, skin);
  if (o.hat === "hair") hairSide(p, o, H, hx, hc, light, thick, ow, hpts);
  else hatOn(p, o, hpts, H, hx, hc, light, seed, 1, true);
  const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
  faceSide(p, hx, hc, W, expr, lid, brim, skin, o.moustache, o.build === "stout", !!o.glasses, faceLook(o));
  p.rot = null;
};

// =====================================================================================================================
// "ref" construction (characters.md, the user's reference image): our own cast built to the measured rules.
// Bean torso, single thin strokes for arms and legs with ink-dot hands and short foot strokes, a bean head (H/W .94,
// pointed crown, fuller jaw, chin taper, side bulge) with a soft lavender crescent and a thick-thin plum ring, lidded
// deadpan eyes 26u apart, tapered brows 20u up, small mouths 20u down, features slid toward the facing side. No blush,
// no catchlights, no nose / ears / neck in front view. Our identity stays: Elias's glasses and coat, Mira's long hair and
// dress, Tomas's lab coat, Lyra as a kid, smooth hair shapes.
// =====================================================================================================================
const SH_WHITE: C3 = [0.92, 0.9, 0.96];
/** eyes (characters.md 2.5): u = 1 % of head width */
const eyeRef = (p: Pen, kind: EyeK, x: number, ey: number, u: number, side: number, look: number, fem: boolean) => {
  const lx = x + look * 3 * u, lw = 3.8 * u;
  switch (kind) {
    case "dot": p.ell(lx, ey, 3.8 * u, 5.5 * u, INK, 0); break;
    case "small": p.ell(lx, ey, 3 * u, 4.4 * u, INK, 0); break;
    case "lid": p.ell(lx, ey - u, 7 * u, 6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey - u], [x + 9 * u, ey - u]], lw); break;
    case "slit": p.ell(lx, ey - u, 6.5 * u, 3 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey - u], [x + 9 * u, ey - u]], lw); break;
    case "happy": p.arc(x, ey + 3 * u, 8 * u, 6 * u, 200, 340, lw); break;
    case "dash": p.stroke([[x - 8.5 * u, ey], [x + 8.5 * u, ey]], lw); break;
    case "squeeze": p.stroke([[x + 6 * u * side, ey - 5 * u], [x - 6 * u * side, ey], [x + 6 * u * side, ey + 5 * u]], lw); break;
    case "shock": case "shockHalf": {
      p.ell(x, ey, 11 * u, 11 * u, WHITE, 2.6 * u); p.dot(lx - side * 1.5 * u, ey + 1.5 * u, 3 * u);
      if (kind === "shockHalf") p.clip(ellPts(x, ey, 11 * u, 11 * u), () => p.poly([[x - 12 * u, ey - 12 * u], [x + 12 * u, ey - 12 * u], [x + 12 * u, ey - 3 * u], [x - 12 * u, ey - 3 * u]], HEAD, 0));
      break;
    }
    default: { const s: P2[] = []; for (let t = 1; t < 15; t++) s.push([x + Math.cos(t * 0.9) * t * 0.55 * u, ey + Math.sin(t * 0.9) * t * 0.55 * u]); p.stroke(s, 2.4 * u); }
  }
  if (fem && (kind === "lid" || kind === "dot" || kind === "small" || kind === "slit")) p.stroke([[x + side * 8.5 * u, ey - 1.5 * u], [x + side * 12 * u, ey - 4 * u]], 2.4 * u); // one lash flick
};
/** anime eye: tall white, a big glossy iris, two catchlights, a thick upper lash line with flicks; lid 0 open .. 1 shut */
const animeEye = (p: Pen, kind: EyeK, x: number, ey: number, u: number, side: number, look: number, iris: string, big: number) => {
  const lw = 4.2 * u, rx = 8.6 * u * big, ry = 10.8 * u * big;
  if (kind === "happy") { p.arc(x, ey + 3 * u, 8.5 * u * big, 6.5 * u, 200, 340, lw); for (const k of [0, 1]) p.stroke([[x + side * (7.5 + 2 * k) * u * big, ey - (0.5 + 2.5 * k) * u], [x + side * (10.5 + 2.5 * k) * u * big, ey - (2 + 3 * k) * u]], 2.2 * u); return; }
  if (kind === "dash" || kind === "squeeze" || kind === "spiral") { p.arc(x, ey + 1 * u, 8.5 * u * big, 3.5 * u, 15, 165, lw); return; }
  const shock = kind === "shock" || kind === "shockHalf", cover = kind === "slit" ? 0.5 : kind === "lid" ? 0.22 : kind === "shockHalf" ? 0.3 : 0;
  const R = shock ? 1.08 : kind === "small" ? 0.88 : 1, ex = ellPts(x, ey, rx * R, ry * R, 0, 360, 0, 40);
  p.poly(ex, "#fdfcfd", 0);
  p.clip(ex, () => {
    const g = p.g, ix = x + look * 2.4 * u, iy = ey + 0.8 * u, irx = (shock ? 4.6 : 6.8) * u * big, iry = (shock ? 5.4 : 8.6) * u * big;
    const [gx, gy] = p.P(ix, iy), gr = g.createLinearGradient(gx, gy - iry, gx, gy + iry);
    gr.addColorStop(0, shade(iris, 0.45)); gr.addColorStop(0.55, iris); gr.addColorStop(1, mix(iris, "#ffffff", 0.45));
    p.path(ellPts(ix, iy, irx, iry, 0, 360, 0, 32), true); g.fillStyle = gr; g.fill();
    p.ell(ix, iy + 0.5 * u, irx * 0.48, iry * 0.5, "#130c12", 0);
    p.dot(ix - 2.6 * u * big, iy - 3.6 * u * big, 2.7 * u * big, "#ffffff"); p.dot(ix + 2.4 * u * big, iy + 3.2 * u * big, 1.2 * u * big, "#ffffff");
    if (cover > 0) p.poly([[x - rx - 3, ey - ry - 3], [x + rx + 3, ey - ry - 3], [x + rx + 3, ey - ry + 2 * ry * cover], [x - rx - 3, ey - ry + 2 * ry * cover]], HEAD, 0);
    g.globalAlpha = 0.18; p.ell(x, ey - ry * 0.9 + 2 * ry * cover, rx, ry * 0.35, "#5a3c6a", 0); g.globalAlpha = 1; // lash shadow on the white
  });
  const yl = ey - ry * R + 2 * ry * R * cover, top = curve([x - side * rx * 1.05, yl + ry * 0.55 * (1 - cover)], [x - side * 0.1 * rx, yl - 2 * u], [x + side * rx * 1.12, yl + ry * 0.35 * (1 - cover)], 10);
  p.stroke(top, lw, "#1b1220");
  const o = top[10]; for (const k of [0, 1]) p.stroke([[o[0] - side * k * 2.5 * u, o[1] + k * 1.5 * u], [o[0] + side * (3.5 - k) * u, o[1] - (3.6 - k) * u]], 2.2 * u, "#1b1220"); // flicks
};
const faceRef = (p: Pen, cx: number, cy: number, W: number, expr: Expr, facing: number, look: number, lid: number, o: Outfit, talk: number, vis: Vis) => {
  const u = W / 100, F = FACE[expr], fx = cx + 7 * u * facing, fem = !!o.lashes;
  if (o.cute) { // eyes larger, lower and wider apart, thin high brows, blush, a tiny mouth
    const kid = o.build === "kid", big = kid ? 1.12 : 1, ex = (kid ? 16.5 : 15.5) * u, ey = cy + 4 * u;
    p.g.globalAlpha = 0.28; for (const sd of [-1, 1]) p.ell(fx + sd * (ex + 3 * u), ey + 14 * u, 7.5 * u, 3.6 * u, "#ff8fa0", 0); p.g.globalAlpha = 1;
    for (const side of [-1, 1]) {
      const x = fx + side * ex, kind = eyeKind0(F.eye[(facing ? side === facing : side > 0) ? 1 : 0], lid);
      animeEye(p, kind, x, ey, u, side, look, o.iris ?? "#5a3a2a", big);
      const [dI, dO] = F.brow, by = ey - (kind === "shock" ? 22 : 18) * u * big;
      p.stroke(curve([x - side * 6.5 * u, by + dI * 0.6 * u], [x + side * 0.5 * u, by - 1.6 * u + (dI + dO) * 0.3 * u], [x + side * 7 * u, by + dO * 0.6 * u + 0.8 * u], 8), 2.2 * u, o.hair ? mix(o.hair, INK, 0.45) : INK);
    }
    const mx = cx + 6 * u * facing, my = cy + 23 * u;
    if (talk > 0.1) speak(p, F.mouth === "wave" ? "frown" : F.mouth, mx, my, u, talk, undefined, 0.48, vis);
    else switch (F.mouth) {
      case "smile": case "smirk": case "smileWide": p.arc(mx, my - 2 * u, 4.5 * u, 2.6 * u, 20, 160, 2.6 * u); break;
      case "frown": p.arc(mx, my + 2 * u, 4 * u, 2 * u, 200, 340, 2.6 * u); break;
      case "wave": { const sq: P2[] = []; for (let i = 0; i <= 8; i++) sq.push([mx - 5 * u + i * 1.25 * u, my + 1.1 * u * Math.sin(i * 1.5)]); p.stroke(sq, 2.2 * u); break; }
      case "O": case "o": p.ell(mx, my + u, 3.4 * u, 4.2 * u, MOUTH, 2.2 * u); break;
      case "grin": case "laugh": { const sh = [...curve([mx - 6 * u, my - 2 * u], [mx, my - 1.2 * u], [mx + 6 * u, my - 2 * u], 6), ...curve([mx + 6 * u, my - 2 * u], [mx, my + 6 * u], [mx - 6 * u, my - 2 * u], 8).slice(1)]; p.poly(sh, MOUTH, 2.2 * u); break; }
      default: p.stroke([[mx - 3.2 * u, my], [mx + 3.2 * u, my - 0.4 * u]], 2.6 * u);
    }
    if (expr === "nervous") p.ell(cx + 40 * u * (facing || 1), cy - 22 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
    return;
  }
  const ex = (F.eye[0] === "shock" ? 12 : 13) * u, ey = cy;
  for (const side of [-1, 1]) {
    const x = fx + side * ex;
    const kind = eyeKind0(F.eye[(facing ? side === facing : side > 0) ? 1 : 0], lid);
    eyeRef(p, kind, x, ey, u, side, look, fem);
    const [dI, dO] = F.brow, by = ey - 20 * u, bc = o.hair ? mix(o.hair, INK, 0.55) : INK;
    if (kind === "shock") p.arc(x, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u, bc);
    else taper(p, [x - side * 8.5 * u, by + dI * u], [x + side * 8.5 * u, by + dO * u], 5 * u, 2.5 * u, bc);
  }
  if (o.glasses) { // thin round-cornered frames around the lidded eyes, a bridge between
    for (const side of [-1, 1]) {
      const r = rrect(fx + side * ex - 11 * u, ey - 9 * u, fx + side * ex + 11 * u, ey + 8 * u, 5 * u);
      p.g.globalAlpha = 0.12; p.poly(r, "#d8ecff", 0); p.g.globalAlpha = 1; p.poly(r, null, 2.6 * u);
    }
    p.stroke(curve([fx - ex + 11 * u, ey - 2 * u], [fx, ey - 4 * u], [fx + ex - 11 * u, ey - 2 * u], 6), 2.4 * u);
  }
  const mx = cx + 8 * u * facing, my = cy + 20 * u, mw = 4 * u;
  if (talk > 0.1) speak(p, F.mouth === "wave" ? "frown" : F.mouth, mx, my, u, talk, undefined, 0.62, vis);
  else switch (F.mouth) {
    case "dash": p.stroke([[mx - 5.5 * u, my], [mx + 5.5 * u, my - 0.8 * u]], mw); break;
    case "frown": p.arc(mx, my + 3 * u, 6.5 * u, 3.5 * u, 200, 340, mw); break;
    case "smirk": p.arc(mx + u, my - 3 * u, 7 * u, 4 * u, 10, 150, mw); break;
    case "smile": p.arc(mx, my - 3 * u, 8 * u, 4.5 * u, 20, 160, mw); break;
    case "smileWide": p.arc(mx, my - 4 * u, 11 * u, 6 * u, 15, 165, mw); break;
    case "o": p.ell(mx + 4 * u, my, 3.5 * u, 4 * u, MOUTH, 2.8 * u); break;
    case "O": p.ell(mx, my + 2 * u, 7 * u, 9 * u, MOUTH, 3.2 * u); break;
    case "wave": { const s: P2[] = []; for (let i = 0; i <= 12; i++) s.push([mx - 9 * u + i * 1.5 * u, my + 1.5 * u * Math.sin(i * 1.3)]); p.stroke(s, 3 * u); break; }
    default: mouth(p, F.mouth, mx, my, u, 0.8);
  }
  if (o.moustache) for (const s of [-1, 1]) taper(p, [mx + s * 1.5 * u, cy + 14 * u], [mx + s * 11 * u, cy + 16 * u], 5 * u, 1.6 * u, o.moustache);
  if (expr === "nervous") p.ell(cx + 40 * u * (facing || 1), cy - 22 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

// ---------------- mood faces: every feature continuous (engine/mood.ts) ----------------
const cl = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const faceMood = (p: Pen, cx: number, cy: number, W: number, facing: number, look: number, lid: number, o: Outfit, talk: number, vis: Vis, m: Mood) => {
  const u = W / 100, fx = cx + 7 * u * facing, cute = !!o.cute, fem = !!o.lashes, kid = o.build === "kid", big = cute ? (kid ? 1.12 : 1) : 1;
  const ex = cute ? (kid ? 16.5 : 15.5) * u : 13 * u, ey = cy + (cute ? 4 : 0) * u, g = p.g;
  const open = m.open * (1 - cl(lid)), lx = (m.look[0] + look) * 3 * u, ly = m.look[1] * 2.4 * u;
  const hairC = o.hair ? mix(o.hair, INK, cute ? 0.45 : 0.55) : INK, iris = o.iris ?? "#5a3a2a";
  if (cute || m.blush > 0.01) { g.globalAlpha = (cute ? 0.28 : 0) + 0.3 * m.blush; if (g.globalAlpha > 0.01) for (const sd of [-1, 1]) p.ell(fx + sd * (ex + 3 * u), ey + 14 * u, 7.5 * u, 3.6 * u, "#ff8fa0", 0); g.globalAlpha = 1; }
  for (const side of [-1, 1]) {
    const x = fx + side * ex, far = (facing ? side === facing : side > 0) ? 1 : 0;
    const sq = cl(m.squint), wide = cl((open - 1.05) / 0.25), cover = cl(1 - open) * (cute ? 0.75 : 1);
    // ---- eye: the open eye fades out as the squint arc fades in; wide eyes grow a white ring
    if (sq < 0.98 && open > 0.04) {
      g.globalAlpha = 1 - sq;
      if (cute) {
        const rx = 8.6 * u * big, ry = 10.8 * u * big * (1 + 0.12 * wide), ex0 = ellPts(x, ey, rx, ry, 0, 360, 0, 40);
        p.poly(ex0, "#fdfcfd", 0);
        p.clip(ex0, () => {
          const ix = x + lx * 0.8, iy = ey + 0.8 * u + ly, irx = 6.8 * u * big * (0.7 + 0.3 * m.pupil), iry = 8.6 * u * big * (0.7 + 0.3 * m.pupil);
          const [gx, gy] = p.P(ix, iy), gr = g.createLinearGradient(gx, gy - iry, gx, gy + iry);
          gr.addColorStop(0, shade(iris, 0.45)); gr.addColorStop(0.55, iris); gr.addColorStop(1, mix(iris, "#ffffff", 0.45));
          p.path(ellPts(ix, iy, irx, iry, 0, 360, 0, 32), true); g.fillStyle = gr; g.fill();
          p.ell(ix, iy + 0.5 * u, irx * 0.48 * m.pupil, iry * 0.5 * m.pupil, "#130c12", 0);
          p.dot(ix - 2.6 * u * big, iy - 3.6 * u * big, 2.7 * u * big, "#ffffff"); p.dot(ix + 2.4 * u * big, iy + 3.2 * u * big, 1.2 * u * big, "#ffffff");
          if (cover > 0.01) p.poly([[x - rx - 3, ey - ry - 3], [x + rx + 3, ey - ry - 3], [x + rx + 3, ey - ry + 2 * ry * cover], [x - rx - 3, ey - ry + 2 * ry * cover]], HEAD, 0);
        });
        const yl = ey - ry + 2 * ry * cover, top = curve([x - side * rx * 1.05, yl + ry * 0.55 * (1 - cover)], [x - side * 0.1 * rx, yl - 2 * u], [x + side * rx * 1.12, yl + ry * 0.35 * (1 - cover)], 10);
        p.stroke(top, 4.2 * u, "#1b1220");
        const oo = top[10]; for (const k of [0, 1]) p.stroke([[oo[0] - side * k * 2.5 * u, oo[1] + k * 1.5 * u], [oo[0] + side * (3.5 - k) * u, oo[1] - (3.6 - k) * u]], 2.2 * u, "#1b1220");
      } else {
        if (wide > 0.02) { // wide eyes: a white ring + pupil fades in over the deadpan eye
          const r = 9 * u + 2 * u * wide; g.globalAlpha = (1 - sq) * cl(wide * 2);
          p.ell(x, ey, r, r, WHITE, 2.6 * u); p.dot(x + lx, ey + 1.5 * u + ly, 3.2 * u * m.pupil, INK);
        }
        g.globalAlpha = (1 - sq) * (1 - cl(wide * 2));
        // deadpan ink eye: an ellipse under a flat lid line; the lid drops as `open` falls (0.65 = the series' lidded look)
        const kLid = cl((1 - open) / 0.7), lidY = ey - 7 * u + 12 * u * kLid;
        p.clip(ellPts(x + lx * 0.5, ey - u + ly, 7 * u, 6 * u * (0.8 + 0.2 * m.pupil), 0, 360, 0, 32), () => p.poly([[x - 9 * u, lidY], [x + 9 * u, lidY], [x + 9 * u, ey + 8 * u], [x - 9 * u, ey + 8 * u]], INK, 0));
        if (kLid > 0.05) p.stroke([[x - 9 * u, lidY], [x + 9 * u, lidY]], 3.8 * u);
        if (fem && open > 0.3) p.stroke([[x + side * 8.5 * u, lidY], [x + side * 12 * u, lidY - 3 * u]], 2.4 * u);
      }
      g.globalAlpha = 1;
    }
    if (sq > 0.02 || open <= 0.04) { // happy arc (closed eyes use the same arc, flatter)
      const a = open <= 0.04 ? 1 : sq; g.globalAlpha = a;
      p.arc(x, ey + 3 * u, 8.5 * u * big, (open <= 0.04 ? 2.5 : 6) * u, open <= 0.04 ? 20 : 200, open <= 0.04 ? 160 : 340, (cute ? 4.2 : 3.8) * u);
      g.globalAlpha = 1;
    }
    // ---- brow: inner/outer ends, lift, and a one-sided raise (the far-side brow only)
    const [dI, dO0] = m.brow, dO = dO0 - (far ? m.asym : 0), by = ey - (cute ? 19 : 20) * u - m.lift * u;
    if (cute) p.stroke(curve([x - side * 6.5 * u, by + dI * 0.6 * u], [x + side * 0.5 * u, by - 1.6 * u + (dI + dO) * 0.3 * u], [x + side * 7 * u, by + dO * 0.6 * u + 0.8 * u], 8), 2.2 * u, hairC);
    else taper(p, [x - side * 8.5 * u, by + dI * u], [x + side * 8.5 * u, by + dO * u], 5 * u, 2.5 * u, hairC);
    // ---- tears and sweat
    if (m.tear > 0.02) {
      const tx = x + side * 5 * u, len = (8 + 16 * m.tear) * u; g.globalAlpha = 0.9 * cl(m.tear * 2);
      p.poly([[tx, ey + 6 * u], [tx - 2 * u, ey + 6 * u + len * 0.6], [tx, ey + 6 * u + len], [tx + 2 * u, ey + 6 * u + len * 0.6]], "#9fd8ff", 0);
      p.ell(tx, ey + 6 * u + len, 2.4 * u, 2.4 * u, "#c9ecff", 0); g.globalAlpha = 1;
    }
  }
  if (o.glasses) { // thin round-cornered frames around the eyes, a bridge between
    for (const side of [-1, 1]) {
      const r = rrect(fx + side * ex - 11 * u, ey - 9 * u, fx + side * ex + 11 * u, ey + 8 * u, 5 * u);
      g.globalAlpha = 0.12; p.poly(r, "#d8ecff", 0); g.globalAlpha = 1; p.poly(r, null, 2.6 * u);
    }
    p.stroke(curve([fx - ex + 11 * u, ey - 2 * u], [fx, ey - 4 * u], [fx + ex - 11 * u, ey - 2 * u], 6), 2.4 * u);
  }
  // ---- mouth: corners, curve, opening, teeth, tongue; speech adds opening and reshapes the width
  const mx = cx + (cute ? 6 : 8) * u * facing, my = cy + (cute ? 23 : 20) * u, kw = cute ? 0.62 : 1;
  const t = cl(talk), viseW = vis === "E" ? 1.25 : vis === "O" ? 0.55 : vis === "M" ? 0.9 : 1, viseO = vis === "M" ? 0 : vis === "O" ? 0.5 : vis === "E" ? 0.28 : 0.45;
  const hw = (4.5 + 3.5 * m.w * (t > 0.1 ? viseW : 1)) * u * kw, mo = Math.max(m.mopen, t > 0.1 ? viseO * (0.45 + 0.55 * t) : 0), c = m.curve * (mo > 0.5 ? 0.8 : 1);
  const cy0 = 3.5 * u * kw, yl = my - (c - m.skew * 0.9) * cy0, yr = my - (c + m.skew * 0.9) * cy0, ctrl = my + c * 3.2 * u * kw - (mo > 0.05 ? mo * 1.2 * u : 0);
  const upper = curve([mx - hw, yl], [mx, ctrl], [mx + hw, yr], 12);
  if (mo < 0.07) {
    p.stroke(upper, (cute ? 2.6 : 3.2) * u);
  } else {
    const depth = mo * 9 * u * kw * (vis === "O" && t > 0.1 ? 1.1 : 1), lowCtrl = ctrl + depth * 1.35;
    const lower = curve([mx + hw, yr], [mx, lowCtrl], [mx - hw, yl], 12), shape = [...upper, ...lower.slice(1)];
    p.poly(shape, MOUTH, 0);
    p.clip(shape, () => {
      if (m.teeth > 0.05) p.poly([[mx - hw - 2 * u, my - 10 * u], [mx + hw + 2 * u, my - 10 * u], [mx + hw + 2 * u, ctrl + (1.2 + 2.4 * m.teeth) * u], [mx - hw - 2 * u, ctrl + (1.2 + 2.4 * m.teeth) * u]], "#fbfbfd", 0);
      if (m.tongue > 0.05 || mo > 0.6) p.ell(mx + 1.5 * u, ctrl + depth * 1.0, hw * 0.55, depth * 0.34 * (0.4 + 0.6 * Math.max(m.tongue, 0.5)), TONGUE, 0);
    });
    p.poly(shape, null, 2.3 * u);
  }
  if (m.sweat > 0.05) { const sx = fx + 31 * u, sy = cy - 17 * u + 5 * u * m.sweat; g.globalAlpha = cl(m.sweat * 1.4); p.poly([[sx, sy - 6 * u], [sx - 3 * u, sy + 1 * u], [sx, sy + 4 * u], [sx + 3 * u, sy + 1 * u]], "#9fd4ff", 1.6 * u); g.globalAlpha = 1; }
  if (o.moustache) for (const s of [-1, 1]) taper(p, [mx + s * 1.5 * u, cy + 14 * u], [mx + s * 11 * u, cy + 16 * u], 5 * u, 1.6 * u, o.moustache);
};
const faceSideRef = (p: Pen, hx: number, hy: number, W: number, expr: Expr, lid: number, o: Outfit, talk: number, vis: Vis) => {
  const u = W / 100, F = FACE[expr], ex = hx + 27 * u, ey = hy, kind = eyeKind0(F.eye[1], lid);
  eyeRef(p, kind === "lid" || kind === "dot" ? kind : kind, ex, ey, u, 1, 0, !!o.lashes);
  const [dI, dO] = F.brow, bc = o.hair ? mix(o.hair, INK, 0.55) : INK;
  taper(p, [ex - 7 * u, ey - 20 * u + dI * u], [ex + 8 * u, ey - 21 * u + dO * u], 5 * u, 2.5 * u, bc);
  if (o.glasses) { p.poly(rrect(ex - 10 * u, ey - 8.5 * u, ex + 9 * u, ey + 7.5 * u, 4.5 * u), null, 2.6 * u); p.stroke([[ex - 10 * u, ey - 3 * u], [hx - 18 * u, ey - 6 * u]], 2.2 * u); }
  p.stroke([[hx + 44 * u, hy + 4 * u], [hx + 47 * u, hy + 9 * u], [hx + 43 * u, hy + 10 * u]], 3 * u); // nose tick
  if (talk > 0.1) speak(p, F.mouth, hx + 32 * u, hy + 21 * u, u, talk, undefined, 0.55, vis);
  else p.stroke([[hx + 26 * u, hy + 21 * u], [hx + 36 * u, hy + 20 * u]], 4 * u);
};
/** torso clothing clipped to the bean (at most ~5 elements, characters.md 1.5) */
const clothesRef = (p: Pen, o: Outfit, tcx: number, chin: number, torsoBot: number, Ta: number, HH: number, u: number, facing: number) => {
  const top = chin - 0.06 * HH, fx = tcx + 2 * u * facing;
  if (o.coat === "lab") { // white lab coat open over a blue shirt
    p.poly([[fx - 0.3 * Ta, top], [fx + 0.3 * Ta, top], [fx + 0.18 * Ta, torsoBot + 0.1 * HH], [fx - 0.18 * Ta, torsoBot + 0.1 * HH]], o.vest ?? "#3d5a73", 1.6 * u);
    for (const s of [-1, 1]) p.stroke([[fx + s * 0.3 * Ta, top], [fx + s * 0.2 * Ta, torsoBot + 0.1 * HH]], 1.8 * u);
    p.stroke([[fx + 0.42 * Ta, chin + 0.5 * HH], [fx + 0.72 * Ta, chin + 0.5 * HH]], 1.6 * u); // pocket
  } else if (o.coat === "buttoned") {
    p.poly([[fx - 0.22 * Ta, top], [fx + 0.22 * Ta, top], [fx, chin + 0.14 * HH]], "#f6f4f8", 1.6 * u);
    for (let i = 0; i < 4; i++) p.dot(fx, chin + 0.26 * HH + i * 0.2 * HH, 2.4 * u, o.buttons ?? shade(o.jacket, 0.6));
  } else { // open coat: shirt V, tie, lapel lines (Elias, Halden)
    p.poly([[fx - 0.28 * Ta, top], [fx + 0.28 * Ta, top], [fx, chin + 0.4 * HH]], o.vest ?? "#f6f4f8", 1.6 * u);
    p.poly([[fx - 0.14 * Ta, top], [fx + 0.14 * Ta, top], [fx, chin + 0.16 * HH]], "#f6f4f8", 1.2 * u);
    if (o.tie) p.poly([[fx - 3.5 * u, chin + 0.04 * HH], [fx + 3.5 * u, chin + 0.04 * HH], [fx + 4.5 * u, chin + 0.42 * HH], [fx, chin + 0.5 * HH], [fx - 4.5 * u, chin + 0.42 * HH]], o.tie, 1.4 * u);
    for (const s of [-1, 1]) p.stroke([[fx + s * 0.28 * Ta, top], [fx + s * 0.08 * Ta, chin + 0.42 * HH], [fx + s * 0.12 * Ta, torsoBot + 0.1 * HH]], 1.8 * u);
    if (o.badge) p.poly(rrect(fx + 0.42 * Ta, chin + 0.3 * HH, fx + 0.7 * Ta, chin + 0.37 * HH, 1.5 * u), "#cfd4dc", 1.4 * u);
  }
};
export const bodyFrontRef = (p: Pen, o: Outfit, opts: FrontOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", look = 0, blink = false, lift = 60, prop = null, tilt = 0, headTilt = 0, wave,
    light = DEF_LIGHT, facing = 0, seed = 1, gesture, talk = 0, vis = "A" } = opts;
  const prem = opts.premium;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? HEAD, two = Math.PI * 2, lid = lidOf(blink);
  const H0 = headBlob(seed, Bd.a, facing), H: Blob = o.cute ? { ...H0, nTop: 2.05, nBot: 1.85, egg: -0.2, asym: H0.asym * 0.4, rot: H0.rot * 0.4 } : H0; // cute: rounder crown, soft small chin
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975;
  const bob = mode === "march" ? 0.05 * 0.5 * Bd.legs * HH * Math.cos(2 * two * phase) : mode === "stroll" ? 0.03 * 0.5 * Bd.legs * HH * Math.cos(2 * two * phase) : 0;
  const torsoBot = mode === "sit" ? sole - 0.2 * HH : sole - Bd.legs * HH + bob, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, hipY = torsoBot - 0.12 * HH;
  const thick = thickAngle(light), ow = 5 * u;
  const legCol = mix(o.pants, INK, 0.55), armCol = mix(o.dress ?? o.jacket, INK, 0.5), footCol = o.shoes ? mix(o.shoes, INK, 0.3) : INK;
  // ---- legs: single strokes, slight A-stance, short outward foot strokes ----
  p.rot = null;
  if (mode === "sit") for (const side of [-1, 1]) {
    const h: P2 = [300 + side * 15 * u, hipY], k: P2 = [300 + side * 25 * u, hipY + 0.14 * HH], f: P2 = [300 + side * 24 * u, sole - 4 * u];
    p.stroke([h, k, f], 5.8 * u, legCol); p.stroke([f, [f[0] + side * 16 * u, f[1] + 0.5 * u]], 7.5 * u, footCol);
  } else if (o.dress) for (const side of [-1, 1]) {
    const x = 300 + side * 12 * u; p.stroke([[x, sole - 0.4 * HH], [x + side * 2 * u, sole - 4 * u]], 5.8 * u, legCol);
    p.stroke([[x + side * 2 * u, sole - 4 * u], [x + side * 16 * u, sole - 3.5 * u]], 7.5 * u, footCol);
  } else {
    const L = mode === "march" ? lift : mode === "stroll" ? lift * 0.45 : 0;
    for (const [side, ph] of [[-1, 0], [1, 0.5]] as const) {
      const up = Math.max(0, Math.sin(two * (phase + ph))) * L, hx = 300 + side * 15 * u, fx = 300 + side * 22 * u, fy = sole - 4 * u - up;
      p.stroke([[hx, hipY], [(hx + fx) / 2 + side * 1.5 * u, (hipY + fy) / 2], [fx, fy]], 5.8 * u, legCol);
      p.stroke([[fx, fy], [fx + side * 16 * u, fy + 0.5 * u]], 7.5 * u, footCol);
    }
  }
  // ---- upper body (lean about the hips) ----
  const sway = mode === "march" ? 1.6 * Math.sin(two * phase) : mode === "stroll" ? 1.0 * Math.sin(two * phase) : 0, A = tilt + sway;
  p.rot = A ? [rad(A), 300, hipY] : null;
  const T: Blob = o.dress
    ? { a: (Bd.tw / 2) * W / 1.06, b: 0.5 * ((sole - 0.38 * HH) - (chin - 0.2 * HH)), nTop: 2.2, nBot: 3, egg: 0.35, asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 }
    : { a: (Bd.tw / 2) * W / 1.06, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: 0.12, asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 3 * u * facing, tcy = o.dress ? (sole - 0.38 * HH) - T.b : torsoBot - T.b, tp = blobPts(tcx, tcy, T), Ta = T.a;
  const shY = prem?.arms && gesture === "shrug" ? -0.06 * HH : 0; // premium: the shoulders come up on a shrug
  const S = (side: number): P2 => [tcx + side * 0.85 * Ta, chin + 0.12 * HH + shY];
  const sw = mode === "march" || mode === "stroll" ? Math.sin(two * phase) : 0;
  type ArmR = { pts: P2[]; front: boolean; late?: boolean; point?: boolean };
  const hang = (side: number, swing: number): ArmR => {
    const s0 = S(side), ex = tcx + side * (1.12 * Ta + 4 * u);
    return { pts: curve(s0, [ex, s0[1] + 0.48 * HH], [ex + side * 3 * u + swing * 14 * u, s0[1] + 0.92 * HH - Math.abs(swing) * 8 * u], 8), front: false };
  };
  const arm = (side: number, e: P2, h: P2, front = true, late = false, point = false): ArmR => ({ pts: curve(S(side), e, h, 8), front, late, point });
  const arms: ArmR[] = [];
  const held = gesture === "hold" || prop === "paper" || prop === "drawing";
  if (mode === "sit") for (const side of [-1, 1]) arms.push(arm(side, [tcx + side * (1.08 * Ta + 4 * u), S(side)[1] + 0.42 * HH], [tcx + side * 0.75 * Ta, torsoBot - 0.04 * HH]));
  else if (gesture === "cross") for (const side of [1, -1]) arms.push(arm(side, [tcx + side * (1.05 * Ta + 4 * u), S(side)[1] + 0.44 * HH], [tcx - side * 0.45 * Ta, S(side)[1] + 0.34 * HH]));
  else if (gesture === "shrug") for (const side of [-1, 1]) arms.push(arm(side, [tcx + side * (1.1 * Ta + 6 * u), S(side)[1] + 0.46 * HH], [tcx + side * (1.3 * Ta + 24 * u), S(side)[1] + 0.32 * HH]));
  else if (gesture === "fists") for (const side of [-1, 1]) arms.push(arm(side, [tcx + side * (1.14 * Ta + 3 * u), S(side)[1] + 0.46 * HH], [tcx + side * (1.02 * Ta + 3 * u), S(side)[1] + 0.9 * HH]));
  else if (held) for (const side of [-1, 1]) arms.push(arm(side, [tcx + side * (1.1 * Ta + 6 * u), S(side)[1] + 0.44 * HH], [tcx + side * 0.75 * Ta, S(side)[1] + 0.3 * HH]));
  else {
    arms.push(hang(-1, -sw));
    if (gesture === "point") arms.push(arm(1, [tcx + 1.15 * Ta + 12 * u, S(1)[1] + 0.22 * HH], [tcx + 1.2 * Ta + 46 * u, S(1)[1] + 0.08 * HH], true, false, true));
    else if (gesture === "open") arms.push(arm(1, [tcx + 1.15 * Ta + 8 * u, S(1)[1] + 0.5 * HH], [tcx + 0.95 * Ta + 20 * u, S(1)[1] + 0.3 * HH]));
    else if (gesture === "think") arms.push(arm(1, [tcx + 0.98 * Ta + 4 * u, S(1)[1] + 0.52 * HH], [tcx + 0.3 * Ta + 6 * u * facing, chin + 0.04 * HH], true, true));
    // Ep 05: the arm raised high, the hand above the head (lifting a lamp to the giant's face; stage.ts hangs the lamp there)
    else if (gesture === "lift") arms.push(arm(1, [tcx + 1.25 * Ta + 12 * u, S(1)[1] - 0.12 * HH], [tcx + 1.18 * Ta + 20 * u, S(1)[1] - 0.62 * HH]));
    else if (wave !== undefined) arms.push(arm(1, [tcx + 1.15 * Ta + 10 * u, S(1)[1] - 0.12 * HH], [tcx + 1.2 * Ta + 14 * u + 10 * u * wave, S(1)[1] - 0.56 * HH]));
    else arms.push(hang(1, sw));
  }
  const drawArm = (a: ArmR) => {
    if (prem?.arms) {
      const [hx0] = a.pts[a.pts.length - 1], mir = hx0 >= tcx ? 1 : -1;
      const kind = a.point ? "point" : !a.front ? "rest" : gesture === "open" || gesture === "shrug" || gesture === "lift" || (wave !== undefined && !gesture) ? "open"
        : gesture === "fists" || gesture === "cross" || gesture === "hold" || gesture === "think" ? "fist" : "rest";
      armPremium(p, a.pts, kind, armCol, prem.hands ?? skin, u, mir, o.dress || o.build === "kid" ? null : "#ece8f0");
      if (o.bandage && mir > 0) { // Ep 03+: the bandage round his right fingertip
        const [hx, hy] = a.pts[a.pts.length - 1], [qx, qy] = a.pts[a.pts.length - 2], d = Math.hypot(hx - qx, hy - qy) || 1, dx = (hx - qx) / d, dy = (hy - qy) / d;
        const r0 = kind === "point" ? 11 : 8, c0: P2 = [hx + dx * r0 * u, hy + dy * r0 * u], c1: P2 = [hx + dx * (r0 + 3.5) * u, hy + dy * (r0 + 3.5) * u];
        p.stroke([c0, c1], 5.6 * u, INK); p.stroke([c0, c1], 3.8 * u, "#f6f3ec"); p.dot((c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2, 1 * u, "#c3141e");
      }
      return;
    }
    p.stroke(a.pts, 5.2 * u, armCol);
    const [hx, hy] = a.pts[a.pts.length - 1];
    p.dot(hx, hy, 5.5 * u);
    if (a.point) { const [qx, qy] = a.pts[a.pts.length - 2]; const d = Math.hypot(hx - qx, hy - qy) || 1; p.stroke([[hx, hy], [hx + ((hx - qx) / d) * 11 * u, hy + ((hy - qy) / d) * 11 * u]], 3 * u); }
    if (o.bandage && hx > tcx + 0.2 * Ta) { // Ep 03: the white bandage round his right fingertip (a red spot soaking through)
      const [qx, qy] = a.pts[a.pts.length - 2], d = Math.hypot(hx - qx, hy - qy) || 1, dx = (hx - qx) / d, dy = (hy - qy) / d;
      const r0 = a.point ? 7 : 3.5, c0: P2 = [hx + dx * r0 * u, hy + dy * r0 * u], c1: P2 = [hx + dx * (r0 + 5) * u, hy + dy * (r0 + 5) * u];
      p.stroke([c0, c1], 6.4 * u, INK); p.stroke([c0, c1], 4.4 * u, "#f6f3ec");
      p.dot((c0[0] + c1[0]) / 2 + dy * 0.6 * u, (c0[1] + c1[1]) / 2 - dx * 0.6 * u, 1.1 * u, "#c3141e");
    }
  };
  // long hair hangs behind everything above the hips
  { const Ah0 = A + headTilt, [qx, qy] = rotAbout([300, chin], rad(A), [300, hipY]); const keep = p.rot;
    p.rot = Ah0 ? [rad(Ah0), 300, chin, qx - 300, qy - chin] : null;
    if (prem?.hair === "clump") hairMassPremium({ p, o, H, cx: 300, hc, light, thick, ow, facing, swing: prem.swing, headPts: [] });
    else if (prem?.hair && o.hair && o.hairStyle === "long") flowLongMass(p, o.hair, 300, hc, H.a, H.b, light, thick, ow, prem.swing ?? 0, seed);
    else hairBackMass(p, o, H, 300, hc, light, thick, ow); p.rot = keep; }
  for (const a of arms) if (!a.front) drawArm(a);
  const tcol = o.dress ?? o.jacket;
  p.gradFill(tp, tcol, mul(tcol, SH_CLOTH), light, 0.2);
  p.clip(tp, () => {
    if (o.dress) {
      p.poly([[tcx - 0.22 * Ta, chin - 0.2 * HH], [tcx + 0.22 * Ta, chin - 0.2 * HH], [tcx, chin + 0.1 * HH]], mix(tcol, "#ffffff", 0.75), 1.6 * u); // collar
      p.band([[tcx - 1.3 * Ta, torsoBot - 0.36 * HH], [tcx + 1.3 * Ta, torsoBot - 0.36 * HH]], shade(tcol, 0.62), 0.045 * HH, 1.4 * u); // belt
    } else clothesRef(p, o, tcx, chin, torsoBot, Ta, HH, u, facing);
  });
  p.inkRing(tp, ow, thick);
  if (prem?.chin) p.clip(tp, () => { p.g.globalAlpha = 0.24; p.ell(300 + 3 * u * facing - Math.cos(light) * 4 * u, chin + 0.035 * HH, 0.72 * H.a, 0.15 * HH, "#2a1a3a", 0); p.g.globalAlpha = 1; }); // the head's shadow on the chest
  if (o.scarf) scarfRef(p, o.scarf, tcx, chin, HH, Ta, u, light, facing ? -facing : 1);
  for (const a of arms) if (a.front && !a.late) drawArm(a);
  if (held) { // a sheet held up in front, the dot hands over its side edges
    const L0 = arms[0].pts[arms[0].pts.length - 1], R0 = arms[1].pts[arms[1].pts.length - 1];
    const cxp = (L0[0] + R0[0]) / 2, pw = Math.abs(R0[0] - L0[0]) + 6 * u, ph = pw * 0.74, cyp = (L0[1] + R0[1]) / 2 - 0.1 * ph;
    const sheet = rrect(cxp - pw / 2, cyp - ph / 2, cxp + pw / 2, cyp + ph / 2, 1.5 * u);
    p.poly(sheet, prop === "drawing" ? "#fbf6e8" : "#f4efe2", 2.2 * u);
    p.clip(sheet, () => {
      if (prop === "drawing") {
        p.poly([[cxp - pw * 0.03, cyp - ph * 0.3], [cxp + pw * 0.03, cyp - ph * 0.3], [cxp + pw * 0.03, cyp + ph / 2], [cxp - pw * 0.03, cyp + ph / 2]], "#9aa0ac", 1.2 * u);
        p.dot(cxp - pw * 0.27, cyp - ph * 0.12, ph * 0.12, "#2a2433"); p.ell(cxp - pw * 0.27, cyp + ph * 0.16, ph * 0.1, ph * 0.22, "#2a2433", 0);
        p.dot(cxp - pw * 0.25, cyp - ph * 0.13, ph * 0.035, "#ffffff");
        p.dot(cxp + pw * 0.26, cyp + ph * 0.18, ph * 0.06, "#e3ab82"); p.stroke([[cxp + pw * 0.26, cyp + ph * 0.24], [cxp + pw * 0.26, cyp + ph * 0.4]], ph * 0.07, "#efe3c8");
        p.dot(cxp + pw * 0.34, cyp - ph * 0.3, ph * 0.07, "#f2d16b");
      } else for (let i = 0; i < 6; i++) p.stroke([[cxp - pw * 0.38, cyp - ph * 0.3 + i * ph * 0.11], [cxp + pw * (i === 0 ? 0.1 : 0.38), cyp - ph * 0.3 + i * ph * 0.11]], (i === 0 ? 2.4 : 1.2) * u, "#7a7468");
    });
    for (const q of [L0, R0]) p.dot(q[0], q[1], 5.5 * u);
  }
  if (prop === "book") { const a = arms[arms.length - 1], [hx, hy] = a.pts[a.pts.length - 1];
    p.poly(rrect(hx - 26 * u, hy - 32 * u, hx + 10 * u, hy + 12 * u, 2 * u), "#7a4a2b", 2.4 * u); p.dot(hx, hy, 5.5 * u); }
  // ---- head: tilts about the chin; no neck (the head overlaps the torso top) ----
  const Ah = A + headTilt, [cpx, cpy] = rotAbout([300, chin], rad(A), [300, hipY]);
  p.rot = Ah ? [rad(Ah), 300, chin, cpx - 300, cpy - chin] : null;
  const hp = blobPts(300, hc, H);
  const flowH = !!prem?.hair && prem.hair !== "clump" && o.hat === "hair" && !!o.hair;
  if (prem?.hair === "clump" && o.hat === "hair") hairBackPremium({ p, o, H, cx: 300, hc, light, thick, ow, facing, swing: prem.swing, headPts: hp });
  else if (flowH) { if (o.hairStyle === "bob") flowBob(p, o.hair!, 300, hc, H.a, H.b, light, thick, ow, prem!.swing ?? 0, seed); }
  else hairBack(p, o, H, 300, hc, light, thick, ow, false);
  p.shadedFill(hp, skin, mul(skin, SH_WHITE), light, H.a);
  p.inkRing(hp, ow, thick);
  if (o.hat === "hair") {
    if (prem?.hair === "clump") hairFrontPremium({ p, o, H, cx: 300, hc, light, thick, ow, facing, swing: prem.swing, headPts: hp });
    else if (flowH) { const sh = hairShape(o, H, 300, hc, facing); flowCap(p, sh.pts, sh.edge, o.hair!, 300, hc, H.a, H.b, light, thick, ow, facing || 1, seed, hp);
      if (o.hairStyle === "long" || o.hairStyle === "bob") for (const sd of [-1, 1]) flowLock(p, o.hair!, 300, hc, H.a, H.b, sd, o.hairStyle === "long" ? 2.35 : 1.25, light, thick, ow, prem!.swing ?? 0, seed, o.hairStyle === "long" ? 0.42 : 0.34); }
    else hairFront(p, o, H, 300, hc, light, thick, ow, facing, hp); }
  else hatOn(p, o, hp, H, 300, hc, light, seed, facing, false);
  if (!(prem?.hair && o.hat === "hair") && o.cute && o.hair && (o.hairStyle === "long" || o.hairStyle === "bob")) for (const sd of [-1, 1]) { // side locks along the cheeks
    const x0 = 300 + sd * 0.86 * H.a, y0 = hc - 0.35 * H.b, len = (o.hairStyle === "long" ? 1.45 : 0.95) * H.b;
    const lock: P2[] = [...curve([x0 - sd * 7 * u, y0], [x0 - sd * 5 * u, y0 + 0.55 * len], [x0 - sd * 1 * u, y0 + len - 3 * u], 8),
      ...curve([x0 - sd * 1 * u, y0 + len - 3 * u], [x0 + sd * 3 * u, y0 + len + 5 * u], [x0 + sd * 7 * u, y0 + len - 4 * u], 6).slice(1), // round tip
      ...curve([x0 + sd * 7 * u, y0 + len - 4 * u], [x0 + sd * 10 * u, y0 + 0.5 * len], [x0 + sd * 8 * u, y0 - 4 * u], 8).slice(1)];
    p.gradFill(lock, mix(o.hair, "#ffffff", 0.12), mul(o.hair, SH_FELT), light, 0.2); p.poly(lock, null, ow * 0.7);
  }
  if (opts.mood && prem?.face) facePremium({ p, cx: 300, cy: hc, W, facing, look, lid, o, talk, vis, m: opts.mood, seed, skin });
  else if (opts.mood) faceMood(p, 300, hc, W, facing, look, lid, o, talk, vis, opts.mood); else faceRef(p, 300, hc, W, expr, facing, look, lid, o, talk, vis);
  for (const a of arms) if (a.late) { p.rot = A ? [rad(A), 300, hipY] : null; drawArm(a); }
  p.rot = null;
};
/** side view (characters.md 2.7): planted march kinematics from the engine, bean torso, one swinging stroke arm */
export const bodySideRef = (p: Pen, o: Outfit, opts: SideOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", blink = false, stomp = 1, stride = 1, light = DEF_LIGHT, seed = 1 } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? HEAD, two = Math.PI * 2, lid = lidOf(blink);
  const H: Blob = { ...headBlob(seed, Bd.a, 1), asym: 0.12, rot: rad(3 + 3 * (rnd(seed, 7) - 0.5)) };
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, ankY = sole - 4 * u, thick = thickAngle(light), ow = 5 * u;
  const legLen = (Bd.legs + 0.12) * HH - 4 * u, l1 = legLen / 2, l2 = legLen / 2;
  const nearCol = mix(o.pants, INK, 0.55), farCol = mix(o.pants, INK, 0.75), footCol = o.shoes ? mix(o.shoes, INK, 0.3) : INK;
  const legs: { ank: P2; pitch: number; near: boolean }[] = [];
  let hipY = ankY - legLen * 0.995, lean = 0, nearFwd = 0;
  if (mode === "march") {
    const Sx = 370 * stride, liftH = Math.max(22, 40 + 70 * (stomp - 1));
    const st = (ph: number) => {
      const c = (((phase + ph) % 1) + 1) % 1;
      if (c < 0.5) { const s = c / 0.5; return { x: Sx / 2 - Sx * s, h: 0, stance: true, s }; }
      const s = (c - 0.5) / 0.5;
      return { x: -Sx / 2 + Sx * s - (Sx / Math.PI) * Math.sin(2 * Math.PI * s), h: liftH * Math.sin(Math.PI * s), stance: false, s };
    };
    const nL = st(0), fL = st(0.5), stance = nL.stance ? nL : fL, Leff = legLen * (1 - 0.035 * Math.sin(Math.PI * stance.s));
    hipY = ankY - Math.sqrt(Math.max(1, Leff * Leff - stance.x * stance.x));
    for (const [L, near] of [[fL, false], [nL, true]] as const) legs.push({ ank: [300 + L.x, ankY - L.h], pitch: L.stance ? 0 : rad(35 * Math.sin(Math.PI * L.s) * (1 - 1.6 * L.s)), near });
    lean = 4 + 3 * Math.cos(2 * two * phase); nearFwd = nL.x / (Sx / 2);
  } else legs.push({ ank: [300 - 4 * u, ankY], pitch: 0, near: false }, { ank: [300 + 4 * u, ankY], pitch: 0, near: true });
  const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, hip: P2 = [300, hipY];
  p.rot = null;
  for (const L of legs) {
    const knee = ik(hip, L.ank, l1, l2);
    p.stroke([[300 + (L.near ? 0 : -5 * u), hipY], knee, L.ank], 5.8 * u, L.near ? nearCol : farCol);
    const c = Math.cos(L.pitch), s = Math.sin(L.pitch);
    p.stroke([[L.ank[0] - 3 * u * c, L.ank[1] - 3 * u * s], [L.ank[0] + 13 * u * c, L.ank[1] + 13 * u * s + 0.5 * u]], 7.5 * u, L.near ? footCol : shade(footCol, 0.82));
  }
  p.rot = lean ? [rad(lean), 300, hipY] : null;
  const tcol = o.dress ?? o.jacket;
  const T: Blob = { a: (o.build === "stout" ? 0.36 : 0.31) * W, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.5, egg: 0.1, asym: 0.06, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 2 * u, tp = blobPts(tcx, torsoBot - T.b, T), armCol = mix(tcol, INK, 0.5), farArm = mix(tcol, INK, 0.68);
  const S: P2 = [tcx + 0.05 * T.a, chin + 0.14 * HH], aLen = 0.95 * HH;
  const swingArm = (ang: number): [P2, P2, P2] => {
    const e: P2 = [S[0] + Math.sin(ang) * aLen * 0.5, S[1] + Math.cos(ang) * aLen * 0.5], a2 = ang + rad(16) * Math.sign(ang || 1);
    return [S, e, [e[0] + Math.sin(a2) * aLen * 0.5, e[1] + Math.cos(a2) * aLen * 0.5]];
  };
  const near = swingArm(rad(-30) * nearFwd), far = mode === "march" ? swingArm(rad(30) * nearFwd) : null;
  if (far) { p.stroke(curve(far[0], far[1], far[2]), 5.2 * u, farArm); p.dot(far[2][0], far[2][1], 5.5 * u); }
  p.gradFill(tp, tcol, mul(tcol, SH_CLOTH), light);
  p.clip(tp, () => { if (o.coat === "lab") p.stroke([[tcx + 0.7 * T.a, chin], [tcx + 0.6 * T.a, torsoBot + 0.1 * HH]], 1.8 * u); else p.stroke([[tcx + 0.75 * T.a, chin], [tcx + 0.7 * T.a, torsoBot]], 1.6 * u); });
  p.inkRing(tp, ow, thick);
  if (o.scarf) scarfRef(p, o.scarf, tcx + 4 * u, chin, HH, T.a, u, light, -1, true);
  p.stroke(curve(near[0], near[1], near[2]), 5.2 * u, armCol); p.dot(near[2][0], near[2][1], 5.5 * u);
  const hx = 300 + 4 * u, hp = blobPts(hx, hc, H);
  const sprem = opts.premium?.hair === "clump" && o.hat === "hair";
  if (!sprem) hairBack(p, o, H, hx, hc, light, thick, ow, true);
  p.shadedFill(hp, skin, mul(skin, SH_WHITE), light, H.a);
  p.inkRing(hp, ow, thick);
  if (sprem) hairSidePremium({ p, o, H, cx: hx, hc, light, thick, ow, facing: 1, swing: opts.premium!.swing, headPts: hp });
  else if (o.hat === "hair") hairSide(p, o, H, hx, hc, light, thick, ow, hp); else hatOn(p, o, hp, H, hx, hc, light, seed, 1, true);
  faceSideRef(p, hx, hc, W, expr, lid, o, 0, "A");
  p.rot = null;
};

/** back view (over-the-shoulder framings), ref construction: stroke legs, the bean seen from behind, stroke arms, the back
 *  of the head covered by hair */
export const bodyBackRef = (p: Pen, o: Outfit, seed: number, light = DEF_LIGHT, prem?: Premium) => {
  const Bd = BUILD[o.build ?? "adult"], H = headBlob(seed, Bd.a, 0), W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, thick = thickAngle(light), ow = 5 * u;
  const torsoBot = sole - Bd.legs * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, hipY = torsoBot - 0.12 * HH, tcol = o.dress ?? o.jacket;
  const legCol = mix(o.pants, INK, 0.55), armCol = mix(tcol, INK, 0.5), footCol = o.shoes ? mix(o.shoes, INK, 0.3) : INK;
  for (const side of [-1, 1]) { const hx = 300 + side * 15 * u, fx = 300 + side * 22 * u, top = o.dress ? sole - 0.4 * HH : hipY;
    p.stroke([[hx, top], [fx, sole - 4 * u]], 5.8 * u, legCol); p.stroke([[fx, sole - 4 * u], [fx + side * 12 * u, sole - 3 * u]], 7.5 * u, footCol); }
  if (o.hairStyle === "long" && o.hair) { if (prem?.hair === "clump") hairMassPremium({ p, o, H, cx: 300, hc, light, thick, ow, facing: 0, swing: prem.swing, headPts: [] }); else hairBackMass(p, o, H, 300, hc, light, thick, ow); }
  const T: Blob = o.dress ? { a: (Bd.tw / 2) * W / 1.06, b: 0.5 * ((sole - 0.38 * HH) - (chin - 0.2 * HH)), nTop: 2.2, nBot: 3, egg: 0.35, asym: 0, rot: 0, noise: 0.006, seed: seed + 7 }
    : { a: (Bd.tw / 2) * W / 1.06, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: 0.12, asym: 0, rot: 0, noise: 0.006, seed: seed + 7 };
  const tp = blobPts(300, (o.dress ? sole - 0.38 * HH : torsoBot) - T.b, T);
  for (const side of [-1, 1]) { const S: P2 = [300 + side * 0.85 * T.a, chin + 0.12 * HH], e: P2 = [300 + side * (1.12 * T.a + 4 * u), S[1] + 0.48 * HH], h: P2 = [e[0] + side * 3 * u, S[1] + 0.92 * HH];
    p.stroke(curve(S, e, h, 8), 5.2 * u, armCol); p.dot(h[0], h[1], 5.5 * u); }
  p.gradFill(tp, tcol, mul(tcol, SH_CLOTH), light, 0.2);
  p.clip(tp, () => p.stroke([[300, chin], [300, torsoBot]], 1.6 * u, shade(tcol, 0.6)));
  p.inkRing(tp, ow, thick);
  if (o.scarf) scarfRef(p, o.scarf, 300, chin, HH, T.a, u, light, 1);
  const hp = blobPts(300, hc, H);
  p.shadedFill(hp, o.skin ?? HEAD, mul(o.skin ?? HEAD, SH_WHITE), light, H.a);
  if (prem?.hair === "clump" && o.hair && o.hat === "hair") { p.inkRing(hp, ow, thick); hairBackViewPremium({ p, o, H, cx: 300, hc, light, thick, ow, facing: 0, swing: prem.swing, headPts: hp }); return; }
  p.clip(hp, () => p.poly(blobPts(300, hc - 0.12 * H.b, { ...H, a: H.a * 1.08, b: H.b * 1.02 }), o.hair ?? "#1c1620", 0)); // hair over the whole back of the head
  p.inkRing(hp, ow, thick);
};

/** scarf: a soft band round the neck under the chin plus one tail on the far side, two fringe ticks at its end */
const scarfRef = (p: Pen, col: string, cx: number, chin: number, HH: number, Ta: number, u: number, light: number, tailSide: number, side = false) => {
  const w = side ? 0.42 * Ta : 0.62 * Ta, y0 = chin - 0.07 * HH, y1 = chin + 0.11 * HH;
  const band: P2[] = [...curve([cx - w, y0 + 2 * u], [cx, y0 + 5 * u], [cx + w, y0 + 2 * u], 10), ...curve([cx + w, y0 + 2 * u], [cx + w + 6 * u, (y0 + y1) / 2], [cx + w - 2 * u, y1], 6).slice(1),
    ...curve([cx + w - 2 * u, y1], [cx, y1 + 5 * u], [cx - w + 2 * u, y1], 10).slice(1), ...curve([cx - w + 2 * u, y1], [cx - w - 6 * u, (y0 + y1) / 2], [cx - w, y0 + 2 * u], 6).slice(1, -1)];
  const ts = tailSide, tx = cx + ts * 0.32 * Ta, tail: P2[] = [...curve([tx - 6 * u, y1 - 3 * u], [tx - 7 * u + ts * 2 * u, y1 + 0.2 * HH], [tx - 8 * u + ts * 4 * u, y1 + 0.38 * HH], 8),
    [tx + 9 * u + ts * 4 * u, y1 + 0.37 * HH], ...curve([tx + 9 * u + ts * 4 * u, y1 + 0.37 * HH], [tx + 8 * u + ts * 2 * u, y1 + 0.18 * HH], [tx + 7 * u, y1 - 3 * u], 8).slice(1)];
  p.gradFill(tail, shade(col, 0.92), mul(col, [0.6, 0.55, 0.68]), light, 0.2); p.poly(tail, null, 2 * u);
  for (const k of [0.3, 0.7]) { const x = tx - 8 * u + ts * 4 * u + 17 * u * k; p.stroke([[x, y1 + 0.37 * HH], [x, y1 + 0.43 * HH]], 1.8 * u, shade(col, 0.7)); }
  p.gradFill(band, col, mul(col, [0.62, 0.56, 0.7]), light, 0.25); p.poly(band, null, 2.2 * u);
  p.g.globalAlpha = 0.45; p.stroke(curve([cx - w * 0.8, y0 + 0.5 * (y1 - y0)], [cx, y0 + 0.62 * (y1 - y0)], [cx + w * 0.8, y0 + 0.5 * (y1 - y0)], 8), 1.6 * u, shade(col, 0.55)); p.g.globalAlpha = 1; // fold
};
