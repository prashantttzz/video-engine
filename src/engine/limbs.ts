// Premium arms and hands (opt-in: FrontOpts.premium.arms, see toon.ts). The ref style's arms were single strokes with
// an ink-dot hand; this keeps the stick read (dark, thin, no shoulder joint) but tapers the arm from shoulder to wrist,
// adds a shirt cuff, and gives the hand a real shape per gesture: a relaxed mitten with a thumb, a fist, an open hand
// with spread fingers, a pointing finger. Hands stay small (the series' proportions) and take the arm's light side.
import type { Pen } from "./toon";

type P2 = [number, number];
export type HandKind = "rest" | "open" | "fist" | "point";
const INK = "#241726";

const hex = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a: string, b: string, t: number) => { const A = hex(a), B = hex(b); return "#" + [0, 1, 2].map((i) => Math.round(A[i] + (B[i] - A[i]) * t).toString(16).padStart(2, "0")).join(""); };

/** tapered tube along pts: width w0 at the start (shoulder) to w1 at the end (wrist) */
const tube = (pts: P2[], w0: number, w1: number): P2[] => {
  const L: P2[] = [], R: P2[] = [], n = pts.length - 1;
  pts.forEach((q, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * (i / n)) / 2;
    L.push([q[0] - (dy / l) * w, q[1] + (dx / l) * w]); R.push([q[0] + (dy / l) * w, q[1] - (dx / l) * w]);
  });
  return [...L, ...R.reverse()];
};
const ellR = (c: P2, rx: number, ry: number, ang: number, n = 22): P2[] => {
  const o: P2[] = [], ca = Math.cos(ang), sa = Math.sin(ang);
  for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2, x = Math.cos(t) * rx, y = Math.sin(t) * ry; o.push([c[0] + x * ca - y * sa, c[1] + x * sa + y * ca]); }
  return o;
};

/** one arm: pts run shoulder -> wrist (the toon's eased curve through the elbow); mirror = +1 right arm, -1 left */
export const armPremium = (p: Pen, pts: P2[], kind: HandKind, col: string, hand: string, u: number, mirror: number, cuff: string | null) => {
  const n = pts.length, a = pts[n - 2], b = pts[n - 1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  // arm: a soft-edged tapered tube (ink rim 1.1u), elbow crease where the curve bends most
  const body = tube(pts, 7.2 * u, 4.6 * u);
  p.poly(body, col, 1.1 * u);
  if (cuff) { // shirt cuff: a short light band just above the wrist
    const c0: P2 = [b[0] - Math.cos(ang) * 4.2 * u, b[1] - Math.sin(ang) * 4.2 * u];
    p.poly(tube([c0, b], 5.6 * u, 5.2 * u), cuff, 1.1 * u);
  }
  const R = (dx: number, dy: number): P2 => [b[0] + dx * Math.cos(ang) - dy * mirror * Math.sin(ang), b[1] + dx * Math.sin(ang) + dy * mirror * Math.cos(ang)];
  const deg = ang, ol = 1.5 * u, lite = mix(hand, "#ffffff", 0.18);
  const finger = (base: P2, tip: P2, w: number) => { p.stroke([base, tip], w + 2 * ol, INK); p.stroke([base, tip], w, hand); };
  if (kind === "open") { // four spread fingers + thumb
    for (const [fa, l] of [[-0.55, 7.5], [-0.18, 8.5], [0.18, 8], [0.52, 6.5]] as const) finger(R(4.5 * u, fa * 6 * u), R((4.5 + l) * u, fa * 11 * u), 3.1 * u);
    finger(R(2 * u, -4.5 * u), R(5.5 * u, -9.5 * u), 3.2 * u);
    p.poly(ellR(R(4 * u, 0), 5.6 * u, 5.2 * u, deg), hand, ol);
  } else if (kind === "point") {
    finger(R(4 * u, -1.5 * u), R(15 * u, -2.2 * u), 3.1 * u);
    p.poly(ellR(R(3.6 * u, 0.8 * u), 5 * u, 5.2 * u, deg), hand, ol);
    finger(R(2.5 * u, -4.2 * u), R(5.8 * u, -5.4 * u), 3 * u);
  } else if (kind === "fist") {
    p.poly(ellR(R(3.8 * u, 0), 5.4 * u, 5.6 * u, deg), hand, ol);
    for (const k of [-2.4, 0, 2.4]) p.stroke([R(6.4 * u, k * u - 0.6 * u), R(8.2 * u, k * u)], 1.1 * u, INK); // knuckle creases
    p.poly(ellR(R(4.4 * u, -4.4 * u), 2.8 * u, 1.9 * u, deg - 0.6 * mirror), hand, ol * 0.9);
  } else { // relaxed mitten with a thumb
    p.poly(ellR(R(4.6 * u, 0.4 * u), 6 * u, 4.6 * u, deg), hand, ol);
    p.poly(ellR(R(3.2 * u, -4 * u), 3 * u, 1.9 * u, deg - 0.7 * mirror), hand, ol * 0.9);
    p.stroke([R(7 * u, 0.6 * u), R(9.6 * u, 1.1 * u)], 1 * u, INK);
  }
  p.g.globalAlpha = 0.5; p.dot(...R(3.2 * u, -1.2 * u), 1.6 * u, lite); p.g.globalAlpha = 1; // a tiny sheen on the knuckles
};
