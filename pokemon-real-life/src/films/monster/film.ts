// "It Becomes What It Eats": a monster that takes the shape of whatever it eats, a kid who tries to feed it
// lettuce, and one chewed phone charger. The camera and cuts are all anchored to the narration's word times (W);
// the sets live in world.ts, the creature in monsterRig.ts, the light in looks.ts.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Sky } from '../../engine/sky';
import { easeInOutCubic, easeInOutSine, easeOutCubic, easeFlight, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { buildWorld, BEACH, CAFETERIA, FROZEN, KITCHEN, MONSTER, OUTLET, SCHOOL, SPOT, World, WINDOW } from './world';
import { EnvKind, Look, skyLight, TRIM, BEACH_DUSK, BEDROOM_DARK, BEDROOM_GLOW, BEDROOM_WARM, DAY_CAFE, DAY_CLASS, END_WINDOW, FROZEN_STREET, KITCHEN_DARK, STREET_BLACKOUT, STREET_NIGHT } from './looks';
import { MonsterRig, MonsterState } from './monsterRig';
import words from './words.json';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const D = 9 / 30;
/** fov is vertical, in degrees. A 9x16 frame is narrow: stage in depth. */
export interface Cam { pos: THREE.Vector3; tgt: THREE.Vector3; fov?: number; roll?: number }

// ---------------------------------------------------------------- shots
export interface Shot {
  id: string;
  a: number;
  b: number;
  dissolve?: boolean;
  look: Look;
  cam: (t: number) => Cam;
  act?: (t: number, f: Film) => void;
  blur?: number;
  shutter?: number;
  shutterMax?: number;
  grade?: (t: number) => Partial<Grade>;
  aperture?: number;
  hand?: number;
  focus?: (t: number) => number;
  part?: (t: number) => Shot;
  mix?: (t: number) => { A: Shot; B: Shot; k: number } | null;
}

// ---------------------------------------------------------------- joins: two shots as one camera move
function join(A: Shot, B: Shot, at: number, blend = 0.9, lift = 0, turn = false): Shot {
  const cam = (t: number): Cam => {
    if (t <= at - blend / 2) return A.cam(t);
    if (t >= at + blend / 2) return B.cam(t);
    const k = easeInOutCubic(remap(t, at - blend / 2, at + blend / 2));
    const ca = A.cam(t);
    const cb = B.cam(t);
    const pos = ca.pos.clone().lerp(cb.pos, k);
    pos.y += lift * Math.sin(Math.PI * k);
    const da = ca.tgt.clone().sub(ca.pos);
    const db = cb.tgt.clone().sub(cb.pos);
    let tgt = ca.tgt.clone().lerp(cb.tgt, k);
    if (turn && da.angleTo(db) > 1.75) {
      const la = da.length();
      const lb = db.length();
      const ya = Math.atan2(da.x, da.z);
      let dy = Math.atan2(db.x, db.z) - ya;
      while (dy > Math.PI) dy -= 2 * Math.PI;
      while (dy < -Math.PI) dy += 2 * Math.PI;
      const yaw = ya + dy * k;
      const pitch = lerp(Math.asin(da.y / la), Math.asin(db.y / lb), k);
      tgt = pos.clone().add(V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(lerp(la, lb, k)));
    }
    return { pos, tgt, fov: lerp(ca.fov ?? 50, cb.fov ?? 50, k), roll: lerp(ca.roll ?? 0, cb.roll ?? 0, k) };
  };
  const mix = (t: number): { A: Shot; B: Shot; k: number } | null => {
    if (Math.abs(t - at) < blend / 2) return { A, B, k: easeInOutCubic(remap(t, at - blend / 2, at + blend / 2)) };
    const x = t < at ? A : B;
    return x.mix ? x.mix(t) : null;
  };
  const part = (t: number): Shot => {
    const x = t < at ? A : B;
    return x.part ? x.part(t) : x;
  };
  return { ...A, id: `${A.id} + ${B.id}`, b: B.b, dissolve: A.dissolve, cam, part, mix, blur: Math.max(A.blur ?? 2, B.blur ?? 2, 3) };
}
function joinAt(L: Shot[], id: string, at: number, blend = 0.9, lift = 0, turn = false) {
  const i = L.findIndex((x) => x.id.startsWith(id));
  if (i < 0 || i + 1 >= L.length) throw new Error(`monster: no shot "${id}" with a shot after it to join`);
  L.splice(i, 2, join(L[i], L[i + 1], at, blend, lift, turn));
}

// ---------------------------------------------------------------- camera helpers
function move(t: number, a: number, b: number, p0: THREE.Vector3, p1: THREE.Vector3, ease = easeInOutCubic) {
  return p0.clone().lerp(p1, ease(remap(t, a, b)));
}
function bez(t: number, a: number, b: number, p0: THREE.Vector3, c: THREE.Vector3, p1: THREE.Vector3, ease = easeFlight) {
  const f = ease(remap(t, a, b));
  return p0.clone().multiplyScalar((1 - f) * (1 - f)).addScaledVector(c, 2 * f * (1 - f)).addScaledVector(p1, f * f);
}
function drift(p: THREE.Vector3, t: number, k = 1) {
  return p.clone().add(V(noise1(t * 0.6, 11) * 0.03 * k, noise1(t * 0.5, 12) * 0.02 * k, noise1(t * 0.55, 13) * 0.03 * k));
}
function handheld(c: Cam, t: number, k = 1) {
  const d = c.pos.distanceTo(c.tgt);
  const a = 0.006 * k;
  const yaw = (noise1(t * 2.4, 21) + 0.6 * noise1(t * 5.5, 22)) * a;
  const pitch = (noise1(t * 2.2, 23) + 0.6 * noise1(t * 4.7, 24)) * a * 0.8;
  const fw = c.tgt.clone().sub(c.pos).normalize();
  const r = fw.clone().cross(V(0, 1, 0)).normalize();
  const u = r.clone().cross(fw).normalize();
  c.tgt = c.tgt.clone().addScaledVector(r, yaw * d).addScaledVector(u, pitch * d);
  c.roll = (c.roll ?? 0) + noise1(t * 1.2, 25) * 0.005 * k;
  return c;
}
function shake(c: Cam, t: number, t0: number, amp: number, decay = 5) {
  const a = t >= t0 ? amp * Math.exp(-(t - t0) * decay) : 0;
  c.pos.x += noise1(t * 26, 1) * a;
  c.pos.y += noise1(t * 26, 2) * a * 0.7;
  c.tgt.x += noise1(t * 22, 3) * a * 1.3;
  c.tgt.y += noise1(t * 22, 4) * a;
  return c;
}
type Key = { t: number; pos: THREE.Vector3; tgt: THREE.Vector3; fov: number };
function keyPath(keys: Key[]) {
  const n = keys.length;
  const cp = new THREE.CatmullRomCurve3(keys.map((k) => k.pos), false, 'centripetal');
  const ct = new THREE.CatmullRomCurve3(keys.map((k) => k.tgt), false, 'centripetal');
  const xs = keys.map((k) => k.t);
  const ys = keys.map((_, i) => i / (n - 1));
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const m: number[] = [d[0]];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  m.push(d[n - 2]);
  const u = (t: number) => {
    if (t <= xs[0]) return 0;
    if (t >= xs[n - 1]) return 1;
    let i = 0;
    while (t > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const s = (t - xs[i]) / h;
    const h00 = 2 * s * s * s - 3 * s * s + 1, h10 = s * s * s - 2 * s * s + s, h01 = -2 * s * s * s + 3 * s * s, h11 = s * s * s - s * s;
    return h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1];
  };
  const fovAt = (t: number) => {
    if (t <= xs[0]) return keys[0].fov;
    if (t >= xs[n - 1]) return keys[n - 1].fov;
    let i = 0;
    while (t > xs[i + 1]) i++;
    return lerp(keys[i].fov, keys[i + 1].fov, easeInOutCubic((t - xs[i]) / (xs[i + 1] - xs[i])));
  };
  return (t: number): Cam => ({ pos: cp.getPoint(u(t)), tgt: ct.getPoint(u(t)), fov: fovAt(t) });
}

// ---------------------------------------------------------------- the word times we cut on
const WORDS = words as Word[];
function at(w: string, n = 0) {
  const hit = WORDS.filter((x) => x.w === w)[n];
  if (!hit) throw new Error(`monster: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
const W = {
  open: 0,
  charger: at('charger'),
  dangerous: at('dangerous'),
  lastWeek: at('Last'),
  eggs: at('eggs'),
  earth: at('Earth'),
  mine: at('Mine'),
  hatched: at('hatched'),
  math: at('math'),
  fuzzball: at('fuzzball'),
  everybody: at('Everybody'),
  harmless: at('harmless'),
  then: at('Then'),
  rule: at('rule'),
  eats: at('eats'),
  becomes: at('becomes'),
  jake: at('Jake'),
  firecracker: at('firecracker'),
  sparks: at('sparks'),
  lunch: at('lunch'),
  ohio: at('Ohio'),
  froze: at('froze'),
  solid: at('solid'),
  so: at('So'),
  plan: at('plan'),
  lettuce: at('Lettuce'),
  but: at('But'),
  night: at('night'),
  charging: at('charging'),
  woke: at('woke'),
  smell: at('smell'),
  the2: at('The', 0),
  bitten: at('bitten'),
  wall: at('wall'),
  and: at('And'),
  glowing: at('glowing'),
  hair: at('hair'),
  lamp: at('lamp'),
  breathed: at('breathed'),
  reached: at('reached'),
  out: at('out'),
  alarms: at('alarms'),
  road: at('road'),
  the3: at('The', 1),
  mom: at('Mom'),
  fridge: at('fridge'),
  the4: at('The', 2),
  and2: at('And', 1),
  garage: at('garage'),
  opening: at('opening'),
  closing: at('closing'),
  itself: at('itself'),
  purring: at('purring'),
  socket: at('socket'),
  dessert: at('dessert'),
  because: at('Because'),
  hungry: at('hungry'),
  and3: at('And', 2),
  tonight: at('tonight'),
  plant: at('plant'),
  end: WORDS[WORDS.length - 1].e + 0.55,
};
export const DURATION = W.end;

// ---------------------------------------------------------------- props the film moves
function smokeTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 3, 64, 64, 64);
  g.addColorStop(0, 'rgba(220,214,205,0.65)');
  g.addColorStop(0.45, 'rgba(170,164,156,0.32)');
  g.addColorStop(1, 'rgba(120,116,110,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}
function makeToy() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: '#c84a2e', roughness: 0.35, metalness: 0.2 });
  const black = new THREE.MeshStandardMaterial({ color: '#1a1a20', roughness: 0.8 });
  const a = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.05), red);
  a.position.y = 0.025;
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.028, 0.042), red);
  b.position.set(-0.005, 0.052, 0);
  g.add(a, b);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.009, 8), black);
    w.rotation.z = Math.PI / 2;
    w.position.set(sx * 0.036, 0.012, sz * 0.024);
    g.add(w);
  }
  g.visible = false;
  return g;
}
function makeLettuce() {
  const g = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({ color: '#6fb84a', roughness: 0.75, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: '#3f7a32', roughness: 0.85, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), i % 2 ? dark : green);
    leaf.scale.set(1.1, 0.22, 0.8);
    leaf.position.set((i - 1.5) * 0.025, 0.01 + i * 0.006, 0);
    leaf.rotation.set(0.15, i * 1.4, 0.1);
    g.add(leaf);
  }
  g.visible = false;
  return g;
}

// ---------------------------------------------------------------- the film
type Who = 'kid' | 'jake' | 'ohio' | 'mom' | 'teacher' | 'classmate1' | 'classmate2' | 'lunchKid' | 'lunchKid2';
type MonsterWho = 'hero' | 'jake' | 'ohio';

export class Film {
  core: Core;
  scene = new THREE.Scene();
  world: World;
  sky = new Sky();
  cast: Record<Who, Actor>;
  monsters: Record<MonsterWho, MonsterRig>;
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.01);
  env: Record<EnvKind, THREE.Texture>;
  readonly shots: Shot[];
  private trim: Partial<Grade>;
  private placed = new Set<Who>();
  private placedM = new Set<MonsterWho>();
  private redraw = true;
  private curT = 0;
  private probeCams = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera()];
  /** per-shot overrides, set by a shot's act before setLook reads them */
  flicker = 1;
  streetK = [1, 1, 1, 1];
  hazardK = [0, 0, 0, 0];
  garageK = 0.55;
  toy = makeToy();
  lettuce = makeLettuce();
  private smoke: THREE.Sprite[] = [];

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    return new Film(canvas, o);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    this.core = new Core(canvas, o);
    this.trim = TRIM;
    this.env = skyLight(this.core.renderer);
    const s = this.scene;
    s.fog = this.fog;
    s.add(this.hemi, this.key, this.key.target, this.sky.mesh);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(4096, 4096);
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 140;
    this.sky.mat.uniforms.uMoonDir.value.copy(V(0.3, 0.42, -0.86).normalize());
    this.world = buildWorld(s);
    this.shots = shots();
    this.cast = {
      kid: new Actor({ body: '#3b557a', shirt: '#263a52', hat: 'beanie', hatColor: '#c84b31', hair: '#3a2a20', height: 1.5, blush: true, seed: 101 }),
      jake: new Actor({ body: '#d67a2a', shirt: '#fff0d8', hat: 'cap', hatColor: '#262c38', hair: '#5a3a22', height: 1.55, blush: true, seed: 102 }),
      ohio: new Actor({ body: '#4a5a78', shirt: '#e8e2d8', hat: 'beanie', hatColor: '#8a5a7a', hair: '#5a3a2a', scarf: '#e04c68', scarfDots: '#f8dce2', height: 1.45, blush: true, seed: 103 }),
      mom: new Actor({ body: '#7a4a5e', shirt: '#e8d8c8', apron: '#d46a6a', hat: 'none', hatColor: '#000000', hair: '#4a2e22', height: 1.64, seed: 104 }),
      teacher: new Actor({ body: '#5a6a4a', shirt: '#f0ece0', hat: 'none', hatColor: '#000000', hair: '#8a8a88', height: 1.62, mustache: true, seed: 105 }),
      classmate1: new Actor({ body: '#8a5a3a', shirt: '#f4ece0', hat: 'none', hatColor: '#000000', hair: '#2e2018', height: 1.42, blush: true, seed: 106 }),
      classmate2: new Actor({ body: '#4a7a6a', shirt: '#f4ece0', hat: 'none', hatColor: '#000000', hair: '#6a3a22', height: 1.46, blush: true, seed: 107 }),
      lunchKid: new Actor({ body: '#5a6a8a', shirt: '#f4ece0', hat: 'none', hatColor: '#000000', hair: '#3a2a1a', height: 1.5, seed: 108 }),
      lunchKid2: new Actor({ body: '#8a4a5a', shirt: '#f4ece0', hat: 'none', hatColor: '#000000', hair: '#2a1a12', height: 1.48, blush: true, seed: 109 }),
    };
    for (const a of Object.values(this.cast)) {
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.monsters = {
      hero: new MonsterRig({ fur: '#8f939d', belly: '#c8c4bb', seed: 311 }),
      jake: new MonsterRig({ fur: '#a08a72', belly: '#d8c4a8', emissive: ['#ff8a2a', '#ffd05a'], seed: 312 }),
      ohio: new MonsterRig({ fur: '#9fb0c0', belly: '#d8e8f0', emissive: ['#7ae8ff', '#d8f4ff'], seed: 313 }),
    };
    for (const m of Object.values(this.monsters)) {
      s.add(m.group);
      m.hide();
    }
    s.add(this.toy, this.lettuce);
    const smokeTex = smokeTexture();
    for (let i = 0; i < 9; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 }));
      sp.visible = false;
      sp.layers.set(1);
      s.add(sp);
      this.smoke.push(sp);
    }
    this.core.collect(s);
  }

  put(who: Who, p: THREE.Vector3, pose: Pose, flip = false) {
    const a = this.cast[who];
    a.place(p.x, p.y, p.z, this.core.camera, flip);
    if (this.redraw) a.draw(this.alive(who, pose));
    this.placed.add(who);
  }

  putMonster(who: MonsterWho, p: THREE.Vector3, st: MonsterState = {}, face?: THREE.Vector3) {
    const m = this.monsters[who];
    m.place(p, face ?? this.core.camera.position);
    if (this.redraw) m.update(this.curT, st);
    this.placedM.add(who);
  }

  private alive(who: Who, pose: Pose): Pose {
    const T = this.curT;
    const ph = 1.7 * (Object.keys(this.cast).indexOf(who) + 1);
    const closed = pose.face === 'laugh' || pose.face === 'sleepy' || pose.face === 'blow';
    return {
      ...pose,
      tilt: (pose.tilt ?? 0) + 0.05 * Math.sin(T * 1.6 + ph) + 0.02 * Math.sin(T * 3.3 + 2 * ph),
      lean: (pose.lean ?? 0) + 0.02 * Math.sin(T * 1.05 + 3 * ph),
      bob: (pose.bob ?? 0) + 2.5 * Math.sin(T * 2.3 + ph),
      blink: pose.blink || (!closed && (T + ph * 0.61) % 3.2 < 0.09),
    };
  }

  private shotsAt(t: number): [Shot, number][] {
    const out: [Shot, number][] = [];
    const S = this.shots;
    for (let i = 0; i < S.length; i++) {
      const s = S[i];
      const inD = s.dissolve ? D / 2 : 0;
      const outD = S[i + 1]?.dissolve ? D / 2 : 0;
      if (t < s.a - inD || t >= s.b + outD) continue;
      let w = 1;
      if (inD > 0 && t < s.a + inD) w = remap(t, s.a - inD, s.a + inD);
      if (outD > 0 && t > s.b - outD) w = Math.min(w, 1 - remap(t, s.b - outD, s.b + outD));
      if (w > 0.001) out.push([s, w]);
    }
    if (!out.length) out.push([S[S.length - 1], 1]);
    return out;
  }

  /** A spark from the film's pool (Jake's sneeze, the outlet's arcs, the icy street). */
  spark(i: number, p: THREE.Vector3, color: string, scale = 1) {
    const s = this.world.sparks[i % this.world.sparks.length];
    s.mesh.visible = true;
    s.mesh.position.copy(p);
    s.mesh.scale.setScalar(scale);
    s.mat.color.set(color).multiplyScalar(7);
    (s.glow.color as THREE.Color).set(color).multiplyScalar(3.2);
  }
  /** A cone of sparks out of a sneeze, pure function of time. */
  sneeze(t: number, from: THREE.Vector3, dir: THREE.Vector3, t0: number, dur: number, k: number) {
    const u = (t - t0) / dur;
    if (u < 0 || u > 1) return;
    const d = dir.clone().normalize();
    const side = V(-d.z, 0, d.x);
    for (let i = 0; i < 8; i++) {
      const age = clamp01(u * 1.5 - i * 0.055);
      if (age <= 0 || age >= 1) continue;
      const p = from.clone().addScaledVector(d, 0.1 + age * 1.1 * k).addScaledVector(side, (i - 3.5) * 0.055 * age * k);
      p.y += 0.18 * age * k - 0.3 * age * age * k;
      this.spark(i, p, i % 2 ? '#ffd06a' : '#ff8a2a', 0.9 + 0.6 * (1 - age));
    }
  }
  /** Thin smoke rising off the bitten cord. */
  smokeAt(t: number, from: THREE.Vector3, k = 1) {
    for (let i = 0; i < this.smoke.length; i++) {
      const sp = this.smoke[i];
      const age = ((t * 0.55 + i / this.smoke.length) % 1);
      sp.visible = k > 0.01 && age < 0.95;
      if (!sp.visible) continue;
      sp.position.set(from.x + Math.sin(age * 7 + i) * 0.035, from.y + age * 0.45 * k, from.z + Math.cos(age * 5 + i) * 0.025);
      sp.scale.setScalar(0.1 + age * 0.28 * k);
      (sp.material as THREE.SpriteMaterial).opacity = (1 - age) * 0.4 * k;
    }
  }
  clearSmoke() {
    for (const sp of this.smoke) sp.visible = false;
  }

  private setLook(look: Look, cam: Cam) {
    const s = this.scene;
    const w = this.world;
    this.hemi.color.set(look.hemiSky);
    this.hemi.groundColor.set(look.hemiGround);
    this.hemi.intensity = look.hemi;
    s.environment = this.env[look.envKind];
    s.environmentIntensity = look.env;
    this.key.color.set(look.keyColor);
    this.key.intensity = look.key;
    const [cx, cz, half] = look.shadow;
    this.key.target.position.set(cx, 0, cz);
    this.key.position.set(cx, 0, cz).addScaledVector(look.keyDir, 60);
    const sc = this.key.shadow.camera;
    if (sc.right !== half) {
      sc.left = sc.bottom = -half;
      sc.right = sc.top = half;
      sc.updateProjectionMatrix();
    }
    this.fog.color.set(look.fog);
    this.fog.density = look.fogDensity;
    const u = this.sky.mat.uniforms;
    const k = look.sky;
    u.uTop.value.set(k.top);
    u.uHorizon.value.set(k.horizon);
    u.uBottom.value.set(k.bottom);
    u.uCloudCol.value.set(k.cloudCol);
    [u.uClouds.value, u.uStars.value, u.uMoon.value, u.uBands.value, u.uRanges.value] = [k.clouds, k.stars, k.moon, k.bands, 0];
    this.sky.mesh.position.copy(cam.pos);

    const p = look.practical;
    w.roomLampLight.intensity = 13 * p.room * this.flicker;
    w.roomLampShade.emissiveIntensity = 2.8 * p.room * this.flicker;
    w.roomLampBulb.emissiveIntensity = 4.5 * p.room * this.flicker;
    w.kitchenLight.intensity = 11 * p.kitchen * this.flicker;
    w.kitchenBulb.emissiveIntensity = 3.2 * p.kitchen * this.flicker;
    w.schoolLight.intensity = 13 * p.school;
    w.schoolPanel.emissiveIntensity = 1.1 * p.school;
    w.streetLamps.forEach((lamp, i) => {
      const on = p.street * (this.streetK[i] ?? 1);
      lamp.light.intensity = 26 * on;
      lamp.glass.emissiveIntensity = 3.4 * on;
    });
    w.hazards.forEach((m, i) => (m.emissiveIntensity = 5.5 * p.hazard * (this.hazardK[i] ?? 0)));
    w.fridgeLight.intensity = 3.6 * p.fridge;
    w.fridgePanel.emissiveIntensity = 1.5 * p.fridge;
    w.plantLight.intensity = 38 * p.plant;
    (w.plantGlow as THREE.SpriteMaterial).opacity = 0.55 * p.plant;
    for (const m of w.plantWindows) m.emissiveIntensity = (m.userData.baseI ?? 1) * p.plant;
    w.garageLamp.emissiveIntensity = 1.3 * this.garageK;
    w.garageLight.intensity = 9 * this.garageK;
    w.kitchenWindow.emissiveIntensity = 1.1 * (p.kitchen > 0.01 ? p.kitchen + 0.4 : 0);
    w.kitchenWindowLight.intensity = 2.4 * (p.kitchen > 0.01 ? p.kitchen + 0.4 : 0);
    w.snow.points.visible = look.snow > 0.02;
    w.snow.mat.uniforms.uAmount.value = look.snow;
    w.snow.mat.uniforms.uTime.value = this.curT;
    w.snow.mat.uniforms.uCenter.value.copy(cam.tgt);
    w.motes.points.visible = look.motes > 0.02;
    w.motes.mat.uniforms.uI.value = look.motes;
    w.motes.mat.uniforms.uTime.value = this.curT;
    w.motes.mat.uniforms.uFocus.value.set(1.2, 1.0, -2.0);
    w.motes.mat.uniforms.uFocusI.value = 0.4 * look.motes;
    for (const a of Object.values(this.cast)) {
      (a.colorMat.uniforms.uTint.value as THREE.Color).setRGB(...look.tint);
      (a.colorMat.uniforms.uRim.value as THREE.Color).setRGB(0, 0, 0);
    }
  }

  private aim(q: THREE.PerspectiveCamera, c: Cam) {
    q.fov = c.fov ?? 50;
    q.updateProjectionMatrix();
    q.position.copy(c.pos);
    q.up.set(0, 1, 0);
    q.lookAt(c.tgt);
    if (c.roll) q.rotateZ(c.roll);
    q.updateMatrixWorld();
  }

  private shutterPx(shot: Shot, t0: number, t1: number) {
    const { W: w, H } = this.core;
    const [a, b] = this.probeCams;
    for (const [q, tt] of [[a, t0], [b, t1]] as [THREE.PerspectiveCamera, number][]) {
      q.aspect = w / H;
      this.aim(q, handheld(shot.cam(tt), tt, shot.hand ?? 1));
    }
    let px = 0;
    for (const nx of [-0.8, 0, 0.8])
      for (const ny of [-0.8, 0, 0.8])
        for (const d of [2.5, 5, 15]) {
          const v = V(nx, ny, 0.5).unproject(a).sub(a.position).normalize().multiplyScalar(d).add(a.position);
          const p0 = v.clone().project(a);
          const p1 = v.clone().project(b);
          if (Math.abs(p1.z) <= 1) px = Math.max(px, Math.hypot(((p1.x - p0.x) * w) / 2, ((p1.y - p0.y) * H) / 2));
        }
    return px;
  }

  private renderShot(shot: Shot, t: number, weight: number) {
    const tc = (globalThis as { __thumbCam?: { pos: number[]; tgt: number[]; fov: number } | null }).__thumbCam;
    const bl = this.blendAt(shot, t);
    const p: Shot = { ...(shot.part ? shot.part(t) : shot), look: bl.look, aperture: bl.aperture };
    const cam = tc ? { pos: V(tc.pos[0], tc.pos[1], tc.pos[2]), tgt: V(tc.tgt[0], tc.tgt[1], tc.tgt[2]), fov: tc.fov } : handheld(shot.cam(t), t, p.hand ?? 1);
    this.aim(this.core.camera, cam);
    this.placed.clear();
    this.placedM.clear();
    this.curT = t;
    // defaults a shot can override
    this.flicker = 1;
    this.streetK = [1, 1, 1, 1];
    this.hazardK = [0, 0, 0, 0];
    this.garageK = 0.55;
    this.world.garageDoor.position.y = 0;
    this.world.cordIntact.visible = true;
    this.world.cordBitten.visible = false;
    this.toy.visible = false;
    this.lettuce.visible = false;
    for (const sp of this.world.sparks) sp.mesh.visible = false;
    this.clearSmoke();
    p.act?.(t, this);
    for (const k of Object.keys(this.cast) as Who[]) if (!this.placed.has(k)) this.cast[k].hide();
    for (const k of Object.keys(this.monsters) as MonsterWho[]) if (!this.placedM.has(k)) this.monsters[k].hide();
    this.sky.mat.uniforms.uTime.value = t;
    this.setLook(p.look, cam);
    this.scene.updateMatrixWorld();
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(p.look.clear),
      ink: p.look.ink,
      inkFar: 70,
      bloom: p.look.bloom,
      bloomThreshold: p.look.bloomThreshold,
      focus: p.focus ? p.focus(t) : cam.pos.distanceTo(cam.tgt),
      aperture: p.aperture ?? 0,
    });
  }

  private blendAt(s0: Shot, t: number): { look: Look; aperture: number } {
    const m = s0.mix ? s0.mix(t) : null;
    if (!m) {
      const x = s0.part ? s0.part(t) : s0;
      return { look: x.look, aperture: x.aperture ?? 0 };
    }
    const a = this.blendAt(m.A, t);
    const b = this.blendAt(m.B, t);
    return { look: blendObj(a.look, b.look, m.k) as Look, aperture: lerp(a.aperture, b.aperture, m.k) };
  }

  frame(t: number, fps: number, quality: number) {
    const shots = this.shotsAt(t);
    const two = shots.length === 2;
    this.core.begin();
    shots.forEach(([shot, w], li) => {
      this.core.setLayer(two ? li : 0);
      let n = quality > 0 ? shot.blur ?? 2 : 1;
      const fast = shot.shutter === undefined && quality > 0 ? smoothstep(25, 70, this.shutterPx(shot, t - 0.5 / fps, t + 0.5 / fps)) : 0;
      const shutter = Math.min(shot.shutterMax ?? 1, shot.shutter ?? lerp(0.15, 0.3, fast)) / fps;
      if (n > 1) n = Math.max(n, Math.min(24, Math.ceil(this.shutterPx(shot, t - shutter / 2, t + shutter / 2) / 5)));
      for (let s = 0; s < n; s++) {
        this.redraw = s === 0;
        this.renderShot(shot, n > 1 ? t + ((s + 0.5) / n - 0.5) * shutter : t, (two ? 1 : w) / n);
      }
    });
    this.core.setLayer(0);
    const gradeOf = (s0: Shot): Grade => {
      const m = s0.mix ? s0.mix(t) : null;
      if (m) return blendObj(gradeOf(m.A), gradeOf(m.B), m.k) as Grade;
      const s = s0.part ? s0.part(t) : s0;
      const g: Grade = { ...DEFAULT_GRADE, ...s.look.grade, ...(s.grade ? s.grade(t) : {}) };
      for (const k of ['exposure', 'gamma', 'lift', 'contrast', 'sat'] as const) g[k] = (g[k] ?? 1) * (this.trim[k] ?? 1);
      return g;
    };
    if (two) {
      const [[s0, w0], [s1, w1]] = shots;
      this.core.finish(gradeOf(s0), gradeOf(s1), w1 / Math.max(1e-6, w0 + w1));
    } else this.core.finish(gradeOf(shots[0][0]));
  }

  dispose() {
    this.core.dispose();
  }
}

function blendObj(a: object, b: object, k: number): object {
  const A = a as Record<string, unknown>;
  const B = b as Record<string, unknown>;
  const o: Record<string, unknown> = { ...(k < 0.5 ? A : B) };
  for (const key of Object.keys(B)) {
    const x = A[key];
    const y = B[key];
    if (typeof x === 'number' && typeof y === 'number') o[key] = lerp(x, y, k);
    else if (Array.isArray(x) && Array.isArray(y) && key !== 'shadow') o[key] = y.map((v: number, i: number) => lerp(x[i] as number, v, k));
    else if (typeof x === 'string' && typeof y === 'string' && /^#[0-9a-f]{6}$/i.test(x) && /^#[0-9a-f]{6}$/i.test(y)) o[key] = '#' + new THREE.Color(x).lerp(new THREE.Color(y), k).getHexString();
    else if (x instanceof THREE.Vector3 && y instanceof THREE.Vector3) o[key] = x.clone().lerp(y, k).normalize();
    else if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) && !(x instanceof THREE.Vector3)) o[key] = blendObj(x, y, k);
  }
  return o;
}

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

// ---------------------------------------------------------------- the shot list
function shots(): Shot[] {
  const S: Shot[] = [
    // 1. hook: the bitten charger, then the room and the creature
    {
      id: 'hook: the bitten cord in the wall',
      a: W.open, b: W.charger, look: BEDROOM_WARM,
      hand: 0.7, aperture: 2.6, focus: () => 1.0, shutterMax: 0.5,
      cam: (t) => ({ pos: move(t, W.open, W.charger, V(0.42, 0.52, -1.02), V(0.5, 0.44, -1.22), easeInOutSine), tgt: V(OUTLET.x, OUTLET.y + 0.02, OUTLET.z), fov: lerp(30, 33, remap(t, W.open, W.charger)) }),
      act: (t, f) => {
        f.world.cordIntact.visible = false;
        f.world.cordBitten.visible = true;
        f.flicker = 0.92 + 0.08 * Math.sin(t * 21);
        f.putMonster('hero', MONSTER.desk, { charged: 0.2, breathe: t, look: -0.4 });
        f.spark(0, V(OUTLET.x + 0.02, OUTLET.y - 0.12, OUTLET.z + 0.05), '#ffc46a', 0.5);
        f.spark(1, V(OUTLET.x - 0.03, OUTLET.y - 0.2, OUTLET.z + 0.06), '#9fe6ff', 0.35);
      },
    },
    {
      id: 'hook: the kid and what he brought home',
      a: W.charger, b: W.lastWeek, look: BEDROOM_WARM,
      hand: 0.8, shutterMax: 0.6,
      cam: (t) => ({
        pos: move(t, W.charger, W.lastWeek, V(1.6, 1.2, 0.7), V(1.25, 1.15, 0.35), easeInOutSine),
        tgt: move(t, W.charger, W.lastWeek, V(1.0, 0.86, -2.0), V(1.05, 0.9, -2.0), easeInOutSine),
        fov: lerp(46, 42, remap(t, W.charger, W.lastWeek)),
      }),
      act: (t, f) => {
        f.world.cordIntact.visible = false;
        f.world.cordBitten.visible = true;
        f.flicker = 0.9 + 0.1 * Math.sin(t * 4.2);
        f.put('kid', V(0.7, 0, -1.0), { face: 'worried', arms: 'hips', turn: -0.3 });
        f.putMonster('hero', MONSTER.desk, { charged: 0.24, breathe: t, purr: 0.1, look: -0.5 });
        f.spark(0, V(OUTLET.x, OUTLET.y - 0.08, OUTLET.z + 0.05), '#ffc46a', 0.45);
      },
    },
    // 2. the eggs on the beach
    {
      id: 'beach: the eggs at dusk',
      a: W.lastWeek, b: W.mine, look: BEACH_DUSK, dissolve: true,
      hand: 0.5,
      cam: (t) => ({
        pos: move(t, W.lastWeek, W.mine, V(BEACH.x - 5.2, 0.75, BEACH.z - 0.5), V(BEACH.x + 1.8, 0.6, BEACH.z + 0.2), easeInOutSine),
        tgt: move(t, W.lastWeek, W.mine, V(BEACH.x - 1.0, 0.32, BEACH.z - 6.8), V(BEACH.x + 1.0, 0.45, BEACH.z - 7.2), easeInOutSine),
        fov: lerp(46, 42, remap(t, W.lastWeek, W.mine)),
      }),
      act: (t, f) => {
        const map = f.world.oceanMat.map!;
        map.offset.y = -t * 0.03;
        map.offset.x = t * 0.006;
        f.world.oceanMat.emissiveIntensity = 0.38 + 0.06 * Math.sin(t * 1.7);
      },
    },
    // 3. the hatch in the classroom
    {
      id: 'class: it hatches in the backpack',
      a: W.mine, b: W.fuzzball, look: DAY_CLASS,
      hand: 1.0, shutterMax: 0.7,
      cam: (t) => ({
        pos: move(t, W.mine, W.fuzzball, V(SCHOOL.x + 3.2, 1.6, SCHOOL.z + 3.6), V(SCHOOL.x + 2.7, 1.45, SCHOOL.z + 3.0), easeInOutSine),
        tgt: move(t, W.mine, W.fuzzball, V(SCHOOL.x + 1.45, 1.2, SCHOOL.z + 1.3), V(SCHOOL.x + 1.45, 1.24, SCHOOL.z + 1.3), easeInOutSine),
        fov: lerp(42, 37, remap(t, W.mine, W.fuzzball)),
      }),
      act: (t, f) => {
        f.put('kid', SPOT.kidClass, { face: t < W.hatched ? 'neutral' : 'shock', arms: t < W.hatched ? 'down' : 'flail', turn: -0.1 });
        f.put('teacher', SPOT.teacher, { face: t < W.hatched ? 'smug' : 'shock', arms: 'cross', turn: 0.2 });
        f.put('classmate1', SPOT.classmate1, { face: 'neutral', arms: 'down', turn: 0.3 });
        f.put('classmate2', SPOT.classmate2, { face: 'neutral', arms: 'down', turn: -0.3 });
        if (t >= W.hatched) {
          const hop = Math.max(0, 0.18 * (1 - (t - W.hatched) / 0.35));
          f.putMonster('hero', MONSTER.backpack.clone().add(V(0, hop, 0)), { charged: 0, breathe: t, eat: 0.1, look: 0.2 });
          if (t < W.hatched + 0.18) for (let i = 0; i < 5; i++) f.spark(i + 2, MONSTER.backpack.clone().add(V((i - 2) * 0.07, 0.2 + i * 0.03, 0.02)), '#ffe0a0', 0.7 - i * 0.06);
        }
      },
    },
    // 4. the fuzzball close-up, then the class deciding it is harmless
    {
      id: 'class: a gray fuzzball, the size of a hamster',
      a: W.fuzzball, b: W.everybody, look: DAY_CLASS,
      hand: 0.8, aperture: 3, focus: () => 0.75, shutterMax: 0.3,
      cam: (t) => ({
        pos: move(t, W.fuzzball, W.everybody, V(SCHOOL.x + 2.1, 1.5, SCHOOL.z + 2.9), V(SCHOOL.x + 2.0, 1.46, SCHOOL.z + 2.75), easeInOutSine),
        tgt: V(SCHOOL.x + 1.45, 1.3, SCHOOL.z + 1.3),
        fov: lerp(30, 28, remap(t, W.fuzzball, W.everybody)),
      }),
      act: (t, f) => {
        f.putMonster('hero', MONSTER.backpack, { charged: 0, breathe: t, purr: 0.08, look: 0.1, blink: (t + 0.4) % 2.9 < 0.1 });
        f.put('kid', SPOT.kidClass, { face: 'worried', arms: 'cross', turn: -0.1 });
        f.put('teacher', SPOT.teacher, { face: 'smug', arms: 'cross', turn: 0.2 });
      },
    },
    {
      id: 'class: everybody said harmless',
      a: W.everybody, b: W.then, look: DAY_CLASS,
      hand: 0.7, shutterMax: 0.5,
      cam: (t) => ({
        pos: move(t, W.everybody, W.then, V(SCHOOL.x + 2.6, 1.7, SCHOOL.z + 3.5), V(SCHOOL.x + 2.4, 1.65, SCHOOL.z + 3.4), easeInOutSine),
        tgt: V(SCHOOL.x + 0.6, 1.05, SCHOOL.z + 1.2),
        fov: lerp(56, 60, remap(t, W.everybody, W.then)),
      }),
      act: (t, f) => {
        f.putMonster('hero', MONSTER.backpack, { charged: 0, breathe: t, purr: 0.08, look: 0.2 });
        f.put('kid', SPOT.kidClass, { face: 'smug', arms: 'point', turn: -0.15 });
        f.put('teacher', SPOT.teacher, { face: 'smug', arms: 'shrug', turn: 0.2 });
        f.put('classmate1', SPOT.classmate1, { face: 'smug', arms: 'down', turn: 0.3 });
        f.put('classmate2', SPOT.classmate2, { face: 'neutral', arms: 'down', turn: -0.3 });
      },
    },
    // 5. the rule: it eats, and it becomes
    {
      id: 'rule: whatever it eats',
      a: W.then, b: W.jake, look: DAY_CLASS,
      hand: 0.8, aperture: 3, focus: () => 0.7, shutterMax: 0.35,
      cam: (t) => ({
        pos: move(t, W.then, W.jake, V(SCHOOL.x + 1.75, 1.06, SCHOOL.z + 2.65), V(SCHOOL.x + 1.6, 1.02, SCHOOL.z + 2.45), easeInOutSine),
        tgt: V(SCHOOL.x + 0.7, 0.96, SCHOOL.z + 1.6),
        fov: lerp(33, 30, remap(t, W.then, W.becomes)),
      }),
      act: (t, f) => {
        const eaten = smoothstep(W.eats, W.eats + 0.35, t);
        const charged = smoothstep(W.eats + 0.1, W.becomes + 0.1, t);
        const d = f.core.camera.position.clone().sub(MONSTER.rule).setY(0).normalize();
        const mouth = MONSTER.rule.clone().addScaledVector(d, 0.15 - 0.05 * eaten);
        f.toy.visible = t < W.becomes + 0.05;
        f.toy.position.copy(mouth);
        f.toy.rotation.y = 0.3 + eaten * 0.8;
        f.toy.scale.setScalar(Math.max(0.05, 1 - eaten * 0.95));
        f.putMonster('hero', MONSTER.rule, { charged, breathe: t, eat: 0.75 * eaten * (1 - charged * 0.4), look: 0.1, blink: false });
        f.put('kid', SPOT.kidClass, { face: t > W.becomes ? 'worried' : 'determined', arms: 'cross', turn: -0.2 });
        f.put('teacher', SPOT.teacher, { face: 'worried', arms: 'shrug', turn: 0.2 });
        if (t > W.becomes) for (let i = 0; i < 7; i++) {
          const a = t * 6 + i * 1.7;
          f.spark(i, MONSTER.rule.clone().add(V(Math.cos(a) * 0.22, 0.08 + 0.18 * Math.sin(a * 1.3), Math.sin(a) * 0.2)), i % 2 ? '#ffd06a' : '#9fe6ff', 0.7 + 0.4 * Math.sin(t * 17 + i));
        }
      },
      grade: (t) => ({ flash: t > W.becomes ? Math.max(0, 0.3 - (t - W.becomes) * 2.6) : 0 }),
    },
    // 6. lunch: Jake's firecracker
    {
      id: 'lunch: Jake sneezes sparks',
      a: W.jake, b: W.ohio, look: DAY_CAFE, dissolve: true,
      hand: 1.1, shutterMax: 0.6,
      cam: (t) => ({
        pos: move(t, W.jake, W.ohio, V(CAFETERIA.x - 3.0, 1.35, CAFETERIA.z + 3.4), V(CAFETERIA.x + 2.6, 1.2, CAFETERIA.z + 2.8), easeInOutSine),
        tgt: move(t, W.jake, W.ohio, V(CAFETERIA.x - 0.1, 1.15, CAFETERIA.z + 1.2), V(CAFETERIA.x + 0.7, 1.1, CAFETERIA.z + 1.2), easeInOutSine),
        fov: lerp(48, 44, remap(t, W.jake, W.ohio)),
      }),
      act: (t, f) => {
        const sneezing = t > W.sparks - 0.05;
        f.put('jake', SPOT.jake, { face: sneezing ? 'shock' : 'smug', arms: sneezing ? 'flail' : 'hips', turn: 0.15 });
        f.put('lunchKid', SPOT.lunchKid, { face: t > W.sparks ? 'worried' : 'neutral', arms: t > W.sparks ? 'cross' : 'down', lean: t > W.sparks ? -0.12 : 0, turn: -0.2 });
        f.put('lunchKid2', SPOT.lunchKid2, { face: t > W.sparks ? 'shock' : 'neutral', arms: t > W.sparks ? 'flail' : 'down', turn: 0.2 });
        f.putMonster('jake', MONSTER.jake, { charged: 0.25 + 0.45 * smoothstep(W.sparks - 0.1, W.sparks + 0.2, t), breathe: t, eat: sneezing ? 0.6 : 0.1, purr: 0.2, look: -0.4 });
        const from = MONSTER.jake.clone().add(V(0, 0.08, 0.1));
        if (t > W.sparks - 0.05) f.sneeze(t, from, V(0.7, 0.2, 0.7), W.sparks - 0.05, 1.5, 1.2);
      },
    },
    // 7. Ohio eats ice cream
    {
      id: 'Ohio: her street froze solid',
      a: W.ohio, b: W.plan, look: FROZEN_STREET, dissolve: true,
      hand: 1.2, shutterMax: 0.6,
      cam: (t) => ({
        pos: move(t, W.ohio, W.plan, V(FROZEN.x - 2.2, 0.62, FROZEN.z + 4.2), V(FROZEN.x - 1.0, 0.78, FROZEN.z + 3.2), easeInOutSine),
        tgt: move(t, W.ohio, W.plan, V(FROZEN.x + 0.3, 0.72, FROZEN.z + 2.4), V(FROZEN.x + 0.45, 0.58, FROZEN.z + 2.3), easeInOutSine),
        fov: lerp(44, 40, remap(t, W.ohio, W.plan)),
      }),
      act: (t, f) => {
        const froze = t > W.froze - 0.1;
        f.put('ohio', SPOT.ohio, { face: froze ? 'worried' : 'smug', arms: froze ? 'cross' : 'hips', turn: 0.2 });
        f.putMonster('ohio', MONSTER.ohio, { charged: froze ? 0.45 : 0.16, breathe: t, eat: 0.2, purr: 0.3, look: 0.3 });
        if (t > W.froze) for (let i = 0; i < 8; i++) {
          const a = t * 4 + i * 1.7;
          f.spark(i + 3, V(FROZEN.x + Math.cos(a) * 1.8, 0.1 + 0.5 * Math.abs(Math.sin(a * 0.8)), FROZEN.z + 1.0 + Math.sin(a) * 1.6), '#bce8ff', 0.22 + 0.16 * Math.sin(t * 9 + i));
        }
      },
    },
    // 8. the plan: lettuce
    {
      id: 'plan: something safe',
      a: W.plan, b: W.lettuce, look: BEDROOM_WARM, dissolve: true,
      hand: 0.9, shutterMax: 0.5,
      cam: (t) => ({
        pos: move(t, W.plan, W.lettuce, V(0.2, 1.3, 1.6), V(0.8, 1.15, 0.7), easeInOutSine),
        tgt: move(t, W.plan, W.lettuce, V(1.05, 0.92, -2.0), V(1.05, 0.9, -2.0), easeInOutSine),
        fov: lerp(50, 46, remap(t, W.plan, W.lettuce)),
      }),
      act: (t, f) => {
        f.flicker = 1;
        f.lettuce.visible = t < W.lettuce + 0.2;
        f.lettuce.position.set(0.8, 0.8, -2.1);
        f.lettuce.rotation.y = t * 0.2;
        f.putMonster('hero', MONSTER.desk, { charged: 0, breathe: t, purr: 0.2, look: 0.3, blink: (t + 1.2) % 3.0 < 0.1 });
      },
    },
    {
      id: 'plan: a soft, boring, lettuce monster',
      a: W.lettuce, b: W.but, look: BEDROOM_WARM,
      hand: 0.6, aperture: 1.5, focus: () => 1.3, shutterMax: 0.3,
      cam: (t) => ({
        pos: move(t, W.lettuce, W.but, V(1.18, 1.06, 0.15), V(1.05, 1.0, -0.2), easeInOutSine),
        tgt: V(1.0, 0.86, -2.1),
        fov: lerp(34, 31, remap(t, W.lettuce, W.but)),
      }),
      act: (t, f) => {
        const eaten = smoothstep(W.lettuce + 0.4, W.but - 0.15, t);
        f.lettuce.visible = t < W.but - 0.05;
        f.lettuce.position.set(0.95 - 0.06 * eaten, 0.8 + 0.05 * eaten, -2.1 + 0.06 * eaten);
        f.lettuce.scale.setScalar(Math.max(0.1, 1 - eaten * 0.9));
        f.putMonster('hero', MONSTER.desk, { charged: 0, breathe: t, eat: 0.3 + 0.55 * eaten, purr: 0.55, look: 0.1 });
      },
    },
    // 9. asleep with the phone charging
    {
      id: 'night: asleep with the phone charging',
      a: W.but, b: W.woke, look: BEDROOM_DARK, dissolve: true,
      hand: 0.7, shutterMax: 0.55,
      cam: (t) => ({
        pos: move(t, W.but, W.woke, V(-2.3, 1.6, 1.6), V(-1.5, 1.3, 0.85), easeInOutSine),
        tgt: move(t, W.but, W.woke, V(0.2, 0.9, -1.4), V(0.5, 0.85, -2.0), easeInOutSine),
        fov: lerp(46, 40, remap(t, W.but, W.woke)),
      }),
      act: (t, f) => {
        f.flicker = 0.85 + 0.1 * Math.sin(t * 1.5);
        f.putMonster('hero', MONSTER.desk, { charged: 0.02, breathe: t, purr: 0.1, look: -0.6 });
      },
    },
    // 10. the wake-up and the bitten cord
    {
      id: 'night: I woke up',
      a: W.woke, b: W.the2, look: BEDROOM_DARK,
      hand: 1.2, shutterMax: 0.6,
      cam: (t) => ({
        pos: move(t, W.woke, W.the2, V(-1.1, 1.1, 1.0), V(-0.3, 1.0, 0.0), easeInOutSine),
        tgt: move(t, W.woke, W.the2, V(-0.8, 0.9, -1.2), V(0.7, 0.8, -2.1), easeInOutSine),
        fov: lerp(44, 40, remap(t, W.woke, W.the2)),
      }),
      act: (t, f) => {
        f.world.cordIntact.visible = t < W.the2;
        f.world.cordBitten.visible = t >= W.the2;
        f.flicker = 0.55 + 0.08 * Math.sin(t * 13);
        f.put('kid', V(-1.1, 0, -0.8), { face: t < W.smell ? 'sleepy' : 'shock', arms: t < W.smell ? 'down' : 'up', turn: 0.3 });
        f.putMonster('hero', MONSTER.desk, { charged: 0.05, breathe: t, look: -0.3 });
      },
    },
    {
      id: 'night: bitten clean through',
      a: W.the2, b: W.and, look: BEDROOM_DARK,
      hand: 0.9, aperture: 1.5, focus: () => 1.45, shutterMax: 0.35,
      cam: (t) => ({
        pos: move(t, W.the2, W.and, V(0.15, 0.58, -0.95), V(0.2, 0.46, -1.18), easeInOutSine),
        tgt: V(0.52, 0.3, -2.36),
        fov: lerp(28, 24, remap(t, W.the2, W.and)),
      }),
      act: (t, f) => {
        f.world.cordIntact.visible = false;
        f.world.cordBitten.visible = true;
        f.flicker = 0.5 + 0.12 * Math.sin(t * 17);
        f.smokeAt(t - W.the2, V(0.55, 0.15, -2.3), 1);
        f.put('kid', V(-0.9, 0, -0.9), { face: 'worried', arms: 'cough', turn: 0.35 });
        f.putMonster('hero', MONSTER.desk, { charged: 0.08, breathe: t, look: -0.5 });
        for (let i = 0; i < 3; i++) f.spark(i + 5, V(0.55 + (i - 1) * 0.02, 0.15 + Math.sin(t * 19 + i) * 0.015, -2.3), i % 2 ? '#ffc46a' : '#9fe6ff', 0.28);
      },
      grade: (t) => ({ flash: 0 }),
    },
    // 11. the creature glowing, the lamp flickering
    {
      id: 'glow: every hair stood straight up',
      a: W.and, b: W.reached, look: BEDROOM_GLOW,
      hand: 0.9, shutterMax: 0.55,
      cam: keyPath([
        { t: W.and, pos: V(-0.4, 1.25, 0.3), tgt: V(1.05, 0.85, -2.0), fov: 44 },
        { t: W.hair, pos: V(0.25, 1.15, -0.15), tgt: V(1.02, 0.9, -2.0), fov: 38 },
        { t: W.reached, pos: V(1.2, 1.15, -0.35), tgt: V(1.05, 0.92, -2.0), fov: 34 },
      ]),
      act: (t, f) => {
        f.flicker = 0.25 + 0.75 * Math.max(0, Math.sin(t * 7.4));
        f.world.cordIntact.visible = false;
        f.world.cordBitten.visible = true;
        f.putMonster('hero', MONSTER.desk, { charged: 1, breathe: t, purr: 0.1, look: -0.2 });
        f.put('kid', V(1.8, 0, -0.7), { face: t < W.reached ? 'shock' : 'worried', arms: t < W.reached ? 'up' : 'raise', turn: -0.2 });
        for (let i = 0; i < 4; i++) f.spark(i + 8, V(OUTLET.x + Math.sin(t * 12 + i) * 0.1, OUTLET.y - 0.05 + Math.cos(t * 9 + i) * 0.08, OUTLET.z + 0.04), i % 2 ? '#ffc46a' : '#9fe6ff', 0.4 + 0.2 * Math.sin(t * 18 + i));
      },
    },
    // 12. every light on the street goes out
    {
      id: 'blackout: every light on my street',
      a: W.reached, b: W.alarms, look: BEDROOM_DARK,
      hand: 1.0, shutterMax: 0.6,
      cam: (t) => ({
        pos: move(t, W.reached, W.alarms, V(0.05, 1.52, -0.58), V(0.38, 1.46, -1.05), easeInOutSine),
        tgt: move(t, W.reached, W.alarms, V(1.15, 1.35, -6.0), V(1.15, 1.45, -14.0), easeInOutSine),
        fov: lerp(42, 36, remap(t, W.reached, W.alarms)),
      }),
      act: (t, f) => {
        const out = t >= W.out;
        f.streetK = [0, 1, 2, 3].map((i) => (t < W.out + i * 0.06 ? 1 : 0));
        f.flicker = out ? 0.06 : 0.5 + 0.08 * Math.sin(t * 12);
        f.world.cordIntact.visible = false;
        f.world.cordBitten.visible = true;
        f.putMonster('hero', MONSTER.sill, { charged: out ? 0.95 : 0.7, breathe: t, look: 0.2 }, V(0.9, 1.5, -20));
        if (out && t < W.out + 0.4) for (let i = 0; i < 6; i++) f.spark(i, V(OUTLET.x + (i - 3) * 0.035, OUTLET.y + (i % 2) * 0.05, OUTLET.z + 0.05), i % 2 ? '#ffe0a0' : '#9fe6ff', 0.6 + 0.3 * Math.sin(t * 25 + i));
      },
      grade: (t) => ({ flash: t > W.out ? Math.max(0, 0.45 - (t - W.out) * 3) : 0 }),
    },
    // 13. car alarms down the road
    {
      id: 'street: car alarms, one by one',
      a: W.alarms, b: W.mom, look: STREET_BLACKOUT, dissolve: true,
      hand: 1.2, shutterMax: 0.55,
      cam: (t) => ({
        pos: move(t, W.alarms, W.mom, V(-10, 1.25, -9.6), V(-4, 1.35, -10.0), easeInOutSine),
        tgt: move(t, W.alarms, W.mom, V(6, 1.1, -9.2), V(14, 1.15, -9.0), easeInOutSine),
        fov: lerp(46, 42, remap(t, W.alarms, W.mom)),
      }),
      act: (t, f) => {
        f.streetK = [0, 0, 0, 0];
        const order = [3, 2, 1, 0];
        f.hazardK = [0, 1, 2, 3].map((i) => {
          const t0 = W.alarms + order[i] * 0.42;
          if (t < t0) return 0;
          return Math.sin((t - t0) * Math.PI * 9) > 0 ? 1 : 0.06;
        });
        f.putMonster('hero', MONSTER.sill, { charged: 0.9, breathe: t, look: 0.2 }, V(0.9, 1.5, -20));
      },
      grade: (t) => ({ flash: 0 }),
    },
    // 14. Mom and the dead fridge
    {
      id: 'kitchen: the fridge was dead',
      a: W.mom, b: W.the4, look: KITCHEN_DARK, dissolve: true,
      hand: 1.2, shutterMax: 0.6,
      cam: (t) => ({
        pos: move(t, W.mom, W.the4, V(KITCHEN.x - 1.9, 1.45, 1.25), V(KITCHEN.x - 1.0, 1.3, 0.5), easeInOutSine),
        tgt: move(t, W.mom, W.the4, V(KITCHEN.x + 1.35, 1.05, -1.7), V(KITCHEN.x + 1.65, 1.05, -1.62), easeInOutSine),
        fov: lerp(50, 46, remap(t, W.mom, W.the4)),
      }),
      act: (t, f) => {
        f.flicker = 0.8 + 0.2 * Math.sin(t * 9);
        f.put('mom', SPOT.mom, { face: t > W.fridge ? 'angry' : 'shock', arms: t > W.fridge ? 'point' : 'flail', turn: -0.2 });
      },
    },
    // 15. the neighbour's garage
    {
      id: 'street: the garage door by itself',
      a: W.the4, b: W.and2, look: STREET_BLACKOUT, dissolve: true,
      hand: 1.1, shutterMax: 0.55,
      cam: (t) => ({
        pos: move(t, W.the4, W.and2, V(6.0, 1.15, -10.6), V(7.3, 1.3, -11.9), easeInOutSine),
        tgt: V(10.2, 1.25, -18.0),
        fov: lerp(46, 42, remap(t, W.the4, W.and2)),
      }),
      act: (t, f) => {
        f.garageK = 0.75;
        const phase = t < W.opening ? 0 : 0.5 + 0.5 * Math.sin((t - W.opening) * 2.3 - Math.PI / 2);
        f.world.garageDoor.position.y = Math.max(0, phase) * 2.18;
        f.hazardK = [0.12, 0, 0, 0];
      },
    },
    // 16. purring at the wall socket
    {
      id: 'socket: dessert',
      a: W.and2, b: W.because, look: BEDROOM_GLOW, dissolve: true,
      hand: 0.8, shutterMax: 0.5,
      cam: keyPath([
        { t: W.and2, pos: V(-0.05, 1.18, 0.1), tgt: V(1.0, 0.8, -2.15), fov: 42 },
        { t: W.socket, pos: V(0.5, 1.05, -0.4), tgt: V(0.9, 0.72, -2.2), fov: 36 },
        { t: W.because, pos: V(1.05, 1.0, -0.65), tgt: V(0.95, 0.72, -2.2), fov: 32 },
      ]),
      act: (t, f) => {
        f.flicker = 0.3 + 0.2 * Math.sin(t * 5.5);
        f.world.cordIntact.visible = false;
        f.world.cordBitten.visible = true;
        f.putMonster('hero', MONSTER.desk, { charged: 0.72, breathe: t, purr: 1, eat: 0.1, look: -0.5 }, V(OUTLET.x, OUTLET.y + 0.1, OUTLET.z));
        for (let i = 0; i < 2; i++) f.spark(i + 12, V(OUTLET.x, OUTLET.y - 0.03 + Math.sin(t * 10 + i) * 0.04, OUTLET.z + 0.04), i ? '#9fe6ff' : '#ffc46a', 0.22);
      },
    },
    // 17. the window and the power plant
    {
      id: 'window: the power plant',
      a: W.because, b: W.tonight, look: END_WINDOW,
      hand: 0.55, shutterMax: 0.45,
      cam: (t) => ({
        pos: move(t, W.because, W.tonight, V(0.35, 1.5, -0.6), V(0.65, 1.42, -1.1), easeInOutSine),
        tgt: move(t, W.because, W.tonight, V(1.2, 1.5, -18), V(1.2, 1.8, -30), easeInOutSine),
        fov: lerp(40, 35, remap(t, W.because, W.tonight)),
      }),
      act: (t, f) => {
        f.streetK = [0, 0, 0, 0];
        f.garageK = 0;
        f.putMonster('hero', MONSTER.sill, { charged: 0.9, breathe: t, purr: 0.25, look: 0.1 }, V(0.9, 1.6, -20));
        for (let i = 0; i < 3; i++) if ((t + i * 0.4) % 1.1 < 0.18) f.spark(i + 13, V(0.82 + i * 0.12, 0.92 + i * 0.05, -2.3), i % 2 ? '#9fe6ff' : '#ffc46a', 0.25);
      },
    },
    {
      id: 'window: tonight it is staring at the power plant',
      a: W.tonight, b: W.end, look: END_WINDOW,
      hand: 0.5, shutterMax: 0.4,
      cam: (t) => ({
        pos: move(t, W.tonight, W.end, V(0.55, 1.2, -0.75), V(0.7, 1.16, -0.9), easeInOutSine),
        tgt: move(t, W.tonight, W.end, V(0.9, 1.15, -3.0), V(0.92, 1.55, -12), easeInOutSine),
        fov: lerp(34, 30, remap(t, W.tonight, W.end)),
      }),
      act: (t, f) => {
        f.streetK = [0, 0, 0, 0];
        f.garageK = 0;
        f.putMonster('hero', MONSTER.sill, { charged: 0.62, breathe: t, purr: 0.3, look: 0.1 }, V(0.9, 1.6, -20));
      },
    },
  ];

  joinAt(S, 'hook: the bitten cord', W.charger, 1.0, 0.1);
  joinAt(S, 'class: a gray fuzzball', W.everybody, 1.0, 0.18);
  joinAt(S, 'plan: something safe', W.lettuce, 0.9, 0.05);
  joinAt(S, 'night: I woke up', W.the2, 0.9, 0.12);
  joinAt(S, 'window: the power plant', W.tonight, 0.9, 0.05);
  return S;
}
