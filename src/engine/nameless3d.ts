// A walking Nameless as a real 3D body (opt-in; Ep 7 template lfe06v4). Owner 2026-11-26: "monster walking frames are
// cooked": the flat card giants slid down the street as cut-outs with block legs. Same design as the card (toon.ts
// nameless(), owner rules 2026-11-22): a perfectly round pure-black head with ONE big green human eye, a black bell-shaped
// body, long thin legs and arms, no outline (NOINK layer) and no glow. Built in the card's design units (1 unit =
// 0.00216 m at scale 1, soles at y 0, head centre 800 units up) so `scale` matches the cards' GS4. Walk: legs swing from
// the hips, knees bend on the passing leg, the body bobs twice per cycle and rolls a little, the arms swing opposite,
// the head lags the body. A pure function of the pose passed in.
import * as THREE from "three";
import { NOINK } from "./ink";
import { twoTone } from "./shade";

const U = 0.00216;
let blackM: THREE.Material | null = null, eyeW: THREE.Material | null = null, irisM: THREE.Material | null = null, pupilM: THREE.Material | null = null, hiM: THREE.Material | null = null;
const mats = () => {
  if (!blackM) {
    blackM = twoTone(new THREE.MeshPhongMaterial({ color: "#09090d", specular: "#5a6078", shininess: 7 }));
    eyeW = new THREE.MeshBasicMaterial({ color: new THREE.Color("#f4f1ea").multiplyScalar(0.92) });
    irisM = new THREE.MeshBasicMaterial({ color: "#3f9e4a" });
    pupilM = new THREE.MeshBasicMaterial({ color: "#040404" });
    hiM = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  }
  return { black: blackM!, eyeW: eyeW!, iris: irisM!, pupil: pupilM!, hi: hiM! };
};
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, cast = true) => {
  const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = false; o.layers.set(NOINK); parent.add(o); return o;
};
/** a tapered limb segment from the pivot downward (length L, radius r0 at the top, r1 at the bottom), with a joint ball */
const segment = (parent: THREE.Object3D, L: number, r0: number, r1: number, m: THREE.Material) => {
  const piv = new THREE.Group(); parent.add(piv);
  const g = new THREE.CylinderGeometry(r1, r0, L, 14, 1, true); g.translate(0, -L / 2, 0); mesh(g, m, piv);
  mesh(new THREE.SphereGeometry(r0, 14, 10), m, piv);
  const end = new THREE.Group(); end.position.y = -L; piv.add(end); mesh(new THREE.SphereGeometry(r1, 12, 8), m, end);
  return { piv, end };
};

export type NamelessPose = { x: number; y?: number; z: number; yaw: number; scale: number; t: number; walk: number; eye?: number; visible: boolean };

export class Nameless3D {
  root = new THREE.Group();
  private body = new THREE.Group(); private head = new THREE.Group();
  private legs: { hip: THREE.Group; knee: THREE.Group }[] = []; private arms: THREE.Group[] = [];
  private lid: THREE.Mesh;
  constructor(parent: THREE.Object3D) {
    const M = mats();
    parent.add(this.root); this.root.visible = false;
    this.root.add(this.body);
    // bell-shaped body (lathe in design units, flattened front to back)
    const prof: [number, number][] = [[0, 95], [70, 102], [130, 125], [158, 170], [154, 380], [146, 600], [138, 668], [112, 704], [70, 724], [0, 728]];
    const lg = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 40); lg.scale(1, 1, 0.72);
    mesh(lg, M.black, this.body);
    // head on a neck pivot
    this.head.position.y = 720; this.body.add(this.head);
    mesh(new THREE.SphereGeometry(108, 40, 28).translate(0, 80, 0), M.black, this.head);
    // the eye on the front (+z): sclera, iris, pupil, a catchlight, an upper lid (black, slides down to blink / close)
    const eye = new THREE.Group(); eye.position.set(0, 84, 96); this.head.add(eye);
    mesh(new THREE.SphereGeometry(1, 28, 18).scale(38, 33, 12), M.eyeW, eye, false);
    mesh(new THREE.CircleGeometry(21, 28).translate(0, 0, 12.4), M.iris, eye, false);
    mesh(new THREE.CircleGeometry(9, 20).translate(0, 0, 12.6), M.pupil, eye, false);
    mesh(new THREE.CircleGeometry(4, 12).translate(-7, 7, 12.8), M.hi, eye, false);
    this.lid = mesh(new THREE.SphereGeometry(1, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2).scale(40, 35, 14), M.black, eye, false);
    // legs: hips under the body, thigh + shin, small feet
    for (const s of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(s * 40, 150, 0); this.body.add(hip);
      const th = segment(hip, 80, 13, 10, M.black), sh = segment(th.end, 74, 10, 8, M.black);
      mesh(new THREE.SphereGeometry(1, 12, 8).scale(11, 6, 20).translate(0, -2, 8), M.black, sh.end);
      this.legs.push({ hip, knee: th.end });
      (th.end as THREE.Group).userData.shin = sh.piv;
    }
    // arms: long and thin, hanging just outside the body, with a narrow hand and long fingers
    for (const s of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(s * 128, 660, 0); this.body.add(sh);
      const up = segment(sh, 230, 13, 10, M.black), lo = segment(up.end, 220, 10, 7, M.black);
      lo.piv.rotation.x = -0.12;
      mesh(new THREE.SphereGeometry(1, 12, 8).scale(9, 20, 6).translate(0, -18, 0), M.black, lo.end);
      for (let k = 0; k < 4; k++) { const f = segment(lo.end, 46 - Math.abs(k - 1.5) * 6, 3, 2, M.black); f.piv.position.set((k - 1.5) * 5, -30, 0); f.piv.rotation.z = (k - 1.5) * 0.08; f.piv.rotation.x = -0.15; }
      sh.rotation.z = s * 0.06;
      this.arms.push(sh);
    }
  }
  pose(p: NamelessPose) {
    this.root.visible = p.visible;
    if (!p.visible) return;
    const s = p.scale * U, w = p.walk, T = 2.4, ph = (p.t / T) * Math.PI * 2; // one stride cycle = 2.4 s (a step every 1.2 s)
    this.root.position.set(p.x, (p.y ?? 0), p.z); this.root.rotation.set(0, p.yaw, 0); this.root.scale.setScalar(s);
    const bob = w * 10 * Math.abs(Math.sin(ph)), roll = w * 0.025 * Math.sin(ph);
    this.body.position.y = bob; this.body.rotation.set(w * 0.035, 0, roll);
    this.legs.forEach((L, i) => {
      const a = Math.sin(ph + i * Math.PI), lift = Math.max(0, Math.cos(ph + i * Math.PI));
      L.hip.rotation.x = -w * 0.34 * a;
      (L.knee.userData.shin as THREE.Group).rotation.x = w * 0.55 * lift;
    });
    this.arms.forEach((A, i) => { A.rotation.x = w * 0.22 * Math.sin(ph + i * Math.PI + Math.PI); });
    this.head.rotation.set(-w * 0.03 * Math.sin(ph * 2 - 0.6), 0, -roll * 0.6);
    const e = THREE.MathUtils.clamp(p.eye ?? 1, 0, 1); this.lid.rotation.x = -Math.PI / 2 + (1 - e) * 1.25; this.lid.visible = e < 0.98;
  }
}
