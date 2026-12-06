// Lens glare and light leak (user 2026-11-22: "make the light trace around the frame ... sun glare, not completely
// flat"). Additive HDR light added before tone mapping (so it blooms and rolls off like the real thing):
//   - up to two sources (the brightest practical lights near or inside the frame, projected to screen by world.ts):
//     a tight core glow, a broad soft wash and a thin horizontal streak; a source just outside the frame washes its edge
//   - a leak: a soft wash creeping in from the frame edge on the key-light side, coloured by the scene's light
import { Effect } from "postprocessing";
import { Uniform, Vector2, Vector3, Vector4 } from "three";

const frag = /* glsl */ `
uniform vec2 gPos0; uniform vec2 gPos1; uniform vec3 gCol0; uniform vec3 gCol1; uniform float gAsp;
uniform vec4 gLeak; uniform vec3 gLeakCol;
vec3 glareOf(vec2 uv, vec2 pos, vec3 col) {
  vec2 d = uv - pos; d.x *= gAsp; float r = length(d);
  float core = exp(-r * r / 0.0035), wash = exp(-r / 0.22), streak = exp(-abs(d.y) * 120.0) * exp(-abs(d.x) * 4.0);
  return col * (0.8 * core + 0.32 * wash + 0.3 * streak);
}
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 add = glareOf(uv, gPos0, gCol0) + glareOf(uv, gPos1, gCol1);
  float e = dot((uv - 0.5) * vec2(gAsp, 1.0), normalize(gLeak.xy + 1e-5));     // distance toward the leak edge
  add += gLeakCol * gLeak.z * pow(smoothstep(0.05, 0.56, e), 2.2);
  outputColor = vec4(inputColor.rgb + add, inputColor.a);
}`;

export type Glare = { uv: [number, number]; col: [number, number, number] };
export class GlareEffect extends Effect {
  constructor() {
    super("GlareEffect", frag, {
      uniforms: new Map<string, Uniform>([
        ["gPos0", new Uniform(new Vector2(-9, -9))], ["gPos1", new Uniform(new Vector2(-9, -9))],
        ["gCol0", new Uniform(new Vector3())], ["gCol1", new Uniform(new Vector3())], ["gAsp", new Uniform(1080 / 1920)],
        ["gLeak", new Uniform(new Vector4(1, 0.3, 0, 0))], ["gLeakCol", new Uniform(new Vector3())],
      ]),
    });
  }
  set(g: Glare[], leak: { dir: [number, number]; k: number; col: [number, number, number] }) {
    const u = this.uniforms;
    for (let i = 0; i < 2; i++) {
      const s = g[i];
      (u.get(`gPos${i}`)!.value as Vector2).set(...(s ? s.uv : [-9, -9] as [number, number]));
      (u.get(`gCol${i}`)!.value as Vector3).set(...(s ? s.col : [0, 0, 0] as [number, number, number]));
    }
    (u.get("gLeak")!.value as Vector4).set(leak.dir[0], leak.dir[1], leak.k, 0);
    (u.get("gLeakCol")!.value as Vector3).set(...leak.col);
  }
}
