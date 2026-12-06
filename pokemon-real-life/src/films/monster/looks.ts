// The film's light: one Look per place and time of night, plus the image-based light. The bedroom and the
// street outside it share one moon and one sky; the beach gets a low sunset; the classroom and lunchroom a pale
// daylight; Ohio a white overcast; the blackout a royal-blue dark with only the plant's glow left.
import * as THREE from 'three';
import { Grade } from '../../engine/core';
import { BEACH, BED, SCHOOL, CAFETERIA, FROZEN, KITCHEN, Practicals } from './world';

export type EnvKind = 'day' | 'night' | 'warm' | 'dusk' | 'frozen';

/** Towards the day's sun: high, front right. */
export const SUN_DIR = new THREE.Vector3(0.42, 0.8, 0.43).normalize();
/** Towards the beach's setting sun: low, straight out over the water (the eggs are backlit). */
export const DUSK_DIR = new THREE.Vector3(0.18, 0.16, -0.97).normalize();
/** Towards the moon: behind the houses and high, so the front walls sit in blue shade. */
export const MOON_DIR = new THREE.Vector3(0.32, 0.55, -0.77).normalize();
/** A cold overcast key for Ohio. */
export const ICE_DIR = new THREE.Vector3(0.5, 0.62, 0.3).normalize();

export interface SkyLook {
  top: string; horizon: string; bottom: string;
  clouds: number; cloudCol: string; stars: number; moon: number; bands: number;
}
export interface Look {
  hemiSky: string; hemiGround: string; hemi: number;
  envKind: EnvKind; env: number;
  key: number; keyColor: string; keyDir: THREE.Vector3;
  fog: string; fogDensity: number; clear: string;
  tint: [number, number, number];
  ink: number; bloom: number; bloomThreshold: number;
  grade: Partial<Grade>;
  shadow: [number, number, number];
  sky: SkyLook;
  practical: Practicals;
  snow: number; // 0..1: how much snow (the Ohio street)
  motes: number; // 0..1: dust in a lamp-lit room
}

const NIGHT_SKY: SkyLook = { top: '#0e1a52', horizon: '#30489e', bottom: '#2a3e86', clouds: 0.26, cloudCol: '#2c3e8c', stars: 1, moon: 1, bands: 0.35 };
const DAY_SKY: SkyLook = { top: '#2f86d0', horizon: '#b8dcec', bottom: '#b8dcec', clouds: 0.4, cloudCol: '#ffffff', stars: 0, moon: 0, bands: 0 };
const none: Practicals = { room: 0, kitchen: 0, school: 0, street: 0, plant: 0, hazard: 0, fridge: 0 };

/** Crisp school daylight: a high warm sun, pale blue fill and a soft haze. */
export const DAY_CLASS: Look = {
  hemiSky: '#dce8f0', hemiGround: '#6a5a48', hemi: 1.05, envKind: 'day', env: 0.85,
  key: 2.3, keyColor: '#fff3e0', keyDir: SUN_DIR,
  fog: '#c8d8e0', fogDensity: 0.004, clear: '#c8d8e0', tint: [1, 1, 1],
  ink: 0.5, bloom: 0.14, bloomThreshold: 1.2,
  grade: { exposure: 0.98, lift: 0.06, gain: 1.0, sat: 1.04, contrast: 1.0 },
  shadow: [SCHOOL.x, SCHOOL.z, 12],
  sky: DAY_SKY,
  practical: { ...none, school: 0.55 },
  snow: 0, motes: 0.25,
};
export const DAY_CAFE: Look = {
  ...DAY_CLASS,
  hemiSky: '#f0e4d0', hemiGround: '#7a6a50', hemi: 1.0,
  key: 2.0, keyColor: '#fff0d0',
  fog: '#d8d0c0', clear: '#d8d0c0', tint: [1.03, 0.99, 0.94],
  grade: { exposure: 0.97, lift: 0.065, gain: 1.0, sat: 1.05 },
  shadow: [CAFETERIA.x, CAFETERIA.z, 10],
  practical: { ...none, school: 0.35 },
};
/** Coastal dusk: a low peach sun over the water, cool violet fill, the eggs' own glow. */
export const BEACH_DUSK: Look = {
  hemiSky: '#c88a80', hemiGround: '#3a3048', hemi: 0.7, envKind: 'dusk', env: 0.7,
  key: 1.2, keyColor: '#ffb070', keyDir: DUSK_DIR,
  fog: '#c07878', fogDensity: 0.0045, clear: '#d09486', tint: [1.02, 0.93, 0.95],
  ink: 0.55, bloom: 0.32, bloomThreshold: 1.02,
  grade: { exposure: 0.94, lift: 0.07, gain: 0.98, sat: 1.12, warm: 0.02, contrast: 1.0 },
  shadow: [BEACH.x, BEACH.z, 20],
  sky: { top: '#283c6a', horizon: '#e88a5a', bottom: '#6a4a5a', clouds: 0.4, cloudCol: '#f0a080', stars: 0.05, moon: 0, bands: 0 },
  practical: none,
  snow: 0, motes: 0,
};
/** Ohio, frozen: white overcast, icy blue shadows, snow in the air. */
export const FROZEN_STREET: Look = {
  hemiSky: '#d8e8f8', hemiGround: '#8a98a8', hemi: 0.98, envKind: 'frozen', env: 0.9,
  key: 1.3, keyColor: '#dff0ff', keyDir: ICE_DIR,
  fog: '#c8dce8', fogDensity: 0.0055, clear: '#c8dce8', tint: [0.94, 0.98, 1.08],
  ink: 0.45, bloom: 0.24, bloomThreshold: 1.14,
  grade: { exposure: 0.96, lift: 0.1, gain: 0.97, sat: 0.88, contrast: 1.02, liftTint: [0.9, 0.96, 1.1] },
  shadow: [FROZEN.x, FROZEN.z, 18],
  sky: { top: '#8aa8c4', horizon: '#dce8f0', bottom: '#c8dce8', clouds: 0.72, cloudCol: '#ffffff', stars: 0, moon: 0, bands: 0 },
  practical: { ...none, street: 0.35 },
  snow: 1, motes: 0.2,
};

const BEDROOM_BASE: Look = {
  hemiSky: '#66463a', hemiGround: '#1c1218', hemi: 0.44, envKind: 'warm', env: 0.52,
  key: 1.0, keyColor: '#a9b8ff', keyDir: MOON_DIR,
  fog: '#33202a', fogDensity: 0.010, clear: '#33202a', tint: [1.05, 0.95, 0.86],
  ink: 0.86, bloom: 0.4, bloomThreshold: 1.0,
  grade: { exposure: 1.0, lift: 0.11, gain: 0.92, sat: 1.04, contrast: 0.98, liftTint: [1.02, 0.84, 1.04] },
  shadow: [BED.x, BED.z, 8],
  sky: NIGHT_SKY,
  practical: { ...none, room: 1, street: 0.85, plant: 0.75 },
  snow: 0, motes: 0.45,
};
/** The warm lamp-lit bedroom of the hook, the plan and the lettuce. */
export const BEDROOM_WARM: Look = BEDROOM_BASE;
/** After midnight: the lamp almost out, the street still lit. */
export const BEDROOM_DARK: Look = {
  ...BEDROOM_BASE,
  hemi: 0.22, env: 0.3,
  key: 0.55,
  grade: { ...BEDROOM_BASE.grade, exposure: 0.92, lift: 0.12, sat: 0.98 },
  practical: { ...BEDROOM_BASE.practical, room: 0.32, street: 0.55, plant: 0.85 },
  motes: 0.35,
};
/** The creature charged: its own light, the lamp struggling. */
export const BEDROOM_GLOW: Look = {
  ...BEDROOM_BASE,
  hemiSky: '#5a4038', hemi: 0.3, env: 0.4,
  grade: { ...BEDROOM_BASE.grade, exposure: 1.02, lift: 0.105, sat: 1.12, warm: 0.01 },
  practical: { ...BEDROOM_BASE.practical, room: 0.55, street: 0.15, plant: 0.9, hazard: 0 },
  motes: 0.5,
};
/** The street, first from the window and then from the road: a royal-blue night with warm pools. */
export const STREET_NIGHT: Look = {
  hemiSky: '#5468c8', hemiGround: '#332c4c', hemi: 0.85, envKind: 'night', env: 0.85,
  key: 1.25, keyColor: '#a9b8ff', keyDir: MOON_DIR,
  fog: '#2e3e8a', fogDensity: 0.008, clear: '#2e3e8a', tint: [0.82, 0.86, 1.04],
  ink: 0.85, bloom: 0.42, bloomThreshold: 0.95,
  grade: { exposure: 1.05, lift: 0.105, gain: 0.92, sat: 1.18, contrast: 0.99, liftTint: [0.86, 0.86, 1.14] },
  shadow: [0, -12, 18],
  sky: NIGHT_SKY,
  practical: { ...none, street: 1, plant: 0.8 },
  snow: 0, motes: 0,
};
/** Every light out at once: no lamps, only the plant's orange pulse and the cars' hazards. */
export const STREET_BLACKOUT: Look = {
  ...STREET_NIGHT,
  hemiSky: '#25306a', hemiGround: '#171426', hemi: 0.55,
  key: 0.5, keyColor: '#8098e8',
  fog: '#18225a', fogDensity: 0.012, clear: '#18225a', tint: [0.62, 0.66, 0.9],
  grade: { exposure: 0.98, lift: 0.12, gain: 0.88, sat: 1.15, contrast: 1.02, liftTint: [0.82, 0.86, 1.18] },
  practical: { ...none, street: 0, plant: 1, hazard: 1 },
};
/** The kitchen as the power dies: one cold spill from the window, the fridge's light gone. */
export const KITCHEN_DARK: Look = {
  hemiSky: '#3a4a7a', hemiGround: '#1a141e', hemi: 0.5, envKind: 'night', env: 0.45,
  key: 0.5, keyColor: '#9fb4ff', keyDir: MOON_DIR,
  fog: '#221a2a', fogDensity: 0.014, clear: '#221a2a', tint: [0.82, 0.86, 1.06],
  ink: 0.88, bloom: 0.35, bloomThreshold: 1.02,
  grade: { exposure: 1.02, lift: 0.115, gain: 0.9, sat: 1.02, contrast: 0.99, liftTint: [0.88, 0.86, 1.12] },
  shadow: [KITCHEN.x, KITCHEN.z, 7],
  sky: NIGHT_SKY,
  practical: { ...none, kitchen: 0.1, street: 0.1, plant: 0.8 },
  snow: 0, motes: 0.3,
};
/** The last shot: the room dark, the creature lit, the plant burning on the horizon. */
export const END_WINDOW: Look = {
  ...BEDROOM_GLOW,
  hemi: 0.2, env: 0.28, key: 0.35,
  grade: { ...BEDROOM_GLOW.grade, exposure: 1.0, lift: 0.12, contrast: 1.02 },
  practical: { ...none, room: 0.06, street: 0, plant: 1.05 },
  motes: 0.25,
};

/** The film-wide grade trim, multiplied onto every shot's grade in frame(). Set from full-size measurements. */
export const TRIM: Partial<Grade> = { exposure: 1, gamma: 1, lift: 1, contrast: 1, sat: 1 };

/** The image-based light: a gradient sky with glows, blurred into an environment map. */
export function skyLight(renderer: THREE.WebGLRenderer): Record<EnvKind, THREE.Texture> {
  const env = (top: string, horizon: string, ground: string, glows: [THREE.Vector3, string, number, number][]) => {
    const s = new THREE.Scene();
    const dome = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color(top) }, uHor: { value: new THREE.Color(horizon) }, uGround: { value: new THREE.Color(ground) } },
      vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uTop, uHor, uGround; varying vec3 vDir;
        void main(){ float y = normalize(vDir).y;
          vec3 c = y > 0.0 ? mix(uHor, uTop, pow(y, 0.55)) : mix(uHor, uGround, smoothstep(0.0, 0.12, -y));
          gl_FragColor = vec4(c, 1.0); }`,
    });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), dome));
    for (const [dir, color, size, i] of glows) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(i) }));
      m.position.copy(dir).setLength(40);
      s.add(m);
    }
    const pm = new THREE.PMREMGenerator(renderer);
    const tex = pm.fromScene(s, 0.02).texture;
    pm.dispose();
    return tex;
  };
  return {
    day: env('#4a9ad8', '#e2f0f8', '#6a7458', [[SUN_DIR, '#fff2d8', 4, 3.0]]),
    night: env('#101a44', '#2e3c78', '#141422', [[MOON_DIR, '#dfe6ff', 2.4, 3.0], [new THREE.Vector3(0, 0.05, -1), '#ffb060', 2.0, 0.8]]),
    warm: env('#3a2418', '#7a4a28', '#20140e', [[new THREE.Vector3(0, 0.6, 0), '#ffb066', 6, 3.0], [new THREE.Vector3(1, 0.3, 0.3), '#ffc27a', 4, 2.0]]),
    dusk: env('#2a3a6a', '#e88a5a', '#3a2a3a', [[DUSK_DIR, '#ffd0a0', 5, 3.0], [new THREE.Vector3(-0.5, 0.2, -0.5), '#b06a8a', 4, 1.4]]),
    frozen: env('#8aa8c4', '#e8f4ff', '#9aa8b8', [[ICE_DIR, '#ffffff', 5, 2.4]]),
  };
}
