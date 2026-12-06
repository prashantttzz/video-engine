// Look stage (premium pass): runs LAST, after the colour grade, in display (sRGB) space.
//   1. tone lift per light: x' = lift + (1 - lift) * x^gamma per channel. gamma < 1 opens shadows and mids while
//      black and white stay put; `lift` stops night darks crushing to pure black (reference: under 0.08 luma on
//      ~2 % of pixels, Ep 05 night shots had 18 %).
//   2. saturation around luma (gamma < 1 per channel desaturates slightly; this puts the colour back).
//   3. cine (opt-in, all 0 = bit-exact off): highlight shoulder (soft roll-off above 0.8 instead of a hard clip), a soft
//      vignette, and fine luma-weighted film grain (heaviest in the mids, none in pure black or white).
//   4. triangular dither of +-1 code value, seeded per frame, so dark gradients (night skies, fog) do not band
//      when the canvas quantises to 8 bits and H.264 encodes them.
import { Effect, BlendFunction } from "postprocessing";
import { Uniform, Vector3 } from "three";

export type LookParams = { lift: number; gamma: number; sat: number };
/** cinematic extras: vignette 0..1 (corner darkening), shoulder 0..1 (highlight roll-off mix), grain (code values of noise, ~2-4) */
export type Cine = { vignette: number; shoulder: number; grain: number };
export const LOOK_NEUTRAL: LookParams = { lift: 0, gamma: 1, sat: 1 };

const frag = /* glsl */ `
uniform vec3 lookP;      // x = lift, y = gamma, z = saturation
uniform float lookDither; // code values (0 = off)
uniform float lookSeed;
uniform vec3 lookCine;   // x = vignette, y = highlight shoulder, z = grain (code values)
vec3 lookEnc(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 lookDec(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
float lookHash(vec2 p) { p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = lookEnc(inputColor.rgb);
  c = lookP.x + (1.0 - lookP.x) * pow(c, vec3(lookP.y));
  float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = clamp(vec3(y) + lookP.z * (c - vec3(y)), 0.0, 1.0);
  if (lookCine.y > 0.0) {
    vec3 hi = vec3(0.8) + 0.2 * (1.0 - exp(-max(c - 0.8, 0.0) / 0.2));
    c = mix(c, mix(c, hi / 0.9264, step(0.8, c)), lookCine.y);
  }
  vec2 vq = uv - 0.5; vq.x *= 0.5625;
  c *= 1.0 - lookCine.x * smoothstep(0.18, 0.62, length(vq)) * smoothstep(0.18, 0.62, length(vq));
  vec2 px = gl_FragCoord.xy + lookSeed * vec2(17.0, 31.0);
  if (lookCine.z > 0.0) {
    float gy = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float gn = lookHash(px * 0.7 + 3.1) + lookHash(px * 0.7 + 129.7) - 1.0;
    c += lookCine.z / 255.0 * gn * (0.35 + 0.65 * 4.0 * gy * (1.0 - gy));
  }
  c += lookDither / 255.0 * (lookHash(px) + lookHash(px + 71.3) - 1.0);
  outputColor = vec4(lookDec(clamp(c, 0.0, 1.0)), inputColor.a);
}`;

export class LookEffect extends Effect {
  constructor(p: LookParams = LOOK_NEUTRAL, dither = 1, cine?: Cine) {
    super("LookEffect", frag, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, Uniform>([
        ["lookP", new Uniform(new Vector3(p.lift, p.gamma, p.sat))],
        ["lookDither", new Uniform(dither)],
        ["lookSeed", new Uniform(0)],
        ["lookCine", new Uniform(new Vector3(cine?.vignette ?? 0, cine?.shoulder ?? 0, cine?.grain ?? 0))],
      ]),
    });
  }
  set(p: LookParams) { (this.uniforms.get("lookP")!.value as Vector3).set(p.lift, p.gamma, p.sat); }
  set seed(v: number) { this.uniforms.get("lookSeed")!.value = v % 997; }
}
