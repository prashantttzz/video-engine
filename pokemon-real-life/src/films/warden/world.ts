// The Warden's Prison Compound: main block corridor, heavy steel gate w/ 1-cm bottom crack,
// guard desk w/ steaming coffee & hinged wooden rat box, moonlit perimeter watchtower yard,
// and Cell 41 (double steel bunks w/ two sleeping inmates, stainless toilet, crooked loose floor tile, & dirt escape tunnel).
import * as THREE from 'three';
import { paint } from '../../engine/paint';
import { canvasTexture } from '../../engine/paint';
import { Motes } from '../../engine/fx2';

export interface WardenWorld {
  lampLights: THREE.PointLight[];
  lampGlasses: THREE.MeshStandardMaterial[];
  crackLight: THREE.PointLight;
  crackGlowMat: THREE.MeshBasicMaterial;
  tunnelLight: THREE.PointLight;
  tunnelGlowMat: THREE.MeshBasicMaterial;
  ratBoxLid: THREE.Group;
  cellDoor: THREE.Group;
  looseTile: THREE.Group;
  searchlight: THREE.Group;
  watchBeaconMat: THREE.MeshStandardMaterial;
  coffeeSteam: Motes;
  breezeMotes: Motes;
  prisonerA: THREE.Group;
  prisonerB: THREE.Group;
  mugOnDesk: THREE.Group;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, p: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = shadow;
  p.add(m);
  return m;
}

function box(w: number, h: number, d: number, mat: THREE.Material, p: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  return mesh(new THREE.BoxGeometry(w, h, d), mat, p, x, y, z, shadow);
}

function makePrisoner(bunkZ: number, bunkY: number, seedHue: number): THREE.Group {
  const g = new THREE.Group();
  const blanketMat = paint('burlap', { base: '#545b68', grime: 0.2, seed: 40 + seedHue });
  const orangeMat = new THREE.MeshStandardMaterial({ color: '#d07436', roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#e6dfd3', roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: seedHue % 2 === 0 ? '#2b2420' : '#4a3d33', roughness: 0.9 });

  // Mattress
  box(0.84, 0.14, 1.92, new THREE.MeshStandardMaterial({ color: '#7b8089', roughness: 0.9 }), g, 0, bunkY + 0.08, bunkZ);
  // Pillow + sleeping inmate torso under blanket
  box(0.46, 0.10, 0.34, new THREE.MeshStandardMaterial({ color: '#c8c4bc', roughness: 0.85 }), g, 0, bunkY + 0.19, bunkZ - 0.72);
  mesh(new THREE.SphereGeometry(0.14, 14, 10), skinMat, g, 0, bunkY + 0.27, bunkZ - 0.70);
  mesh(new THREE.SphereGeometry(0.145, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat, g, 0, bunkY + 0.285, bunkZ - 0.73).rotation.x = -0.35;
  // Orange shoulder collar peeking above blanket
  box(0.44, 0.15, 0.24, orangeMat, g, 0, bunkY + 0.20, bunkZ - 0.44);
  // Blanket draped over body
  const blk = box(0.68, 0.16, 1.24, blanketMat, g, 0, bunkY + 0.21, bunkZ + 0.16);
  blk.scale.set(1, 0.88, 1);
  return g;
}

export function buildWardenWorld(scene: THREE.Scene): WardenWorld {
  const root = new THREE.Group();
  scene.add(root);

  const stoneDark = paint('stone', { base: '#4c525c', grime: 0.45, scale: 0.75, seed: 3 });
  const stoneWall = paint('stone', { base: '#5f6570', grime: 0.35, scale: 0.85, seed: 7 });
  const floorSlate = paint('slabs', { base: '#434954', rough: 0.44, grime: 0.3, seed: 5 });
  const cellTile = paint('tiles', { base: '#6f7782', rough: 0.36, grime: 0.35, seed: 11 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#21252d', roughness: 0.48, metalness: 0.65 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#9ea6b2', roughness: 0.56, metalness: 0.35 });
  const woodMat = paint('wood', { base: '#6c4932', grime: 0.2, seed: 9 });
  const dirtMat = paint('grass', { base: '#3d3027', rough: 0.95, tint: '#6f5c4e', seed: 14 });

  // ============ 1. EXTERIOR COURTYARD & WATCHTOWER (z < -8.5) ============
  box(80, 0.3, 70, floorSlate, root, 0, -0.15, -42, true);
  // Perimeter high wall
  box(70, 8.5, 1.4, stoneDark, root, 0, 4.25, -28);
  for (let i = -30; i <= 30; i += 6) {
    box(1.1, 9.4, 1.8, stoneDark, root, i, 4.7, -28);
  }
  // Watchtower at (-7.5, -27) and (9.5, -28)
  const tower = new THREE.Group();
  tower.position.set(8.5, 0, -27.5);
  root.add(tower);
  for (const [lx, lz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
    box(0.32, 11.5, 0.32, ironMat, tower, lx, 5.75, lz);
  }
  box(3.0, 0.35, 3.0, woodMat, tower, 0, 11.3, 0);
  box(2.7, 2.1, 2.7, stoneWall, tower, 0, 12.5, 0);
  box(3.5, 0.45, 3.5, ironMat, tower, 0, 13.75, 0);
  const watchBeaconMat = new THREE.MeshStandardMaterial({ color: '#ffe5a8', emissive: '#ffbf5e', emissiveIntensity: 2.2 });
  mesh(new THREE.SphereGeometry(0.28, 12, 8), watchBeaconMat, tower, 0, 12.8, 1.38, false);
  const searchlight = new THREE.Group();
  searchlight.position.set(0, 12.8, 1.4);
  tower.add(searchlight);
  const beamMat = new THREE.MeshBasicMaterial({ color: '#b7cdff', transparent: true, opacity: 0.14, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(3.2, 22, 16, 1, true), beamMat);
  cone.rotation.x = -Math.PI / 2 - 0.25;
  cone.position.set(0, -2.5, 10.2);
  cone.layers.set(1);
  searchlight.add(cone);

  // ============ 2. MAIN CORRIDOR (x: -2.4..2.4, z: -8.5..14) ============
  box(5.6, 0.2, 24, floorSlate, root, 0, -0.1, 3.0, true);
  box(5.8, 0.3, 24, stoneDark, root, 0, 4.15, 3.0); // ceiling
  box(0.5, 4.2, 24, stoneWall, root, -2.65, 2.1, 3.0); // west solid corridor wall
  // East wall split so Cell 41 doorway opens cleanly at z: 2.4..5.0
  box(0.5, 4.2, 11.1, stoneWall, root, 2.65, 2.1, -3.15); // z: -8.7..2.4
  box(0.5, 4.2, 9.0, stoneWall, root, 2.65, 2.1, 9.5);    // z: 5.0..14.0
  box(0.5, 1.6, 2.6, stoneWall, root, 2.65, 3.4, 3.7);    // doorway lintel above z: 2.4..5.0
  // Stenciled "CELL 41" metal plate on corridor lintel facing both corridor & guard post
  const signTex = canvasTexture(512, 192, (c) => {
    c.fillStyle = '#252b34';
    c.fillRect(0, 0, 512, 192);
    c.strokeStyle = '#c4c9d0';
    c.lineWidth = 8;
    c.strokeRect(10, 10, 492, 172);
    c.fillStyle = '#ebe6d6';
    c.font = '900 84px Inter, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('CELL 41', 256, 98);
  });
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5 });
  box(0.06, 0.42, 1.15, signMat, root, 2.38, 2.86, 3.7, false);

  // Heavy Main Outer Gate + Steel Door at z = -8.5 (with a crisp 4cm bottom crack for the rat & moonlight)
  box(5.4, 0.6, 0.5, stoneDark, root, 0, 3.7, -8.5);
  box(1.1, 4.0, 0.5, stoneDark, root, -2.15, 2.0, -8.5);
  box(1.1, 4.0, 0.5, stoneDark, root, 2.15, 2.0, -8.5);
  // Heavy solid lower steel kick-plate stops at y = 0.055 -> visible 5.5 cm air crack!
  box(3.2, 1.15, 0.14, ironMat, root, 0, 0.63, -8.5);
  for (let bx = -1.4; bx <= 1.4; bx += 0.24) {
    mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.4, 10), ironMat, root, bx, 2.4, -8.5);
  }
  // Glowing blue moonlight strip right along the crack under the gate!
  const crackGlowMat = new THREE.MeshBasicMaterial({ color: '#6b9ae6' });
  box(2.9, 0.03, 0.16, crackGlowMat, root, 0, 0.015, -8.46, false).layers.set(1);
  // Thin moonlight carpet ribbon fanning from crack onto wet floor
  const shaftMat = new THREE.MeshBasicMaterial({ color: '#537fc9', transparent: true, opacity: 0.14, depthWrite: false });
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), shaftMat);
  shaft.rotation.x = -Math.PI / 2;
  shaft.position.set(0, 0.004, -7.6);
  root.add(shaft);
  const crackLight = new THREE.PointLight('#79a8f2', 1.4, 5.5, 2);
  crackLight.position.set(0, 0.18, -8.1);
  scene.add(crackLight);

  // Barred corridor observation window on west wall looking toward watchtower (-2.65, 2.1, -3.5)
  for (let bz = -4.6; bz <= -2.4; bz += 0.26) {
    mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 8), ironMat, root, -2.55, 2.3, bz);
  }

  // ============ 3. CORRIDOR CEILING BULBS + GUARD DESK (x = -1.5, z = -4.4) ============
  const lampLights: THREE.PointLight[] = [];
  const lampGlasses: THREE.MeshStandardMaterial[] = [];

  for (const lz of [-5.2, 1.8, 7.2]) {
    const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff0c8', emissive: '#ffbe66', emissiveIntensity: 1.8 });
    lampGlasses.push(bulbMat);
    box(0.42, 0.10, 0.42, ironMat, root, 0, 3.92, lz);
    mesh(new THREE.SphereGeometry(0.12, 12, 8), bulbMat, root, 0, 3.80, lz, false).layers.set(1);
    const pt = new THREE.PointLight('#ffbd72', 6.5, 12, 2);
    pt.position.set(0, 3.55, lz);
    scene.add(pt);
    lampLights.push(pt);
  }

  // Guard desk by gate (tucked flush along west wall so Warden stands cleanly clear behind -Z or +X)
  const desk = new THREE.Group();
  desk.position.set(-1.84, 0, -4.25);
  root.add(desk);
  box(0.96, 0.07, 1.50, woodMat, desk, 0, 0.78, 0);
  for (const [lx, lz] of [[-0.40, -0.66], [0.40, -0.66], [-0.40, 0.66], [0.40, 0.66]]) {
    box(0.08, 0.76, 0.08, ironMat, desk, lx, 0.38, lz);
  }
  // Desk lamp
  box(0.22, 0.04, 0.22, ironMat, desk, -0.20, 0.83, -0.42);
  box(0.04, 0.42, 0.04, ironMat, desk, -0.20, 1.04, -0.42);
  mesh(new THREE.ConeGeometry(0.16, 0.16, 12), new THREE.MeshStandardMaterial({ color: '#2b593c', roughness: 0.45 }), desk, -0.10, 1.25, -0.32);
  const deskLampMat = new THREE.MeshStandardMaterial({ color: '#ffebb5', emissive: '#ffb852', emissiveIntensity: 2.0 });
  lampGlasses.push(deskLampMat);
  mesh(new THREE.SphereGeometry(0.06, 10, 8), deskLampMat, desk, -0.10, 1.18, -0.32, false).layers.set(1);
  const deskPt = new THREE.PointLight('#ffb45c', 4.5, 6, 2);
  deskPt.position.set(-1.94, 1.12, -4.57);
  scene.add(deskPt);
  lampLights.push(deskPt);

  // Ceramic Coffee Mug on desk (movable on mug slam!)
  const mugOnDesk = new THREE.Group();
  mugOnDesk.position.set(-1.54, 0.82, -3.90);
  scene.add(mugOnDesk);
  const mugMat = new THREE.MeshStandardMaterial({ color: '#d9d5c9', roughness: 0.35 });
  mesh(new THREE.CylinderGeometry(0.065, 0.058, 0.14, 16), mugMat, mugOnDesk, 0, 0.07, 0);
  mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.01, 14), new THREE.MeshStandardMaterial({ color: '#2b190d', roughness: 0.2 }), mugOnDesk, 0, 0.132, 0, false);
  const coffeeSteam = new Motes(28, 77, V(-1.61, 0.96, -3.97), V(-1.47, 1.38, -3.83));
  coffeeSteam.mat.uniforms.uColor.value.setRGB(0.92, 0.92, 0.96);
  coffeeSteam.mat.uniforms.uScale.value = 520;
  scene.add(coffeeSteam.points);

  // Little Hinged Wooden Rat Box on floor beside guard desk/corridor (-0.55, 0, -4.1)
  const ratBox = new THREE.Group();
  ratBox.position.set(-0.55, 0, -4.1);
  ratBox.rotation.y = 0.25;
  root.add(ratBox);
  box(0.46, 0.03, 0.34, woodMat, ratBox, 0, 0.015, 0);
  box(0.46, 0.22, 0.03, woodMat, ratBox, 0, 0.125, -0.155);
  box(0.46, 0.22, 0.03, woodMat, ratBox, 0, 0.125, 0.155);
  box(0.03, 0.22, 0.28, woodMat, ratBox, -0.215, 0.125, 0);
  box(0.03, 0.22, 0.28, woodMat, ratBox, 0.215, 0.125, 0);
  const ratBoxLid = new THREE.Group();
  ratBoxLid.position.set(0, 0.235, -0.155);
  ratBox.add(ratBoxLid);
  box(0.48, 0.03, 0.36, woodMat, ratBoxLid, 0, 0.015, 0.16);
  // Brass latch
  box(0.08, 0.05, 0.02, new THREE.MeshStandardMaterial({ color: '#d4a64a', metalness: 0.8, roughness: 0.3 }), ratBoxLid, 0, 0.0, 0.34);

  // ============ 4. CELL 41 (x: 2.9..7.4, z: 1.8..6.8) ============
  // Floor built out of 4 slabs around a real 0.56 x 0.56 m tunnel cutout at (4.68, 5.42)
  // Cutout bounds: x in [4.40..4.96], z in [5.14..5.70]
  box(1.60, 0.2, 5.20, cellTile, root, 3.60, -0.1, 4.30, true); // west of hole: x 2.80..4.40
  box(2.64, 0.2, 5.20, cellTile, root, 6.28, -0.1, 4.30, true); // east of hole: x 4.96..7.60
  box(0.56, 0.2, 3.44, cellTile, root, 4.68, -0.1, 3.42, true); // north of hole: z 1.70..5.14
  box(0.56, 0.2, 1.20, cellTile, root, 4.68, -0.1, 6.30, true); // south of hole: z 5.70..6.90
  box(5.0, 0.25, 5.4, stoneDark, root, 5.2, 3.72, 4.3); // cell ceiling
  box(5.2, 3.8, 0.45, stoneWall, root, 5.2, 1.9, 1.78);  // north cell wall
  box(5.2, 3.8, 0.45, stoneWall, root, 5.2, 1.9, 6.82);  // south cell wall
  box(0.45, 3.8, 5.4, stoneWall, root, 7.62, 1.9, 4.3);  // east back cell wall

  // Sliding iron barred cell door at x = 2.65, z = 2.4..5.0
  const cellDoor = new THREE.Group();
  cellDoor.position.set(2.65, 0, 3.7);
  root.add(cellDoor);
  box(0.08, 0.12, 2.55, ironMat, cellDoor, 0, 2.52, 0);
  box(0.08, 0.12, 2.55, ironMat, cellDoor, 0, 0.10, 0);
  for (let bz = -1.1; bz <= 1.15; bz += 0.22) {
    mesh(new THREE.CylinderGeometry(0.024, 0.024, 2.42, 8), ironMat, cellDoor, 0, 1.31, bz);
  }

  // Cell 41 lighting
  const cellBulbMat = new THREE.MeshStandardMaterial({ color: '#dae4ff', emissive: '#b5c8ff', emissiveIntensity: 1.6 });
  lampGlasses.push(cellBulbMat);
  mesh(new THREE.SphereGeometry(0.11, 10, 8), cellBulbMat, root, 5.1, 3.55, 4.3, false).layers.set(1);
  const cellPt = new THREE.PointLight('#b4cafe', 7.0, 10, 2);
  cellPt.position.set(5.1, 3.2, 4.4);
  scene.add(cellPt);
  lampLights.push(cellPt);

  // Steel Double Bunk Beds along east wall (x = 6.75, z = 3.2) + Two Sleeping Prisoners
  const bunk = new THREE.Group();
  bunk.position.set(6.75, 0, 3.25);
  root.add(bunk);
  for (const [px, pz] of [[-0.44, -0.96], [0.44, -0.96], [-0.44, 0.96], [0.44, 0.96]]) {
    box(0.06, 2.1, 0.06, ironMat, bunk, px, 1.05, pz);
  }
  box(0.90, 0.05, 1.98, ironMat, bunk, 0, 0.42, 0);
  box(0.90, 0.05, 1.98, ironMat, bunk, 0, 1.48, 0);
  const prisonerA = makePrisoner(0, 0.44, 0);
  const prisonerB = makePrisoner(0, 1.50, 1);
  bunk.add(prisonerA);
  bunk.add(prisonerB);

  // Metal Sink (x = 5.9, z = 6.42)
  box(0.55, 0.16, 0.42, steelMat, root, 5.95, 0.88, 6.42);
  box(0.08, 0.85, 0.08, ironMat, root, 5.95, 0.42, 6.48);

  // Stainless Steel Prison Toilet (x = 4.15, z = 6.26)
  const toilet = new THREE.Group();
  toilet.position.set(4.15, 0, 6.26);
  root.add(toilet);
  mesh(new THREE.CylinderGeometry(0.20, 0.16, 0.42, 16), steelMat, toilet, 0, 0.21, 0); // pedestal
  mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.12, 16), steelMat, toilet, 0, 0.44, -0.04); // bowl rim
  box(0.42, 0.48, 0.22, steelMat, toilet, 0, 0.56, 0.22); // rear tank housing
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 8), steelMat, toilet, 0.14, 0.72, 0.10).rotation.x = Math.PI / 2; // flush button

  // LOOSE CONCRETE FLOOR TILE & SECRET DIRT TUNNEL (x = 4.68, z = 5.42, right beside the toilet!)
  // Dark sunken tunnel cavity rim visible beneath when lifted
  const tunnelRim = new THREE.Group();
  tunnelRim.position.set(4.68, 0.002, 5.42);
  root.add(tunnelRim);
  // Broken earthen hole collar & dark interior cylinder descending down
  mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.04, 18), dirtMat, tunnelRim, 0, 0.015, 0, false);
  const holeInterior = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.25, 1.8, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: '#0c0d14', side: THREE.BackSide }),
  );
  holeInterior.position.set(0, -0.88, 0);
  tunnelRim.add(holeInterior);
  // Subtle blue fresh-air glow rising from deep down the escape tunnel!
  const tunnelGlowMat = new THREE.MeshBasicMaterial({ color: '#78b8ff', transparent: true, opacity: 0.65 });
  const tGlow = new THREE.Mesh(new THREE.CircleGeometry(0.26, 18), tunnelGlowMat);
  tGlow.rotation.x = -Math.PI / 2;
  tGlow.position.set(0, -1.55, 0);
  tGlow.layers.set(1);
  tunnelRim.add(tGlow);
  const tunnelLight = new THREE.PointLight('#73b4ff', 0, 4.5, 2);
  tunnelLight.position.set(4.68, -0.45, 5.42);
  scene.add(tunnelLight);

  // Removable Loose Tile Slab sitting cleanly over the hole at rest
  const looseTile = new THREE.Group();
  looseTile.position.set(4.68, 0.028, 5.42);
  root.add(looseTile);
  box(0.66, 0.045, 0.66, cellTile, looseTile, 0, 0, 0);
  // Hairline dark dirt grout outline around loose tile so it subtly reads before lifting
  box(0.68, 0.01, 0.68, new THREE.MeshBasicMaterial({ color: '#151822' }), looseTile, 0, -0.018, 0, false);

  // Cool air breeze wisps curling up beside toilet crack / tunnel opening
  const breezeMotes = new Motes(44, 99, V(4.25, 0.04, 5.15), V(4.95, 0.85, 5.75));
  breezeMotes.mat.uniforms.uColor.value.setRGB(0.65, 0.85, 1.0);
  breezeMotes.mat.uniforms.uScale.value = 620;
  breezeMotes.mat.uniforms.uI.value = 0;
  scene.add(breezeMotes.points);

  // ============ 5. TACTILE PRISON PROPS (conduits, vent grate, bunk ladder, desk keys & ledger) ============
  const pipeMat = new THREE.MeshStandardMaterial({ color: '#3b424d', roughness: 0.45, metalness: 0.55 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#d4a64a', roughness: 0.35, metalness: 0.7 });
  // Corridor horizontal conduit pipes + junction boxes
  for (const py of [3.25, 3.42]) {
    mesh(new THREE.CylinderGeometry(0.032, 0.032, 22, 10), pipeMat, root, -2.36, py, 2.5).rotation.x = Math.PI / 2;
  }
  box(0.14, 0.38, 0.28, pipeMat, root, -2.35, 2.65, -2.2);
  box(0.14, 0.38, 0.28, pipeMat, root, 2.35, 2.5, 0.6);
  // Desk ledger + brass key ring beside mug
  box(0.32, 0.03, 0.42, new THREE.MeshStandardMaterial({ color: '#2b3b54', roughness: 0.75 }), desk, 0.22, 0.83, 0.25).rotation.y = 0.22;
  mesh(new THREE.TorusGeometry(0.045, 0.008, 8, 16), brassMat, desk, 0.36, 0.83, -0.15).rotation.x = Math.PI / 2;
  // Bunk steel ladder rungs on Cell 41 bed + metal footlocker
  for (let ry = 0.38; ry <= 1.48; ry += 0.32) {
    box(0.40, 0.035, 0.035, ironMat, bunk, -0.45, ry, 0.58);
  }
  box(0.55, 0.38, 0.88, pipeMat, root, 6.65, 0.19, 5.55);
  // Cell 41 high steel air-vent louver grate & wall conduit above toilet
  box(0.65, 0.38, 0.08, pipeMat, root, 4.65, 2.85, 6.56);
  for (let vx = -0.24; vx <= 0.24; vx += 0.08) {
    box(0.025, 0.30, 0.09, ironMat, root, 4.65 + vx, 2.85, 6.56);
  }
  mesh(new THREE.CylinderGeometry(0.028, 0.028, 3.2, 8), pipeMat, root, 3.55, 1.85, 6.56);

  return {
    lampLights,
    lampGlasses,
    crackLight,
    crackGlowMat,
    tunnelLight,
    tunnelGlowMat,
    ratBoxLid,
    cellDoor,
    looseTile,
    searchlight,
    watchBeaconMat,
    coffeeSteam,
    breezeMotes,
    prisonerA,
    prisonerB,
    mugOnDesk,
  };
}
