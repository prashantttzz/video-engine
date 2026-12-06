// The film's hero creature: a hamster-sized gray plush fuzzball, drawn in 3D so it can turn in the set.
// Calm, its tufted fur lies flat and its button eyes blink; electrified (it ate a phone charger), every spike
// stands straight out and the fur glows amber/cyan, with Spark arcs at its cheeks (engine/fx2.ts).
// Every part is procedural and seeded: each Remotion worker builds the same creature.
import * as THREE from 'three';
import { clamp01, lerp, noise1, rng } from '../../engine/util';
import { Spark } from '../../engine/fx2';

export interface MonsterOpts {
  fur?: string; // body and fur base colour
  belly?: string; // the lighter chest patch
  emissive?: [string, string]; // the two colours the charged fur glows (amber, cyan)
  seed?: number;
  scale?: number; // body radius in metres (default 0.11: hamster-plus, readable at phone size)
}

export interface MonsterState {
  charged?: number; // 0 calm, 1 every hair up and glowing
  eat?: number; // 0..1 mouth open / nibbling
  purr?: number; // 0..1 a small vibration
  breathe?: number; // seconds clock for the chest pulse (defaults to the film clock)
  hop?: number; // metres off the ground
  look?: number; // -1..1 pupils / head lean
  tilt?: number; // head tilt, radians
  blink?: boolean; // forced blink
}

interface Spike {
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  dir: THREE.Vector3;
  twist: number;
  len: number;
}

const UP = new THREE.Vector3(0, 1, 0);

/** A soft radial glow texture for the charged body's halo. */
function glowTex() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,225,170,0.95)');
  g.addColorStop(0.22, 'rgba(255,180,90,0.55)');
  g.addColorStop(0.55, 'rgba(90,210,255,0.16)');
  g.addColorStop(1, 'rgba(60,180,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}

export class MonsterRig {
  readonly group = new THREE.Group();
  readonly body: THREE.Mesh;
  readonly glow: THREE.Sprite;
  readonly sparkLight = new THREE.PointLight('#ffb45a', 0, 3, 2);
  private readonly spikes: Spike[] = [];
  private readonly furMats: THREE.MeshStandardMaterial[] = [];
  private readonly bodyMat: THREE.MeshStandardMaterial;
  private readonly eyes: THREE.Mesh[] = [];
  private readonly glints: THREE.Mesh[] = [];
  private readonly ears: THREE.Group[] = [];
  private readonly mouth: THREE.Mesh;
  private readonly belly: THREE.Mesh;
  private readonly feet: THREE.Mesh[] = [];
  private readonly sparks: Spark[] = [];
  private readonly radius: number;
  private readonly state: Required<MonsterState> = { charged: 0, eat: 0, purr: 0, breathe: 0, hop: 0, look: 0, tilt: 0, blink: false };

  constructor(o: MonsterOpts = {}) {
    const R = (this.radius = o.scale ?? 0.11);
    const r = rng(o.seed ?? 7);
    const fur = o.fur ?? '#8f939d';
    const belly = o.belly ?? '#c8c4bb';
    const [warm, cool] = o.emissive ?? ['#ff9a2e', '#55d8ff'];
    this.bodyMat = new THREE.MeshStandardMaterial({ color: fur, roughness: 0.95, metalness: 0, emissive: warm, emissiveIntensity: 0 });
    const warmMat = new THREE.MeshStandardMaterial({ color: fur, roughness: 0.9, emissive: warm, emissiveIntensity: 0 });
    const coolMat = new THREE.MeshStandardMaterial({ color: fur, roughness: 0.9, emissive: cool, emissiveIntensity: 0 });
    this.furMats.push(warmMat, coolMat);

    // the body: a soft sphere with a little vertex noise, squashed a touch so it sits like a plush
    const bg = new THREE.SphereGeometry(R, 40, 28);
    const pos = bg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(pos, i);
      const n = 1 + 0.045 * noise1(v.x * 22 + v.y * 13, 3) + 0.025 * noise1(v.z * 26 - v.y * 17, 4);
      v.multiplyScalar(n);
      v.y *= 0.94;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    bg.computeVertexNormals();
    this.body = new THREE.Mesh(bg, this.bodyMat);
    this.group.add(this.body);
    this.body.castShadow = true;
    this.body.receiveShadow = true;

    // a lighter chest / face patch
    this.belly = new THREE.Mesh(new THREE.SphereGeometry(R * 0.78, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.72), new THREE.MeshStandardMaterial({ color: belly, roughness: 1 }));
    this.belly.position.set(0, -R * 0.1, R * 0.18);
    this.belly.scale.set(0.85, 0.8, 0.55);
    this.belly.rotation.x = Math.PI * 0.5;
    this.group.add(this.belly);

    // fur spikes round the body: Fibonacci directions with a jitter, each on a pivot that lies flat or stands up
    const cone = new THREE.ConeGeometry(0.0125, 1, 5, 1);
    cone.translate(0, 0.5, 0);
    const n = 86;
    const gold = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2;
      const rr = Math.sqrt(Math.max(0, 1 - y * y));
      const a = gold * i;
      const dir = new THREE.Vector3(Math.cos(a) * rr, y * 0.94, Math.sin(a) * rr).normalize();
      if (dir.z > 0.85 && Math.abs(dir.x) < 0.38 && Math.abs(dir.y) < 0.32) continue; // keep the face clear
      const pivot = new THREE.Group();
      pivot.position.copy(dir).multiplyScalar(R * 0.965);
      const mat = i % 2 ? coolMat : warmMat;
      const len = R * (0.42 + r() * 0.34) * (0.88 + 0.22 * (1 - Math.abs(dir.y)));
      const m = new THREE.Mesh(cone, mat);
      m.scale.set(1, len, 1);
      m.castShadow = true;
      pivot.add(m);
      this.group.add(pivot);
      this.spikes.push({ pivot, mesh: m, dir, twist: r() * Math.PI * 2, len });
    }

    // button eyes: glossy black beads with a white glint, set in the clear face patch
    const bead = new THREE.MeshStandardMaterial({ color: '#141018', roughness: 0.18, metalness: 0.25 });
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(R * 0.21, 18, 14), bead);
      eye.position.set(sx * R * 0.38, R * 0.16, R * 0.9);
      this.group.add(eye);
      this.eyes.push(eye);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(R * 0.055, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      gl.position.set(sx * R * 0.32, R * 0.23, R * 1.06);
      this.group.add(gl);
      this.glints.push(gl);
    }

    // ears: two soft tufts, flattened against the head, twitching on their pivots
    for (const sx of [-1, 1]) {
      const ear = new THREE.Group();
      ear.position.set(sx * R * 0.58, R * 0.62, R * 0.08);
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(R * 0.28, 16, 12), this.bodyMat);
      tuft.scale.set(0.7, 1.15, 0.45);
      tuft.position.y = R * 0.26;
      ear.add(tuft);
      ear.rotation.z = sx * 0.5;
      this.group.add(ear);
      this.ears.push(ear);
    }

    // a small dark mouth and two stubby feet
    this.mouth = new THREE.Mesh(new THREE.SphereGeometry(R * 0.2, 14, 10), new THREE.MeshStandardMaterial({ color: '#3a1a22', roughness: 0.65 }));
    this.mouth.position.set(0, -R * 0.22, R * 0.94);
    this.mouth.scale.set(1.15, 0.28, 0.25);
    this.group.add(this.mouth);
    for (const sx of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(R * 0.3, 14, 10), this.bodyMat);
      foot.position.set(sx * R * 0.44, -R * 0.78, R * 0.42);
      foot.scale.set(0.82, 0.55, 0.95);
      foot.castShadow = true;
      this.group.add(foot);
      this.feet.push(foot);
    }

    // the charged halo (layer 1: no ink line round it, and the bloom catches it)
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#ffd9a0', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
    this.glow.scale.setScalar(R * 4.6);
    this.glow.center.set(0.5, 0.45);
    this.glow.layers.set(1);
    this.group.add(this.glow);

    // a warm point light that comes up with the charge, so the creature lights its own desk
    this.sparkLight.position.set(0, 0, R * 0.8);
    this.group.add(this.sparkLight);

    // two or three cheek sparks, as fx2's cartoon twinkles
    for (let i = 0; i < 3; i++) {
      const s = new Spark();
      s.mesh.visible = false;
      this.group.add(s.mesh);
      this.sparks.push(s);
    }
  }

  /** Put the creature's feet at p and turn it towards a point (usually the camera or someone it watches). */
  place(p: THREE.Vector3, face?: THREE.Vector3) {
    this.group.position.copy(p);
    if (face) {
      const d = face.clone().sub(p);
      this.group.rotation.y = Math.atan2(d.x, d.z);
    }
    this.group.visible = true;
  }

  hide() {
    this.group.visible = false;
  }

  /** Advance the rig: fur flat or standing, glow, breathing, blink, ears twitch and cheek arcs. */
  update(t: number, o: MonsterState = {}) {
    const s = this.state;
    Object.assign(s, { charged: 0, eat: 0, purr: 0, breathe: t, hop: 0, look: 0, tilt: 0, blink: false }, o);
    const ch = clamp01(s.charged);
    const eat = clamp01(s.eat);
    const purr = clamp01(s.purr);
    this.group.position.y += s.hop;

    // chest breath: a slow swell; when purring it is quicker and smaller, and the whole body shivers
    const breath = Math.sin((s.breathe ?? t) * (purr > 0.1 ? 7.5 : 2.1));
    const swell = 1 + (0.028 + 0.02 * eat) * breath;
    this.body.scale.set(swell, swell * (1 + 0.018 * breath), swell);
    this.belly.scale.set(0.85 + 0.02 * breath, 0.8 + 0.02 * breath, 0.55);
    const shiver = purr > 0.1 ? purr * 0.0015 : 0;
    this.body.position.x = noise1(t * 34, 6) * shiver;
    this.body.position.z = noise1(t * 31, 7) * shiver;

    // fur: flat when calm, standing when charged; the charge also gives each spike a little live jitter
    const stand = Math.pow(ch, 0.7);
    for (const sp of this.spikes) {
      const qn = new THREE.Quaternion().setFromUnitVectors(UP, sp.dir);
      const bend = lerp(1.42, 0.06, stand) + (ch > 0.02 ? Math.sin(t * 9 + sp.twist) * 0.06 * ch : 0);
      const qb = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(sp.twist), 0, Math.sin(sp.twist)).normalize(), bend);
      sp.pivot.quaternion.copy(qn).multiply(qb);
      sp.mesh.scale.set(lerp(0.9, 1.35, ch), sp.len * lerp(0.86, 1.12, ch), lerp(0.9, 1.35, ch));
    }
    this.furMats[0].emissiveIntensity = Math.pow(ch, 1.6) * 1.65;
    this.furMats[1].emissiveIntensity = Math.pow(ch, 1.6) * 1.35;
    this.bodyMat.emissiveIntensity = Math.pow(ch, 1.6) * 0.55;

    // eyes: a blink every few seconds (or a forced one), and the glints follow the blink
    const blink = s.blink || ((t * 0.31 + 0.17) % 1 < 0.028);
    for (let i = 0; i < this.eyes.length; i++) {
      const eye = this.eyes[i];
      eye.scale.y = blink ? 0.12 : 1;
      eye.position.x = (i ? 1 : -1) * this.radius * 0.38 + s.look * this.radius * 0.08;
      this.glints[i].visible = !blink;
      this.glints[i].position.x = (i ? 1 : -1) * this.radius * 0.32 + s.look * this.radius * 0.08;
    }

    // mouth: closed purr line, open for a nibble
    this.mouth.scale.set(1.15 + 0.1 * eat, 0.26 + 0.9 * eat, 0.25 + 0.35 * eat);
    this.mouth.position.y = -this.radius * 0.22 - this.radius * 0.03 * eat;

    // ears: a slow idle twitch, fast when charged
    for (let i = 0; i < this.ears.length; i++) {
      const sx = i ? 1 : -1;
      this.ears[i].rotation.z = sx * (0.5 + 0.12 * Math.sin(t * (1.3 + ch * 5) + i * 2.1)) + sx * ch * 0.12;
      this.ears[i].rotation.x = Math.sin(t * 0.9 + i) * 0.06 + ch * 0.1 * Math.sin(t * 11 + i);
    }

    // glow and the point light: a soft halo that only really reads once the creature is charged
    const ch2 = ch * ch;
    (this.glow.material as THREE.SpriteMaterial).opacity = ch2 * (0.24 + 0.06 * Math.sin(t * 8));
    this.glow.scale.setScalar(this.radius * (1.1 + 0.45 * ch + 0.1 * Math.sin(t * 6)));
    this.sparkLight.intensity = ch2 * 1.05;

    // cheek arcs: three twinkles that hop about the face, flickering out and in
    for (let i = 0; i < this.sparks.length; i++) {
      const sp = this.sparks[i];
      const on = ch > 0.08 && (Math.sin(t * (11 + i * 2.3) + i * 1.7) > -0.15);
      sp.mesh.visible = on;
      if (!on) continue;
      const side = i === 0 ? -1 : 1;
      const a = t * (6 + i) + i * 2.4;
      const px = side * this.radius * (0.66 + 0.16 * Math.cos(a)) + (i === 2 ? this.radius * 0.4 : 0);
      const py = this.radius * (0.02 + 0.3 * Math.sin(a * 1.3));
      const pz = this.radius * (0.78 + 0.12 * Math.sin(a * 0.7));
      sp.mesh.position.set(px, py, pz);
      sp.mat.color.set(1 - i * 0.3, 0.55 + i * 0.1, 0.15 + i * 0.5).multiplyScalar(7 + 3 * Math.sin(t * 18 + i));
      (sp.glow.color as THREE.Color).set(i === 1 ? '#9fe6ff' : '#ffc46a').multiplyScalar(3.5);
    }
  }
}
