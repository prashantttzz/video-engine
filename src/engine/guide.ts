// Voice-guided camera (owner 2026-11-30: "camera movement plays a huge role to guide the user what's happening;
// voice + visuals guide the user"). Moves are timed to the narration, not to the shot length:
//   - a move starts with the sentence (never before the cut), so the camera and the voice set off together;
//   - it LANDS on the sentence's emphasis word (beats.json "emph", from pipeline/local/voice_build.py), so the frame
//     arrives exactly when the word that matters is spoken;
//   - after landing it nearly holds (a slow creep) through the rest of the line and the pause, so when the voice stops
//     the picture stops too. A cut or the next move is the next "sentence".
// Moves stay gentle (owner taste: no busy camera); what changes is when they happen and where they land.
//   push   in on the subject (default; amount = fraction of the camera-to-look distance)
//   pull   starts close and backs out: reveals a place ("This is Brightwater")
//   look   re-aims from the shot's camera to `to`: carries the eye from A to B ("...turned and looked at me")
//   rise   starts low and cranes up into the framing (the sky, a tall threat)
//   punch  a quick 5-frame push on the emphasis word (shock, a reveal word), then a hold; use rarely
//   hold   almost still (quiet emotion, a two-shot while someone speaks)
// Pure functions of the frame, so renders stay deterministic across chunks.

export type V3 = [number, number, number];
export type GCam = { pos: V3; look: V3; fov: number };
export type BeatKind = "tell" | "brisk" | "reveal" | "ask" | "act" | "punch";
/** one sentence of narration (beats.json from voice_build.py) */
export type Beat = { i: number; line: number; kind: BeatKind; text: string; f0: number; f1: number; pauseAfterF: number; punct: string; emph: { w: string; f: number } };
export type GuideKind = "push" | "pull" | "look" | "rise" | "punch" | "hold";
export type GuideOpts = { kind?: GuideKind; amount?: number; to?: GCam; land?: "emph" | "end" | number };
/** a resolved move for one shot: s = start frame, l = landing frame, b = shot end */
export type GuidePlan = { kind: GuideKind; amount: number; s: number; l: number; b: number; to?: GCam; beat?: number };

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeInOut = (u: number) => { const x = clamp01(u); return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** how each kind of narration moves the camera when the episode doesn't say */
const AUTO: Record<BeatKind, { kind: GuideKind; amount: number; land: "emph" | "end" }> = {
  reveal: { kind: "push", amount: 0.12, land: "emph" },
  ask: { kind: "push", amount: 0.09, land: "end" },
  punch: { kind: "punch", amount: 0.08, land: "emph" },
  tell: { kind: "push", amount: 0.06, land: "emph" },
  brisk: { kind: "push", amount: 0.05, land: "end" },
  act: { kind: "hold", amount: 0.03, land: "end" },
};
const RANK: Record<BeatKind, number> = { punch: 5, reveal: 4, ask: 3, act: 2, tell: 1, brisk: 0 };
/** share of the move done at the landing word; the rest creeps on until the shot ends */
const AT_LAND = 0.88;
const MIN_MOVE = 12; // frames: shortest move (a 0.4 s glide), so a landing never snaps

/** Plan one shot's move from the narration it covers. The main beat is the strongest sentence that starts in the shot. */
export function planGuide(shot: { a: number; b: number }, beats: Beat[], o: GuideOpts = {}): GuidePlan {
  const inShot = beats.filter((x) => x.f0 < shot.b && x.f1 > shot.a);
  const starting = inShot.filter((x) => x.f0 >= shot.a - 2);
  const pool = starting.length ? starting : inShot;
  const main = pool.length ? pool.reduce((p, x) => (RANK[x.kind] > RANK[p.kind] ? x : p)) : undefined;
  const auto = main ? AUTO[main.kind] : { kind: "push" as GuideKind, amount: 0.05, land: "end" as const };
  const kind = o.kind ?? auto.kind;
  const amount = o.amount ?? (o.kind === "pull" || o.kind === "rise" ? 0.12 : auto.amount);
  const s = Math.max(shot.a, (pool[0]?.f0 ?? shot.a) - 3);
  const landOpt = o.land ?? auto.land;
  let l = typeof landOpt === "number" ? landOpt : main ? (landOpt === "emph" ? main.emph.f : main.f1) : shot.b;
  if (kind === "punch") l = main ? main.emph.f : s + MIN_MOVE;
  l = Math.min(Math.max(l, s + (kind === "punch" ? 0 : MIN_MOVE)), shot.b - 2);
  return { kind, amount, s, l, b: shot.b, to: o.to, beat: main?.i };
}

/** progress 0..1 of a plan at frame f: eased to AT_LAND by the landing word, then a slow creep to 1 by the shot end */
export function guideK(p: GuidePlan, f: number): number {
  if (p.kind === "punch") {
    const pre = 0.25 * clamp01((f - p.s) / Math.max(1, p.l - p.s)); // a slight drift until the word
    return f < p.l ? pre : 0.25 + 0.75 * easeOut((f - p.l) / 5);
  }
  if (f <= p.s) return 0;
  if (f < p.l) return AT_LAND * easeInOut((f - p.s) / (p.l - p.s));
  return AT_LAND + (1 - AT_LAND) * clamp01((f - p.l) / Math.max(1, p.b - p.l));
}

/** the camera at frame f: `base` is the shot's authored framing (the landing pose for push/look/rise, the end pose for pull) */
export function applyGuide(base: GCam, p: GuidePlan, f: number): GCam {
  const k = guideK(p, f);
  const toward = (c: GCam, t: number): GCam => ({ ...c, pos: lerp3(c.pos, c.look, t) });
  switch (p.kind) {
    case "push": case "punch": case "hold": {
      // starts `amount` further back and arrives at the authored framing: compositions stay as designed
      const back: GCam = { ...base, pos: lerp3(base.pos, base.look, -p.amount) };
      return toward(back, (k * p.amount) / (1 + p.amount)); // k = 1 lands exactly on base.pos
    }
    case "pull": return toward(base, p.amount * (1 - k));
    case "look": {
      const to = p.to ?? base;
      return { pos: lerp3(base.pos, to.pos, k), look: lerp3(base.look, to.look, k), fov: lerp(base.fov, to.fov, k) };
    }
    case "rise": {
      const d = Math.hypot(base.pos[0] - base.look[0], base.pos[1] - base.look[1], base.pos[2] - base.look[2]);
      return { ...base, pos: [base.pos[0], base.pos[1] - p.amount * d * (1 - k), base.pos[2]] };
    }
  }
}

/** Plan every shot of an episode from its beats, with per-shot overrides (index -> options). */
export function guideShots<S extends { a: number; b: number }>(shots: S[], beats: Beat[], over: Record<number, GuideOpts> = {}): GuidePlan[] {
  return shots.map((s, i) => planGuide(s, beats, over[i] ?? {}));
}

/** emphasis words, for captions (show them in the stake colour) */
export const emphWords = (beats: Beat[]) => new Set(beats.map((b) => b.emph.w.toLowerCase()));
