// Procedural 3D gray prison rat rig: crouched torso, sniffing head, pink ears/nose, bead eyes, scampering paws, and 5-joint tail.
import * as THREE from 'three';

export interface RatPose {
  pos: THREE.Vector3;
  yaw: number;
  run?: number;      // phase speed / distance when scurrying; 0 = sitting still
  sit?: number;      // 0 = flat scurry, 1 = perched upright sitting at tunnel rim
  sniff?: number;    // clock (s) for nose/ear micro-twitches
  scale?: number;
}

export class GrayRat {
  readonly root = new THREE.Group();
  private bodyPivot = new THREE.Group();
  private head = new THREE.Group();
  private earL = new THREE.Mesh();
  private earR = new THREE.Mesh();
  private tailSegs: THREE.Group[] = [];
  private legs: THREE.Mesh[] = [];

  constructor(scene: THREE.Scene) {
    const furMat = new THREE.MeshStandardMaterial({ color: '#787d88', roughness: 0.78 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: '#9ca1ab', roughness: 0.82 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: '#df9aa4', roughness: 0.65 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#111216', roughness: 0.2, metalness: 0.1 });

    // Torso (pear shaped: haunches thicker, shoulders narrower)
    const rump = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 12), furMat);
    rump.scale.set(0.95, 0.88, 1.35);
    rump.position.set(0, 0.095, -0.03);
    rump.castShadow = rump.receiveShadow = true;
    this.bodyPivot.add(rump);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 10), furMat);
    chest.scale.set(0.92, 0.86, 1.2);
    chest.position.set(0, 0.085, 0.08);
    chest.castShadow = true;
    this.bodyPivot.add(chest);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 10), bellyMat);
    belly.scale.set(0.82, 0.55, 1.4);
    belly.position.set(0, 0.052, 0.02);
    this.bodyPivot.add(belly);

    // Head + pointed snout + bead eyes + pink ears
    this.head.position.set(0, 0.105, 0.155);
    this.bodyPivot.add(this.head);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), furMat);
    skull.scale.set(0.9, 0.84, 1.35);
    skull.position.set(0, 0.01, 0.02);
    skull.castShadow = true;
    this.head.add(skull);

    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.10, 14), furMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.002, 0.088);
    this.head.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), pinkMat);
    nose.position.set(0, 0.003, 0.138);
    this.head.add(nose);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), eyeMat);
      eye.position.set(side * 0.038, 0.028, 0.068);
      this.head.add(eye);

      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 14), pinkMat);
      ear.rotation.x = Math.PI / 2 - 0.35;
      ear.rotation.z = side * -0.45;
      ear.position.set(side * 0.048, 0.056, -0.005);
      this.head.add(ear);
      if (side < 0) this.earL = ear;
      else this.earR = ear;
    }

    // 4 paws
    const pawGeo = new THREE.SphereGeometry(0.026, 10, 8);
    pawGeo.scale(0.85, 0.65, 1.45);
    for (const [x, z] of [[-0.062, 0.09], [0.062, 0.09], [-0.078, -0.075], [0.078, -0.075]]) {
      const leg = new THREE.Mesh(pawGeo, pinkMat);
      leg.position.set(x, 0.018, z);
      this.bodyPivot.add(leg);
      this.legs.push(leg);
    }

    // 5-segment organic tapering pink tail attached cleanly at rump base
    let parent: THREE.Object3D = this.bodyPivot;
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      g.position.set(0, i === 0 ? 0.052 : 0, i === 0 ? -0.14 : -0.064);
      const r0 = 0.015 * (1 - i * 0.16);
      const r1 = 0.015 * (1 - (i + 1) * 0.16);
      const joint = new THREE.Mesh(new THREE.SphereGeometry(r0, 8, 6), pinkMat);
      g.add(joint);
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 0.068, 10), pinkMat);
      seg.rotation.x = Math.PI / 2;
      seg.position.set(0, 0, -0.034);
      g.add(seg);
      parent.add(g);
      this.tailSegs.push(g);
      parent = g;
    }

    // Fine ink whiskers on cheeks
    const wMat = new THREE.MeshBasicMaterial({ color: '#141016' });
    for (const side of [-1, 1]) {
      for (const wy of [-0.008, 0.006]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0012, 0.095, 4), wMat);
        w.rotation.z = side * (Math.PI / 2 - 0.18);
        w.rotation.y = side * -0.25;
        w.position.set(side * 0.058, 0.004 + wy, 0.105);
        this.head.add(w);
      }
    }

    this.root.add(this.bodyPivot);
    scene.add(this.root);
  }

  set(p: RatPose) {
    const sc = p.scale ?? 1.0;
    const t = p.sniff ?? 0;
    const sit = p.sit ?? 0;
    const run = p.run ?? 0;
    this.root.position.copy(p.pos);
    this.root.rotation.y = p.yaw;
    this.root.scale.setScalar(sc);

    // Scurry bob or sit alert upright
    const hop = run > 0 ? Math.abs(Math.sin(run * 14)) * 0.026 : 0;
    this.bodyPivot.position.y = hop;
    this.bodyPivot.rotation.x = -sit * 0.42;

    // Sniffing & ear twitch
    this.head.rotation.x = sit * 0.28 + Math.sin(t * 7.2) * 0.06;
    this.head.rotation.y = Math.sin(t * 2.1) * 0.16 * (1 - Math.min(1, run * 0.2));
    this.earL.rotation.z = 0.45 + Math.sin(t * 9.5) * 0.08;
    this.earR.rotation.z = -0.45 - Math.cos(t * 8.3) * 0.08;

    // Paws cycle when running
    const stride = run > 0 ? Math.sin(run * 16) * 0.042 : 0;
    if (this.legs.length === 4) {
      this.legs[0].position.z = 0.09 + stride;
      this.legs[1].position.z = 0.09 - stride;
      this.legs[2].position.z = -0.075 - stride;
      this.legs[3].position.z = -0.075 + stride;
    }

    // Tail curve: waves behind when running, curls gently sideways when sitting
    this.tailSegs.forEach((seg, i) => {
      if (sit > 0.4) {
        seg.rotation.y = (0.34 + 0.08 * Math.sin(t * 2.3 + i * 0.7)) * sit;
        seg.rotation.x = -0.06 * i * sit;
      } else {
        seg.rotation.y = Math.sin(t * 6.5 - i * 0.8) * (run > 0 ? 0.22 : 0.09);
        seg.rotation.x = 0.04;
      }
    });
  }
}
