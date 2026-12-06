// Character life helpers (opt-in, used by premium cards): easing, anticipation, overshoot springs, squash and stretch,
// a spring-lag follower for hair / scarf secondary motion, and the smooth tremble the owner asked for (LESSONS.md:
// "a tremble is a smooth 6-12 Hz offset ... growing over the beat; never a per-frame toggle"). Promoted from the card
// test (src/videos/chartest/Duo.tsx). Every function is a pure function of time, so render chunks agree.

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** smoothstep */
export const sm = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
/** smoother (C2) step for longer pose changes */
export const smr = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** eased change from a to b starting at t0, lasting dur seconds */
export const ease = (a: number, b: number, t: number, t0: number, dur = 0.3) => lerp(a, b, sm((t - t0) / dur));

/** damped spring kick after a change at t0: starts at 0, swings to +1-ish, settles (overshoot without a hold) */
export const kick = (t: number, t0: number, hz = 4.1, damp = 7) => (t < t0 ? 0 : Math.exp(-(t - t0) * damp) * Math.sin((t - t0) * hz * Math.PI * 2));

/** anticipation: a small move the other way during `lead` seconds before t0 (0 outside), peak -1 */
export const anticipate = (t: number, t0: number, lead = 0.12) => (t < t0 - lead || t > t0 ? 0 : -Math.sin((Math.PI * (t - (t0 - lead))) / lead));

/** an eased pose value with anticipation and overshoot: a -> b at t0 (the classic three-part move) */
export const pose = (a: number, b: number, t: number, t0: number, dur = 0.28, over = 0.12, ant = 0.08) => {
  const d = b - a;
  return a + d * sm((t - t0) / dur) + d * over * kick(t, t0 + dur * 0.6, 3.2, 6) + d * ant * anticipate(t, t0, 0.1);
};

/** squash and stretch for a card from a list of change times: [sx, sy] keeping area (sx = 1 / sqrt(sy) approx) */
export const squash = (t: number, changes: number[], amt = 0.035) => {
  let s = 0;
  for (const t0 of changes) s += kick(t, t0, 4.4, 7) - 0.4 * anticipate(t, t0, 0.08);
  const sy = 1 + amt * s;
  return [1 - (sy - 1) * 0.6, sy] as [number, number];
};

/** breathing: tiny vertical scale offset, ~0.2 Hz, per character phase i */
export const breath = (t: number, i = 0, amt = 0.006) => amt * Math.sin(t * 2.3 + i * 1.7);

/** a smooth tremble (rage / fear): sum of incommensurate sines at ~hz, amplitude amp, growing with `grow` (0..1) */
export const tremble = (t: number, amp: number, hz = 9, grow = 1, seed = 0) =>
  amp * grow * (0.62 * Math.sin(t * hz * 6.2832 + seed) + 0.28 * Math.sin(t * hz * 1.37 * 6.2832 + seed * 2.1) + 0.1 * Math.sin(t * hz * 2.11 * 6.2832 + seed * 3.7));

/** spring follower of a signal: what a soft part (hair, scarf tail) does when the head moves. Simulates a damped spring
 *  from `t - window` to `t` in fixed steps, starting at rest on the signal, so the result depends only on t.
 *  Returns follower - signal (the lag): feed it to Premium.swing (radians) after scaling. */
export const lagOf = (signal: (t: number) => number, t: number, opts: { hz?: number; zeta?: number; window?: number; step?: number } = {}) => {
  const { hz = 2.2, zeta = 0.35, window = 1.2, step = 1 / 60 } = opts;
  const w = hz * 2 * Math.PI;
  let t0 = t - window, x = signal(t0), v = 0;
  const n = Math.max(1, Math.round(window / step)), dt = window / n;
  for (let i = 0; i < n; i++) {
    t0 += dt;
    const target = signal(t0), a = w * w * (target - x) - 2 * zeta * w * v;
    v += a * dt; x += v * dt; // semi-implicit Euler: stable for these rates
  }
  return x - signal(t);
};
