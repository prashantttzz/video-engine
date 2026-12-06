// Looks for Film C ("Warden — The Quiet Reason"): moonlit courtyard, cold slate corridor, dawn gate crack, dim Cell 41, tunnel mouth.
import * as THREE from 'three';
import { Grade } from '../../engine/core';
import { EnvKind, SkyLook } from '../starter/looks';

export const MOON_DIR = new THREE.Vector3(-0.42, 0.56, -0.71).normalize();
export const DAWN_DIR = new THREE.Vector3(0.38, 0.32, -0.87).normalize();

export interface Look {
  hemiSky: string;
  hemiGround: string;
  hemi: number;
  envKind: EnvKind;
  env: number;
  key: number;
  keyColor: string;
  keyDir: THREE.Vector3;
  fog: string;
  fogDensity: number;
  clear: string;
  tint: [number, number, number];
  ink: number;
  bloom: number;
  bloomThreshold: number;
  grade: Partial<Grade>;
  shadow: [number, number, number];
  sky: SkyLook;
  lamp: number;
}

const NIGHT_SKY: SkyLook = {
  top: '#0c1646',
  horizon: '#2d3f88',
  bottom: '#1f2b5e',
  clouds: 0.34,
  cloudCol: '#24316b',
  stars: 1,
  moon: 1,
  bands: 0.42,
};

const DAWN_SKY: SkyLook = {
  top: '#243e78',
  horizon: '#7d8db8',
  bottom: '#4f5d85',
  clouds: 0.4,
  cloudCol: '#98a6cc',
  stars: 0.25,
  moon: 0.35,
  bands: 0.18,
};

/** Moonlit exterior prison yard & watchtower. */
export const YARD_NIGHT: Look = {
  hemiSky: '#586ecc',
  hemiGround: '#2a283e',
  hemi: 0.92,
  envKind: 'night',
  env: 0.85,
  key: 1.95,
  keyColor: '#afc4ff',
  keyDir: MOON_DIR,
  fog: '#29397c',
  fogDensity: 0.013,
  clear: '#233069',
  tint: [0.88, 0.92, 1.10],
  ink: 0.95,
  bloom: 0.42,
  bloomThreshold: 0.9,
  grade: { exposure: 1.06, lift: 0.105, gain: 0.96, sat: 1.18, contrast: 1.04, liftTint: [0.86, 0.90, 1.16] },
  shadow: [2, -16, 18],
  sky: NIGHT_SKY,
  lamp: 1,
};

/** Cold midnight corridor: slate stone, warm guard desk bulb vs cold blue gate crack. */
export const CORRIDOR_MIDNIGHT: Look = {
  hemiSky: '#4a5a96',
  hemiGround: '#1b1a26',
  hemi: 0.48,
  envKind: 'warm',
  env: 0.42,
  key: 0.95,
  keyColor: '#9eb6ff',
  keyDir: MOON_DIR,
  fog: '#232744',
  fogDensity: 0.022,
  clear: '#1e223c',
  tint: [0.94, 0.93, 1.02],
  ink: 0.9,
  bloom: 0.38,
  bloomThreshold: 0.95,
  grade: { exposure: 0.98, lift: 0.115, gain: 0.95, sat: 1.05, contrast: 1.02, warm: -0.02, liftTint: [0.92, 0.90, 1.12] },
  shadow: [0, -2, 10],
  sky: NIGHT_SKY,
  lamp: 1,
};

/** Cold morning by the gate threshold: pale silver-blue dawn light under the door crack. */
export const GATE_MORNING: Look = {
  hemiSky: '#8ca2cf',
  hemiGround: '#323542',
  hemi: 0.78,
  envKind: 'night',
  env: 0.72,
  key: 1.45,
  keyColor: '#d9e7ff',
  keyDir: DAWN_DIR,
  fog: '#515e86',
  fogDensity: 0.014,
  clear: '#49557a',
  tint: [0.96, 0.98, 1.05],
  ink: 0.85,
  bloom: 0.32,
  bloomThreshold: 1.0,
  grade: { exposure: 0.95, lift: 0.105, gain: 0.96, sat: 1.02, contrast: 1.0, liftTint: [0.88, 0.92, 1.10] },
  shadow: [0, -6, 10],
  sky: DAWN_SKY,
  lamp: 0.4,
};

/** Tight cold Cell 41: crisp readable concrete, corridor spill + cool cyan draft behind toilet. */
export const CELL_41: Look = {
  hemiSky: '#58699e',
  hemiGround: '#242534',
  hemi: 0.62,
  envKind: 'night',
  env: 0.48,
  key: 1.15,
  keyColor: '#afc6ff',
  keyDir: new THREE.Vector3(-0.6, 0.7, -0.35).normalize(),
  fog: '#222842',
  fogDensity: 0.020,
  clear: '#1d2238',
  tint: [0.92, 0.96, 1.08],
  ink: 0.95,
  bloom: 0.38,
  bloomThreshold: 0.95,
  grade: { exposure: 1.15, lift: 0.105, gain: 0.97, sat: 1.04, contrast: 1.03, liftTint: [0.88, 0.92, 1.14] },
  shadow: [4.8, 4.8, 6],
  sky: NIGHT_SKY,
  lamp: 0.85,
};

/** Climax tunnel mouth reveal: lifted earthen contrast framing glowing blue fresh-air opening. */
export const TUNNEL_REVEAL: Look = {
  ...CELL_41,
  hemi: 0.52,
  fog: '#181e36',
  fogDensity: 0.022,
  bloom: 0.46,
  bloomThreshold: 0.88,
  grade: { exposure: 1.18, lift: 0.102, gain: 0.98, sat: 1.12, contrast: 1.05, liftTint: [0.86, 0.94, 1.18] },
  lamp: 0.7,
};

export const WARDEN_TRIM: Partial<Grade> = {
  exposure: 1.48,
  gamma: 0.84,
  lift: 0.94,
  contrast: 1.04,
  sat: 1.06,
};
