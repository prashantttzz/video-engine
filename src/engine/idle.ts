// Idle life for character cards (reference study: characters never freeze). Applied to the card mesh in 3D, not to
// the 2D drawing, so the cached card textures are reused: a slow breath (height +-1 %) and a weight shift (lean
// +-0.7 deg about the feet), each character on its own phase from its identity, so a crowd never moves in sync.
// Pure function of the frame number.
const hashStr = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; };
export type Idle = { sy: number; roll: number };
export function idle(f: number, who: string, amount = 1): Idle {
  const a = hashStr(who) * Math.PI * 2, b = hashStr(who + "#w") * Math.PI * 2, two = Math.PI * 2;
  const breath = Math.sin((two * f) / (30 * 3.4) + a);        // ~3.4 s breath
  const shift = Math.sin((two * f) / (30 * 5.2) + b) * 0.8 + Math.sin((two * f) / (30 * 2.3) + a) * 0.2; // slow sway + a little life
  return { sy: 1 + 0.01 * amount * breath, roll: 0.012 * amount * shift };
}
/** the character identity inside a person card key (`F|<outfit>|<opts>` / `S|<outfit>|<opts>`), null for other cards */
export const whoOfKey = (key: string) => (key[1] === "|" && (key[0] === "F" || key[0] === "S") ? key.split("|")[1] : null);
