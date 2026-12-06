// Premium faces (opt-in: FrontOpts.premium.face + FrontOpts.mood, see toon.ts). Owner 2026-11-25: "very readable,
// expressive faces". Rules used (research in out/upgrade/RESEARCH.md):
//  - the eye mask acts as one unit: brows and lids never contradict (AnimSchool); anger narrows the lids in the same
//    direction as the brows, sadness lifts the inner lid corners with the inner brows
//  - the lid PEAK sits over the pupil and moves with the gaze (Disney's Chatrasal Singh), so eyes read where they look
//  - asymmetry sells it (voluntary moods: doubt, smug, suspicion are one-sided; involuntary: surprise, fear symmetric)
//  - smiles push the cheeks up (lower lid rises, cheek arcs), shouts show both teeth rows and the tongue
//  - the series look stays: white bean head, thick plum ink, black pupils (now inside a lidded white eye), small mouth
// Every feature is a continuous number from the Mood (engine/mood.ts), so faces blend frame to frame.
import type { Pen, Outfit, Vis } from "./toon";
import type { Mood } from "./mood";

type P2 = [number, number];
const INK = "#241726", MOUTH = "#5a1e28", TONGUE = "#e86e78", WHITE = "#fdfcfd";
const cl = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const hex = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a: string, b: string, t: number) => { const A = hex(a), B = hex(b); return "#" + [0, 1, 2].map((i) => Math.round(A[i] + (B[i] - A[i]) * t).toString(16).padStart(2, "0")).join(""); };
const bz = (a: P2, c: P2, b: P2, n = 12): P2[] => { const o: P2[] = []; for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; o.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]); } return o; };
const ell = (cx: number, cy: number, rx: number, ry: number, n = 36): P2[] => { const o: P2[] = []; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; o.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]); } return o; };
/** tapered stroke along a polyline: w0 at the start, w1 at the end, fattest at `belly` of the way */
const taperLine = (p: Pen, pts: P2[], w0: number, w1: number, col: string, wm?: number) => {
  const L: P2[] = [], R: P2[] = [], n = pts.length - 1;
  pts.forEach((q, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, t = i / n;
    const w = wm !== undefined ? (t < 0.5 ? w0 + (wm - w0) * Math.sin(t * Math.PI) : w1 + (wm - w1) * Math.sin(t * Math.PI)) : w0 + (w1 - w0) * t;
    L.push([q[0] - (dy / l) * w / 2, q[1] + (dx / l) * w / 2]); R.push([q[0] + (dy / l) * w / 2, q[1] - (dx / l) * w / 2]);
  });
  p.poly([...L, ...R.reverse()], col, 0);
  p.dot(pts[0][0], pts[0][1], w0 / 2, col); p.dot(pts[n][0], pts[n][1], w1 / 2, col);
};
const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

export type FaceArgs = { p: Pen; cx: number; cy: number; W: number; facing: number; look: number; lid: number; o: Outfit; talk: number; vis: Vis; m: Mood; seed: number; skin: string };

export const facePremium = (A: FaceArgs) => {
  const { p, cx, cy, W, facing, look, lid, o, talk, vis, m, seed, skin } = A;
  const g = p.g, u = W / 100, cute = !!o.cute, fem = !!o.lashes, kid = o.build === "kid", big = cute ? (kid ? 1.12 : 1) : 1;
  const fx = cx + 7 * u * facing, ex = cute ? (kid ? 16.5 : 15.5) * u : 13.5 * u, ey = cy + (cute ? 4 : 1) * u;
  const open = m.open * (1 - cl(lid)), gx = cl(m.look[0] + look, -1.2, 1.2), gy = cl(m.look[1], -1, 1);
  const browC = o.hair ? mix(o.hair, INK, cute ? 0.45 : 0.55) : INK, iris = o.iris ?? "#5a3a2a";
  // anger / sadness tilt the lids with the brows (inner corner down for anger, up for sadness)
  const tilt = cl((m.brow[0] - m.brow[1]) / 11, -1, 1);
  const smile = cl(m.curve) * cl(m.w - 0.4), sq = cl(m.squint + 0.35 * smile * (m.mopen > 0.3 ? 1 : 0.5));
  const asymS = (rnd(seed, 3) - 0.5) * 0.8; // a fixed per-character asymmetry (brow height, eye size), u

  // ---- blush (soft disc + hatch when strong)
  const bl = (cute ? 0.24 : 0) + 0.34 * m.blush;
  if (bl > 0.02) for (const sd of [-1, 1]) {
    const bx = fx + sd * (ex + (cute ? 3 : 4) * u), by = ey + (cute ? 13 : 12) * u;
    g.globalAlpha = bl; p.poly(ell(bx, by, 7.5 * u, 3.8 * u), "#ff8fa0", 0); g.globalAlpha = 1;
    if (m.blush > 0.4) { g.globalAlpha = cl((m.blush - 0.4) * 1.6) * 0.75; for (let k = -1; k <= 1; k++) p.stroke([[bx + k * 3.6 * u + 1.6 * u, by - 2.4 * u], [bx + k * 3.6 * u - 1.6 * u, by + 2.4 * u]], 1.2 * u, "#e0566e"); g.globalAlpha = 1; }
  }

  for (const side of [-1, 1]) {
    const x = fx + side * ex, far = (facing ? side === facing : side > 0) ? 1 : 0, sz = 1 + side * asymS * 0.02;
    const rx = (cute ? 8.6 * big : 8.8) * u * sz, ryOpen = (cute ? 10.6 * big : 8.8) * u * sz;
    const wide = cl((open - 1.0) / 0.4), ry = ryOpen * (1 + 0.22 * wide);
    // ---- eye shape: upper lid with a peak over the pupil, lower lid pushed up by the cheeks (squint / smile)
    const px = x + gx * (cute ? 2.6 : 3.0) * u, py = ey + gy * 2.2 * u;
    const lidDrop = cl(1 - open) * (cute ? 1.7 : 1.25) * ry, inner = x - side * rx, outer = x + side * rx;
    const tI = tilt * 3.2 * u, tO = -tilt * 1.2 * u; // anger: inner corner down; sad: inner corner up
    const topY = ey - ry + lidDrop, peakX = x + gx * 2.4 * u + side * rx * 0.08;
    const lowUp = sq * ry * 1.25;
    const upper = bz([inner, ey + tI * 0.4 - 0.6 * u], [peakX, topY - ry * 0.25 + tI * 0.35 + tO * 0.35], [outer, ey - 1.1 * u + tO * 0.5 - lidDrop * 0.1], 14);
    const lower = bz([outer, ey + 0.4 * u], [x, ey + ry * 0.92 - lowUp], [inner, ey + 0.8 * u], 14);
    const closed = open < 0.06 || sq > 0.92;
    if (!closed) {
      const shape = [...upper, ...lower.slice(1, -1)];
      p.poly(shape, WHITE, 0);
      p.clip(shape, () => {
        if (cute) { // big glossy iris
          const irx = 6.8 * u * big * (0.72 + 0.28 * m.pupil), iry = 8.6 * u * big * (0.72 + 0.28 * m.pupil);
          const [qx, qy] = p.P(px, py + 0.8 * u), gr = g.createLinearGradient(qx, qy - iry, qx, qy + iry);
          gr.addColorStop(0, mix(iris, "#000000", 0.55)); gr.addColorStop(0.55, iris); gr.addColorStop(1, mix(iris, "#ffffff", 0.45));
          p.path(ell(px, py + 0.8 * u, irx, iry, 32), true); g.fillStyle = gr; g.fill();
          p.poly(ell(px, py + 1.2 * u, irx * 0.5 * m.pupil, iry * 0.52 * m.pupil, 24), "#130c12", 0);
        } else { // the series' black pupil, now with a thin iris ring of the character's colour
          const r = (4.6 + 0.4 * wide) * u * (0.62 + 0.38 * m.pupil);
          p.poly(ell(px, py + 0.4 * u, r + 1.2 * u, r + 1.2 * u, 28), mix(iris, INK, 0.25), 0);
          p.poly(ell(px, py + 0.4 * u, r, r, 28), "#120c14", 0);
        }
        // lid shadow on the white (the eye sits under the brow ridge)
        g.globalAlpha = 0.22; p.poly([...upper, ...bz(upper[14], [peakX, topY + 3 * u], upper[0], 10).slice(1)], "#5a3c6a", 0); g.globalAlpha = 1;
        const hr = (cute ? 2.7 * big : 1.7) * u, sp = cl(m.sparkle);
        p.dot(px - (cute ? 2.6 : 1.6) * u, py - (cute ? 3.4 : 1.6) * u, hr * (1 + 0.25 * sp), "#ffffff");
        if (cute) p.dot(px + 2.4 * u * big, py + 3.2 * u * big, 1.2 * u * big, "#ffffff");
        if (sp > 0.05) { // a four-point star catchlight
          const sx = px + 2.2 * u, sy = py - 1.2 * u, s = (cute ? 3.2 : 2.4) * u * sp;
          g.globalAlpha = sp; p.poly([[sx, sy - s], [sx + s * 0.25, sy - s * 0.25], [sx + s, sy], [sx + s * 0.25, sy + s * 0.25], [sx, sy + s], [sx - s * 0.25, sy + s * 0.25], [sx - s, sy], [sx - s * 0.25, sy - s * 0.25]], "#ffffff", 0); g.globalAlpha = 1;
        }
      });
      // ink: heavy upper lid (thicker toward the outer corner), light lower lid
      taperLine(p, upper, (cute ? 3 : 2.6) * u, (cute ? 4.6 : 3.6) * u, "#1b1220", (cute ? 4.6 : 4.0) * u); // inner -> outer: thick outside
      g.globalAlpha = cute ? 0.9 : 0.75; p.stroke(lower.slice(2, 12), (cute ? 1.5 : 1.4) * u, "#1b1220"); g.globalAlpha = 1;
      if (fem || cute) { const oo = upper[14]; for (const k of [0, 1]) p.stroke([[oo[0] - side * k * 2.4 * u, oo[1] + k * 1.2 * u], [oo[0] + side * (3.6 - k) * u, oo[1] - (3.4 - k) * u]], 2 * u, "#1b1220"); }
      if (m.tear > 0.3) { g.globalAlpha = cl((m.tear - 0.3) * 2) * 0.8; p.stroke(lower.slice(1, 13), 2.2 * u, "#8fd0ff"); g.globalAlpha = 1; } // welling
    } else {
      // closed: happy arc (cheeks up) or a soft down-curved lid line (relaxed / crying)
      const happy = sq > 0.5 || m.curve > 0.3, h = happy ? 5.5 : -2.2;
      taperLine(p, bz([x - side * rx * 1.02, ey + 2.5 * u], [x, ey + 2.5 * u - h * u * 1.4], [x + side * rx * 1.02, ey + 2.5 * u], 12), 2.2 * u, 3.2 * u, "#1b1220", 4 * u);
      if (fem || cute) p.stroke([[x + side * rx * 1.0, ey + 2.5 * u], [x + side * rx * 1.3, ey + (happy ? 0 : 3.5) * u]], 2 * u, "#1b1220");
    }
    // ---- cheek arcs under smiling eyes
    if (smile > 0.35 && !cute) { g.globalAlpha = cl((smile - 0.35) * 2.2) * 0.75; p.stroke(bz([x + side * 2 * u, ey + 9.5 * u], [x + side * 7 * u, ey + 11.5 * u], [x + side * 10.5 * u, ey + 8.5 * u], 8), 1.4 * u, "#3a2838"); g.globalAlpha = 1; }
    // ---- brow: tapered, arched; inner/outer ends from the mood; a skin halo so it reads over a fringe
    const [dI, dO0] = m.brow, dO = dO0 - (far ? m.asym : 0), lift = m.lift + side * asymS * 0.5;
    const by = ey - (cute ? 19.5 : 18.5) * u - lift * u, bI: P2 = [x - side * (cute ? 6.5 : 8.5) * u, by + dI * (cute ? 0.7 : 0.9) * u], bO: P2 = [x + side * (cute ? 7.5 : 9) * u, by + dO * (cute ? 0.7 : 0.9) * u];
    const arch = (2.2 + 2.6 * m.arch - 0.12 * Math.max(0, dI)) * u, bm: P2 = [(bI[0] + bO[0]) / 2 + side * 0.6 * u, (bI[1] + bO[1]) / 2 - arch];
    const brow = bz(bI, bm, bO, 12), bw = cute ? 2.6 : 5.2, bwo = cute ? 1.6 : 2.4;
    if (o.hat === "hair") { g.globalAlpha = 0.75; taperLine(p, brow, (bw + 1.5) * u, (bwo + 1.4) * u, skin, (bw + 1.8) * u); g.globalAlpha = 1; } // halo only over a fringe
    taperLine(p, brow, bw * u, bwo * u, browC, (bw + 0.6) * u);
    // ---- tears: a stream from the outer lower lid down the cheek, a drop at its end
    if (m.tear > 0.05) {
      const tx = x + side * 5 * u, len = (6 + 18 * m.tear) * u, y0 = ey + 5 * u;
      g.globalAlpha = 0.9 * cl(m.tear * 2);
      p.poly([...bz([tx - 1.6 * u, y0], [tx - 2.4 * u, y0 + len * 0.5], [tx - 0.8 * u, y0 + len], 8), ...bz([tx + 0.8 * u, y0 + len], [tx + 2.2 * u, y0 + len * 0.5], [tx + 1.6 * u, y0], 8)], "#9fd8ff", 0);
      p.poly(ell(tx, y0 + len + 1.5 * u, 2.6 * u, 3 * u, 16), "#c9ecff", 1 * u); g.globalAlpha = 1;
    }
  }
  // ---- glasses (Elias): frames over the eyes, a soft lens tint, one glint
  if (o.glasses) {
    for (const side of [-1, 1]) {
      const x0 = fx + side * ex - 11.5 * u, x1 = fx + side * ex + 11.5 * u, y0 = ey - 9.5 * u, y1 = ey + 8.5 * u, r = 5 * u;
      const rr: P2[] = []; for (const [qx, qy, a0] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]] as const) for (let i = 0; i <= 6; i++) { const t = ((a0 + (90 * i) / 6) * Math.PI) / 180; rr.push([qx + r * Math.cos(t), qy + r * Math.sin(t)]); }
      g.globalAlpha = 0.1; p.poly(rr, "#d8ecff", 0); g.globalAlpha = 0.5; p.stroke([[x0 + 4 * u, y0 + 6 * u], [x0 + 8 * u, y0 + 2.5 * u]], 1.6 * u, "#ffffff"); g.globalAlpha = 1;
      p.poly(rr, null, 2.6 * u);
    }
    p.stroke(bz([fx - ex + 11.5 * u, ey - 2 * u], [fx, ey - 4.5 * u], [fx + ex - 11.5 * u, ey - 2 * u], 6), 2.4 * u);
  }
  // ---- nose: a soft shade tick (adults), never ink
  if (!cute) { g.globalAlpha = 0.45; p.stroke(bz([fx + facing * 1 * u + 1.5 * u, cy + 7 * u], [fx + facing * 3 * u + 3 * u, cy + 11 * u], [fx + facing * 1 * u - 0.5 * u, cy + 12.5 * u], 6), 1.8 * u, "#8c7890"); g.globalAlpha = 1; }

  // ---- mouth
  const t = cl(talk), mo0 = Math.max(m.mopen, t > 0.1 ? 0.5 * t : 0), mx = cx + (cute ? 6 : 8) * u * facing, my = cy + (cute ? 23 : 21) * u, kw = cute ? 0.62 + 0.36 * cl(mo0 * 1.6) : 1;
  const viseW = vis === "E" ? 1.3 : vis === "O" ? 0.5 : vis === "M" ? 0.85 : 1, viseO = vis === "M" ? 0.02 : vis === "O" ? 0.6 : vis === "E" ? 0.32 : 0.5;
  const hw = (cute ? 4.6 + 3.8 * m.w * (t > 0.1 ? viseW : 1) : 5.4 + 4.6 * m.w * (t > 0.1 ? viseW : 1)) * u * kw, mo = Math.max(m.mopen, t > 0.1 ? viseO * (0.45 + 0.55 * t) : 0);
  const c = m.curve * (mo > 0.5 ? 0.8 : 1), cy0 = 3.6 * u * kw;
  const yl = my - (c - m.skew * 0.9) * cy0, yr = my - (c + m.skew * 0.9) * cy0, ctrl = my + c * 3.4 * u * kw - (mo > 0.05 ? mo * 1.4 * u : 0);
  const roundK = cl((0.75 - m.w) / 0.3) * cl(mo * 2), upper = bz([mx - hw, yl], [mx, ctrl - roundK * mo * 6 * u * kw], [mx + hw, yr], 14);
  if (mo < 0.07) {
    taperLine(p, upper, 1.6 * u * kw + 0.6 * u, 1.6 * u * kw + 0.6 * u, INK, (cute ? 2.8 : 3.6) * u);
    // corner ticks: dimples on a smile, a pinch on a frown / pout
    if (Math.abs(c) > 0.35 && !cute) for (const [qx, qy, sd] of [[mx - hw, yl, -1], [mx + hw, yr, 1]] as const) {
      g.globalAlpha = cl((Math.abs(c) - 0.35) * 2); p.stroke(bz([qx - sd * 0.6 * u, qy + (c > 0 ? -2.6 : 2.4) * u], [qx + sd * 1.2 * u, qy], [qx - sd * 0.4 * u, qy + (c > 0 ? 2.2 : -2) * u], 6), 1.4 * u); g.globalAlpha = 1;
    }
  } else {
    const round = vis === "O" && t > 0.1 ? 1 : 0, depth = mo * (cute ? 10 : 12) * u * kw * (round ? 1.1 : 1), lowCtrl = ctrl + depth * 1.4;
    const lower = bz([mx + hw, yr], [mx + (round ? 0 : m.skew * u), lowCtrl], [mx - hw, yl], 14), shape = [...upper, ...lower.slice(1)];
    p.poly(shape, MOUTH, 0);
    p.clip(shape, () => {
      if (m.teeth > 0.05 || (t > 0.1 && vis === "E")) { // upper teeth with a soft grey underside
        const tb = ctrl + (1.4 + 2.6 * Math.max(m.teeth, vis === "E" ? 0.8 : 0)) * u;
        p.poly([[mx - hw - 2 * u, my - 12 * u], [mx + hw + 2 * u, my - 12 * u], [mx + hw + 2 * u, tb], [mx - hw - 2 * u, tb]], "#fbfbfd", 0);
        g.globalAlpha = 0.25; p.stroke([[mx - hw, tb], [mx + hw, tb]], 1.2 * u, "#8a7c90"); g.globalAlpha = 1;
      }
      if (m.teeth > 0.6 && mo > 0.45) p.poly([[mx - hw - 2 * u, lowCtrl + 6 * u], [mx + hw + 2 * u, lowCtrl + 6 * u], [mx + hw + 2 * u, lowCtrl - depth * 0.42], [mx - hw - 2 * u, lowCtrl - depth * 0.42]], "#efeff4", 0); // lower teeth (shout)
      if (m.tongue > 0.05 || mo > 0.55) p.poly(ell(mx + 1.2 * u, ctrl + depth * 1.08, hw * 0.58, depth * 0.36 * (0.45 + 0.55 * Math.max(m.tongue, 0.5)), 20), TONGUE, 0);
    });
    p.poly(shape, null, 2.3 * u);
    g.globalAlpha = 0.6; p.stroke(lower.slice(4, 11), 1.2 * u, INK); g.globalAlpha = 1; // heavier lower lip line
  }
  if (o.moustache) for (const s of [-1, 1]) taperLine(p, bz([mx + s * 1.5 * u, cy + 14.5 * u], [mx + s * 6 * u, cy + 13.5 * u], [mx + s * 11.5 * u, cy + 16.5 * u - c * 1.5 * u], 8), 5 * u, 1.6 * u, o.moustache, 5.2 * u);

  // ---- extras: sweat, anger vein, gloom lines
  if (m.sweat > 0.05) {
    const sx = fx + (facing >= 0 ? 33 : -33) * u, sy = cy - 18 * u + 6 * u * m.sweat;
    g.globalAlpha = cl(m.sweat * 1.4);
    p.poly([...bz([sx, sy - 7 * u], [sx - 4.5 * u, sy + 1 * u], [sx, sy + 4.5 * u], 8), ...bz([sx, sy + 4.5 * u], [sx + 4.5 * u, sy + 1 * u], [sx, sy - 7 * u], 8).slice(1)], "#a8dcff", 1.5 * u);
    p.dot(sx - 1 * u, sy + 0.5 * u, 1 * u, "#ffffff"); g.globalAlpha = 1;
  }
  if (m.vein > 0.05) { // the cartoon anger mark: four bulging arcs in a cross
    const vx = fx - (facing >= 0 ? 24 : -24) * u, vy = cy - 31 * u, s = (4 + 3 * m.vein) * u;
    g.globalAlpha = cl(m.vein * 1.5);
    for (const [ax, ay] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) p.stroke(bz([vx + ax * 0.5 * s, vy + ay * 1.4 * s], [vx + ax * 0.45 * s, vy + ay * 0.45 * s], [vx + ax * 1.4 * s, vy + ay * 0.5 * s], 8), 1.9 * u, "#d42f3c");
    g.globalAlpha = 1;
  }
  if (m.gloom > 0.05) { // despair: vertical shade lines down from the top of the forehead
    g.globalAlpha = 0.55 * cl(m.gloom);
    for (let k = -3; k <= 3; k++) { const x = fx + k * 5.5 * u, l = (12 - Math.abs(k) * 2) * u * m.gloom; p.stroke([[x, cy - 38 * u + Math.abs(k) * 2 * u], [x, cy - 38 * u + Math.abs(k) * 2 * u + l]], 1.5 * u, "#5a4a8a"); }
    g.globalAlpha = 1;
  }
};
