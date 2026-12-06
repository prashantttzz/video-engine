// The sets for "It Becomes What It Eats": the same night street seen from inside the kid's bedroom, plus the
// beach where the eggs washed up, the classroom and lunchroom, a frozen Ohio street, the kitchen and the power
// plant on the horizon. Everything is built once; the shots move between these places and the film changes what
// is lit and what moves (the lamp, the street lamps, the garage door, the cars' hazard lights, the plant's glow).
// Units are metres, y is up. The bedroom faces -z, through its window, at the street and the far power plant.
import * as THREE from 'three';
import { boxUVs, canvasTexture, paint, planeUVs } from '../../engine/paint';
import { rng } from '../../engine/util';
import { Snow, Motes, Spark } from '../../engine/fx2';

const R = rng(77);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- places and the spots the shots aim at
export const BED = V(0, 0, 0); // the bedroom, in the kid's house
export const BEACH = V(-46, 0, 58);
export const SCHOOL = V(42, 0, 0);
export const CAFETERIA = V(62, 0, 0);
export const FROZEN = V(-48, 0, -18);
export const KITCHEN = V(13, 0, 0);

/** The bedroom's window (and what the last shot looks through). */
export const WINDOW = V(0.9, 1.75, -2.46);
export const OUTLET = V(0.52, 0.36, -2.4);
export const DESK = V(1.35, 0.76, -1.95);
export const BEDSIDE = V(-1.0, 0.62, -2.15);
/** Where the kid, Mom and the school cast stand. */
export const SPOT = {
  kidRoom: V(1.55, 0, -0.75),
  kidClass: V(SCHOOL.x + 0.8, 0, SCHOOL.z + 2.4),
  jake: V(CAFETERIA.x - 0.15, 0, CAFETERIA.z + 1.55),
  ohio: V(FROZEN.x + 0.2, 0, FROZEN.z + 2.5),
  mom: V(KITCHEN.x + 0.7, 0, KITCHEN.z - 0.9),
  teacher: V(SCHOOL.x - 1.1, 0, SCHOOL.z - 2.9),
  classmate1: V(SCHOOL.x + 0.0, 0, SCHOOL.z + 1.0),
  classmate2: V(SCHOOL.x + 2.0, 0, SCHOOL.z + 1.0),
  lunchKid: V(CAFETERIA.x - 1.6, 0, CAFETERIA.z + 1.2),
  lunchKid2: V(CAFETERIA.x + 1.8, 0, CAFETERIA.z + 1.2),
};
/** The creature's perches. */
export const MONSTER = {
  desk: V(1.05, 0.86, -2.0), // on the bedroom desk, beside the outlet
  backpack: V(SCHOOL.x + 1.45, 1.32, SCHOOL.z + 1.3), // sitting in the open backpack
  rule: V(SCHOOL.x + 0.7, 0.86, SCHOOL.z + 1.6),
  jake: V(CAFETERIA.x + 0.2, 1.12, CAFETERIA.z + 1.55), // on Jake's shoulder
  ohio: V(FROZEN.x + 0.78, 0.4, FROZEN.z + 2.72),
  sill: V(0.9, 1.06, -2.3), // on the bedroom windowsill for the last shot
};

// ---------------------------------------------------------------- helpers
function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
function box(w: number, h: number, d: number, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  boxUVs(g, w, h, d, R);
  return mesh(g, m, parent, x, y, z);
}
function cyl(rt: number, rb: number, h: number, m: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number, seg = 12, shadow = true) {
  return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, parent, x, y, z, shadow);
}
function plane(w: number, h: number, m: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number, rx = 0, ry = 0) {
  const g = new THREE.PlaneGeometry(w, h);
  planeUVs(g, w, h);
  const o = mesh(g, m, parent, x, y, z, false);
  o.rotation.set(rx, ry, 0);
  return o;
}
const std = (color: string, rough = 0.8, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const emis = (color: string, i: number, base = '#1a1a20') => new THREE.MeshStandardMaterial({ color: base, emissive: color, emissiveIntensity: i, roughness: 0.45 });

/** A strip of tiny painted dots: sand, asphalt, frost and snow all get one from this. */
function grainTex(base: string, dots: string[], n: number, size = 1.5) {
  return canvasTexture(256, 256, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 256, 256);
    const r = rng(9);
    for (let i = 0; i < n; i++) {
      c.fillStyle = dots[Math.floor(r() * dots.length)];
      const s = size * (0.4 + r() * 1.5);
      c.fillRect(r() * 256, r() * 256, s, s);
    }
  });
}
function grainMat(base: string, dots: string[], n: number, rough = 0.9) {
  const t = grainTex(base, dots, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: 0 });
}

/** A simple house front with a pitched roof, lit windows and a door. */
function houseFront(parent: THREE.Object3D, x: number, z: number, w: number, h: number, d: number, wall: string, roof: string, lit: number, door = '#4a2e2a') {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  parent.add(g);
  const wallM = paint('plaster', { base: wall, seed: Math.floor(R() * 999), grime: 0.2 });
  const roofM = paint('tiles', { base: roof, seed: Math.floor(R() * 999), grime: 0.1 });
  box(w, h, d, wallM, g, 0, h / 2, 0);
  // roof: two slabs
  const rise = 1.5;
  const slope = Math.atan2(rise, d / 2);
  for (const s of [1, -1]) {
    const sl = box(w + 0.5, 0.13, (d / 2 + 0.4) / Math.cos(slope), roofM, g, 0, h + rise / 2, (s * (d / 2 + 0.4)) / 2);
    sl.rotation.x = s * slope;
  }
  box(w + 0.5, 0.12, 0.24, std('#3a2a28'), g, 0, h + rise, 0);
  // door and windows on the +z face
  box(0.9, 1.9, 0.09, std(door, 0.8), g, -w * 0.28, 0.95, d / 2 + 0.04);
  const glass = emis('#ffca7a', lit, '#3a3028');
  for (const wx of [-w * 0.05, w * 0.3]) {
    box(0.85, 0.8, 0.08, std('#2c2a2e'), g, wx, 1.7, d / 2 + 0.03);
    plane(0.68, 0.62, glass, g, wx, 1.7, d / 2 + 0.08);
    box(0.05, 0.62, 0.02, std('#2c2a2e'), g, wx, 1.7, d / 2 + 0.09);
  }
  box(0.06, 0.12, 0.06, std('#2c2a2e'), g, -w * 0.28 + 0.3, 1.0, d / 2 + 0.1);
  return g;
}

/** A parked car: body, cabin, wheels, and lit lamps that can flash as hazards. */
function car(parent: THREE.Object3D, x: number, z: number, color: string, rot = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  parent.add(g);
  const paintM = std(color, 0.35, 0.35);
  box(1.75, 0.5, 3.6, paintM, g, 0, 0.55, 0);
  box(1.55, 0.5, 1.8, paintM, g, 0, 1.02, -0.1);
  box(1.35, 0.34, 0.06, std('#1a2630', 0.25, 0.1), g, 0, 1.05, 0.84);
  box(1.35, 0.3, 0.06, std('#1a2630', 0.25, 0.1), g, 0, 1.05, -1.02);
  const rubber = std('#191919', 0.9);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const w = cyl(0.33, 0.33, 0.24, rubber, g, sx * 0.88, 0.34, sz * 1.18, 12);
      w.rotation.z = Math.PI / 2;
    }
  const hazard = emis('#ff8a2a', 0, '#5a2a16');
  const head = emis('#fff0c8', 0, '#4a4a4a');
  for (const sx of [-1, 1]) {
    plane(0.3, 0.16, hazard, g, sx * 0.62, 0.6, 1.82);
    plane(0.3, 0.16, hazard, g, sx * 0.62, 0.6, -1.82);
    plane(0.28, 0.18, head, g, sx * 0.62, 0.62, 1.84);
  }
  return { g, hazard };
}

/** A street light: pole, warm glass head and a point light that pools on the road. */
function streetLamp(parent: THREE.Object3D, x: number, z: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  parent.add(g);
  const iron = std('#24222c', 0.5, 0.55);
  cyl(0.07, 0.11, 5.2, iron, g, 0, 2.6, 0, 10);
  const arm = box(0.06, 0.06, 0.8, iron, g, 0, 5.1, 0.34);
  arm.rotation.x = 0.15;
  const glass = emis('#ffb35c', 0, '#4a3a24');
  mesh(new THREE.BoxGeometry(0.28, 0.16, 0.42), glass, g, 0, 5.0, 0.72);
  mesh(new THREE.ConeGeometry(0.28, 0.16, 4), iron, g, 0, 5.13, 0.72);
  const light = new THREE.PointLight('#ffb35c', 0, 17, 2);
  light.position.set(0, 4.9, 0.72);
  g.add(light);
  return { light, glass };
}

/** The industrial horizon: two cooling towers, a lit plant and a stack, seen out the bedroom window. */
function powerPlant(parent: THREE.Object3D, x: number, z: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  parent.add(g);
  const concrete = std('#5a6070', 0.9);
  const tower = (tx: number) => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) {
      const y = (i / 12) * 17;
      const r = 4.4 - 1.7 * Math.sin((i / 12) * Math.PI * 0.62) + 1.0 * Math.pow(i / 12, 3);
      pts.push(new THREE.Vector2(r, y));
    }
    const lathe = new THREE.LatheGeometry(pts, 28);
    const t = mesh(lathe, concrete, g, tx, 0, 0);
    t.castShadow = false;
    // a cold rim band at the throat and warm windows at the base
    mesh(new THREE.TorusGeometry(2.9, 0.11, 6, 28), emis('#7ad8ff', 0.7, '#1a2630'), g, tx, 16.6, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      plane(0.9, 0.55, emis(i % 2 ? '#ffb35c' : '#9fe6ff', 1.2, '#20242c'), g, tx + Math.cos(a) * 4.25, 2.3 + (i % 3) * 1.1, Math.sin(a) * 4.25, 0, -a + Math.PI / 2);
    }
  };
  tower(-6.5);
  tower(6.5);
  // the machine hall and its chimney
  box(11, 4.4, 7, std('#464c5a', 0.85), g, 0, 2.2, 6);
  for (let i = 0; i < 8; i++) plane(0.7, 0.5, emis('#ffc46a', 0.8, '#252a34'), g, -4.4 + i * 1.25, 2.6, 9.55);
  cyl(0.5, 0.9, 18, std('#3a3e4a', 0.85), g, 8, 9, 2, 12);
  for (let i = 0; i < 4; i++) mesh(new THREE.SphereGeometry(0.22, 8, 6), emis('#ff4a3a', 1.8, '#3a1010'), g, 8, 18.2, 2);
  // the pulsing ground glow and a haze that reads at 70 m
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('#ffb35c'), color: '#ffb35c', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.55 }));
  glow.position.set(0, 3, 1);
  glow.scale.set(34, 15, 1);
  glow.layers.set(1);
  g.add(glow);
  const light = new THREE.PointLight('#ffb05a', 0, 55, 2);
  light.position.set(0, 6, 8);
  g.add(light);
  return { g, glow, light };
}
function glowTexture(color: string) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const gr = c.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, color);
  gr.addColorStop(0.35, color);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalAlpha = 0.8;
  c.fillStyle = gr;
  c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}

// ---------------------------------------------------------------- world handles
export interface Practicals {
  room: number; // the bedroom's nightstand lamp
  kitchen: number; // the kitchen's ceiling light
  school: number; // the classroom's fluorescent panels
  street: number; // the street lamps
  plant: number; // the power plant's glow
  hazard: number; // the cars' hazard lamps
  fridge: number; // the kitchen fridge's interior light
}
export interface World {
  roomLampLight: THREE.PointLight;
  roomLampShade: THREE.MeshStandardMaterial;
  roomLampBulb: THREE.MeshStandardMaterial;
  kitchenLight: THREE.PointLight;
  kitchenBulb: THREE.MeshStandardMaterial;
  schoolLight: THREE.PointLight;
  schoolPanel: THREE.MeshStandardMaterial;
  streetLamps: { light: THREE.PointLight; glass: THREE.MeshStandardMaterial }[];
  plantGlow: THREE.SpriteMaterial;
  plantLight: THREE.PointLight;
  plantWindows: THREE.MeshStandardMaterial[];
  fridgeLight: THREE.PointLight;
  fridgePanel: THREE.MeshStandardMaterial;
  hazards: THREE.MeshStandardMaterial[];
  garageDoor: THREE.Group;
  garageLamp: THREE.MeshStandardMaterial;
  garageLight: THREE.PointLight;
  kitchenWindow: THREE.MeshStandardMaterial;
  kitchenWindowLight: THREE.PointLight;
  oceanMat: THREE.MeshStandardMaterial;
  snow: Snow;
  motes: Motes;
  sparks: Spark[];
  cordIntact: THREE.Group;
  cordBitten: THREE.Group;
  windowGlow: THREE.MeshStandardMaterial;
}

// ---------------------------------------------------------------- the build
export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);

  // Shared materials
  const plaster = paint('plaster', { base: '#c9c3c8', seed: 5, grime: 0.12 });
  const plasterBlue = paint('plaster', { base: '#aeb9c6', seed: 6, grime: 0.1 });
  const wood = paint('wood', { base: '#8a5f3c', seed: 7, grime: 0 });
  const woodDark = paint('wood', { base: '#5a3a26', seed: 8, grime: 0 });
  const floorWood = paint('wood', { base: '#a8784e', seed: 9, grime: 0, rotate: true });
  const asphalt = grainMat('#34343c', ['#2a2a32', '#44444c', '#4e4a52'], 900, 0.95);
  const snowMat = grainMat('#dfe8f2', ['#ffffff', '#c8d8e8', '#f4f8ff'], 700, 0.9);
  const iceMat = new THREE.MeshStandardMaterial({ color: '#b8d8e8', roughness: 0.12, metalness: 0.25 });
  const road = grainMat('#3a3e4a', ['#2c3038', '#4a4e58', '#565a64'], 800, 0.85);

  // ================================================================ THE BEDROOM (and the street outside it)
  const room = new THREE.Group();
  root.add(room);
  const RW = 6.2, RD = 5.0, RH = 3.1;
  // floor, walls, ceiling
  box(RW, 0.12, RD, floorWood, room, 0, -0.06, 0);
  box(0.14, RH, RD, plasterBlue, room, -RW / 2, RH / 2, 0);
  box(0.14, RH, RD, plasterBlue, room, RW / 2, RH / 2, 0);
  box(RW, RH, 0.14, plasterBlue, room, 0, RH / 2, RD / 2);
  // back wall with the window opening (x 0.15..1.65, y 1.0..2.5)
  box(3.15, RH, 0.14, plasterBlue, room, -1.525, RH / 2, -RD / 2);
  box(1.35, RH, 0.14, plasterBlue, room, 2.325, RH / 2, -RD / 2);
  box(1.5, 1.0, 0.14, plasterBlue, room, 0.9, 0.5, -RD / 2);
  box(1.5, 0.6, 0.14, plasterBlue, room, 0.9, 2.8, -RD / 2);
  box(RW, 0.1, RD, std('#d8d0cc', 0.95), room, 0, RH, 0);
  // a rug, warm and busy
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.25, 36), new THREE.MeshStandardMaterial({ color: '#9c5a4a', roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0.2, 0.012, 0.1);
  rug.receiveShadow = true;
  room.add(rug);
  const rug2 = new THREE.Mesh(new THREE.CircleGeometry(0.8, 32), new THREE.MeshStandardMaterial({ color: '#d9a07a', roughness: 1 }));
  rug2.rotation.x = -Math.PI / 2;
  rug2.position.set(0.2, 0.016, 0.1);
  room.add(rug2);

  // the bed (left), with a lump under the blanket for the sleeping shot
  const bed = new THREE.Group();
  bed.position.set(-2.2, 0, -1.0);
  room.add(bed);
  box(1.6, 0.22, 2.4, woodDark, bed, 0, 0.34, 0);
  box(1.5, 0.24, 2.3, std('#e8e2d8', 0.95), bed, 0, 0.54, 0);
  const blanket = box(1.58, 0.2, 1.55, std('#4c6a8a', 0.95), bed, 0, 0.7, 0.38);
  blanket.castShadow = true;
  // the sleeper's hump and a bit of hair on the pillow
  const hump = mesh(new THREE.SphereGeometry(0.55, 20, 14), std('#4c6a8a', 0.95), bed, 0.05, 0.78, 0.25);
  hump.scale.set(1.1, 0.5, 1.25);
  const hair = mesh(new THREE.SphereGeometry(0.19, 16, 12), std('#4a2e22', 0.95), bed, 0.0, 0.86, -0.72);
  hair.scale.set(1.2, 0.7, 0.9);
  box(1.7, 0.75, 0.14, woodDark, bed, 0, 1.0, -1.25);
  box(0.7, 0.14, 0.42, std('#f2eee2', 0.95), bed, -0.2, 0.78, -0.95);
  // nightstand + lamp
  const stand = new THREE.Group();
  stand.position.set(BEDSIDE.x, 0, BEDSIDE.z);
  room.add(stand);
  box(0.62, 0.56, 0.52, wood, stand, 0, 0.28, 0);
  box(0.5, 0.06, 0.4, woodDark, stand, 0, 0.57, 0);
  cyl(0.09, 0.12, 0.08, std('#c8a050', 0.4, 0.5), stand, 0, 0.64, 0);
  cyl(0.025, 0.03, 0.34, std('#c8a050', 0.4, 0.5), stand, 0, 0.83, 0, 8);
  const lampShade = emis('#ffb35c', 0.2, '#d8b47a');
  const shade = mesh(new THREE.ConeGeometry(0.18, 0.22, 16, 1, true), lampShade, stand, 0, 1.02, 0);
  (shade.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  const lampBulb = emis('#ffe0a8', 0.4, '#fff0c8');
  mesh(new THREE.SphereGeometry(0.055, 12, 10), lampBulb, stand, 0, 0.94, 0);
  const roomLampLight = new THREE.PointLight('#ffb35c', 0, 7.5, 2);
  roomLampLight.position.set(0, 0.98, 0);
  stand.add(roomLampLight);

  // the desk under the window, a chair, papers
  const desk = new THREE.Group();
  desk.position.set(DESK.x, 0, DESK.z);
  room.add(desk);
  box(1.5, 0.07, 0.64, wood, desk, 0, 0.72, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.06, 0.72, 0.06, woodDark, desk, sx * 0.68, 0.36, sz * 0.25);
  box(0.5, 0.3, 0.05, std('#384050', 0.88), desk, -0.35, 0.9, -0.22);
  const paper = box(0.38, 0.02, 0.28, std('#f4efe2'), desk, 0.25, 0.77, 0.05);
  paper.rotation.y = 0.2;
  // the chair, turned out from the desk
  const chair = new THREE.Group();
  chair.position.set(2.45, 0, -1.2);
  chair.rotation.y = 2.3;
  room.add(chair);
  box(0.48, 0.06, 0.46, std('#3c5a78', 0.8), chair, 0, 0.46, 0);
  box(0.48, 0.5, 0.06, std('#3c5a78', 0.8), chair, 0, 0.72, -0.23);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.05, 0.46, 0.05, std('#2c2c34'), chair, sx * 0.19, 0.23, sz * 0.18);

  // the wall outlet, the phone and two cords: one whole, one bitten clean through
  const socket = new THREE.Group();
  socket.position.copy(OUTLET);
  room.add(socket);
  box(0.13, 0.17, 0.03, std('#e8e2d4'), socket, 0, 0, 0);
  box(0.05, 0.06, 0.01, std('#2a2a30'), socket, -0.028, 0.03, 0.018);
  box(0.05, 0.06, 0.01, std('#2a2a30'), socket, 0.028, 0.03, 0.018);
  box(0.025, 0.012, 0.01, std('#2a2a30'), socket, -0.028, 0.0, 0.018);
  box(0.025, 0.012, 0.01, std('#2a2a30'), socket, 0.028, 0.0, 0.018);
  // phone on the desk
  const phone = new THREE.Group();
  phone.position.set(1.0, 0.78, -2.0);
  phone.rotation.y = -0.3;
  room.add(phone);
  box(0.16, 0.015, 0.31, std('#1a1a20', 0.35, 0.4), phone, 0, 0, 0);
  plane(0.14, 0.26, emis('#9fd8ff', 0.3, '#0a0a12'), phone, 0, 0.009, 0, -Math.PI / 2, 0);
  // whole cord: from the socket along the floor to the phone
  const cordIntact = new THREE.Group();
  room.add(cordIntact);
  const white = std('#e8e4dc', 0.75);
  const curve = new THREE.CatmullRomCurve3([V(OUTLET.x, OUTLET.y - 0.02, OUTLET.z + 0.05), V(0.5, 0.2, -2.2), V(0.55, 0.03, -1.75), V(1.02, 0.035, -1.65), V(1.15, 0.26, -1.85), V(1.05, 0.79, -2.0)]);
  mesh(new THREE.TubeGeometry(curve, 40, 0.012, 6, false), white, cordIntact, 0, 0, 0);
  const plug = cyl(0.028, 0.028, 0.055, white, cordIntact, OUTLET.x, OUTLET.y, OUTLET.z + 0.04, 10);
  plug.rotation.x = Math.PI / 2;
  // bitten cord: the plug still in the wall, the cord ending in frayed copper, plus the bitten-off length on the floor
  const cordBitten = new THREE.Group();
  room.add(cordBitten);
  const short = new THREE.CatmullRomCurve3([V(OUTLET.x, OUTLET.y - 0.02, OUTLET.z + 0.05), V(0.52, 0.26, -2.33), V(0.55, 0.16, -2.3)]);
  mesh(new THREE.TubeGeometry(short, 16, 0.012, 6, false), white, cordBitten, 0, 0, 0);
  const plug2 = cyl(0.028, 0.028, 0.055, white, cordBitten, OUTLET.x, OUTLET.y, OUTLET.z + 0.04, 10);
  plug2.rotation.x = Math.PI / 2;
  const copper = std('#c87a3a', 0.5, 0.6);
  for (let i = 0; i < 4; i++) {
    const w = cyl(0.0035, 0.0035, 0.055 + i * 0.008, copper, cordBitten, 0.55 + (i - 1.5) * 0.008, 0.13, -2.3, 5);
    w.rotation.set(0.4 + i * 0.1, 0, (i - 1.5) * 0.35);
  }
  const cut = new THREE.Group();
  cut.position.set(0.82, 0.03, -2.15);
  cut.rotation.y = 0.7;
  room.add(cut);
  const cutCurve = new THREE.CatmullRomCurve3([V(0, 0.012, 0), V(0.13, 0.012, 0.05), V(0.25, 0.012, 0.02), V(0.32, 0.012, 0.12)]);
  mesh(new THREE.TubeGeometry(cutCurve, 16, 0.012, 6, false), white, cut, 0, 0, 0);
  for (let i = 0; i < 3; i++) cyl(0.0035, 0.0035, 0.04, copper, cut, 0.33, 0.015, 0.12 + (i - 1) * 0.008, 5);

  // window frame, panes, curtains
  const frameM = std('#e6e0d6', 0.7);
  box(1.72, 0.09, 0.12, frameM, room, 0.9, 2.55, -RD / 2);
  box(1.72, 0.09, 0.16, frameM, room, 0.9, 0.96, -RD / 2 + 0.02);
  for (const x of [0.09, 0.9, 1.71]) box(0.07, 1.62, 0.12, frameM, room, x, 1.76, -RD / 2);
  box(0.04, 1.55, 0.05, frameM, room, 0.9, 1.75, -RD / 2 + 0.04);
  box(1.5, 0.035, 0.05, frameM, room, 0.9, 1.75, -RD / 2 + 0.04);
  const glass = new THREE.MeshStandardMaterial({ color: '#9db8d8', transparent: true, opacity: 0.09, roughness: 0.08, metalness: 0.3 });
  plane(1.5, 1.5, glass, room, 0.9, 1.75, -RD / 2 + 0.02);
  // curtains
  const curtainM = std('#7a4a52', 0.95);
  for (const [x, w] of [[-0.05, 0.35], [1.85, 0.35]]) {
    const cur = box(w, 2.1, 0.08, curtainM, room, x, 1.9, -2.36);
    for (let i = 0; i < 3; i++) box(0.035, 2.05, 0.1, std('#633c44'), room, x - w / 2 + 0.06 + i * 0.1, 1.9, -2.35);
    cur.receiveShadow = true;
  }
  box(1.8, 0.05, 0.08, std('#4a3a3a'), room, 0.9, 2.9, -2.35);
  // a kid's poster (a rocket) and a string of small lights over the bed
  const poster = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#25324a';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#e8e4da';
    c.beginPath(); c.moveTo(128, 26); c.quadraticCurveTo(170, 110, 148, 200); c.lineTo(108, 200); c.quadraticCurveTo(86, 110, 128, 26); c.fill();
    c.fillStyle = '#d0493a'; c.beginPath(); c.moveTo(108, 160); c.lineTo(78, 214); c.lineTo(112, 204); c.fill();
    c.beginPath(); c.moveTo(148, 160); c.lineTo(178, 214); c.lineTo(144, 204); c.fill();
    c.fillStyle = '#55b8e8'; c.beginPath(); c.arc(128, 96, 22, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffcf5a'; c.font = '900 34px Inter'; c.textAlign = 'center'; c.fillText('ORBIT', 128, 238);
  });
  plane(0.72, 0.72, new THREE.MeshStandardMaterial({ map: poster, roughness: 0.9 }), room, -2.35, 1.95, -2.36, 0, Math.PI);
  for (let i = 0; i < 7; i++) mesh(new THREE.SphereGeometry(0.02, 6, 5), emis(i % 2 ? '#ffd28a' : '#9fe6ff', 0.7, '#4a3a2a'), room, -2.7 + i * 0.2, 2.72, -2.34, false);

  // the street outside: sidewalk, road, lamps, cars, houses, the neighbour's garage and the plant
  const street = new THREE.Group();
  root.add(street);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), std('#2e3a34', 1));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.02, -30);
  ground.receiveShadow = true;
  street.add(ground);
  box(90, 0.06, 5.6, asphalt, street, 0, 0.015, -9.4);
  box(90, 0.02, 0.16, std('#c8c4b8'), street, 0, 0.05, -8.0);
  box(90, 0.02, 0.16, std('#c8c4b8'), street, 0, 0.05, -10.8);
  for (let i = -16; i < 16; i++) box(1.8, 0.02, 0.12, std('#c8b868'), street, i * 3.1, 0.05, -9.4);
  box(90, 0.05, 2.2, std('#6e6a62'), street, 0, 0.02, -12.4); // near sidewalk
  box(90, 0.05, 2.2, std('#6e6a62'), street, 0, 0.02, -6.5); // far sidewalk
  // four street lamps
  const streetLamps: { light: THREE.PointLight; glass: THREE.MeshStandardMaterial }[] = [];
  for (const x of [-13, -1.5, 10, 21]) streetLamps.push(streetLamp(street, x, -12.1));
  // parked cars (hazards flash on the blackout beat)
  const hazards: THREE.MeshStandardMaterial[] = [];
  const cars = [
    [-13.5, -7.6, '#6a3a4a'],
    [-3.2, -7.4, '#3a4a6a'],
    [7.6, -7.6, '#5a5a62'],
    [17.5, -7.4, '#6a5a3a'],
  ] as [number, number, string][];
  for (const [x, z, col] of cars) hazards.push(car(street, x, z, col, Math.PI).hazard);
  // the row of houses across the street
  houseFront(street, -19, -23, 7, 5.2, 6, '#8a7a86', '#5a4a52', 0.35);
  houseFront(street, -10, -23, 6, 4.6, 5.5, '#6a7a86', '#4a3a42', 0.25);
  houseFront(street, 3, -23, 6.5, 5.0, 6, '#8a6a5a', '#4e3a32', 0.4);
  houseFront(street, 17.5, -23, 6.5, 4.8, 5.5, '#7a8a6a', '#3e4a3a', 0.3);
  // the neighbour's garage at x 10, its door wide, with a motor box and a lamp
  const garage = new THREE.Group();
  garage.position.set(10.2, 0, -18.4);
  street.add(garage);
  box(5.2, 3.0, 4.4, paint('plaster', { base: '#7f8790', seed: 12, grime: 0.2 }), garage, 0, 1.5, 0);
  box(5.5, 0.3, 4.8, std('#4a4e58'), garage, 0, 3.1, 0);
  box(3.4, 2.45, 0.18, std('#24242c'), garage, 0, 1.225, 2.24);
  const garageDoor = new THREE.Group();
  garageDoor.position.set(0, 0, 2.33);
  garage.add(garageDoor);
  for (let i = 0; i < 5; i++) box(3.2, 0.46, 0.06, i % 2 ? std('#b8b4ac', 0.7) : std('#a8a49c', 0.7), garageDoor, 0, 0.28 + i * 0.49, 0);
  const garageLamp = emis('#ffb35c', 0, '#4a3a28');
  mesh(new THREE.SphereGeometry(0.1, 10, 8), garageLamp, garage, 0, 2.95, 2.35);
  const garageLight = new THREE.PointLight('#ffb35c', 0, 11, 2);
  garageLight.position.set(0, 2.75, 3.1);
  garage.add(garageLight);
  box(0.4, 0.35, 0.15, std('#3a3a42'), garage, 2.4, 2.1, 2.3); // the motor box
  cyl(0.02, 0.02, 0.7, std('#c8c4bc'), garage, 2.4, 2.5, 2.3, 6);
  // the power plant at the end of the view
  const plant = powerPlant(street, 0, -74);
  const plantWindows: THREE.MeshStandardMaterial[] = [];
  plant.g.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
    if (m && m.emissiveIntensity > 0) {
      m.userData.baseI = m.emissiveIntensity;
      plantWindows.push(m);
    }
  });

  // ================================================================ THE BEACH
  const beach = new THREE.Group();
  beach.position.copy(BEACH);
  root.add(beach);
  const sand = grainMat('#d8b98a', ['#e6cca0', '#c8a878', '#b89a70'], 1200, 1.2);
  const sandPlane = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), sand);
  sandPlane.rotation.x = -Math.PI / 2;
  sandPlane.position.set(0, 0, 6);
  sandPlane.receiveShadow = true;
  beach.add(sandPlane);
  // the sea: a painted strip of moving water, with a foam lip at the sand
  const waterTex = canvasTexture(512, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#3a6a8a');
    g.addColorStop(0.45, '#2e5a7a');
    g.addColorStop(1, '#1e3e5a');
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) {
      c.strokeStyle = `rgba(200,230,245,${0.06 + R() * 0.16})`;
      c.lineWidth = 1 + R() * 2.5;
      const y = R() * 512;
      c.beginPath();
      for (let x = 0; x <= 512; x += 32) c.lineTo(x, y + Math.sin(x * 0.03 + i) * 3);
      c.stroke();
    }
  });
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
  waterTex.repeat.set(3, 2);
  const oceanMat = new THREE.MeshStandardMaterial({ map: waterTex, color: '#5a8aa8', roughness: 0.32, metalness: 0.2, emissive: '#1a3a50', emissiveIntensity: 0.4 });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(140, 90), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, -0.06, -32);
  beach.add(ocean);
  for (let i = 0; i < 3; i++) {
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(120, 1.6 - i * 0.3), new THREE.MeshStandardMaterial({ color: '#e8f4f8', transparent: true, opacity: 0.55 - i * 0.12, roughness: 1 }));
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(0, 0.03, -9.5 - i * 2.2);
    beach.add(foam);
  }
  // rocks and a sea stack
  for (const [x, z, s] of [[-12, -7, 1], [-8, -8.5, 0.6], [14, -8, 0.8], [18, -9, 1.2], [-20, -9, 0.7]] as [number, number, number][]) {
    const rock = mesh(new THREE.DodecahedronGeometry(s, 0), std('#5a5652', 0.9), beach, x, s * 0.35, z);
    rock.rotation.set(R(), R(), R());
  }
  cyl(2.2, 3.2, 9, std('#5a5650', 0.9), beach, 8, 4.5, -22, 9);
  // the eggs: a line of soft glowing eggs at the waterline, half in the sand
  const eggMat = new THREE.MeshStandardMaterial({ color: '#c8f0e0', emissive: '#5ad8c0', emissiveIntensity: 1.1, roughness: 0.5, metalness: 0.05 });
  for (let i = 0; i < 14; i++) {
    const x = -6.6 + i * 1.05 + (R() - 0.5) * 0.5;
    const z = -6.8 + Math.sin(i * 1.7) * 0.8 + (R() - 0.5) * 0.5;
    const e = mesh(new THREE.SphereGeometry(0.34 + R() * 0.1, 18, 14), eggMat, beach, x, 0.22, z);
    e.scale.set(0.85, 1.25, 0.85);
    e.rotation.set((R() - 0.5) * 0.4, R() * 2, (R() - 0.5) * 0.4);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('#6fe8d0'), color: '#6fe8d0', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.4 }));
    halo.position.set(x, 0.3, z);
    halo.scale.set(1.9, 1.9, 1);
    halo.layers.set(1);
    beach.add(halo);
  }
  // a few distant beach umbrellas / posts for depth
  for (const [x, z] of [[-26, 4], [25, 2], [-34, 1]]) {
    cyl(0.05, 0.06, 2.2, std('#4a3a32'), beach, x, 1.1, z, 8);
    mesh(new THREE.ConeGeometry(0.9, 0.5, 8), std('#c85a4a', 0.9), beach, x, 2.1, z);
  }

  // ================================================================ THE CLASSROOM
  const school = new THREE.Group();
  school.position.copy(SCHOOL);
  root.add(school);
  const CW = 9, CD = 7.5, CH = 3.2;
  box(CW, 0.1, CD, paint('tiles', { base: '#8a8a82', seed: 14, grime: 0.05 }), school, 0, -0.05, 0);
  box(0.12, CH, CD, paint('plaster', { base: '#c8d0c0', seed: 15, grime: 0.1 }), school, -CW / 2, CH / 2, 0);
  box(0.12, CH, CD, paint('plaster', { base: '#c8d0c0', seed: 16, grime: 0.1 }), school, CW / 2, CH / 2, 0);
  box(CW, CH, 0.12, paint('plaster', { base: '#c8d0c0', seed: 17, grime: 0.1 }), school, 0, CH / 2, CD / 2);
  box(CW, CH, 0.12, paint('plaster', { base: '#c8d0c0', seed: 18, grime: 0.1 }), school, 0, CH / 2, -CD / 2);
  box(CW, 0.1, CD, std('#e0dcd0'), school, 0, CH, 0);
  // the chalkboard and its sums
  const board = new THREE.MeshStandardMaterial({ color: '#244a3a', roughness: 0.95 });
  box(4.6, 2.0, 0.08, board, school, -0.8, 1.75, -CD / 2 + 0.08);
  const chalk = canvasTexture(1024, 448, (c) => {
    c.clearRect(0, 0, 1024, 448);
    c.fillStyle = 'rgba(244,244,232,0.92)';
    c.font = '700 88px Inter';
    c.fillText('2x + 3 = 11', 90, 140);
    c.font = '700 58px Inter';
    c.fillStyle = 'rgba(244,244,232,0.7)';
    c.fillText('solve for x', 110, 220);
    c.font = '700 46px Inter';
    c.fillText('QUIZ FRIDAY', 620, 90);
    c.strokeStyle = 'rgba(244,244,232,0.5)';
    c.lineWidth = 4;
    c.strokeRect(610, 120, 300, 120);
    c.font = '700 40px Inter';
    c.fillText('x = ?', 700, 195);
  });
  plane(3.9, 1.7, new THREE.MeshBasicMaterial({ map: chalk, transparent: true }), school, -0.8, 1.75, -CD / 2 + 0.13);
  box(4.8, 0.08, 0.3, woodDark, school, -0.8, 0.68, -CD / 2 + 0.2);
  // desks in two rows, with the kid's desk up front
  const deskAt = (x: number, z: number) => {
    const d = new THREE.Group();
    d.position.set(x, 0, z);
    school.add(d);
    box(1.15, 0.06, 0.62, paint('wood', { base: '#b08a5a', seed: 20, grime: 0 }), d, 0, 0.72, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.05, 0.72, 0.05, std('#4a4a52'), d, sx * 0.48, 0.36, sz * 0.22);
    box(0.42, 0.05, 0.4, std('#3c5a78'), d, 0, 0.45, 0.52);
    box(0.42, 0.42, 0.05, std('#3c5a78'), d, 0, 0.66, 0.7);
    return d;
  };
  for (const [x, z] of [[-2.6, -1.2], [0.2, -1.2], [3.0, -1.2], [-2.6, 1.4], [3.0, 1.4]]) deskAt(x, z);
  deskAt(1.1, 1.4);
  // the kid's open backpack, plopped on the desk: zipper open, straps hanging
  const pack = new THREE.Group();
  pack.position.set(SCHOOL.x + 1.45, 0.76, SCHOOL.z + 1.3);
  pack.rotation.y = -0.12;
  root.add(pack);
  const packM = std('#2e4a6a', 0.9);
  const packBody = mesh(new THREE.SphereGeometry(0.3, 18, 14), packM, pack, 0, 0.25, 0);
  packBody.scale.set(0.9, 1.0, 0.62);
  box(0.5, 0.12, 0.3, std('#3a5a7a'), pack, 0, 0.47, -0.03);
  const opening = mesh(new THREE.SphereGeometry(0.2, 14, 12), std('#141820'), pack, 0, 0.29, 0.04);
  opening.scale.set(1.0, 0.7, 0.8);
  for (const sx of [-1, 1]) {
    const strap = box(0.08, 0.4, 0.04, std('#253a52'), pack, sx * 0.2, 0.1, 0.18);
    strap.rotation.x = 0.3;
  }
  box(0.08, 0.03, 0.25, std('#d0a044'), pack, 0, 0.52, 0.06); // zipper pull
  // fluorescent panels
  const schoolPanel = emis('#e8f4ff', 0.7, '#f0f4f8');
  for (const x of [-2.4, 1.8]) box(2.4, 0.06, 0.4, schoolPanel, school, x, CH - 0.08, -0.5);
  const schoolLight = new THREE.PointLight('#e8f0ff', 0, 11, 2);
  schoolLight.position.set(0, 2.9, 0);
  school.add(schoolLight);
  // wall clock
  cyl(0.32, 0.32, 0.05, std('#f0ece0'), school, 2.6, 2.4, -CD / 2 + 0.1, 20).rotation.x = Math.PI / 2;
  box(0.02, 0.2, 0.02, std('#24242a'), school, 2.6, 2.4, -CD / 2 + 0.15);

  // ================================================================ THE LUNCHROOM
  const caf = new THREE.Group();
  caf.position.copy(CAFETERIA);
  root.add(caf);
  const checker = canvasTexture(256, 256, (c) => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      c.fillStyle = (x + y) % 2 ? '#d8d2c4' : '#8898a0';
      c.fillRect(x * 32, y * 32, 32, 32);
    }
  });
  checker.wrapS = checker.wrapT = THREE.RepeatWrapping;
  checker.repeat.set(4, 4);
  box(10, 0.1, 8, new THREE.MeshStandardMaterial({ map: checker, roughness: 0.9 }), caf, 0, -0.05, 0);
  box(0.12, 3.2, 8, paint('plaster', { base: '#d8d0c0', seed: 21, grime: 0.08 }), caf, -5, 1.6, 0);
  box(0.12, 3.2, 8, paint('plaster', { base: '#d8d0c0', seed: 22, grime: 0.08 }), caf, 5, 1.6, 0);
  box(10, 3.2, 0.12, paint('plaster', { base: '#d8d0c0', seed: 23, grime: 0.08 }), caf, 0, 1.6, -4);
  box(10, 3.2, 0.12, paint('plaster', { base: '#d8d0c0', seed: 24, grime: 0.08 }), caf, 0, 1.6, 4);
  box(10, 0.1, 8, std('#e8e2d4'), caf, 0, 3.2, 0);
  // windows on the far wall
  for (let i = 0; i < 4; i++) {
    box(1.4, 1.4, 0.06, std('#d8e8f4'), caf, -3.6 + i * 2.4, 1.9, -3.9);
    box(1.5, 0.08, 0.08, std('#e8e2d4'), caf, -3.6 + i * 2.4, 2.64, -3.88);
    box(0.08, 1.5, 0.08, std('#e8e2d4'), caf, -3.6 + i * 2.4, 1.9, -3.88);
  }
  // long lunch table and benches
  const tableM = paint('wood', { base: '#b8905e', seed: 25, grime: 0 });
  box(6.2, 0.09, 1.1, tableM, caf, 0, 0.86, 0.2);
  for (const sx of [-2.8, 0, 2.8]) box(0.12, 0.86, 0.9, std('#4a4a52'), caf, sx, 0.43, 0.2);
  for (const sz of [-0.75, 1.15]) box(6.2, 0.07, 0.36, tableM, caf, 0, 0.5, sz);
  for (const sz of [-0.75, 1.15]) for (const sx of [-2.6, 0, 2.6]) box(0.08, 0.5, 0.3, std('#4a4a52'), caf, sx, 0.25, sz);
  // trays and milk
  for (const [x, z, col] of [[-1.2, 0.2, '#c04a3a'], [0.1, 0.2, '#3a6a8a'], [1.4, 0.2, '#c04a3a']] as [number, number, string][]) {
    box(0.55, 0.045, 0.4, std(col, 0.6), caf, x, 0.93, z);
    box(0.08, 0.12, 0.08, std('#f0ece2'), caf, x + 0.18, 1.0, z);
  }

  // ================================================================ FROZEN OHIO
  const frozen = new THREE.Group();
  frozen.position.copy(FROZEN);
  root.add(frozen);
  const snowGround = new THREE.Mesh(new THREE.PlaneGeometry(80, 70), snowMat);
  snowGround.rotation.x = -Math.PI / 2;
  snowGround.position.set(0, 0.01, -4);
  snowGround.receiveShadow = true;
  frozen.add(snowGround);
  box(80, 0.08, 6, iceMat, frozen, 0, 0.03, 0);
  for (let i = 0; i < 16; i++) box(2, 0.015, 0.08, std('#e8f0f8', 0.4), frozen, -18 + i * 2.4, 0.08, 0);
  // houses, each wearing a cap of ice and icicles
  for (const [x, z, w, col] of [[-15, -16, 7, '#7a8a9a'], [-4, -16, 6, '#8a7a86'], [9, -16, 7, '#6a7a8a'], [21, -16, 6, '#7a7a8a']] as [number, number, number, string][]) {
    const h = houseFront(frozen, x, z, w, 5, 6, col, '#4a4e5a', 0.15);
    for (let i = 0; i < 5; i++) {
      const ic = mesh(new THREE.ConeGeometry(0.08, 0.5 + R() * 0.7, 5), std('#cfe8f4', 0.25, 0.1), h, -w / 2 + 0.4 + i * (w / 5), 5.0, 3.05);
      ic.rotation.x = Math.PI;
    }
    box(w + 0.6, 0.12, 6.4, std('#e8f4ff', 0.8), h, 0, 5.55, 0);
  }
  // the frozen car
  const frozenCar = car(frozen, 4, -3.8, '#4a5a6a', 0);
  for (const m of [frozenCar.hazard]) m.emissiveIntensity = 0;
  mesh(new THREE.SphereGeometry(0.8, 16, 12), new THREE.MeshStandardMaterial({ color: '#d8ecf8', transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.2 }), frozen, 4, 0.85, -3.8).scale.set(1.2, 0.7, 2.0);
  // icy street sign and hydrant
  cyl(0.06, 0.07, 2.6, std('#4a5a68'), frozen, -9, 1.3, -4.5, 8);
  box(0.8, 0.45, 0.05, std('#3a5a78'), frozen, -9, 2.5, -4.5);
  // frost crystals catching the light
  for (let i = 0; i < 46; i++) mesh(new THREE.OctahedronGeometry(0.035 + R() * 0.03, 0), emis('#bce8ff', 0.9, '#dff4ff'), frozen, (R() - 0.5) * 26, 0.12 + R() * 0.3, (R() - 0.5) * 16, false);

  // ================================================================ THE KITCHEN
  const kitchen = new THREE.Group();
  kitchen.position.copy(KITCHEN);
  root.add(kitchen);
  box(4.6, 0.1, 4.2, paint('tiles', { base: '#b8a890', seed: 30, grime: 0.1 }), kitchen, 0, -0.05, 0);
  box(0.12, 3.0, 4.2, paint('plaster', { base: '#c8b8a8', seed: 31, grime: 0.1 }), kitchen, -2.3, 1.5, 0);
  box(0.12, 3.0, 4.2, paint('plaster', { base: '#c8b8a8', seed: 32, grime: 0.1 }), kitchen, 2.3, 1.5, 0);
  box(4.6, 3.0, 0.12, paint('plaster', { base: '#c8b8a8', seed: 33, grime: 0.1 }), kitchen, 0, 1.5, -2.1);
  box(4.6, 3.0, 0.12, paint('plaster', { base: '#c8b8a8', seed: 34, grime: 0.1 }), kitchen, 0, 1.5, 2.1);
  box(4.6, 0.1, 4.2, std('#e0d8c8'), kitchen, 0, 3.0, 0);
  // counters and cabinets
  box(4.2, 0.9, 0.7, std('#b8a88a', 0.8), kitchen, 0, 0.45, -1.6);
  box(4.2, 0.06, 0.75, std('#3a3a40', 0.4, 0.1), kitchen, 0, 0.92, -1.6);
  for (let i = 0; i < 5; i++) box(0.68, 0.62, 0.06, std('#8a7a62', 0.8), kitchen, -1.6 + i * 0.8, 1.35, -2.0);
  // the fridge, its door open, dead and dark
  const fridge = new THREE.Group();
  fridge.position.set(1.65, 0, -1.62);
  kitchen.add(fridge);
  box(1.05, 2.0, 0.8, std('#d8d8d4', 0.45, 0.2), fridge, 0, 1.0, 0);
  box(0.9, 1.2, 0.1, std('#1a1a1e', 0.8), fridge, -0.06, 1.15, 0.36);
  const fridgePanel = emis('#dff4ff', 0, '#20242a');
  plane(0.82, 1.1, fridgePanel, fridge, -0.06, 1.15, 0.43);
  // bare shelves and a little food, so the open dead fridge reads as a fridge
  for (const y of [0.72, 1.12, 1.52]) box(0.84, 0.03, 0.34, std('#b8c4cc', 0.5, 0.1), fridge, -0.06, y, 0.3);
  box(0.16, 0.24, 0.16, std('#e8e2d0', 0.8), fridge, -0.32, 0.88, 0.32);
  box(0.2, 0.12, 0.14, std('#c85a4a', 0.7), fridge, 0.18, 0.79, 0.3);
  cyl(0.09, 0.09, 0.22, std('#d8e8f0', 0.35, 0.1), fridge, 0.24, 1.23, 0.31, 12);
  box(0.13, 0.18, 0.13, std('#7ab85a', 0.7), fridge, -0.28, 1.3, 0.3);
  const fridgeLight = new THREE.PointLight('#dff4ff', 0, 3, 2);
  fridgeLight.position.set(0, 1.3, 0.5);
  fridge.add(fridgeLight);
  box(0.06, 0.7, 0.06, std('#c8c4bc'), fridge, 0.48, 1.0, 0.42);
  // a cold window over the sink: the only light left in the kitchen once the power is out
  const kitchenWindow = emis('#a8c4ff', 1.1, '#2a3340');
  plane(1.2, 1.0, kitchenWindow, kitchen, -0.7, 1.55, -2.03);
  box(1.3, 0.06, 0.08, std('#e0d8c8'), kitchen, -0.7, 2.08, -2.02);
  box(1.3, 0.06, 0.08, std('#e0d8c8'), kitchen, -0.7, 1.02, -2.02);
  const kitchenWindowLight = new THREE.PointLight('#a8c4ff', 2.2, 5, 2);
  kitchenWindowLight.position.set(-0.7, 1.5, -1.55);
  kitchen.add(kitchenWindowLight);
  // sink, kettle
  box(0.65, 0.06, 0.45, std('#9aa0a8', 0.3, 0.6), kitchen, -1.1, 0.95, -1.55);
  cyl(0.16, 0.18, 0.28, std('#c84a3a', 0.5, 0.2), kitchen, -0.1, 1.1, -1.55, 12);
  // ceiling light
  const kitchenBulb = emis('#ffd8a0', 0.2, '#fff0d8');
  mesh(new THREE.SphereGeometry(0.16, 12, 10), kitchenBulb, kitchen, 0, 2.55, 0.2);
  const kitchenLight = new THREE.PointLight('#ffd0a0', 0, 6.5, 2);
  kitchenLight.position.set(0, 2.5, 0.2);
  kitchen.add(kitchenLight);

  // ================================================================ particles + extra sparks
  const snow = new Snow(1700, 5);
  snow.points.visible = false;
  scene.add(snow.points);
  const motes = new Motes(260, 6, V(-3, 0.2, -3), V(3, 2.8, 3));
  motes.points.visible = false;
  scene.add(motes.points);
  const sparks: Spark[] = [];
  for (let i = 0; i < 16; i++) {
    const s = new Spark();
    s.mesh.visible = false;
    scene.add(s.mesh);
    sparks.push(s);
  }

  const windowGlow = glass;

  return {
    roomLampLight, roomLampShade: lampShade, roomLampBulb: lampBulb,
    kitchenLight, kitchenBulb, schoolLight, schoolPanel,
    streetLamps, plantGlow: plant.glow.material as THREE.SpriteMaterial, plantLight: plant.light, plantWindows,
    fridgeLight, fridgePanel, hazards, garageDoor, garageLamp, garageLight, kitchenWindow, kitchenWindowLight,
    oceanMat, snow, motes, sparks,
    cordIntact, cordBitten, windowGlow,
  };
}
