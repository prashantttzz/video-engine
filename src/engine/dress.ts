// Set dressing for premium backgrounds (opt-in: an episode's world.ts calls it for the sets it wants richer).
// Owner 2026-11-25: "improve the background very very much". Research (out/upgrade/RESEARCH.md): lived-in rooms
// read through dense, specific clutter (Ghibli interiors: mismatched plates, cluttered shelves, chipped paint), warm
// practicals against cool windows, contact shadows that root every object, and darkened corners / wall feet (ambient
// occlusion). This module gives:
//   Dresser  - merges every prop's geometry into one mesh per material (cheap to render), collects contact-shadow
//              decals into one mesh, and holds the few animated parts (clock pendulum, flames) as update(t) callbacks
//   mat()    - cached two-tone Lambert materials (same lighting model as the rest of the world) with painterly maps
//   props    - books, shelves of books, jars, bottles, plates, cups, bowls, pots, kettle, candles, loaf, papers,
//              plants, crates, sacks, baskets, frames, wall clock, curtains, rug, chair, stool, coat hooks, herbs
//   ao       - contact shadows under props (soft discs) and ramps along wall feet / corners
// Everything is placed by explicit coordinates (hand-placed, story-specific dressing stays in the episode).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { twoTone } from "./shade";
import { NOINK } from "./ink";
import { rep } from "./paint";
import { plasterP, wallpaperP, wainscotP, woodP, fabricP, rugP, spinesP, labelP, drawingP, paintingP, aoDisc, aoRamp, shadeHex, mixHex } from "./paint2";

type V3 = [number, number, number];
const mats = new Map<string, THREE.Material>();
/** cached two-tone Lambert: colour or a map (with repeat); `emit` > 0 makes an unlit glowing material instead */
export const mat = (key: string, o: { color?: string; map?: THREE.Texture; rx?: number; ry?: number; emit?: number; side?: THREE.Side } = {}) => {
  let m = mats.get(key);
  if (!m) {
    if (o.emit) m = new THREE.MeshBasicMaterial({ color: new THREE.Color(o.color ?? "#ffffff").multiplyScalar(o.emit), fog: false });
    else m = twoTone(new THREE.MeshLambertMaterial({ color: o.map ? "#ffffff" : o.color ?? "#ffffff", map: o.map ? (o.rx || o.ry ? rep(o.map, o.rx ?? 1, o.ry ?? 1) : o.map) : null, side: o.side ?? THREE.FrontSide }));
    mats.set(key, m);
  }
  return m;
};

const at = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), new THREE.Vector3(sx, sy, sz));
const nonIdx = (g: THREE.BufferGeometry) => { const x = g.index ? g.toNonIndexed() : g; if (!x.attributes.uv) x.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2)); return x; };

/** deterministic random */
export const prng = (seed: number) => { let s = (seed * 9301 + 49297) % 233280 || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

export class Dresser {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private aoGeo: THREE.BufferGeometry[] = [];
  private anims: ((t: number) => void)[] = [];
  readonly root = new THREE.Group();
  constructor(parent: THREE.Object3D) { parent.add(this.root); }
  add(geo: THREE.BufferGeometry, m: THREE.Material, mx: THREE.Matrix4) {
    const g = nonIdx(geo.clone()); g.applyMatrix4(mx);
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
    const l = this.parts.get(m); if (l) l.push(g); else this.parts.set(m, [g]);
  }
  /** a loose object (animated or special): added to the root as is */
  obj(o: THREE.Object3D, update?: (t: number) => void) { this.root.add(o); if (update) this.anims.push(update); return o; }
  /** contact shadow on a horizontal surface at height y: soft disc rx x rz, strength k (0..1) */
  ao(x: number, y: number, z: number, rx: number, rz: number, k = 0.55, ry = 0) {
    const g = new THREE.PlaneGeometry(rx * 2, rz * 2); g.rotateX(-Math.PI / 2); g.rotateY(ry); g.translate(x, y + 0.004, z);
    const n = g.attributes.position.count, c = new Float32Array(n).fill(k); g.setAttribute("aok", new THREE.Float32BufferAttribute(c, 1));
    this.aoGeo.push(nonIdx(g));
  }
  /** a vertical AO ramp on a wall foot: from (x0,z0) to (x1,z1) at floor y, height h, facing `nrm` (unit, into the room) */
  aoWall(x0: number, z0: number, x1: number, z1: number, y: number, h: number, k = 0.4) {
    const g = new THREE.BufferGeometry();
    const p = [x0, y, z0, x1, y, z1, x1, y + h, z1, x0, y, z0, x1, y + h, z1, x0, y + h, z0];
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
    g.setAttribute("aok", new THREE.Float32BufferAttribute(new Float32Array(6).fill(k), 1));
    this.aoWallGeo.push(g);
  }
  private aoWallGeo: THREE.BufferGeometry[] = [];
  build(cast = true) {
    for (const [m, l] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(l, false), m);
      mesh.castShadow = cast && !(m as THREE.MeshBasicMaterial).isMeshBasicMaterial; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      this.root.add(mesh);
    }
    this.parts.clear();
    const aoMat = (tex: THREE.Texture) => new THREE.ShaderMaterial({
      uniforms: { map: { value: tex } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: "attribute float aok; varying vec2 vU; varying float vK; void main(){ vU = uv; vK = aok; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform sampler2D map; varying vec2 vU; varying float vK; void main(){ float a = texture2D(map, vU).a * vK; gl_FragColor = vec4(0.05, 0.03, 0.06, a); }",
    });
    for (const [list, tex] of [[this.aoGeo, aoDisc()], [this.aoWallGeo, aoRamp()]] as const) {
      if (!list.length) continue;
      const t = tex.clone(); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
      const mesh = new THREE.Mesh(mergeGeometries(list as THREE.BufferGeometry[], false), aoMat(t));
      mesh.layers.set(NOINK); mesh.renderOrder = 2; mesh.matrixAutoUpdate = false; this.root.add(mesh);
    }
  }
  update(t: number) { for (const f of this.anims) f(t); }
}

// ---------------- primitives ----------------
const BOX = new THREE.BoxGeometry(1, 1, 1); BOX.translate(0, 0.5, 0); // base on y = 0
const cyl = (r0: number, r1: number, h: number, n = 14, open = false) => { const g = new THREE.CylinderGeometry(r0, r1, h, n, 1, open); g.translate(0, h / 2, 0); return g; };
const lathe = (pts: [number, number][], n = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
/** box with its base centred at (x, y, z) */
export const box = (d: Dresser, m: THREE.Material, x: number, y: number, z: number, w: number, h: number, dp: number, ry = 0) => d.add(BOX, m, at(x, y, z, ry, 0, 0, w, h, dp));

// ---------------- shared palette ----------------
export const PAL = {
  woodDark: () => mat("dWoodDark", { map: woodP("dark", "#6b4630") }),
  woodMid: () => mat("dWoodMid", { map: woodP("mid", "#9a6a44") }),
  woodLight: () => mat("dWoodLight", { map: woodP("light", "#c49a6c") }),
  woodPaint: (c: string) => mat("dWoodPaint" + c, { map: woodP("paint" + c, c, 8) }),
  iron: () => mat("dIron", { color: "#3a3d46" }),
  brass: () => mat("dBrass", { color: "#c99a45" }),
  ceramic: (c: string) => mat("dCer" + c, { color: c }),
  cloth: (c: string, alt = "#ffffff", kind: "plain" | "check" | "stripe" | "floral" = "plain") => mat(`dCloth${c}${alt}${kind}`, { map: fabricP(c + alt + kind, c, alt, kind) }),
  paper: () => mat("dPaper", { color: "#f1e8d2" }),
  glass: (c: string) => mat("dGlass" + c, { map: labelP("g" + c, c, "#efe3c4") }),
  books: (k: string) => mat("dBooks" + k, { map: spinesP(k) }),
  bread: () => mat("dBread", { color: "#c9884a" }),
  leaf: (c = "#5f9a4a") => mat("dLeaf" + c, { color: c }),
  pot: () => mat("dPotTerra", { color: "#b8643e" }),
  flame: () => mat("dFlame", { color: "#ffd27a", emit: 2.6 }),
};

// ---------------- props ----------------
/** a single book lying flat or standing (yaw); spine colour random from a seed */
export const book = (d: Dresser, x: number, y: number, z: number, ry: number, w = 0.16, h = 0.03, dp = 0.22, c = "#7a2e2e") => {
  box(d, mat("dBook" + c, { color: c }), x, y, z, w, h, dp, ry);
  box(d, PAL.paper(), x + Math.cos(ry) * 0.004, y + 0.004, z - Math.sin(ry) * 0.004, w - 0.012, h - 0.008, dp - 0.006, ry);
};
const BOOKC = ["#7a2e2e", "#2e4a6a", "#3f5f3a", "#6a4a2a", "#8a6a2a", "#4a3a5a", "#a8553a"];
export const bookStack = (d: Dresser, x: number, y: number, z: number, n: number, seed = 1) => {
  const r = prng(seed); let yy = y;
  for (let i = 0; i < n; i++) { const h = 0.025 + r() * 0.025; book(d, x + (r() - 0.5) * 0.02, yy, z + (r() - 0.5) * 0.02, (r() - 0.5) * 0.5, 0.15 + r() * 0.06, h, 0.2 + r() * 0.06, BOOKC[Math.floor(r() * BOOKC.length)]); yy += h; }
  d.ao(x, y, z, 0.16, 0.18, 0.45);
  return yy;
};
/** a run of standing books as one painted block (spine texture), on a shelf: from x along the facing direction */
export const bookRow = (d: Dresser, x: number, y: number, z: number, len: number, h: number, dp: number, ry: number, key: string) => {
  const g = new THREE.BoxGeometry(len, h, dp); g.translate(0, h / 2, 0);
  d.add(g, PAL.books(key), at(x, y, z, ry));
};
export const jar = (d: Dresser, x: number, y: number, z: number, r = 0.05, h = 0.14, glass = "#c9a46a", lid = "#6b4630") => {
  d.add(lathe([[0, 0], [r, 0], [r, h * 0.8], [r * 0.82, h * 0.9], [r * 0.82, h]], 14), PAL.glass(glass), at(x, y, z));
  d.add(cyl(r * 0.86, r * 0.86, h * 0.12, 14), mat("dLid" + lid, { color: lid }), at(x, y + h, z));
  d.ao(x, y, z, r * 1.8, r * 1.8, 0.5);
};
export const bottle = (d: Dresser, x: number, y: number, z: number, h = 0.26, glass = "#3f6a4a") => {
  d.add(lathe([[0, 0], [0.04, 0], [0.042, h * 0.62], [0.016, h * 0.8], [0.014, h], [0, h]], 12), PAL.glass(glass), at(x, y, z));
  d.add(cyl(0.017, 0.017, 0.025, 8), mat("dCork", { color: "#b58a5a" }), at(x, y + h, z));
  d.ao(x, y, z, 0.07, 0.07, 0.5);
};
export const plate = (d: Dresser, x: number, y: number, z: number, r = 0.11, c = "#efe8dc", tilt = 0) => {
  d.add(lathe([[0, 0], [r * 0.6, 0], [r, r * 0.18], [r * 0.96, r * 0.2], [r * 0.56, r * 0.04], [0, r * 0.04]], 18), PAL.ceramic(c), at(x, y, z, 0, tilt));
};
export const cup = (d: Dresser, x: number, y: number, z: number, c = "#e8dcc4", ry = 0) => {
  d.add(lathe([[0, 0], [0.032, 0], [0.04, 0.08], [0.036, 0.08], [0.028, 0.01], [0, 0.01]], 14), PAL.ceramic(c), at(x, y, z));
  const hnd = new THREE.TorusGeometry(0.022, 0.006, 6, 10, Math.PI); hnd.rotateZ(-Math.PI / 2); d.add(hnd, PAL.ceramic(c), at(x + Math.cos(ry) * 0.04, y + 0.045, z - Math.sin(ry) * 0.04, ry));
  d.ao(x, y, z, 0.06, 0.06, 0.45);
};
export const bowl = (d: Dresser, x: number, y: number, z: number, r = 0.09, c = "#d9c9a8") => {
  d.add(lathe([[0, 0], [r * 0.5, 0], [r, r * 0.55], [r * 0.93, r * 0.58], [r * 0.45, r * 0.08], [0, r * 0.08]], 16), PAL.ceramic(c), at(x, y, z));
  d.ao(x, y, z, r * 1.3, r * 1.3, 0.45);
};
export const pot = (d: Dresser, x: number, y: number, z: number, r = 0.12, h = 0.14, c = "#3a3d46") => {
  d.add(cyl(r, r * 0.92, h, 16), mat("dPot" + c, { color: c }), at(x, y, z));
  d.add(cyl(r * 1.02, r * 1.02, 0.02, 16), mat("dPot" + c, { color: c }), at(x, y + h, z));
  box(d, PAL.woodDark(), x + r + 0.08, y + h * 0.7, z, 0.16, 0.02, 0.025);
  d.ao(x, y, z, r * 1.4, r * 1.4, 0.5);
};
export const kettle = (d: Dresser, x: number, y: number, z: number, c = "#b5553a") => {
  d.add(lathe([[0, 0], [0.1, 0], [0.11, 0.06], [0.09, 0.14], [0.04, 0.17], [0.02, 0.19], [0, 0.19]], 16), mat("dKet" + c, { color: c }), at(x, y, z));
  const sp = cyl(0.012, 0.02, 0.12, 8); sp.rotateZ(-0.9); d.add(sp, mat("dKet" + c, { color: c }), at(x + 0.09, y + 0.05, z));
  const hd = new THREE.TorusGeometry(0.07, 0.008, 6, 14, Math.PI); d.add(hd, PAL.iron(), at(x, y + 0.17, z));
};
export const candle = (d: Dresser, x: number, y: number, z: number, h = 0.12, t?: { value: number }) => {
  d.add(cyl(0.05, 0.055, 0.015, 12), PAL.brass(), at(x, y, z));
  d.add(cyl(0.018, 0.018, h, 10), mat("dWax", { color: "#f4ecd8" }), at(x, y + 0.015, z));
  const fl = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), PAL.flame()); fl.scale.set(1, 1.9, 1); fl.position.set(x, y + 0.015 + h + 0.02, z); fl.layers.set(NOINK);
  d.obj(fl, t ? (tt) => { fl.scale.set(1, 1.9 + 0.25 * Math.sin(tt * 13.1 + x * 7) + 0.12 * Math.sin(tt * 29.3), 1); } : undefined);
  return [x, y + 0.015 + h + 0.025, z] as V3;
};
export const loaf = (d: Dresser, x: number, y: number, z: number, ry = 0) => {
  box(d, PAL.woodMid(), x, y, z, 0.36, 0.02, 0.22, ry);
  const g = new THREE.SphereGeometry(0.1, 14, 10); g.scale(1.3, 0.62, 0.8); g.translate(0, 0.05, 0);
  d.add(g, PAL.bread(), at(x - 0.04, y + 0.02, z, ry));
  d.ao(x, y, z, 0.24, 0.16, 0.4, ry);
};
export const papers = (d: Dresser, x: number, y: number, z: number, n = 5, seed = 3) => {
  const r = prng(seed);
  for (let i = 0; i < n; i++) box(d, PAL.paper(), x + (r() - 0.5) * 0.12, y + i * 0.002, z + (r() - 0.5) * 0.1, 0.21, 0.002, 0.29, (r() - 0.5) * 0.9);
  d.ao(x, y, z, 0.2, 0.22, 0.3);
};
/** potted plant: terracotta pot, a crown of leaves (low-poly blobs) */
export const plant = (d: Dresser, x: number, y: number, z: number, s = 1, seed = 5, leaf = "#5f9a4a") => {
  d.add(lathe([[0, 0], [0.07 * s, 0], [0.09 * s, 0.13 * s], [0.1 * s, 0.13 * s], [0.1 * s, 0.15 * s], [0, 0.15 * s]], 14), PAL.pot(), at(x, y, z));
  const r = prng(seed);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + r(), l = (0.12 + r() * 0.1) * s, g = new THREE.SphereGeometry(0.05 * s, 7, 5); g.scale(0.6, 0.25, 1.9);
    d.add(g, PAL.leaf(i % 3 ? leaf : shadeHex(leaf, 1.25)), at(x + Math.cos(a) * l * 0.5, y + 0.15 * s + l * 0.55, z + Math.sin(a) * l * 0.5, -a + Math.PI / 2, -0.7 - r() * 0.4));
  }
  d.ao(x, y, z, 0.13 * s, 0.13 * s, 0.5);
};
export const crate = (d: Dresser, x: number, y: number, z: number, w = 0.5, h = 0.38, dp = 0.4, ry = 0) => {
  const m = PAL.woodLight();
  for (const yy of [0, h * 0.5]) { box(d, m, x, y + yy, z - dp / 2 + 0.01, w, h * 0.42, 0.02, ry); box(d, m, x, y + yy, z + dp / 2 - 0.01, w, h * 0.42, 0.02, ry); }
  box(d, PAL.woodMid(), x, y, z, w - 0.04, 0.02, dp - 0.04, ry);
  for (const s of [-1, 1]) box(d, PAL.woodMid(), x + s * (w / 2 - 0.02), y, z, 0.04, h, dp, ry);
  d.ao(x, y, z, w * 0.75, dp * 0.75, 0.6, ry);
};
export const sack = (d: Dresser, x: number, y: number, z: number, s = 1, ry = 0) => {
  const g = new THREE.SphereGeometry(0.2 * s, 12, 9); g.scale(1, 1.25, 0.85); g.translate(0, 0.2 * s, 0);
  d.add(g, mat("dSack", { map: fabricP("sack", "#b89a6a", "#8a6a40", "plain") }), at(x, y, z, ry));
  d.add(cyl(0.05 * s, 0.09 * s, 0.1 * s, 10), mat("dSack", {}), at(x, y + 0.43 * s, z));
  d.ao(x, y, z, 0.28 * s, 0.25 * s, 0.6);
};
export const basket = (d: Dresser, x: number, y: number, z: number, s = 1, fill = "#e9e2d2") => {
  d.add(lathe([[0, 0], [0.16 * s, 0], [0.2 * s, 0.18 * s], [0.19 * s, 0.19 * s], [0.15 * s, 0.02 * s], [0, 0.02 * s]], 16), mat("dWicker", { map: fabricP("wicker", "#b88a52", "#8a5e30", "check") }), at(x, y, z));
  const g = new THREE.SphereGeometry(0.17 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.4, 1); d.add(g, PAL.cloth(fill, "#c9c1b0", "stripe"), at(x, y + 0.16 * s, z));
  d.ao(x, y, z, 0.26 * s, 0.26 * s, 0.6);
};
/** a picture frame on a wall: the wall normal is the frame's facing yaw (ry: 0 = facing +z) */
export const frame = (d: Dresser, x: number, y: number, z: number, ry: number, w: number, h: number, tex: THREE.Texture, wood = "#6b4630") => {
  const fm = mat("dFrame" + wood, { color: wood });
  const n = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), rt = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
  for (const [ox, oy, ww, hh] of [[0, h / 2, w + 0.06, 0.03], [0, -h / 2 - 0.03, w + 0.06, 0.03], [-w / 2 - 0.015, -h / 2, 0.03, h], [w / 2 + 0.015, -h / 2, 0.03, h]] as const)
    d.add(BOX, fm, at(x + rt.x * ox, y + oy, z + rt.z * ox, ry, 0, 0, ww, hh, 0.03));
  const pic = new THREE.PlaneGeometry(w, h); d.add(pic, mat("dPic" + tex.uuid, { map: tex }), at(x + n.x * 0.012, y, z + n.z * 0.012, ry));
};
/** pinned sheet (a child's drawing) on a wall, slightly rotated */
export const pinned = (d: Dresser, x: number, y: number, z: number, ry: number, kind: number, rot = 0) => {
  const pic = new THREE.PlaneGeometry(0.26, 0.32); const n = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
  d.add(pic, mat("dDraw" + kind, { map: drawingP("k" + kind, kind) }), at(x + n.x * 0.01, y, z + n.z * 0.01, ry, 0, rot));
  const pin = new THREE.SphereGeometry(0.008, 6, 4); d.add(pin, PAL.ceramic("#c0392b"), at(x + n.x * 0.015 - Math.sin(rot) * 0.14, y + Math.cos(rot) * 0.14, z + n.z * 0.015, ry));
};
/** wall clock with a swinging pendulum (animated by t) */
export const wallClock = (d: Dresser, x: number, y: number, z: number, ry: number) => {
  const n = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), wm = PAL.woodDark();
  d.add(BOX, wm, at(x, y - 0.55, z, ry, 0, 0, 0.3, 0.8, 0.12));
  const face = new THREE.CylinderGeometry(0.15, 0.15, 0.03, 24); face.rotateX(Math.PI / 2); d.add(face, mat("dClockFace", { color: "#f2ead6" }), at(x + n.x * 0.07, y + 0.04, z + n.z * 0.07, ry));
  const rim = new THREE.TorusGeometry(0.155, 0.018, 6, 24); d.add(rim, PAL.brass(), at(x + n.x * 0.085, y + 0.04, z + n.z * 0.085, ry));
  for (const [len, a] of [[0.1, 0.4], [0.07, 2.1]] as const) { const h = new THREE.BoxGeometry(0.008, len, 0.004); h.translate(0, len / 2, 0); d.add(h, PAL.iron(), at(x + n.x * 0.095, y + 0.04, z + n.z * 0.095, ry, 0, -a)); }
  const pend = new THREE.Group(); pend.position.set(x + n.x * 0.065, y - 0.2, z + n.z * 0.065); pend.rotation.y = ry;
  const rod = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.42, 0.006), PAL.brass()); rod.position.y = -0.21; pend.add(rod);
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 16).rotateX(Math.PI / 2), PAL.brass()); bob.position.y = -0.42; pend.add(bob);
  d.obj(pend, (t) => { pend.rotation.z = 0.22 * Math.sin(t * Math.PI); }); // one tick a second
};
/** curtain hanging from (x0..x1) at top y0 down to y1 on a wall plane z (facing ry), gathered folds */
export const curtain = (d: Dresser, x0: number, x1: number, y0: number, y1: number, z: number, ry: number, m: THREE.Material, folds = 6, depth = 0.05) => {
  const n = 40, pos: number[] = [], uv: number[] = [], w = x1 - x0;
  for (let i = 0; i < n; i++) for (const [a, b] of [[i, i + 1]]) {
    const xa = x0 + (w * a) / n, xb = x0 + (w * b) / n, za = Math.sin((a / n) * folds * Math.PI * 2) * depth, zb = Math.sin((b / n) * folds * Math.PI * 2) * depth;
    pos.push(xa, y1, za, xb, y1, zb, xb, y0, zb, xa, y1, za, xb, y0, zb, xa, y0, za);
    uv.push(a / n, 0, b / n, 0, b / n, 1, a / n, 0, b / n, 1, a / n, 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  d.add(g, m, new THREE.Matrix4().makeRotationY(ry).setPosition(0, 0, z));
};
/** rug on the floor (w x dp), painted pattern */
export const rug = (d: Dresser, x: number, y: number, z: number, w: number, dp: number, ry: number, field: string, border: string, accent: string) => {
  const g = new THREE.PlaneGeometry(w, dp); g.rotateX(-Math.PI / 2);
  d.add(g, mat(`dRug${field}${border}`, { map: rugP(field + border + accent, field, border, accent) }), at(x, y + 0.006, z, ry));
};
export const chair = (d: Dresser, x: number, y: number, z: number, ry: number, m = PAL.woodMid()) => {
  const R = (lx: number, lz: number): [number, number] => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];
  box(d, m, x, y + 0.44, z, 0.42, 0.04, 0.42, ry);
  for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) { const [px, pz] = R(lx, lz); box(d, m, px, y, pz, 0.035, 0.44, 0.035, ry); }
  for (const lx of [-0.18, 0.18]) { const [px, pz] = R(lx, -0.19); box(d, m, px, y + 0.48, pz, 0.035, 0.5, 0.035, ry); }
  for (const hh of [0.66, 0.9]) { const [px, pz] = R(0, -0.19); box(d, m, px, y + hh, pz, 0.4, 0.05, 0.025, ry); }
  d.ao(x, y, z, 0.32, 0.32, 0.55, ry);
};
export const stool = (d: Dresser, x: number, y: number, z: number, h = 0.45) => {
  d.add(cyl(0.17, 0.17, 0.04, 14), PAL.woodMid(), at(x, y + h - 0.04, z));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; d.add(cyl(0.018, 0.022, h - 0.04, 6), PAL.woodMid(), at(x + Math.cos(a) * 0.11, y, z + Math.sin(a) * 0.11, 0, Math.sin(a) * 0.1, -Math.cos(a) * 0.1)); }
  d.ao(x, y, z, 0.22, 0.22, 0.55);
};
/** a bundle of drying herbs hanging upside down from a string at (x, y, z) */
export const herbs = (d: Dresser, x: number, y: number, z: number, len = 0.3, c = "#6f8a4a") => {
  d.add(cyl(0.003, 0.003, len * 0.6, 4), PAL.iron(), at(x, y - len * 0.6, z));
  const g = new THREE.ConeGeometry(0.06, len * 0.5, 7); g.rotateX(Math.PI); g.translate(0, -len * 0.25, 0);
  d.add(g, PAL.leaf(c), at(x, y - len * 0.6, z));
  d.add(cyl(0.012, 0.012, 0.03, 6), mat("dTwine", { color: "#c9a46a" }), at(x, y - len * 0.6 - 0.015, z));
};
/** an open shelf board with brackets on a wall: (x, y, z) is the board centre on the wall, ry the facing yaw */
export const shelf = (d: Dresser, x: number, y: number, z: number, ry: number, len: number, dp = 0.24, m = PAL.woodDark()) => {
  const n = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), rt = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
  box(d, m, x + n.x * dp / 2, y - 0.03, z + n.z * dp / 2, len, 0.03, dp, ry);
  for (const s of [-0.4, 0.4]) d.add(BOX, m, at(x + rt.x * s * len + n.x * 0.08, y - 0.2, z + rt.z * s * len + n.z * 0.08, ry, 0, 0, 0.03, 0.17, 0.16));
  d.aoWall(x - rt.x * len / 2, z - rt.z * len / 2, x + rt.x * len / 2, z + rt.z * len / 2, y - 0.25, 0.25, 0.25);
};
/** coat hook rail with hanging coats / scarf / hat (simple soft shapes) */
export const coatHooks = (d: Dresser, x: number, y: number, z: number, ry: number, items: string[]) => {
  const n = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), rt = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry)), L = 0.36 * items.length + 0.2;
  box(d, PAL.woodDark(), x, y, z + n.z * 0.02, L, 0.09, 0.03, ry);
  items.forEach((c, i) => {
    const o = -L / 2 + 0.28 + i * 0.36, px = x + rt.x * o + n.x * 0.12, pz = z + rt.z * o + n.z * 0.12;
    d.add(cyl(0.008, 0.008, 0.08, 6), PAL.brass(), at(px - n.x * 0.06, y + 0.02, pz - n.z * 0.06, ry, Math.PI / 2 - 0.4));
    const g = new THREE.CylinderGeometry(0.09, 0.2, 0.85, 12, 1); g.translate(0, -0.43, 0); g.scale(1, 1, 0.45);
    d.add(g, PAL.cloth(c, shadeHex(c, 0.7), "plain"), at(px, y, pz, ry));
  });
};
/** a dresser / sideboard with drawers (front faces ry) */
export const dresser = (d: Dresser, x: number, y: number, z: number, ry: number, w: number, h: number, dp: number, m = PAL.woodMid()) => {
  box(d, m, x, y, z, w, h, dp, ry);
  box(d, PAL.woodDark(), x, y + h, z, w + 0.04, 0.03, dp + 0.04, ry);
  const n = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), rt = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
  const rows = Math.max(2, Math.round(h / 0.28));
  for (let i = 0; i < rows; i++) for (const s of w > 0.8 ? [-0.25, 0.25] : [0]) {
    const cy = y + 0.06 + (i + 0.5) * ((h - 0.1) / rows), px = x + rt.x * s * w + n.x * (dp / 2 + 0.005), pz = z + rt.z * s * w + n.z * (dp / 2 + 0.005);
    d.add(BOX, PAL.woodLight(), at(px, cy - ((h - 0.1) / rows) * 0.4, pz, ry, 0, 0, (w > 0.8 ? w / 2 : w) - 0.06, ((h - 0.1) / rows) * 0.8, 0.012));
    const knob = new THREE.SphereGeometry(0.018, 8, 6); d.add(knob, PAL.brass(), at(px + n.x * 0.015, cy, pz + n.z * 0.015));
  }
  d.ao(x, y, z, w * 0.62, dp * 0.75, 0.6, ry);
};
/** low-poly bush / tree crown for exteriors (planters, courtyards) */
export const shrub = (d: Dresser, x: number, y: number, z: number, s = 1, seed = 2, leaf = "#4f8a46") => {
  const r = prng(seed);
  for (let i = 0; i < 6; i++) { const g = new THREE.IcosahedronGeometry(0.28 * s * (0.7 + r() * 0.5), 1); d.add(g, PAL.leaf(i % 2 ? leaf : mixHex(leaf, "#9acb6a", 0.3)), at(x + (r() - 0.5) * 0.45 * s, y + 0.25 * s + r() * 0.35 * s, z + (r() - 0.5) * 0.45 * s)); }
  d.ao(x, y, z, 0.6 * s, 0.6 * s, 0.6);
};
export const tex = { wallpaperP, wainscotP, plasterP, paintingP, woodP, fabricP };
