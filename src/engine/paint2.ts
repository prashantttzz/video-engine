// Painterly canvas textures for the premium sets (opt-in: only the premium dressing in engine/dress.ts uses them).
// Method (references/reports/textures.md + background-painting research in out/upgrade/RESEARCH.md): flat, bright
// colour fields with a broad low-frequency drift, a few directional brush strokes, thin dark painted lines (3-5 px at
// 1080p), edge wear lighter, grime darker toward the bottom; no photographic noise. Every texture is cached by key.
import * as THREE from "three";
import { ctex } from "./paint";

const TAU = Math.PI * 2;
const U = (r: () => number, a: number, b: number) => a + (b - a) * r();
const hexRgb = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgba = (c: string, a: number) => { const [r, g, b] = hexRgb(c); return `rgba(${r},${g},${b},${a})`; };
export const shadeHex = (c: string, k: number) => { const [r, g, b] = hexRgb(c); return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, "0")).join(""); };
export const mixHex = (a: string, b: string, t: number) => { const A = hexRgb(a), B = hexRgb(b); return "#" + [0, 1, 2].map((i) => Math.round(A[i] + (B[i] - A[i]) * t).toString(16).padStart(2, "0")).join(""); };

/** soft round blotch (radial falloff), wrapped horizontally so textures tile */
const blot = (g: CanvasRenderingContext2D, W: number, x: number, y: number, rad: number, col: string, a: number) => {
  for (const ox of [-W, 0, W]) {
    if (x + ox + rad < 0 || x + ox - rad > W) continue;
    const gr = g.createRadialGradient(x + ox, y, 0, x + ox, y, rad);
    gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(x + ox - rad, y - rad, rad * 2, rad * 2);
  }
};
/** a brush stroke: a tapered, slightly curved band of low alpha */
const stroke = (g: CanvasRenderingContext2D, r: () => number, x: number, y: number, len: number, w: number, ang: number, col: string, a: number) => {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.beginPath(); g.moveTo(-len / 2, 0);
  const bend = U(r, -0.15, 0.15) * len;
  g.quadraticCurveTo(0, -w / 2 + bend * 0.2, len / 2, 0); g.quadraticCurveTo(0, w / 2 + bend * 0.2, -len / 2, 0);
  g.fillStyle = rgba(col, a); g.fill(); g.restore();
};
const drift = (g: CanvasRenderingContext2D, r: () => number, W: number, H: number, base: string, n = 14, k = 0.1) => {
  for (let i = 0; i < n; i++) blot(g, W, U(r, 0, W), U(r, 0, H), U(r, 0.12, 0.35) * Math.max(W, H), r() > 0.5 ? mixHex(base, "#fff4e0", 0.5) : shadeHex(base, 0.7), k * U(r, 0.5, 1));
};

/** painted plaster: warm base, broad drift, short trowel strokes, a few cracks, grime toward the floor (v = 0) */
export const plasterP = (key: string, base: string, grime = 0.18) => ctex("p2plaster_" + key, 1024, 1024, (g, r) => {
  const S = 1024; g.fillStyle = base; g.fillRect(0, 0, S, S);
  drift(g, r, S, S, base, 18, 0.12);
  for (let i = 0; i < 260; i++) stroke(g, r, U(r, 0, S), U(r, 0, S), U(r, 30, 120), U(r, 8, 22), U(r, -0.6, 0.6) + (r() > 0.5 ? Math.PI / 2 : 0), r() > 0.5 ? mixHex(base, "#ffffff", 0.3) : shadeHex(base, 0.82), 0.06);
  for (let i = 0; i < 5; i++) { // hairline cracks
    let x = U(r, 0, S), y = U(r, 0, S); g.strokeStyle = rgba(shadeHex(base, 0.55), 0.35); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += U(r, -30, 30); y += U(r, 10, 40); g.lineTo(x, y); } g.stroke();
  }
  const gr = g.createLinearGradient(0, S, 0, S * 0.55); gr.addColorStop(0, rgba("#3a2414", grime)); gr.addColorStop(1, rgba("#3a2414", 0));
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
});

/** wallpaper: soft vertical stripes + a small repeating motif (sprig / diamond), faded, a little stained; 1 tile = 1 m */
export const wallpaperP = (key: string, base: string, ink: string, motif: "sprig" | "diamond" | "dots" = "sprig") => ctex("p2paper_" + key, 1024, 1024, (g, r) => {
  const S = 1024; g.fillStyle = base; g.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 128) { g.fillStyle = rgba(ink, 0.07); g.fillRect(x + 50, 0, 28, S); g.fillStyle = rgba(ink, 0.14); g.fillRect(x + 60, 0, 3, S); g.fillRect(x + 66, 0, 3, S); }
  for (let y = 0; y < S; y += 128) for (let x = 0; x < S; x += 128) {
    const cx = x + (Math.floor(y / 128) % 2 ? 0 : 64) + 0, cy = y + 64;
    g.save(); g.translate(cx % S, cy);
    if (motif === "sprig") {
      g.strokeStyle = rgba(ink, 0.32); g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, 14); g.quadraticCurveTo(-3, 0, 2, -14); g.stroke();
      for (const [lx, ly, a] of [[-7, 2, -0.8], [7, -4, 0.8], [-5, -9, -0.6]] as const) { g.save(); g.translate(lx, ly); g.rotate(a); g.fillStyle = rgba(ink, 0.3); g.beginPath(); g.ellipse(0, 0, 7, 3, 0, 0, TAU); g.fill(); g.restore(); }
      g.fillStyle = rgba("#c8584a", 0.32); g.beginPath(); g.arc(2, -16, 4, 0, TAU); g.fill();
    } else if (motif === "diamond") {
      g.strokeStyle = rgba(ink, 0.25); g.lineWidth = 2; g.beginPath(); g.moveTo(0, -18); g.lineTo(12, 0); g.lineTo(0, 18); g.lineTo(-12, 0); g.closePath(); g.stroke();
      g.fillStyle = rgba(ink, 0.22); g.beginPath(); g.arc(0, 0, 3.5, 0, TAU); g.fill();
    } else { g.fillStyle = rgba(ink, 0.25); g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.fill(); }
    g.restore();
  }
  drift(g, r, S, S, base, 16, 0.1);
  for (let i = 0; i < 4; i++) blot(g, S, U(r, 0, S), U(r, 0, S), U(r, 40, 120), "#8a6a40", 0.08); // water stains
  for (let i = 0; i < 90; i++) stroke(g, r, U(r, 0, S), U(r, 0, S), U(r, 40, 140), U(r, 10, 26), U(r, -0.3, 0.3) + Math.PI / 2, mixHex(base, "#ffffff", 0.4), 0.04);
});

/** wainscot: vertical tongue-and-groove boards (0.12 m) with a rail on top; 1 tile = 1 m wide x 1 m high */
export const wainscotP = (key: string, base: string) => ctex("p2wain_" + key, 1024, 1024, (g, r) => {
  const S = 1024, B = 1024 / 8; g.fillStyle = base; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 8; i++) {
    const x = i * B; g.fillStyle = rgba(r() > 0.5 ? "#ffffff" : "#000000", U(r, 0.02, 0.07)); g.fillRect(x, 0, B, S);
    for (let k = 0; k < 6; k++) { g.strokeStyle = rgba(shadeHex(base, 0.6), U(r, 0.12, 0.25)); g.lineWidth = U(r, 1.5, 3.5); g.beginPath(); const gx = x + U(r, 12, B - 12); g.moveTo(gx, 0); g.bezierCurveTo(gx + U(r, -8, 8), S * 0.3, gx + U(r, -8, 8), S * 0.7, gx + U(r, -6, 6), S); g.stroke(); }
    g.fillStyle = rgba(shadeHex(base, 0.4), 0.85); g.fillRect(x, 0, 5, S); g.fillStyle = rgba("#fff3dc", 0.25); g.fillRect(x + 5, 0, 3, S);
  }
  drift(g, r, S, S, base, 10, 0.12);
  const gr = g.createLinearGradient(0, S, 0, S * 0.6); gr.addColorStop(0, rgba("#2a170c", 0.28)); gr.addColorStop(1, rgba("#2a170c", 0)); g.fillStyle = gr; g.fillRect(0, 0, S, S);
});

/** wood with long grain along u, for furniture boards / beams */
export const woodP = (key: string, base: string, rings = 22) => ctex("p2wood_" + key, 512, 512, (g, r) => {
  const S = 512; g.fillStyle = base; g.fillRect(0, 0, S, S);
  drift(g, r, S, S, base, 8, 0.12);
  for (let i = 0; i < rings; i++) {
    const y = U(r, 0, S), dark = r() > 0.3; g.strokeStyle = rgba(dark ? shadeHex(base, 0.55) : mixHex(base, "#fff0d0", 0.4), U(r, 0.15, 0.35)); g.lineWidth = U(r, 1.2, 3.5);
    g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= S; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * U(r, 1, 6)); g.stroke();
  }
  if (r() > 0.4) { const kx = U(r, 60, S - 60), ky = U(r, 60, S - 60); g.strokeStyle = rgba(shadeHex(base, 0.5), 0.5); g.lineWidth = 2; for (const k of [1, 1.8, 2.6]) { g.beginPath(); g.ellipse(kx, ky, 9 * k, 4 * k, 0, 0, TAU); g.stroke(); } }
});

/** fabric: plain with folds, check, stripe or a small floral print */
export const fabricP = (key: string, base: string, alt: string, kind: "plain" | "check" | "stripe" | "floral" = "plain") => ctex("p2fab_" + key, 512, 512, (g, r) => {
  const S = 512; g.fillStyle = base; g.fillRect(0, 0, S, S);
  if (kind === "check") for (let i = 0; i < 8; i++) { g.fillStyle = rgba(alt, 0.35); g.fillRect(i * 64, 0, 26, S); g.fillRect(0, i * 64, S, 26); }
  if (kind === "stripe") for (let i = 0; i < 16; i++) { g.fillStyle = rgba(alt, 0.5); g.fillRect(i * 32, 0, 10, S); }
  if (kind === "floral") for (let i = 0; i < 70; i++) { const x = U(r, 0, S), y = U(r, 0, S); for (let k = 0; k < 5; k++) { g.fillStyle = rgba(alt, 0.55); g.beginPath(); g.arc(x + Math.cos(k * 1.26) * 5, y + Math.sin(k * 1.26) * 5, 3.6, 0, TAU); g.fill(); } g.fillStyle = rgba("#f4d26a", 0.7); g.beginPath(); g.arc(x, y, 2.4, 0, TAU); g.fill(); }
  for (let i = 0; i < 12; i++) { const x = U(r, 0, S); const gr = g.createLinearGradient(x - 22, 0, x + 22, 0); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(0.5, rgba("#1a1020", 0.14)); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(x - 22, 0, 44, S); }
  drift(g, r, S, S, base, 6, 0.08);
});

/** rug: border bands + a central medallion field, worn toward the middle */
export const rugP = (key: string, field: string, border: string, accent: string) => ctex("p2rug_" + key, 1024, 768, (g, r) => {
  const W = 1024, H = 768; g.fillStyle = border; g.fillRect(0, 0, W, H);
  g.fillStyle = accent; g.fillRect(40, 40, W - 80, H - 80);
  g.fillStyle = field; g.fillRect(70, 70, W - 140, H - 140);
  for (let i = 0; i < 36; i++) { const x = 70 + (i % 12) * ((W - 140) / 12) + 36, y = i < 12 ? 55 : i < 24 ? H - 55 : 0; if (y) { g.fillStyle = rgba(field, 0.8); g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 9, y); g.lineTo(x, y + 9); g.lineTo(x - 9, y); g.fill(); } }
  g.save(); g.translate(W / 2, H / 2);
  for (const [s, c] of [[1, accent], [0.72, border], [0.44, mixHex(field, "#ffffff", 0.25)], [0.2, accent]] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(0, -200 * s); g.lineTo(300 * s, 0); g.lineTo(0, 200 * s); g.lineTo(-300 * s, 0); g.closePath(); g.fill(); }
  g.restore();
  for (const [cx, cy] of [[160, 160], [W - 160, 160], [160, H - 160], [W - 160, H - 160]]) { g.fillStyle = rgba(accent, 0.8); g.beginPath(); g.arc(cx, cy, 38, 0, TAU); g.fill(); g.fillStyle = rgba(border, 0.9); g.beginPath(); g.arc(cx, cy, 18, 0, TAU); g.fill(); }
  blot(g, W, W / 2, H / 2, 300, "#e8d6b0", 0.18); // worn centre
  for (let i = 0; i < 400; i++) { g.fillStyle = rgba(r() > 0.5 ? "#ffffff" : "#000000", 0.04); g.fillRect(U(r, 0, W), U(r, 0, H), 3, 3); }
  g.fillStyle = "#efe2c4"; for (let x = 8; x < W; x += 16) { g.fillRect(x, 0, 4, 10); g.fillRect(x, H - 10, 4, 10); } // fringe
});

/** a shelf of book spines (u across the shelf, v up): varied heights, colours, bands and titles */
export const spinesP = (key: string, n = 26) => ctex("p2spines_" + key, 1024, 256, (g, r) => {
  const W = 1024, H = 256, cols = ["#7a2e2e", "#2e4a6a", "#3f5f3a", "#6a4a2a", "#8a6a2a", "#4a3a5a", "#a8553a", "#2f2f3a", "#c9a46a", "#5a7a7a"];
  g.fillStyle = "#1c1210"; g.fillRect(0, 0, W, H);
  let x = 0;
  while (x < W) {
    const w = U(r, 22, 54), h = U(r, 0.62, 0.96) * H, c = cols[Math.floor(r() * cols.length)], lean = r() < 0.06;
    g.save(); g.translate(x, H); if (lean) g.rotate(-0.08);
    g.fillStyle = c; g.fillRect(0, -h, w - 2, h);
    g.fillStyle = rgba("#ffffff", 0.12); g.fillRect(2, -h, 4, h); g.fillStyle = rgba("#000000", 0.25); g.fillRect(w - 8, -h, 6, h);
    for (const by of [0.12, 0.85]) { g.fillStyle = rgba("#e8c56a", 0.65); g.fillRect(3, -h * by - 4, w - 8, 5); }
    g.fillStyle = rgba("#f2e8d0", 0.55); for (let k = 0; k < 3; k++) g.fillRect(w * 0.3, -h * (0.35 + k * 0.12), w * 0.4, 4);
    g.restore(); x += w + (r() < 0.08 ? 20 : 0);
  }
});

/** jar / tin label strip (u around, v up): a cream label band with a stripe and scribbled text */
export const labelP = (key: string, glass: string, label: string) => ctex("p2label_" + key, 256, 256, (g, r) => {
  g.fillStyle = glass; g.fillRect(0, 0, 256, 256);
  g.fillStyle = rgba("#ffffff", 0.18); g.fillRect(30, 0, 18, 256);
  g.fillStyle = label; g.fillRect(0, 90, 256, 80); g.fillStyle = rgba("#7a2e2e", 0.6); g.fillRect(0, 96, 256, 6);
  g.strokeStyle = rgba("#2a1a14", 0.7); g.lineWidth = 3; g.beginPath(); for (let x = 70; x < 190; x += 6) g.lineTo(x, 132 + Math.sin(x * 0.4 + r() * 6) * 5); g.stroke();
});

/** a child's crayon drawing on paper (Lyra's drawings: a house, the family, stars) */
export const drawingP = (key: string, kind: number) => ctex("p2draw_" + key, 256, 320, (g, r) => {
  g.fillStyle = "#f6efdc"; g.fillRect(0, 0, 256, 320);
  g.lineCap = "round"; g.lineJoin = "round";
  const crayon = (c: string, w: number, pts: [number, number][]) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x + U(r, -2, 2), y + U(r, -2, 2)) : g.moveTo(x, y))); g.stroke(); };
  if (kind % 3 === 0) { // house + sun
    crayon("#c0392b", 6, [[60, 180], [128, 110], [196, 180]]); crayon("#6a4a2a", 5, [[70, 180], [70, 270], [186, 270], [186, 180]]); crayon("#2e86c1", 5, [[110, 270], [110, 220], [146, 220], [146, 270]]);
    g.fillStyle = "#f4c430"; g.beginPath(); g.arc(205, 60, 26, 0, TAU); g.fill(); for (let k = 0; k < 8; k++) crayon("#f4c430", 4, [[205 + Math.cos(k * 0.785) * 34, 60 + Math.sin(k * 0.785) * 34], [205 + Math.cos(k * 0.785) * 48, 60 + Math.sin(k * 0.785) * 48]]);
  } else if (kind % 3 === 1) { // three stick figures holding hands
    for (const [x, c, hh] of [[70, "#6a4a2a", 1], [128, "#2e5fa8", 0.95], [186, "#c0392b", 0.7]] as const) {
      const top = 300 - 190 * hh; g.strokeStyle = "#2a2430"; g.lineWidth = 4; g.beginPath(); g.arc(x, top + 18, 16, 0, TAU); g.stroke();
      crayon(c, 7, [[x, top + 36], [x, top + 110 * hh]]); crayon("#2a2430", 4, [[x, top + 110 * hh], [x - 14, 300]]); crayon("#2a2430", 4, [[x, top + 110 * hh], [x + 14, 300]]); crayon("#2a2430", 4, [[x - 28, top + 60], [x + 28, top + 60]]);
    }
  } else { // stars and a crystal
    for (let k = 0; k < 7; k++) { const x = U(r, 30, 226), y = U(r, 30, 200), s = U(r, 10, 20); crayon("#f4c430", 4, [[x, y - s], [x + s * 0.3, y], [x, y + s], [x - s * 0.3, y], [x, y - s]]); }
    crayon("#2ec4d6", 7, [[128, 220], [150, 260], [128, 300], [106, 260], [128, 220]]);
  }
});

/** a framed painting: a little landscape (hills, sky) in warm tones */
export const paintingP = (key: string, sky: string, hill: string) => ctex("p2paint_" + key, 256, 200, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 200); gr.addColorStop(0, sky); gr.addColorStop(1, mixHex(sky, "#ffe6c0", 0.6)); g.fillStyle = gr; g.fillRect(0, 0, 256, 200);
  for (let k = 0; k < 3; k++) { g.fillStyle = shadeHex(hill, 1 - k * 0.18); g.beginPath(); g.moveTo(0, 200); for (let x = 0; x <= 256; x += 16) g.lineTo(x, 120 + k * 25 + Math.sin(x * 0.03 + k * 2 + r()) * 18); g.lineTo(256, 200); g.fill(); }
  g.fillStyle = "#fff2c8"; g.beginPath(); g.arc(190, 60, 16, 0, TAU); g.fill();
});

/** soft disc (contact shadow / AO decal): dark centre fading to transparent */
export const aoDisc = () => ctex("p2aoDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.45, "rgba(0,0,0,0.55)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
/** vertical AO ramp (v = 0 dark at the junction, fading by v = 1) */
export const aoRamp = () => ctex("p2aoRamp", 8, 128, (g) => {
  const gr = g.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.35, "rgba(0,0,0,0.4)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 8, 128);
});
export const noRepeat = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
