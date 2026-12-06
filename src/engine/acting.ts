// Acting on beats, shared by every episode (from Ep 04's stage.ts, made an engine module after Ep 05 v1 lost it and
// the owner saw "no hand movement, no leg movement"). Reference study (references/reports/motion.md, memory
// engine-reference-frames): no idle loops; a pose lands 0-3 f before a stressed word and holds; head tilt +-5 deg,
// lean 3-8 deg, one arm acting while the other hangs, asymmetric; blinks cover expression swaps.
//   speaker  - a new lean / head tilt / arm on the first word of each line and on stressed words (>= 5 letters or ?/!,
//              at least 16 f apart). The arm follows what the line does: a question ends in a shrug, an order or a
//              warning points, a plea opens a hand, a "why" thinks; other beats alternate open hand / arm down.
//              The arm drops back 20 f after the line ends; the lean and head tilt hold.
//   listener - one reaction beat 4 f after someone else's line starts (lean toward, head turn); characters listed in
//              `guarded` fold their arms instead.
// Pure functions of the absolute frame. Gestures switch on the beat (1-frame swaps, like the reference); lean and head
// ease over 3 frames.
import type { FrontOpts, Vis } from "./toon";

export type Word = { w: string; s: number; e: number };
/** a quoted line in the voice: [first frame, last frame, who] */
export type Speak = [number, number, string];
export type Gesture = NonNullable<FrontOpts["gesture"]>;
export type Pose = { tilt: number; head: number; gesture?: Gesture };
export type ActingOpts = {
  fps: number;
  words: Word[];
  speak: Speak[];
  /** voice level (0..1) and mouth shape per frame, from the episode's voiceFx.json */
  fx: { lev: number[]; vis: string | string[] };
  /** characters who fold their arms when listening (stern, guarded) */
  guarded?: string[];
  /** per-line arm override by the line's first frame, e.g. { 1611: "point" } */
  arms?: Record<number, Gesture | "none">;
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
/** quantise (keeps the number of distinct card drawings, and so the texture cache, small) */
const q = (v: number, n: number) => Math.round(v * n) / n;
const hash = (who: string, n: number) => {
  let h = 7; for (const c of who) h = (h * 31 + c.charCodeAt(0)) % 9973;
  const v = Math.sin(h * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v);
};

/** what the arm does on a line, from its words */
const ORDER = /^(stay|go|sleep|never|run|stop|enough|look|listen|wait|kael)\b/i;
function lineArm(text: string): { first?: Gesture; last?: Gesture } {
  const t = text.trim(), core = t.replace(/^[^A-Za-z]+/, "");
  if (/^(please)\b/i.test(core)) return { first: "open" };
  if (/^why\b/i.test(core)) return { first: "think", last: "shrug" };
  if (/\?$/.test(t)) return { last: "shrug" };
  if (ORDER.test(core)) return { first: "point" };
  return {};
}

export function makeActing(o: ActingOpts) {
  const WF = o.words.map((w) => ({ f: Math.round(w.s * o.fps), w: w.w }));
  type Ev = { f: number; pose: (facing: number) => Pose; until?: number };
  const who = [...new Set(o.speak.map((x) => x[2]))];
  const ev: Record<string, Ev[]> = {};
  for (const w of who) ev[w] = [];
  const rest = (w: string) => (facing: number): Pose => ({ tilt: (facing || 1) * (0.8 + 1.4 * hash(w, 1)), head: (hash(w, 2) - 0.5) * 6 });
  for (const [a, b, sp] of o.speak) {
    const ws = WF.filter((x) => x.f >= a - 4 && x.f <= b);
    const plan = lineArm(ws.map((x) => x.w).join(" ")), forced = o.arms?.[a];
    let n = 0, last = -99;
    ws.forEach((x, i) => {
      const core = x.w.replace(/[^A-Za-z']/g, "");
      const isLast = i === ws.length - 1 && ws.length > 1;
      if (i > 0 && !isLast && !((core.length >= 5 || /[?!]$/.test(x.w)) && x.f - last >= 16)) return;
      if (isLast && !plan.last) return;
      const k = n++, r1 = hash(sp, k * 3 + 3), r2 = hash(sp, k * 3 + 4), r3 = hash(sp, k * 3 + 5), sg = k % 2 ? 1 : -1;
      let g: Gesture | undefined = isLast ? plan.last : k === 0 && plan.first ? plan.first : ([undefined, "open", "open", undefined, "point"] as const)[Math.floor(r3 * 5) % 5];
      if (forced) g = forced === "none" ? undefined : forced;
      ev[sp].push({ f: x.f - 2, until: b + 20, pose: (fc) => ({ tilt: (fc || 1) * (1.5 + 2.5 * r1) * (sg > 0 ? 1 : 0.4), head: sg * (3 + 3 * r2), gesture: g }) });
      last = x.f;
    });
    for (const w of who) if (w !== sp) {
      const fold = o.guarded?.includes(w);
      ev[w].push({ f: a + 4, until: b + 30, pose: (fc) => ({ tilt: (fc || 1) * 1.6, head: (fc || 1) * 4.5, gesture: fold ? "cross" : undefined }) });
    }
  }
  for (const w of who) ev[w].sort((x, y) => x.f - y.f);

  /** this character's pose on this absolute frame (its rest pose before its first beat) */
  const act = (w: string, f: number, facing = 0): Pose => {
    const list = ev[w] ?? [], r = rest(w)(facing);
    let i = -1;
    while (i + 1 < list.length && list[i + 1].f <= f) i++;
    if (i < 0) return r;
    const cur = list[i].pose(facing), prev = i > 0 ? list[i - 1].pose(facing) : r, k = smooth((f - list[i].f) / 3);
    return {
      tilt: q(prev.tilt + (cur.tilt - prev.tilt) * k, 4), head: q(prev.head + (cur.head - prev.head) * k, 4),
      gesture: list[i].until !== undefined && f > list[i].until! ? undefined : cur.gesture,
    };
  };
  /** talk level + mouth shape while this character's line plays (0 otherwise) */
  const voice = (w: string, f: number): { talk: number; vis: Vis } => {
    for (const [a, b, sp] of o.speak) if (sp === w && f >= a && f <= b) {
      const i = Math.max(0, Math.min(o.fx.lev.length - 1, f));
      return { talk: q(o.fx.lev[i], 12), vis: o.fx.vis[i] as Vis };
    }
    return { talk: 0, vis: "M" };
  };
  return { act, voice };
}
