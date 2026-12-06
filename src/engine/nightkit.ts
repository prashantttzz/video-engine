// Premium night (opt-in; Ep 7 template src/videos/lfe06v4). Owner 2026-11-26: "work heavily on how we can improve night
// scenes and overall scenery". What was wrong (out/night/diag/sheet.jpg): night read as day tinted blue (one mid-blue
// everywhere, no darks, no warm against cold), lamps and windows lit almost nothing, an empty sky (flat gradient, one
// cartoon cloud, no moon in frame), no depth (no haze, no skyline), flat surfaces.
// Night painting rules used (out/night/RESEARCH.md): a dark value mass with a few WARM pockets of light against a COOL
// moonlit rim; light must land on something (walls, cobbles, faces) to read; the sky carries one landmark (the moon)
// with stars and moonlit cloud edges; distance gets lighter and bluer (layered skyline silhouettes, haze); a low mist
// and wet-stone glints give the ground life.
// Everything here is unlit / additive on the NOINK layer (no ink lines, no shadows), a pure function of time and the
// camera (world.ts calls update() every frame).
import * as THREE from "three";
import { NOINK } from "./ink";
import { LIGHTS, LOOK, LightPreset, WorldLook } from "./lights";
import { ctex, rng } from "./paint";
import { CARD_K } from "./cardshade";

type V3 = [number, number, number];
const noInk = <T extends THREE.Object3D>(o: T, order = 3) => { o.layers.set(NOINK); o.renderOrder = order; o.frustumCulled = false; return o; };

// ---------------- light preset ----------------
/** darker, higher-contrast night: a dim cool moon key, deep navy shade, faces stay readable (charTint), the fog close
 *  enough that the far town sinks into blue haze */
export const NIGHT_P: LightPreset = {
  ...LIGHTS.night,
  lit: [0.38, 0.46, 0.86], shade: [0.055, 0.07, 0.2], lift: [0.022, 0.03, 0.085], lambert: 0.42, term: 0.16,
  charTint: [0.8, 0.82, 1.0], charShade: 0.74, charGrad: 0.13, bodyGrad: 0.32, sideTint: [0.7, 0.78, 1.0],
  fog: "#161b48", fogNear: 30, fogFar: 260,
};
export const NIGHT_LOOK: WorldLook = {
  ...LOOK.night,
  sky: { c: ["#3b4382", "#283070", "#182254", "#0d153c", "#050823"], e: [0, 2.5, 8, 18, 50] },
  sat: 1.02,
};

// ---------------- textures ----------------
const moonTex = () => ctex("nk_moon", 512, 512, (g, r) => {
  const c = 256, R = 200;
  const gr = g.createRadialGradient(c - 50, c - 60, 20, c, c, R);
  gr.addColorStop(0, "#fffdf2"); gr.addColorStop(0.7, "#efe8d6"); gr.addColorStop(1, "#cfc6b8");
  g.fillStyle = gr; g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.fill();
  g.save(); g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.clip();
  for (let i = 0; i < 14; i++) { // maria: soft grey-blue blotches
    const x = c + (r() - 0.5) * R * 1.4, y = c + (r() - 0.5) * R * 1.4, rad = 20 + r() * 60, m = g.createRadialGradient(x, y, 0, x, y, rad);
    m.addColorStop(0, "rgba(150,150,170,0.42)"); m.addColorStop(1, "rgba(150,150,170,0)"); g.fillStyle = m; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 22; i++) { const x = c + (r() - 0.5) * R * 1.6, y = c + (r() - 0.5) * R * 1.6, rad = 4 + r() * 12;
    g.strokeStyle = "rgba(120,120,140,0.35)"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.stroke(); }
  const sh = g.createRadialGradient(c + 90, c + 70, R * 0.4, c + 60, c + 50, R * 1.25); // soft shading on the far side
  sh.addColorStop(0, "rgba(60,70,120,0)"); sh.addColorStop(1, "rgba(60,70,120,0.4)"); g.fillStyle = sh; g.fillRect(0, 0, 512, 512);
  g.restore();
});
const glowTex = () => ctex("nk_glow", 256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.12, "rgba(255,255,255,0.5)"); gr.addColorStop(0.35, "rgba(255,255,255,0.14)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
});
/** long soft moonlit cloud band: dark body, silver upper rim (lit from above by the moon) */
const cloudBand = (seed: number) => ctex("nk_cloud" + seed, 1024, 256, (g) => {
  const r = rng(seed * 7 + 3);
  const blob = (x: number, y: number, rx: number, ry: number, col: string, a: number) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, rx); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y); g.fillStyle = gr; g.fillRect(x - rx, y - rx, rx * 2, rx * 2); g.restore();
  };
  const puffs: [number, number, number][] = [];
  for (let i = 0; i < 26; i++) { const t = i / 25, x = 80 + t * 864 + (r() - 0.5) * 40, y = 150 - Math.sin(t * Math.PI) * (30 + r() * 30) + (r() - 0.5) * 20; puffs.push([x, y, 60 + r() * 70]); }
  for (const [x, y, s] of puffs) blob(x, y + 6, s, s * 0.42, "38,46,92", 0.55);          // body
  for (const [x, y, s] of puffs) blob(x, y - s * 0.16, s * 0.75, s * 0.2, "178,192,236", 0.35); // moonlit top rim
  for (const [x, y, s] of puffs) blob(x, y - s * 0.22, s * 0.4, s * 0.08, "232,238,255", 0.3);
});
/** skyline silhouette band (u around, v up): gables, chimneys, a few towers and domes, sparse warm windows */
const skylineTex = (seed: number, col: string, win: number, towers: number) => ctex(`nk_sky${seed}${col}`, 2048, 256, (g) => {
  const r = rng(seed * 13 + 1), W = 2048, H = 256;
  g.clearRect(0, 0, W, H); g.fillStyle = col;
  let x = 0;
  const wins: [number, number][] = [];
  while (x < W) {
    const w = 40 + r() * 70, h = 60 + r() * 70, roof = r();
    g.beginPath(); g.moveTo(x, H); g.lineTo(x, H - h);
    if (roof < 0.6) { g.lineTo(x + w / 2, H - h - w * 0.45); } else if (roof < 0.8) { g.lineTo(x + w * 0.15, H - h - 14); g.lineTo(x + w * 0.85, H - h - 14); }
    g.lineTo(x + w, H - h); g.lineTo(x + w, H); g.closePath(); g.fill();
    if (r() < 0.7) g.fillRect(x + w * (0.2 + r() * 0.5), H - h - 34 - r() * 16, 8, 40); // chimney
    for (let k = 0; k < 6; k++) if (r() < win) wins.push([x + 8 + r() * (w - 16), H - h + 14 + r() * (h - 24)]);
    if (r() < towers) { // a tower: square shaft + spire or dome
      const tx = x + w * 0.5, tw = 18 + r() * 14, th = 150 + r() * 70;
      g.fillRect(tx - tw / 2, H - th, tw, th);
      g.beginPath(); if (r() < 0.6) { g.moveTo(tx - tw / 2 - 3, H - th); g.lineTo(tx, H - th - 50); g.lineTo(tx + tw / 2 + 3, H - th); } else g.arc(tx, H - th, tw * 0.62, Math.PI, 0); g.fill();
      if (r() < 0.6) wins.push([tx - 2, H - th + 20]);
    }
    x += w + (r() < 0.15 ? 10 + r() * 30 : -6);
  }
  for (const [wx, wy] of wins) { g.fillStyle = "#ffcf7a"; g.fillRect(wx, wy, 5, 7); g.fillStyle = "rgba(255,190,110,0.25)"; g.fillRect(wx - 3, wy - 3, 11, 13); }
});
const mistTex = () => ctex("nk_mist", 512, 512, (g, r) => {
  g.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 70; i++) {
    const x = r() * 512, y = r() * 512, rad = 40 + r() * 110;
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); gr.addColorStop(0, "rgba(255,255,255,0.18)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
    }
  }
});

// ---------------- the kit ----------------
export type NightKit = {
  /** per frame: night on/off (0..1), camera, time, moon direction (world, unit; frozen per shot by the caller), render px scale */
  update: (k: number, cam: THREE.PerspectiveCamera, t: number, moonDir: THREE.Vector3) => void;
};
export type NightOpts = {
  /** street lamps: base position on the ground and the lamp head height */
  lamps?: { x: number; z: number; h: number; col?: string }[];
  /** lit windows: centre, outward unit normal, size */
  windows?: { p: V3; n: V3; w: number; h: number }[];
  /** skyline rings: centre, radius, visible arc (radians), height of the band (m) */
  skyline?: { c: [number, number]; r: number; a0: number; a1: number; h: number; col: string; win: number; towers: number; seed: number }[];
  /** low mist: rectangle x0..x1, z0..z1 */
  mist?: { x0: number; x1: number; z0: number; z1: number }[];
};

const STAR_V = /* glsl */ `
attribute float aSeed; uniform vec3 uCam; uniform float uTime; uniform float uPx; uniform float uK; varying float vA; varying vec3 vCol;
void main() {
  vec3 d = normalize(position);
  float el = d.y;
  float tw = 0.65 + 0.35 * sin(uTime * (1.2 + 2.6 * fract(aSeed * 7.13)) + aSeed * 40.0);
  vA = uK * tw * smoothstep(0.06, 0.25, el) * (0.35 + 0.65 * fract(aSeed * 3.7));
  vCol = mix(vec3(0.82, 0.88, 1.0), vec3(1.0, 0.9, 0.72), step(0.8, fract(aSeed * 11.3)));
  gl_Position = projectionMatrix * viewMatrix * vec4(uCam + d * 950.0, 1.0);
  gl_PointSize = uPx * (1.4 + 2.6 * pow(fract(aSeed * 5.1), 6.0));
}`;
const STAR_F = /* glsl */ `
varying float vA; varying vec3 vCol;
void main() { vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.25, 0.0, dot(q, q)); gl_FragColor = vec4(vCol, vA * a); }`;

const GLOW_V = /* glsl */ `
attribute float aK; varying vec2 vUv; varying float vK; varying float vD;
void main() { vUv = uv; vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
/** soft radial glow decal, faded with distance (no fog chunks: the fade is the haze) */
const GLOW_F = /* glsl */ `
uniform vec3 uCol; uniform float uK; uniform float uFar; uniform float uTime; varying vec2 vUv; varying float vK; varying float vD;
void main() {
  vec2 q = vUv * 2.0 - 1.0; float r = dot(q, q);
  float a = exp(-r * 3.2) * (1.0 - smoothstep(0.7, 1.0, r));
  float far = 1.0 - smoothstep(uFar * 0.35, uFar, vD);
  float near = smoothstep(0.6, 2.2, vD);
  gl_FragColor = vec4(uCol, a * uK * vK * far * near);
}`;
const glowMat = (col: string, k: number, far: number, time: { value: number }) => new THREE.ShaderMaterial({
  uniforms: { uCol: { value: new THREE.Color(col) }, uK: { value: k }, uFar: { value: far }, uTime: time },
  vertexShader: GLOW_V, fragmentShader: GLOW_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
});
/** wet-stone reflection streak: brightest at the lamp's foot, a long tail toward the camera, rippling */
const STREAK_F = /* glsl */ `
uniform vec3 uCol; uniform float uK; uniform float uTime; varying vec2 vUv; varying float vK; varying float vD;
void main() {
  float across = exp(-pow((vUv.x - 0.5) * 4.2, 2.0));
  float along = pow(1.0 - vUv.y, 1.6) * smoothstep(0.0, 0.05, vUv.y);
  float rip = 0.62 + 0.38 * sin(vUv.y * 46.0 - uTime * 2.0 + vK * 9.0) * sin(vUv.y * 17.0 + uTime * 0.7);
  float far = 1.0 - smoothstep(25.0, 70.0, vD);
  gl_FragColor = vec4(uCol, uK * across * along * rip * far);
}`;
const MIST_F = /* glsl */ `
uniform sampler2D uMap; uniform vec3 uCol; uniform float uK; uniform float uTime; varying vec2 vUv; varying float vK; varying float vD;
void main() {
  vec2 w = vUv * vec2(6.0, 6.0);
  float n = texture2D(uMap, w * 0.37 + vec2(uTime * 0.012, 0.0)).a * texture2D(uMap, w * 0.21 - vec2(0.0, uTime * 0.008)).a * 3.2;
  float near = smoothstep(2.0, 9.0, vD), far = 1.0 - smoothstep(60.0, 150.0, vD);
  float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x) * smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
  gl_FragColor = vec4(uCol, clamp(n, 0.0, 1.0) * uK * vK * near * far * edge);
}`;

const quadAt = (c: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3, w: number, h: number, k: number, pos: number[], uv: number[], ks: number[]) => {
  const p = (sx: number, sy: number) => c.clone().addScaledVector(right, sx * w / 2).addScaledVector(up, sy * h / 2);
  const v = [p(-1, -1), p(1, -1), p(1, 1), p(-1, -1), p(1, 1), p(-1, 1)], u = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1];
  for (const q of v) pos.push(q.x, q.y, q.z); uv.push(...u); for (let i = 0; i < 6; i++) ks.push(k);
};
const merged = (pos: number[], uv: number[], ks: number[]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("aK", new THREE.Float32BufferAttribute(ks, 1));
  return g;
};

export const nightKit = (R: THREE.Object3D, time: { value: number }, o: NightOpts = {}): NightKit => {
  const G = new THREE.Group(); R.add(G);
  // ---- stars ----
  const N = 1400, sp = new Float32Array(N * 3), ss = new Float32Array(N), r = rng(91);
  for (let i = 0; i < N; i++) { const y = Math.pow(r(), 0.7), a = r() * Math.PI * 2, h = Math.sqrt(1 - y * y); sp.set([Math.cos(a) * h, y, Math.sin(a) * h], i * 3); ss[i] = r(); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute("aSeed", new THREE.Float32BufferAttribute(ss, 1));
  const starM = new THREE.ShaderMaterial({ uniforms: { uCam: { value: new THREE.Vector3() }, uTime: time, uPx: { value: 1 }, uK: { value: 0 } }, vertexShader: STAR_V, fragmentShader: STAR_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const stars = noInk(new THREE.Points(sg, starM), -0.6); G.add(stars);
  stars.onBeforeRender = (rr) => { const rt = rr.getRenderTarget(); starM.uniforms.uPx.value = (rt ? rt.height : rr.domElement.height) / 1920 * 1.6; };
  // ---- moon: disc + tight glow + wide haze ----
  const moonM = new THREE.SpriteMaterial({ map: moonTex(), color: new THREE.Color(1.5, 1.5, 1.45), fog: false, depthWrite: false, transparent: true });
  const glowM = new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(0.55, 0.62, 0.95), fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending });
  const hazeM = new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(0.16, 0.2, 0.42), fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending });
  const moon = noInk(new THREE.Sprite(moonM), -0.45), glow = noInk(new THREE.Sprite(glowM), -0.5), haze = noInk(new THREE.Sprite(hazeM), -0.55);
  G.add(haze, glow, moon);
  // ---- moonlit cloud bands near the moon ----
  const clouds = [0, 1, 2].map((i) => { const m = new THREE.MeshBasicMaterial({ map: cloudBand(i + 1), transparent: true, depthWrite: false, fog: false, opacity: 0.95 });
    const c = noInk(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m), -0.4); G.add(c); return c; });
  // ---- skyline rings ----
  const sky = (o.skyline ?? []).map((s) => {
    const seg = 64, pos: number[] = [], uv: number[] = [], len = (s.a1 - s.a0) * s.r;
    for (let i = 0; i < seg; i++) {
      const a = s.a0 + ((s.a1 - s.a0) * i) / seg, b = s.a0 + ((s.a1 - s.a0) * (i + 1)) / seg;
      const P = (ang: number, y: number) => [s.c[0] + Math.cos(ang) * s.r, y, s.c[1] + Math.sin(ang) * s.r];
      const ua = (i / seg) * len / (s.h * 8), ub = ((i + 1) / seg) * len / (s.h * 8);
      pos.push(...P(a, -2), ...P(b, -2), ...P(b, s.h), ...P(a, -2), ...P(b, s.h), ...P(a, s.h)); uv.push(ua, 0, ub, 0, ub, 1, ua, 0, ub, 1, ua, 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const tex = skylineTex(s.seed, s.col, s.win, s.towers); tex.wrapS = THREE.RepeatWrapping;
    const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5, fog: false, side: THREE.DoubleSide, color: new THREE.Color(1, 1, 1) });
    const mesh = noInk(new THREE.Mesh(g, m), -0.3); G.add(mesh); return mesh;
  });
  // ---- window glows (facade halo around each lit window) + ground-floor light patches ----
  const wp: number[] = [], wu: number[] = [], wk: number[] = [], gp: number[] = [], gu: number[] = [], gk: number[] = [];
  for (const w of o.windows ?? []) {
    const n = new THREE.Vector3(...w.n), c = new THREE.Vector3(...w.p).addScaledVector(n, 0.05), up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3().crossVectors(up, n).normalize();
    quadAt(c, right, up, w.w * 2.6, w.h * 2.2, 0.55 + 0.45 * Math.abs(Math.sin(c.x * 3.1 + c.z * 1.7)), wp, wu, wk);
    if (w.p[1] < 2.6) { const g0 = new THREE.Vector3(w.p[0], 0.03, w.p[2]).addScaledVector(n, 1.4); quadAt(g0, right, n.clone(), w.w * 2.6, 3.0, 1, gp, gu, gk); }
  }
  const winM = glowMat("#ffb85c", 0, 140, time), winG = noInk(new THREE.Mesh(merged(wp, wu, wk), winM), 3); G.add(winG);
  const patchM = glowMat("#ff9f48", 0, 60, time), patch = noInk(new THREE.Mesh(merged(gp, gu, gk), patchM), 2); G.add(patch);
  // ---- lamp spill on the facades behind each lamp, and a wet-stone streak per lamp (re-aimed at the camera per frame) ----
  const lp: number[] = [], lu: number[] = [], lk: number[] = [];
  const lamps = o.lamps ?? [];
  for (const L of lamps) {
    const n = new THREE.Vector3(-Math.sign(L.x) || 1, 0, 0); // facade on the far side of the lamp, facing the street
    const c = new THREE.Vector3(L.x - n.x * 0.66, L.h - 0.6, L.z);
    quadAt(c, new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), 7.5, 7.0, 1, lp, lu, lk);
  }
  const spillM = glowMat("#ffb860", 0, 110, time), spill = noInk(new THREE.Mesh(merged(lp, lu, lk), spillM), 2); G.add(spill);
  const streakPos = new Float32Array(lamps.length * 18), su: number[] = [], sk: number[] = [];
  lamps.forEach((_, i) => { su.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); for (let k = 0; k < 6; k++) sk.push(i * 0.37); });
  const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute("position", new THREE.BufferAttribute(streakPos, 3)); sgeo.setAttribute("uv", new THREE.Float32BufferAttribute(su, 2)); sgeo.setAttribute("aK", new THREE.Float32BufferAttribute(sk, 1));
  const streakM = new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Color("#ffbf6a") }, uK: { value: 0 }, uTime: time }, vertexShader: GLOW_V, fragmentShader: STREAK_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const streaks = noInk(new THREE.Mesh(sgeo, streakM), 2); G.add(streaks);
  // ---- low mist ----
  const mp: number[] = [], mu: number[] = [], mk: number[] = [];
  for (const m of o.mist ?? []) for (const [y, k] of [[0.3, 1]] as const) {
    const c = new THREE.Vector3((m.x0 + m.x1) / 2, y, (m.z0 + m.z1) / 2);
    quadAt(c, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), m.x1 - m.x0, m.z1 - m.z0, k, mp, mu, mk);
  }
  const mtex = mistTex(); mtex.wrapS = mtex.wrapT = THREE.RepeatWrapping;
  const mistM = new THREE.ShaderMaterial({ uniforms: { uMap: { value: mtex }, uCol: { value: new THREE.Color(0.22, 0.27, 0.55) }, uK: { value: 0 }, uTime: time }, vertexShader: GLOW_V, fragmentShader: MIST_F, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const mist = noInk(new THREE.Mesh(merged(mp, mu, mk), mistM), 2); G.add(mist);

  const tmp = new THREE.Vector3(), fwd = new THREE.Vector3();
  return {
    update: (k, cam, t, moonDir) => {
      G.visible = k > 0.001;
      CARD_K.uRimCool.value.set(0.34 * k, 0.46 * k, 0.9 * k); // cool moon rim on the cards (0 when the night is off)
      if (!G.visible) return;
      const cp = cam.position;
      starM.uniforms.uCam.value.copy(cp); starM.uniforms.uK.value = k;
      const D = 900, ang = THREE.MathUtils.degToRad(Math.min(2.6, cam.fov * 0.045)); // the moon keeps about the same share of the frame
      moon.position.copy(cp).addScaledVector(moonDir, D); moon.scale.setScalar(2 * D * Math.tan(ang));
      glow.position.copy(moon.position); glow.scale.setScalar(2 * D * Math.tan(ang * 5));
      haze.position.copy(moon.position); haze.scale.setScalar(2 * D * Math.tan(ang * 16));
      moonM.opacity = k; glowM.color.setRGB(0.55 * k, 0.62 * k, 0.95 * k); hazeM.color.setRGB(0.16 * k, 0.2 * k, 0.42 * k);
      // cloud bands: one crossing just under the moon, two lower and to the sides
      const right = tmp.crossVectors(moonDir, new THREE.Vector3(0, 1, 0)).normalize();
      clouds.forEach((c, i) => {
        const off = [[0.0, -0.035], [-0.16, -0.11], [0.2, -0.15]][i], d = 860 - i * 30;
        fwd.copy(moonDir).addScaledVector(right, off[0]).add(new THREE.Vector3(0, off[1], 0)).normalize();
        c.position.copy(cp).addScaledVector(fwd, d); c.lookAt(cp); const w = d * (0.42 - i * 0.06); c.scale.set(w, w / 4, 1);
        (c.material as THREE.MeshBasicMaterial).opacity = 0.95 * k;
      });
      for (const s of sky) (s.material as THREE.MeshBasicMaterial).opacity = k;
      winM.uniforms.uK.value = 1.0 * k; patchM.uniforms.uK.value = 0.5 * k; spillM.uniforms.uK.value = 0.24 * k; mistM.uniforms.uK.value = 0.22 * k;
      streakM.uniforms.uK.value = 0.8 * k;
      lamps.forEach((L, i) => { // a flat streak from the lamp's foot toward the camera, 0.5 m wide, 6 m long
        const dx = cp.x - L.x, dz = cp.z - L.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, px = -uz * 0.35, pz = ux * 0.35, len = Math.min(7, l * 0.8);
        const y = 0.025, a = [L.x - px, y, L.z - pz], b = [L.x + px, y, L.z + pz], c2 = [L.x + px + ux * len, y, L.z + pz + uz * len], d2 = [L.x - px + ux * len, y, L.z - pz + uz * len];
        streakPos.set([...a, ...b, ...c2, ...a, ...c2, ...d2], i * 18);
      });
      sgeo.attributes.position.needsUpdate = true;
      void t;
    },
  };
};

/** the moon's direction for a shot: up and to one side of the shot's average view direction, inside the frame
 *  (portrait: about 0.32 of the horizontal half-FOV off centre, 0.6 of the vertical half-FOV above the look line) */
export const moonForView = (look: THREE.Vector3, fovDeg: number, side = -1, aspect = 9 / 16) => {
  const f = look.clone().normalize(), yaw = Math.atan2(f.x, f.z), pitch = Math.asin(THREE.MathUtils.clamp(f.y, -1, 1));
  const vh = THREE.MathUtils.degToRad(fovDeg / 2), hh = Math.atan(Math.tan(vh) * aspect);
  const el = Math.max(THREE.MathUtils.degToRad(14), pitch + vh * 0.62), az = yaw + side * hh * 0.42;
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
};
