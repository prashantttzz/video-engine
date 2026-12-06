// Continuous faces ("mood"): every feature of the face is a number, so an expression is a point in a space and acting is
// a path through it. The discrete Expr table in toon.ts can only swap between 15 fixed drawings; a Mood blends (a grin
// that slides into shock over 4 frames, a smirk that fades into doubt, tears that grow). Pure functions of time, so the
// result is the same in every render chunk. Opt-in: FrontOpts.mood (engine/toon.ts faceMood), absent = the old faces.
export type Mood = {
  /** brow ends in u (1 % of head width); + = down. inner = toward the nose, outer = toward the temple */
  brow: [number, number];
  /** both brows up (+) / down (-), in u */
  lift: number;
  /** one-sided brow: raises the far-side outer end (doubt), in u */
  asym: number;
  /** eye opening: 0 shut .. 0.65 deadpan lid .. 1 open .. 1.5 wide */
  open: number;
  /** cheek-raised happy eyes 0..1 (the eye turns into a smile arc) */
  squint: number;
  /** pupil size 0.5 (fear / shock) .. 1 .. 1.2 (awe) */
  pupil: number;
  /** gaze -1..1 (x right, y down) */
  look: [number, number];
  /** mouth half-width factor 0.4 .. 1.4 */
  w: number;
  /** mouth curve: -1 frown .. 0 flat .. +1 smile */
  curve: number;
  /** mouth opening 0 closed .. 1 wide open */
  mopen: number;
  teeth: number;
  tongue: number;
  /** mouth skew: + lifts the right corner (smirk) */
  skew: number;
  blush: number;
  tear: number;
  sweat: number;
  /** premium faces (engine/face.ts) only: anger vein mark, eye sparkle, gloom lines, brow arch (+ arched, - flat) */
  vein: number;
  sparkle: number;
  gloom: number;
  arch: number;
};

const M = (m: Partial<Mood>): Mood => ({ brow: [0, -1], lift: 0, asym: 0, open: 0.65, squint: 0, pupil: 1, look: [0, 0], w: 0.6, curve: 0, mopen: 0, teeth: 0, tongue: 0, skew: 0, blush: 0, tear: 0, sweat: 0, vein: 0, sparkle: 0, gloom: 0, arch: 0, ...m });

export const MOODS = {
  neutral: M({}),
  tired: M({ brow: [1, 2], open: 0.42, w: 0.5, curve: -0.15 }),
  calm: M({ brow: [-1, -1], open: 0.6, squint: 0.25, w: 0.8, curve: 0.55, blush: 0.1 }),
  tender: M({ brow: [-3, 2], open: 0.62, squint: 0.4, w: 0.6, curve: 0.5, blush: 0.3 }),
  grin: M({ brow: [-3, -3], lift: 1, open: 0.7, squint: 0.85, w: 1.15, curve: 0.9, mopen: 0.55, teeth: 1, tongue: 0.3, blush: 0.15 }),
  laugh: M({ brow: [-4, -4], lift: 2, open: 0.4, squint: 1, w: 1.35, curve: 1, mopen: 0.9, teeth: 1, tongue: 0.7, blush: 0.3 }),
  smirk: M({ brow: [0, -3], asym: 2.5, open: 0.6, w: 0.75, curve: 0.45, skew: 0.9 }),
  sheepish: M({ brow: [-3, 1], open: 0.7, squint: 0.2, look: [-0.6, 0.25], w: 0.6, curve: 0.3, skew: 0.4, blush: 0.5, sweat: 0.5 }),
  awe: M({ brow: [-5, -5], lift: 2, open: 1.2, pupil: 1.15, w: 0.6, curve: 0.2, mopen: 0.4, blush: 0.2 }),
  shock: M({ brow: [-7, -6], lift: 3, open: 1.45, pupil: 0.55, w: 0.5, curve: 0, mopen: 1, teeth: 0.3 }),
  panic: M({ brow: [-6, -2], lift: 2, open: 1.4, pupil: 0.5, w: 1, curve: -0.2, mopen: 0.8, teeth: 0.5, sweat: 1 }),
  worry: M({ brow: [-5, 1], lift: 1, open: 0.95, look: [0.3, 0.2], w: 0.6, curve: -0.35, mopen: 0.08, sweat: 0.6 }),
  doubt: M({ brow: [3, -5], asym: 3, open: 0.65, look: [0.5, 0], w: 0.55, curve: -0.2, skew: -0.6 }),
  sad: M({ brow: [-4, 3], open: 0.7, look: [0, 0.5], w: 0.55, curve: -0.8 }),
  cry: M({ brow: [-5, 4], open: 0.35, squint: 0.2, w: 0.85, curve: -1, mopen: 0.6, tongue: 0.2, tear: 1 }),
  disgust: M({ brow: [4, -2], open: 0.5, squint: 0.2, w: 0.7, curve: -0.5, mopen: 0.2, teeth: 0.5, skew: -0.5 }),
  determined: M({ brow: [5, -1], open: 0.8, w: 0.7, curve: -0.15 }),
  rage: M({ brow: [8, -3], lift: -1, open: 0.85, w: 0.8, curve: -0.7, mopen: 0.35, teeth: 0.8, vein: 0.6 }),
  // ---- added with the premium faces (engine/face.ts); the old faceMood ignores vein / sparkle / gloom / arch
  joy: M({ brow: [-3, -3], lift: 2, open: 0.9, squint: 0.55, w: 1.1, curve: 1, mopen: 0.45, teeth: 0.6, tongue: 0.4, blush: 0.35, sparkle: 1, arch: 0.6 }),
  smug: M({ brow: [1, -2], asym: 3, open: 0.5, look: [0.35, 0], w: 0.8, curve: 0.55, skew: 1, arch: 0.3 }),
  suspicious: M({ brow: [5, 1], asym: 3.5, open: 0.45, look: [0.65, 0], w: 0.55, curve: -0.2, skew: -0.5 }),
  scared: M({ brow: [-6, 0], lift: 2, open: 1.25, pupil: 0.6, look: [0.2, 0], w: 0.7, curve: -0.5, mopen: 0.3, teeth: 0.6, sweat: 0.8, gloom: 0.3 }),
  fury: M({ brow: [10, -4], lift: -2, open: 0.95, pupil: 0.7, w: 1.2, curve: -0.8, mopen: 0.85, teeth: 1, vein: 1 }),
  despair: M({ brow: [-6, 4], lift: 1, open: 0.55, look: [0, 0.6], w: 0.6, curve: -0.9, mopen: 0.15, gloom: 1, tear: 0.4 }),
  surprised: M({ brow: [-5, -4], lift: 3, open: 1.15, pupil: 0.85, w: 0.45, curve: 0, mopen: 0.5, arch: 0.8 }),
  concern: M({ brow: [-4, 0], lift: 0.5, open: 0.8, look: [0.15, 0.1], w: 0.55, curve: -0.3, arch: 0.2 }),
  hopeful: M({ brow: [-4, 0], lift: 2, open: 1.0, pupil: 1.15, look: [0, -0.4], w: 0.6, curve: 0.35, sparkle: 0.8, arch: 0.5 }),
  exhausted: M({ brow: [2, 3], open: 0.32, look: [0, 0.4], w: 0.7, curve: -0.3, mopen: 0.12, sweat: 0.4, gloom: 0.4 }),
  pout: M({ brow: [3, -1], open: 0.7, look: [-0.5, 0], w: 0.4, curve: -0.6, skew: 0.3, blush: 0.6 }),
} satisfies Record<string, Mood>;
export type MoodName = keyof typeof MOODS;

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const blendMood = (a: Mood, b: Mood, k: number): Mood => ({
  brow: [lerp(a.brow[0], b.brow[0], k), lerp(a.brow[1], b.brow[1], k)], lift: lerp(a.lift, b.lift, k), asym: lerp(a.asym, b.asym, k),
  open: lerp(a.open, b.open, k), squint: lerp(a.squint, b.squint, k), pupil: lerp(a.pupil, b.pupil, k), look: [lerp(a.look[0], b.look[0], k), lerp(a.look[1], b.look[1], k)],
  w: lerp(a.w, b.w, k), curve: lerp(a.curve, b.curve, k), mopen: lerp(a.mopen, b.mopen, k), teeth: lerp(a.teeth, b.teeth, k), tongue: lerp(a.tongue, b.tongue, k),
  skew: lerp(a.skew, b.skew, k), blush: lerp(a.blush, b.blush, k), tear: lerp(a.tear, b.tear, k), sweat: lerp(a.sweat, b.sweat, k),
  vein: lerp(a.vein, b.vein, k), sparkle: lerp(a.sparkle, b.sparkle, k), gloom: lerp(a.gloom, b.gloom, k), arch: lerp(a.arch, b.arch, k),
});
const sm = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
/** a track of moods: [time s, mood, transition s] (the transition ends at the time); eased, deterministic */
export type MoodKey = [number, MoodName, number?];
export const moodAt = (t: number, keys: MoodKey[]): Mood => {
  let cur = MOODS[keys[0][1]];
  for (let i = 1; i < keys.length; i++) {
    const [t1, name, dur = 0.25] = keys[i];
    if (t <= t1 - dur) break;
    cur = blendMood(MOODS[keys[i - 1][1]], MOODS[name], sm((t - (t1 - dur)) / dur));
    if (t < t1) break;
    cur = MOODS[name];
  }
  return cur;
};
