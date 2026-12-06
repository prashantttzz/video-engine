// Camera moves on top of an episode's authored cameras (reference study: out/ref_japan, memory
// reference-video-japan-analysis). The reference never holds a locked frame: almost every shot opens offset from
// its final framing and eases into it (median zoom ~21 %/s, pan ~8 % of the width per second, vs our creep at
// 2.5 %/s and 0.4 %/s). Here the authored camera stays the LANDING pose, so compositions, eyelines and caption
// space are unchanged; the move only decides where the shot starts and how it settles.
//   push  - starts wider and dollies in (the reference's default). The camera backs up at most MAX_BACK metres; the
//           rest of the framing change is a lens zoom, so nothing can come between the camera and the subject
//           (a pure dolly put the giant hand in front of the lens on Ep 05 shots 1 and 3)
//   arc   - orbits the look point around the vertical axis
//   crane - starts higher and descends into the framing
//   truck - starts offset sideways and slides in
// Pure function of the frame (no state), so it stays deterministic across render chunks.
export type V3 = [number, number, number];
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
export type MoveKind = "push" | "arc" | "crane" | "truck" | "none";
export type Move = { kind: MoveKind; amount?: number; dir?: 1 | -1; land?: number; /** push only: max metres the camera may back up (default MAX_BACK; 0 = pure lens zoom) */ back?: number };
type ShotTiming = { id: number; a: number; b: number };

export type MoveOptions = {
  /** default on; inputProps `{ cam: { moves: false } }` (or true) overrides for A/B stills */
  on?: boolean;
  /** per-shot overrides by shot id ("none" for shots that must stay as authored) */
  overrides?: Record<number, Move | MoveKind>;
  /** look distance (m) above which a shot counts as wide: smaller pushes, no trucks (no backing through walls) */
  wide?: number;
  /** gentle mode: every shot gets only a slight lens push-in (6 %, 4 % wide) spread over the whole shot, easing in and
   *  out (starts still after the cut); the camera never moves, so sets, lights and foreground stay exactly as authored */
  gentle?: boolean;
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** ease-out cubic: fast start, soft landing, and still moving through most of the shot like the reference */
export const settle = (u: number) => 1 - (1 - clamp01(u)) ** 3;
/** metres a push may back the camera up before the rest becomes lens zoom */
export const MAX_BACK = 0.6;

/** deterministic per-shot pick: mostly pushes, like the reference (~60 % push, 20 % arc, 10 % crane, 10 % truck) */
const hash = (n: number) => { let x = (n * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; };
export function autoMove(id: number, wide: boolean): Move {
  const r = hash(id), dir: 1 | -1 = hash(id + 977) < 0.5 ? 1 : -1;
  if (r < 0.6) return { kind: "push", dir };
  if (r < 0.8) return { kind: "arc", dir };
  if (r < 0.9 || wide) return { kind: "crane", dir };
  return { kind: "truck", dir };
}
/** default strength per kind (push: extra distance fraction; arc: degrees; crane/truck: fraction of look distance) */
const AMOUNT: Record<Exclude<MoveKind, "none">, [number, number]> = { push: [0.42, 0.16], arc: [14, 9], crane: [0.16, 0.08], truck: [0.22, 0.1] }; // [normal, wide]

/** Offset a landing camera by a move. k = 1 at the start of the move, 0 once it has landed. */
export function offsetCam(c: Cam, m: Move, k: number, wide: boolean): Cam {
  if (m.kind === "none" || k <= 0) return c;
  const amt = m.amount ?? AMOUNT[m.kind][wide ? 1 : 0], dir = m.dir ?? 1;
  const d: V3 = [c.pos[0] - c.look[0], c.pos[1] - c.look[1], c.pos[2] - c.look[2]];
  const L = Math.hypot(...d) || 1;
  if (m.kind === "push") {
    // framing scale at the look point: (L + back) * tan(fov'/2) = (1 + amt k) * L * tan(fov/2)
    const scale = 1 + amt * k, back = Math.min(m.back ?? MAX_BACK, (scale - 1) * L), s = (L + back) / L;
    const t = (scale * L * Math.tan((c.fov * Math.PI) / 360)) / (L + back), fov = (360 / Math.PI) * Math.atan(t);
    return { ...c, fov, pos: [c.look[0] + d[0] * s, c.look[1] + d[1] * s, c.look[2] + d[2] * s] };
  }
  if (m.kind === "arc") {
    const a = ((amt * Math.PI) / 180) * k * dir, cs = Math.cos(a), sn = Math.sin(a);
    return { ...c, pos: [c.look[0] + d[0] * cs - d[2] * sn, c.pos[1], c.look[2] + d[0] * sn + d[2] * cs] };
  }
  if (m.kind === "crane") {
    const h = amt * L * k;
    return { ...c, pos: [c.pos[0], c.pos[1] + h, c.pos[2]], look: [c.look[0], c.look[1] + 0.25 * h, c.look[2]] };
  }
  // truck: sideways along the camera's horizontal right vector; the look point follows at 60 %
  const h = Math.hypot(d[0], d[2]) || 1, rx = -d[2] / h, rz = d[0] / h, t = amt * L * k * dir;
  return { ...c, pos: [c.pos[0] + rx * t, c.pos[1], c.pos[2] + rz * t], look: [c.look[0] + rx * t * 0.6, c.look[1], c.look[2] + rz * t * 0.6] };
}

/** Wrap an episode's camAt with the moves. The move runs over `land` (default 85 %) of the shot, then holds the
 *  authored camera (whose own slow creep keeps running), so every shot moves and still reads at the end. */
export function withMoves(camAt: (id: number, f: number) => Cam, shots: ShotTiming[], opts: MoveOptions & { inputOn?: boolean } = {}) {
  const on = opts.inputOn ?? opts.on ?? true;
  if (!on) return camAt;
  const wideAt = opts.wide ?? 14;
  const moves = new Map<number, { m: Move; wide: boolean }>();
  return (id: number, f: number): Cam => {
    const c = camAt(id, f), s = shots[id - 1];
    if (!s) return c;
    let mw = moves.get(id);
    if (!mw) {
      // classify the shot by its landing camera so the pick stays the same on every frame
      const c0 = camAt(id, s.b - 1), wide = Math.hypot(c0.pos[0] - c0.look[0], c0.pos[1] - c0.look[1], c0.pos[2] - c0.look[2]) > wideAt;
      const o = opts.overrides?.[id];
      const auto: Move = opts.gentle ? { kind: "push", amount: wide ? 0.04 : 0.06, back: 0, land: 1 } : autoMove(id, wide);
      mw = { m: o ? (typeof o === "string" ? { kind: o } : o) : auto, wide };
      moves.set(id, mw);
    }
    const dur = Math.max(1, s.b - s.a), land = Math.max(12, (mw.m.land ?? 0.85) * dur);
    const u = Math.max(0, Math.min(1, (f - s.a) / land));
    return offsetCam(c, mw.m, opts.gentle ? 1 - u * u * (3 - 2 * u) : 1 - settle(u), mw.wide); // gentle: smoothstep
  };
}
