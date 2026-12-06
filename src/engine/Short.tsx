// Shared render shell for THE LAST FORMULA shorts (Ep 01 Part 2 onward). Each episode passes its World, story timeline
// and grade module to makeShort(); the post chain, composer, depth of field and crossfade layering live here once.
// One three.js world (world.ts) posed per frame from the story timeline (story.ts). Post chain (look-match pass):
//   InkPass (world ink lines, own pass) -> lens blur pre + main (thin-lens DOF per shot from dofAt) ->
//   [bloom (emissive only) + lens glare + NEUTRAL tone mapping + colour grade] (one merged EffectPass), MSAA 4.
// Ink runs before the DOF so lines blur with what they belong to; bloom after the DOF so glows defocus with their
// source; the grade is display-referred, so it comes after tone mapping. Every pixel-sized parameter is specified at
// 1080x1920 and scaled with the output size, so stills at --scale 0.5 and the 1440x2560 final match.
// Place changes crossfade by stacking a second canvas for the fade frames; the hook ends on a 6-frame white flash.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, BloomEffect, Effect, EffectComposer, EffectPass, Pass, RenderPass, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "./ink";
import { LensBlur, GrainEffect } from "./lensblur";
import { GlareEffect } from "./glare";
import { Cine, LookEffect, LookParams } from "./look";

/** Opt-in anti-aliasing (ShortConfig.aa). Omitted fields keep the previous behaviour, so older episodes stay bit-exact. */
export type AAOptions = {
  /** ink outline buffer supersample factor (1 = off, 2 = recommended): true sub-pixel line edges (engine/ink.ts) */
  ink?: number;
  /** MSAA samples of the main scene buffer (default 4; 8 measured at +0.5 % closer to the 2x reference: not worth it) */
  msaa?: number;
  /** SMAA on the finished, graded image. Measured on Ep 7: no gain over `ink: 2` (error vs a 2x reference 1.098 vs 1.087), so off */
  smaa?: boolean;
};
const aaOptions = (cfg?: AAOptions): AAOptions => ({ ...(cfg ?? {}), ...((getInputProps() as { post?: { aa?: AAOptions } }).post?.aa ?? {}) });

/** A/B switches for test stills only (Remotion inputProps `{ post: { ink: false, ... } }`); everything is on by default. */
type PostToggles = { ink: boolean; lens: boolean; pre: boolean; bloom: boolean; grade: boolean; grain: boolean };
const toggles = (): PostToggles => ({ ink: true, lens: true, pre: true, bloom: true, grade: true, grain: false, ...((getInputProps() as { post?: Partial<PostToggles> }).post ?? {}) });

/** Bloom for emissive sources only (depth.md 6.4). Its MIP chain always starts at 540x960 (half of 1080x1920),
 *  whatever the output size, so the glow keeps the same size relative to the frame (e-fold ~30 px at 1080p,
 *  ~1.5 % of the frame height) at 540, 1080 and 1440 widths. ADD blend: HDR-safe (SCREEN darkens values > 1). */
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

/** Story time in 30 fps frames. The timelines are authored at 30 fps; a 60 fps composition (the "cine" variant) runs the
 *  same story on half-frames (f = 1450.5, ...), so every pose, camera and crossfade is simply sampled twice as often.
 *  At 30 fps this is exactly useCurrentFrame(). */
const useStoryFrame = () => { const f = useCurrentFrame(); return (f * 30) / useVideoConfig().fps; };

const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();

/** The composer is built synchronously (useMemo), not with @react-three/postprocessing's <EffectComposer>: v3 of that
 *  builds its composer in an effect + state update, so Remotion's first advance() of a frame ran before it existed.
 *  Its priority-1 frame callback still suppressed R3F's own render, and every still came out empty.
 *  Each stage is its own pass (the ink Pass, each lens Effect alone), and consecutive trailing Effects merge into one EffectPass. */
export const SyncComposer: React.FC<{ stages: (Pass | Effect | Effect[])[]; multisampling: number }> = ({ stages, multisampling }) => {
  const { gl, scene, camera } = useThree();
  const composer = useMemo(() => {
    const c = new EffectComposer(gl, { multisampling, frameBufferType: THREE.HalfFloatType });
    c.addPass(new RenderPass(scene, camera));
    for (const s of stages) c.addPass(s instanceof Pass ? s : new EffectPass(camera, ...(Array.isArray(s) ? s : [s])));
    return c;
  }, [gl, scene, camera, stages, multisampling]);
  useEffect(() => () => {
    // dispose only the composer's own buffers and wrapper passes; the effects and the ink pass belong to Inner
    for (const p of composer.passes) if (p instanceof EffectPass || p instanceof RenderPass) p.dispose();
    composer.inputBuffer.dispose(); composer.outputBuffer.dispose();
  }, [composer]);
  const size = useMemo(() => new THREE.Vector2(-1, -1), []);
  const now = useMemo(() => new THREE.Vector2(), []);
  useFrame(() => {
    gl.getSize(now);
    if (!now.equals(size)) { composer.setSize(now.x, now.y); size.copy(now); }
    composer.render();
  }, 1);
  return null;
};

type Vec3 = [number, number, number];
/** What the shell needs from an episode's World (world.ts). */
export type ShortWorld = {
  root: THREE.Group;
  glares: Parameters<GlareEffect["set"]>[0];
  leak: Parameters<GlareEffect["set"]>[1];
  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): THREE.Vector3;
};
/** An episode's grade module (engine/grade.ts or an older episode's own copy). */
export type GradeModule<L extends string> = {
  GradeEffect: new (p: never, amount?: number) => Effect;
  GRADES: Record<L, unknown>;
  GRADE_STRENGTH: Record<L, number>;
  gradeFor: (fx: never, light: L) => void;
};
export type ShortConfig<Kit, L extends string> = {
  label: string; // delayRender label
  loadKit: () => Promise<Kit>;
  makeWorld: (kit: Kit) => ShortWorld;
  shots: { light: L }[];
  layersAt: (f: number) => { id: number; alpha: number }[];
  dofAt: (f: number) => { cInf: number; focus?: (f: number) => Vec3 | readonly number[] };
  grade: GradeModule<L>;
  flashAt: number;
  background?: string;
  /** premium look stage after the grade (engine/look.ts): tone lift per light + dither; omit to keep the old look */
  look?: { params: Partial<Record<L, LookParams>>; dither?: number; cine?: Cine };
  /** opt-in anti-aliasing (omit = off, previous episodes stay bit-exact), see AAOptions */
  aa?: AAOptions;
  /** episode-specific full-frame overlays drawn above the flash (e.g. a fade to black); null when off */
  overlay?: (f: number) => React.ReactNode;
};

export function makeShort<Kit, L extends string>(cfg: ShortConfig<Kit, L>): React.FC {
  const useKit = () => {
    const [kit, setKit] = useState<Kit | null>(null);
    const [handle] = useState(() => delayRender(cfg.label));
    useEffect(() => { cfg.loadKit().then((k) => { setKit(k); continueRender(handle); }); }, [handle]);
    return kit;
  };

  const Inner: React.FC<{ id: number; kit: Kit }> = ({ id, kit }) => {
    const f = useStoryFrame();
    const { camera, scene } = useThree();
    const world = useMemo(() => cfg.makeWorld(kit), [kit]);
    const target = useMemo(() => new THREE.Vector3(), []);
    const on = useMemo(toggles, []);
    const aa = useMemo(() => aaOptions(cfg.aa), []);
    const G = cfg.grade;
    const fx = useMemo(() => ({
      ink: new InkPass(scene, camera as THREE.PerspectiveCamera, aa.ink ? { supersample: aa.ink } : {}),
      lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
      bloom: makeBloom(),
      glare: new GlareEffect(),
      tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
      grade: new G.GradeEffect(G.GRADES["day" as L] as never, G.GRADE_STRENGTH["day" as L]),
      look: cfg.look ? new LookEffect(undefined, cfg.look.dither ?? 1, cfg.look.cine) : null,
      smaa: aa.smaa ? new SMAAEffect({ preset: SMAAPreset.HIGH }) : null,
      grain: new GrainEffect({ amount: 0.025, cellPx: 1.5 }), // film grain, OFF by default (inputProps post.grain): the reference measures no grain and it quadruples the file size
    }), [camera, scene, G]);
    useEffect(() => () => fx.ink.dispose(), [fx]);
    const stages = useMemo(() => {
      const st: (Pass | Effect | Effect[])[] = [];
      if (on.ink) st.push(fx.ink);
      if (on.lens && on.pre) st.push(fx.lens.pre);
      if (on.lens) st.push(fx.lens.main);
      st.push([...(on.bloom ? [fx.bloom] : []), fx.glare, fx.tone, ...(on.grade ? [fx.grade] : []), ...(fx.look ? [fx.look] : []), ...(on.grain ? [fx.grain] : [])]);
      if (fx.smaa) st.push(fx.smaa);
      return st;
    }, [fx, on]);
    const post = <SyncComposer stages={stages} multisampling={aa.msaa ?? 4} />;
    const cam = camera as THREE.PerspectiveCamera;
    target.copy(world.update(id, f, cam, scene));
    noInkFallback(world.root);
    // thin-lens focus: distance along the view axis to the shot's focus point (default: the camera's look target)
    const d = cfg.dofAt(f);
    cam.getWorldDirection(fwd);
    if (d.focus) { const p = d.focus(f); fpt.set(p[0], p[1], p[2]); } else fpt.copy(target);
    fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd));
    fx.lens.cInf = d.cInf;
    G.gradeFor(fx.grade as never, cfg.shots[id - 1].light);
    fx.glare.set(world.glares, world.leak);
    fx.grain.seed = f; // deterministic per frame
    if (fx.look) { const lp = cfg.look!.params[cfg.shots[id - 1].light]; if (lp) fx.look.set(lp); fx.look.seed = f; }
    return (
      <>
        <primitive object={world.root} dispose={null} />
        {post}
      </>
    );
  };

  /** test stills only: inputProps `{ post: { dpr: 0.5 } }` forces the WebGL buffer size (R3F clamps dpr to >= 1 by default) */
  const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
  const ShotView: React.FC<{ id: number; kit: Kit; alpha: number }> = ({ id, kit, alpha }) => (
    <AbsoluteFill style={{ opacity: alpha }}>
      <ThreeCanvas width={1080} height={1920} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
        camera={{ fov: 40, near: 0.2, far: 1500 }}>
        <Inner id={id} kit={kit} />
      </ThreeCanvas>
    </AbsoluteFill>
  );

  const Short: React.FC = () => {
    const f = useStoryFrame();
    const kit = useKit();
    if (!kit) return null;
    const flash = f >= cfg.flashAt && f < cfg.flashAt + 6 ? [1, 0.85, 0.65, 0.45, 0.25, 0.1][Math.floor(f - cfg.flashAt)] : 0;
    return (
      <AbsoluteFill style={{ background: cfg.background ?? "#0b0d1a" }}>
        {cfg.layersAt(f).map((l, i) => <ShotView key={i ? "over" : "base"} id={l.id} kit={kit} alpha={l.alpha} />)}
        {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
        {cfg.overlay?.(f)}
      </AbsoluteFill>
    );
  };
  return Short;
}
