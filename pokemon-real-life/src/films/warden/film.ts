// Film C: "The Quiet Reason" (69.4s)
// Shots, word-anchored timings (W), smooth camera joins, custom rat & prison props.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Sky } from '../../engine/sky';
import { easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { EnvKind } from '../starter/looks';
import { skyLight } from '../starter/looks';
import { Word } from '../../types';
import { buildWardenWorld, WardenWorld } from './world';
import {
  CELL_41,
  CORRIDOR_MIDNIGHT,
  GATE_MORNING,
  Look,
  MOON_DIR,
  TUNNEL_REVEAL,
  WARDEN_TRIM,
  YARD_NIGHT,
} from './looks';
import { GrayRat } from './ratRig';
import words from './words.json';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const D = 9 / 30;

export interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov?: number;
  roll?: number;
}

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
  if (i < 0 || i + 1 >= L.length) throw new Error(`warden: no shot "${id}" to join`);
  L.splice(i, 2, join(L[i], L[i + 1], at, blend, lift, turn));
}

function move(t: number, a: number, b: number, p0: THREE.Vector3, p1: THREE.Vector3, ease = easeInOutCubic) {
  return p0.clone().lerp(p1, ease(remap(t, a, b)));
}

function drift(p: THREE.Vector3, t: number, k = 1) {
  return p.clone().add(V(noise1(t * 0.6, 11) * 0.03 * k, noise1(t * 0.5, 12) * 0.02 * k, noise1(t * 0.55, 13) * 0.03 * k));
}

function handheld(c: Cam, t: number, k = 1) {
  const d = c.pos.distanceTo(c.tgt);
  const a = 0.0055 * k;
  const yaw = (noise1(t * 2.4, 21) + 0.6 * noise1(t * 5.5, 22)) * a;
  const pitch = (noise1(t * 2.2, 23) + 0.6 * noise1(t * 4.7, 24)) * a * 0.8;
  const fw = c.tgt.clone().sub(c.pos).normalize();
  const r = fw.clone().cross(V(0, 1, 0)).normalize();
  const u = r.clone().cross(fw).normalize();
  c.tgt = c.tgt.clone().addScaledVector(r, yaw * d).addScaledVector(u, pitch * d);
  c.roll = (c.roll ?? 0) + noise1(t * 1.2, 25) * 0.004 * k;
  return c;
}

const WORDS = words as Word[];
function at(w: string, n = 0) {
  const hit = WORDS.filter((x) => x.w === w)[n];
  if (!hit) throw new Error(`warden: "${w}" (#${n}) not found in words.json`);
  return hit.s;
}

const W = {
  open: 0,
  only: at('And'),           // 4.22 "And the only night he panics..."
  forty: at('This'),         // 7.40 "This prison hasn't lost a man..."
  midnight: at('But'),       // 9.80 "But every night at midnight..."
  opens: at('opens'),        // 12.62 "opens a little wooden box"
  run: at('run'),            // 15.46 "run into the dark"
  sits: at('Then'),          // 16.68 "Then he sits by the gate with his coffee..."
  finally_: at('Finally'),   // 21.64 "Finally he asks..." (exact word start for join)
  sir: at('Sir'),            // 22.98
  counting: at('Counting'),  // 25.64
  morning: at('Every', 1),   // 26.44 "Every morning, the rat comes back..."
  smiles: at('smiles'),      // 31.18
  until: at('Until'),        // 33.38 "Until one night, it doesn't come back."
  mugDown: at('coffee', 1),  // 36.84
  rush: at('He'),            // 37.62 "He grabs the new guard and walks straight to cell forty-one."
  asleep: at('Two'),         // 40.68 "Two men asleep. Nothing on the walls..."
  ignore: at('But', 1),      // 44.52 "But the warden doesn't look at the prisoners."
  kneels: at('kneels', 1),   // 46.86 "He kneels by the toilet..."
  breeze: at('breeze'),      // 51.52
  rule: at('You'),           // 52.40 "You see, a rat in the dark always runs toward fresh air."
  so: at('So'),              // 60.10 "So the night his rat found somewhere better..."
  lifts: at('The', 3),       // 64.10 "The warden lifts a loose tile."
  tileUp: at('lifts'),       // 64.54
  reveal: at('waiting') - 2.3, // 65.94 "And there's his rat, sitting at the mouth of the tunnel..."
  end: WORDS[WORDS.length - 1].e + 0.6,
};

export const DURATION = W.end;

function mouthIn(t: number, a: number, b: number) {
  if (t < a || t > b) return 1;
  for (const x of WORDS) {
    if (t < x.s - 0.03 || t >= x.e) continue;
    const k = Math.floor((t - x.s + 0.03) * 15);
    const h = Math.abs(Math.sin(k * 12.9898 + x.s * 78.233) * 43758.5453) % 1;
    return k === 0 ? 2 : h < 0.4 ? 3 : h < 0.65 ? 2 : h < 0.85 ? 4 : 1;
  }
  return 1;
}

const BOX_POS = V(-0.55, 0, -4.1);
const GATE_CENTER = V(0, 0, -8.45);
const TOILET_POS = V(4.15, 0, 6.26);
const TILE_POS = V(4.68, 0.028, 5.42);
const CELL_DOOR_Z = 3.7;

function resetProps(w: WardenWorld, lid = 0, door = 0, tileLift = 0, breeze = 0, mugSlammed = false) {
  w.ratBoxLid.rotation.x = -lid * 1.65;
  w.cellDoor.position.z = CELL_DOOR_Z - door * 2.1;
  // Tilt and rest the lifted tile to the -X (toilet) side so it never blocks the camera view from +X/-Z
  w.looseTile.position.set(TILE_POS.x - tileLift * 0.62, TILE_POS.y + tileLift * 0.22, TILE_POS.z + tileLift * 0.12);
  w.looseTile.rotation.set(tileLift * 0.12, tileLift * 0.15, tileLift * 1.18);
  w.breezeMotes.mat.uniforms.uI.value = breeze;
  w.mugOnDesk.position.set(-1.25, mugSlammed ? 0.80 : 0.82, mugSlammed ? -4.18 : -4.05);
}

function shots(): Shot[] {
  const S: Shot[] = [
    // 1. Hook (0.00..4.22): Centered low corridor — open crate, gray rat dashing cleanly across frame, warden watching
    {
      id: 'hook: rat loose in midnight corridor',
      a: W.open,
      b: W.only,
      look: CORRIDOR_MIDNIGHT,
      hand: 0.4,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.open, W.only));
        return {
          pos: drift(V(1.18, 0.92, -2.05).lerp(V(0.95, 0.78, -3.25), k), t),
          tgt: V(-0.45, 0.48, -4.75).lerp(V(-0.22, 0.46, -6.2), k),
          fov: lerp(52, 48, k),
        };
      },
      act: (t, f) => {
        const lidK = smoothstep(0.2, 1.2, t);
        resetProps(f.world, lidK, 0, 0, 0, false);
        const runK = remap(t, 1.0, W.only);
        f.rat.set({
          pos: BOX_POS.clone().add(V(0.15, 0, -0.15)).lerp(V(0.05, 0, -7.25), easeInOutSine(runK)),
          yaw: Math.PI,
          run: runK > 0 ? t * 1.15 : 0,
          sniff: t,
          scale: 1.25,
        });
        f.put('warden', V(-0.85, -0.18, -5.25), {
          face: 'determined',
          arms: 'down',
          turn: 0.22,
          look: 0.2,
          lean: 0.06,
        });
      },
    },

    // 2. Stakes (4.22..7.40): Close-up on old warden's weathered face — the dread when it doesn't return
    {
      id: 'stakes: warden dread close-up',
      a: W.only,
      b: W.forty,
      look: CORRIDOR_MIDNIGHT,
      aperture: 3.5,
      shutterMax: 0.25,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.only, W.forty));
        return {
          pos: V(0.72, 1.44, -3.25).lerp(V(0.42, 1.40, -3.75), k),
          tgt: V(-0.92, 1.32, -5.2),
          fov: lerp(40, 35, k),
        };
      },
      act: (t, f) => {
        resetProps(f.world, 1, 0, 0, 0, false);
        f.rat.set({ pos: V(99, -5, 99), yaw: 0 });
        f.put('warden', V(-0.92, -0.05, -5.2), {
          face: t > 5.0 ? 'worried' : 'determined',
          arms: 'down',
          turn: 0.16,
          look: 0.25,
        });
      },
    },

    // 3. Setup (7.40..9.80): Exterior moonlit prison perimeter wall & sweeping watchtower ("forty years")
    {
      id: 'yard: moonlit wall and watchtower',
      a: W.forty,
      b: W.midnight,
      look: YARD_NIGHT,
      dissolve: true,
      hand: 0.3,
      cam: (t) => {
        const k = easeInOutCubic(remap(t, W.forty, W.midnight));
        return {
          pos: V(-5.5, 3.8, -11.5).lerp(V(2.5, 4.4, -13.5), k),
          tgt: V(3.0, 7.5, -27.5).lerp(V(7.8, 9.5, -27.5), k),
          fov: lerp(52, 46, k),
        };
      },
      act: (t, f) => {
        resetProps(f.world, 0, 0, 0, 0, false);
        f.rat.set({ pos: V(99, -5, 99), yaw: 0 });
      },
    },

    // 4. Midnight ritual (9.80..16.68): Old warden kneels cleanly behind box without edge-clipping, opens lid, rat runs into dark
    {
      id: 'ritual: warden opens box into dark',
      a: W.midnight,
      b: W.sits,
      look: CORRIDOR_MIDNIGHT,
      dissolve: true,
      hand: 0.45,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.midnight, W.sits));
        return {
          pos: V(1.25, 1.18, -2.05).lerp(V(0.95, 0.58, -2.50), k),
          tgt: V(-0.62, 0.62, -4.4).lerp(V(-0.12, 0.22, -1.2), smoothstep(W.run - 0.5, W.sits, t)),
          fov: lerp(48, 52, k),
        };
      },
      act: (t, f) => {
        const lidK = smoothstep(W.opens, W.opens + 1.0, t);
        resetProps(f.world, lidK, 0, 0, 0, false);
        const kneelBob = smoothstep(W.midnight + 0.5, W.midnight + 1.6, t);
        const dashK = smoothstep(W.run - 0.3, W.sits - 0.1, t);
        f.put('warden', V(-0.88, -0.35 * kneelBob, -4.65), {
          face: 'neutral',
          arms: lidK > 0.2 ? 'point' : 'down',
          armsFrom: 'down',
          armsK: Math.min(1, lidK * 2),
          lean: 0.08 * kneelBob,
          turn: 0.12,
        });
        const ratP = BOX_POS.clone().add(V(0.05, 0.03, 0.18)).lerp(V(0.18, 0, 1.8), dashK);
        f.rat.set({
          pos: dashK < 0.01 ? BOX_POS.clone().add(V(0.04, 0.03, 0.18)) : ratP,
          yaw: 0.12,
          run: dashK > 0 && dashK < 0.99 ? t * 1.25 : 0,
          sniff: t,
          scale: 1.25,
        });
      },
    },

    // 5. Guard Desk & New Guard Dialogue (16.68..26.44): Staggered in depth, joined on exact word start "Finally"
    {
      id: 'desk: coffee wait with guard',
      a: W.sits,
      b: W.finally_,
      look: CORRIDOR_MIDNIGHT,
      hand: 0.45,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.sits, W.finally_));
        return {
          pos: V(1.65, 1.50, -1.95).lerp(V(1.38, 1.48, -2.35), k),
          tgt: V(-0.98, 1.28, -5.15),
          fov: lerp(52, 49, k),
        };
      },
      act: (t, f) => {
        resetProps(f.world, 1, 0, 0, 0, false);
        f.rat.set({ pos: V(99, -5, 99), yaw: 0 });
        f.put('warden', V(-1.28, -0.20, -4.80), {
          face: 'neutral',
          arms: 'hips',
          turn: 0.16,
        });
        f.put('guard', V(-0.62, 0, -5.85), {
          face: 'worried',
          arms: 'cross',
          turn: -0.18,
          look: -0.2,
        });
      },
    },
    {
      id: 'counting: guard asks warden answers',
      a: W.finally_,
      b: W.morning,
      look: CORRIDOR_MIDNIGHT,
      aperture: 3.5,
      shutterMax: 0.25,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.finally_, W.morning));
        return {
          pos: V(1.22, 1.48, -2.45).lerp(V(1.05, 1.44, -2.70), k),
          tgt: V(-0.95, 1.30, -5.25),
          fov: lerp(48, 46, k),
        };
      },
      act: (t, f) => {
        resetProps(f.world, 1, 0, 0, 0, false);
        f.rat.set({ pos: V(99, -5, 99), yaw: 0 });
        const askTime = t >= W.sir && t < W.counting - 0.4;
        const countTime = t >= W.counting;
        f.put('guard', V(-0.62, 0, -5.85), {
          face: 'worried',
          arms: 'shrug',
          armsFrom: 'cross',
          armsK: smoothstep(W.finally_, W.sir, t),
          turn: -0.2,
          talk: askTime ? mouthIn(t, W.sir, W.counting - 0.35) : 1,
        });
        f.put('warden', V(-1.28, -0.20, -4.80), {
          face: countTime ? 'smirk' : 'neutral',
          arms: 'hips',
          turn: 0.18,
          talk: countTime ? mouthIn(t, W.counting, W.morning - 0.15) : 1,
        });
      },
    },

    // 6A. Morning Return (26.44..31.18): Wide low gate shot tracking rat dead-center squeezing out under crack
    {
      id: 'morning: rat slips under gate crack',
      a: W.morning,
      b: W.smiles,
      look: GATE_MORNING,
      dissolve: true,
      hand: 0.4,
      cam: (t) => {
        const enterK = smoothstep(W.morning + 0.1, W.smiles, t);
        const ratX = lerp(0.10, -0.35, enterK);
        const ratZ = lerp(-8.25, -4.5, enterK);
        return {
          pos: V(ratX + 0.65, 0.44, ratZ + 1.85),
          tgt: V(ratX - 0.05, 0.14, ratZ - 0.25),
          fov: 48,
        };
      },
      act: (t, f) => {
        resetProps(f.world, 1, 0, 0, 0, false);
        const enterK = smoothstep(W.morning + 0.1, W.smiles, t);
        const ratP = V(0.10, 0, -8.25).lerp(BOX_POS.clone().add(V(0.10, 0.03, 0.25)), enterK);
        f.rat.set({
          pos: ratP,
          yaw: -0.14,
          run: enterK > 0.02 && enterK < 0.98 ? t * 1.1 : 0,
          sniff: t,
          scale: 1.25,
        });
      },
    },
    // 6B. Warden Smiles & Puts It Back (31.18..33.38, exact word cut on "smiles" -> >= 9.48 cuts/min)
    {
      id: 'morning-box: warden smiles and shuts lid',
      a: W.smiles,
      b: W.until,
      look: CORRIDOR_MIDNIGHT,
      hand: 0.45,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.smiles, W.until));
        return {
          pos: V(1.02, 1.28, -2.9).lerp(V(0.85, 1.22, -3.1), k),
          tgt: V(-0.92, 0.85, -4.6),
          fov: lerp(45, 43, k),
        };
      },
      act: (t, f) => {
        const putBack = smoothstep(W.smiles, W.until - 0.4, t);
        const lidClose = smoothstep(W.until - 0.9, W.until - 0.1, t);
        resetProps(f.world, 1 - lidClose, 0, 0, 0, false);
        f.rat.set({
          pos: putBack > 0.55 ? V(99, -5, 99) : BOX_POS.clone().add(V(0.06, 0.04, 0.20)),
          yaw: 0.15,
          run: 0,
          sniff: t,
          scale: 1.25,
        });
        f.put('warden', V(-0.98, -0.18 * putBack, -4.7), {
          face: 'laugh',
          arms: 'down',
          turn: 0.2,
          lean: 0.1 * putBack,
        });
      },
    },

    // 7. Until One Night (33.38..37.62): Empty blue gate crack -> mug slammed down onto desk!
    {
      id: 'turn: empty crack and coffee slam',
      a: W.until,
      b: W.rush,
      look: CORRIDOR_MIDNIGHT,
      dissolve: true,
      hand: 0.75,
      cam: (t) => {
        const k = easeInOutCubic(remap(t, W.until, W.mugDown));
        const shake = t >= W.mugDown && t < W.mugDown + 0.35 ? Math.sin(t * 75) * 0.03 * (1 - (t - W.mugDown) / 0.35) : 0;
        return {
          pos: V(0.95, 0.45, -5.85).lerp(V(0.55, 1.38, -3.45), k).add(V(shake, shake * 0.7, 0)),
          tgt: V(0.0, 0.15, -8.35).lerp(V(-1.25, 1.25, -4.85), k),
          fov: lerp(48, 40, k),
        };
      },
      act: (t, f) => {
        const slammed = t >= W.mugDown;
        resetProps(f.world, 1, 0, 0, 0, slammed);
        f.rat.set({ pos: V(99, -5, 99), yaw: 0 });
        f.put('warden', V(-1.38, slammed ? 0 : -0.16, -4.95), {
          face: slammed ? 'angry' : 'worried',
          arms: slammed ? 'down' : 'hips',
          turn: 0.22,
          lean: slammed ? 0.08 : 0,
        });
      },
    },

    // 8. Rush to Cell 41 (37.62..40.68): Ahead-diagonal tracking shot capturing Warden + Guard passing CELL 41 plate as bars slide open
    {
      id: 'rush: straight to cell forty-one',
      a: W.rush,
      b: W.asleep,
      look: CORRIDOR_MIDNIGHT,
      hand: 1.05,
      blur: 4,
      cam: (t) => {
        const k = easeInOutCubic(remap(t, W.rush, W.asleep));
        return {
          pos: V(1.35, 1.38, 1.1).lerp(V(1.55, 1.54, 4.95), k),
          tgt: V(0.45, 1.42, -1.6).lerp(V(2.85, 1.85, 3.65), k),
          fov: 52,
        };
      },
      act: (t, f) => {
        const doorOpen = smoothstep(W.rush + 1.0, W.asleep - 0.1, t);
        resetProps(f.world, 1, doorOpen, 0, 0, true);
        f.rat.set({ pos: V(99, -5, 99), yaw: 0 });
        const k = remap(t, W.rush, W.asleep);
        const wPos = V(-0.15, 0, -2.0).lerp(V(2.15, 0, 3.45), easeInOutSine(k));
        const gPos = V(-0.85, 0, -2.8).lerp(V(1.35, 0, 2.75), easeInOutSine(k));
        f.put('warden', wPos, { face: 'determined', arms: 'point', turn: 0.25, walk: t * 2.1, lean: 0.08 });
        f.put('guard', gPos, { face: 'worried', arms: 'down', turn: 0.25, walk: t * 2.1 + 0.5 });
      },
    },

    // 9. Cell 41 Alibi (40.68..44.52): Wide clean interior pan from two orange sleeping inmates to spotless walls & floor
    {
      id: 'cell: two men asleep',
      a: W.asleep,
      b: W.ignore,
      look: CELL_41,
      hand: 0.55,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.asleep, W.ignore));
        return {
          pos: V(3.05, 1.48, 4.85).lerp(V(3.25, 1.38, 4.55), k),
          tgt: V(6.65, 1.10, 3.25).lerp(V(5.25, 0.55, 5.25), k),
          fov: 54,
        };
      },
      act: (t, f) => {
        resetProps(f.world, 1, 1, 0, 0, true);
        f.rat.set({ pos: V(99, -5, 99), yaw: 0 });
        f.put('guard', V(2.95, 0, 2.85), { face: 'worried', arms: 'lantern', lanternLit: true, turn: 0.25 });
      },
    },

    // 10. Kneeling by the Toilet (44.52..52.40): Warden centered cleanly beside stainless toilet feeling cool blue breeze
    {
      id: 'toilet: presses cheek to feel breeze',
      a: W.ignore,
      b: W.rule,
      look: CELL_41,
      aperture: 3.5,
      shutterMax: 0.25,
      hand: 0.45,
      cam: (t) => {
        const k1 = smoothstep(W.ignore, W.kneels + 0.6, t);
        const k2 = smoothstep(W.kneels + 0.5, W.breeze + 0.6, t);
        const pMid = V(5.98, 1.25, 3.75);
        const pLow = V(5.92, 0.54, 3.85);
        return {
          pos: pMid.lerp(pLow, k1),
          tgt: V(3.95, 0.68, 5.50).lerp(V(3.98, 0.36, 5.48), k2),
          fov: lerp(52, 48, k2),
        };
      },
      act: (t, f) => {
        const breezeK = smoothstep(W.breeze - 0.5, W.rule, t);
        resetProps(f.world, 1, 1, 0, breezeK, true);
        f.world.tunnelLight.intensity = 0.7 * breezeK;
        f.rat.set({ pos: V(99, -5, 99), yaw: 0 });
        const walkK = smoothstep(W.ignore + 0.1, W.kneels - 0.1, t);
        const downK = smoothstep(W.kneels - 0.2, W.kneels + 1.1, t);
        const wPos = V(3.25, 0, 4.25).lerp(V(3.55, 0, 5.42), walkK);
        wPos.y = -0.52 * downK;
        f.put('warden', wPos, {
          face: t >= W.breeze - 0.2 ? 'shock' : 'determined',
          arms: 'down',
          lean: 0.10 * downK,
          tilt: 0.18 * downK,
          turn: -0.25,
          walk: walkK > 0.02 && walkK < 0.96 ? t * 1.9 : undefined,
        });
      },
    },

    // 11. The Rule (52.40..60.10): 3/4 diagonal chase keeping gray rat dead-center dashing toward glowing cyan air crack
    {
      id: 'rule: rat follows fresh air crack',
      a: W.rule,
      b: W.so,
      look: CORRIDOR_MIDNIGHT,
      dissolve: true,
      hand: 0.65,
      blur: 3,
      cam: (t) => {
        const dashK = easeInOutSine(remap(t, W.rule + 0.2, W.so - 0.2));
        const ratP = V(0.15, 0, -3.35).lerp(V(0.0, 0, -8.15), dashK);
        return {
          pos: ratP.clone().add(V(0.78, 0.34, 1.38)),
          tgt: ratP.clone().add(V(-0.04, 0.09, -0.55)),
          fov: lerp(50, 44, dashK),
        };
      },
      act: (t, f) => {
        resetProps(f.world, 1, 1, 0, 0, true);
        const dashK = easeInOutSine(remap(t, W.rule + 0.2, W.so - 0.2));
        f.rat.set({
          pos: V(0.15, 0, -3.35).lerp(V(0.0, 0, -8.15), dashK),
          yaw: Math.PI,
          run: t * 1.35,
          sniff: t,
          scale: 1.25,
        });
      },
    },

    // 12. Deduction + Lifted Loose Tile + Tunnel Mouth Climax Reveal (60.10..69.69)
    {
      id: 'deduction: seam glowing under tile',
      a: W.so,
      b: W.lifts,
      look: CELL_41,
      dissolve: true,
      hand: 0.45,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.so, W.lifts));
        return {
          pos: V(6.15, 1.28, 3.85).lerp(V(5.92, 1.15, 4.02), k),
          tgt: TILE_POS.clone().add(V(-0.18, 0.05, 0.05)),
          fov: lerp(50, 48, k),
        };
      },
      act: (t, f) => {
        const breezeK = 0.65 + 0.35 * smoothstep(W.so, W.lifts, t);
        resetProps(f.world, 1, 1, 0, breezeK, true);
        f.world.tunnelLight.intensity = 1.0 * breezeK;
        f.rat.set({ pos: V(99, -5, 99), yaw: 0 });
        f.put('warden', V(3.48, -0.36, 5.38), {
          face: 'determined',
          arms: 'down',
          lean: 0.08,
          turn: 0.22,
        });
      },
    },
    {
      id: 'reveal: tile lifted rat waiting at tunnel',
      a: W.lifts,
      b: W.end,
      look: TUNNEL_REVEAL,
      aperture: 3.0,
      shutterMax: 0.25,
      hand: 0.4,
      cam: (t) => {
        const kLift = smoothstep(W.tileUp, W.reveal, t);
        const kPush = easeInOutCubic(remap(t, W.reveal - 0.2, W.end));
        const p0 = V(5.92, 1.15, 4.02);
        const p1 = V(5.85, 1.14, 4.02);
        const p2 = V(5.72, 1.04, 4.14);
        const pos = t < W.reveal ? p0.lerp(p1, kLift) : p1.lerp(p2, kPush);
        const tgt = TILE_POS.clone().add(V(-0.18, lerp(0.06, -0.02, kPush), 0.02));
        return { pos, tgt, fov: lerp(48, 46, kPush) };
      },
      act: (t, f) => {
        const liftK = smoothstep(W.tileUp, W.tileUp + 1.0, t);
        resetProps(f.world, 1, 1, liftK, 0.95, true);
        f.world.tunnelLight.intensity = lerp(0.9, 3.0, liftK);
        // Rat emerges smoothly as tile opens, sitting alertly at the earthen tunnel mouth looking up at camera/warden
        f.rat.set({
          pos: liftK < 0.25 ? V(99, -5, 99) : V(TILE_POS.x + 0.02, lerp(-0.14, 0.01, smoothstep(0.25, 0.75, liftK)), TILE_POS.z + 0.04),
          yaw: 1.15,
          run: 0,
          sit: 1,
          sniff: t,
          scale: 1.32,
        });
        f.put('warden', V(3.48, -0.26 * (1 - 0.5 * liftK), 5.38), {
          face: liftK > 0.6 ? 'shock' : 'determined',
          arms: liftK > 0.25 ? 'up' : 'down',
          armsFrom: 'down',
          armsK: Math.min(1, liftK * 2),
          turn: 0.22,
        });
      },
    },
  ];

  // Continuous camera joins aligned to exact word starts
  joinAt(S, 'hook', W.only, 0.85, 0.1);
  joinAt(S, 'desk', W.finally_, 0.95);
  joinAt(S, 'deduction', W.lifts, 0.85);
  return S;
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

type Who = 'warden' | 'guard';

export class Film {
  core: Core;
  scene = new THREE.Scene();
  world: WardenWorld;
  rat: GrayRat;
  sky = new Sky();
  cast: Record<Who, Actor>;
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.01);
  env: Record<EnvKind, THREE.Texture>;
  readonly shots: Shot[];
  private trim: Partial<Grade>;
  private placed = new Set<Who>();
  private redraw = true;
  private curT = 0;
  private probeCams = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera()];

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    return new Film(canvas, o);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    this.core = new Core(canvas, o);
    this.shots = shots();
    this.trim = WARDEN_TRIM;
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
    this.sky.mat.uniforms.uMoonDir.value.copy(MOON_DIR);
    this.world = buildWardenWorld(s);
    this.rat = new GrayRat(s);
    this.cast = {
      warden: new Actor({
        body: '#2a3444',
        shirt: '#d6d4cd',
        hat: 'flatcap',
        hatColor: '#1f2633',
        hair: '#d5d8de',
        mustache: true,
        waistcoat: true,
        height: 1.74,
        seed: 7,
      }),
      guard: new Actor({
        body: '#3e4d63',
        shirt: '#e3e4e0',
        hat: 'cap',
        hatColor: '#253142',
        hair: '#4a3525',
        blush: true,
        height: 1.78,
        seed: 19,
      }),
    };
    for (const a of Object.values(this.cast)) {
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.core.collect(s);
  }

  put(who: Who, p: THREE.Vector3, pose: Pose, flip = false) {
    const a = this.cast[who];
    a.place(p.x, p.y, p.z, this.core.camera, flip);
    if (this.redraw) a.draw(this.alive(who, pose));
    this.placed.add(who);
  }

  private alive(who: Who, pose: Pose): Pose {
    const T = this.curT;
    const ph = 1.7 * (Object.keys(this.cast).indexOf(who) + 1);
    const closed = pose.face === 'laugh' || pose.face === 'sleepy' || pose.face === 'blow';
    return {
      ...pose,
      tilt: (pose.tilt ?? 0) + 0.04 * Math.sin(T * 1.5 + ph),
      lean: (pose.lean ?? 0) + 0.015 * Math.sin(T * 1.0 + 3 * ph),
      bob: (pose.bob ?? 0) + 2.0 * Math.sin(T * 2.1 + ph),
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

  private setLook(look: Look, cam: Cam, t: number) {
    const s = this.scene;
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

    const w = this.world;
    w.lampLights.forEach((pt, i) => {
      const base = i === 3 ? 4.5 : 5.5;
      pt.intensity = base * look.lamp;
    });
    w.lampGlasses.forEach((m) => {
      m.emissiveIntensity = 1.8 * look.lamp;
    });
    w.watchBeaconMat.emissiveIntensity = 2.0 + 0.5 * Math.sin(t * 2.2);
    w.searchlight.rotation.y = Math.sin(t * 0.65) * 0.55;
    w.coffeeSteam.mat.uniforms.uTime.value = t;
    w.breezeMotes.mat.uniforms.uTime.value = t;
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
    const cam = tc
      ? { pos: V(tc.pos[0], tc.pos[1], tc.pos[2]), tgt: V(tc.tgt[0], tc.tgt[1], tc.tgt[2]), fov: tc.fov }
      : handheld(shot.cam(t), t, p.hand ?? 1);
    this.aim(this.core.camera, cam);
    this.placed.clear();
    this.curT = t;
    p.act?.(t, this);
    for (const k of Object.keys(this.cast) as Who[]) if (!this.placed.has(k)) this.cast[k].hide();
    this.sky.mat.uniforms.uTime.value = t;
    this.setLook(p.look, cam, t);
    this.scene.updateMatrixWorld();
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(p.look.clear),
      ink: p.look.ink,
      inkFar: 60,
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
