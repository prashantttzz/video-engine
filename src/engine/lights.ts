// Light presets per time of day. The sun is CAMERA-RELATIVE and frozen per shot (world.ts update()):
// az = degrees from the shot camera's forward axis (0 = sun straight ahead = backlight, +90 = screen right,
// 180 = behind camera), el = elevation. lit/shade/lift are LINEAR RGB multipliers for shade.ts (may exceed 1).
// Field names follow lighting.md 9.1 exactly (the CHAR and POST agents read them); values are tuned on renders.
type C3 = [number, number, number];
export type LightPreset = {
  az: number; el: number;
  lit: C3; shade: C3; lift: C3; lambert: number; sideK: number; term: number;      // world two-tone (shade.ts)
  charTint: C3; charShade: number; charGrad: number; bodyGrad: number; sideTint: C3; // character cards (cast.ts)
  blob: C3; actorShadow: boolean;                                                    // contact blobs / card shadows
  top: string; hor: string; skyCurve: C3; fog: string; fogNear: number; fogFar: number; sunDisc: string; // depth.md 6.5
  sunCol: string; sunI: number; sky: string; ground: string; hemiI: number;         // three lights (unpatched mats only)
  bias: number; normalBias: number;
};
export type LightName = "day" | "golden" | "night" | "lab" | "home" | "lamp" | "dawn" | "office" | "council";
/** interior presets (Part 2 look upgrade): no sky, no moon; the "sun" is the room's key light */
export const INDOOR: Record<LightName, boolean> = { day: false, golden: false, night: false, lab: true, home: true, lamp: true, dawn: true, office: true, council: true };
export const LIGHTS: Record<LightName, LightPreset> = {
  day: {
    az: 75, el: 48,
    lit: [1.58, 1.5, 1.33], shade: [0.3, 0.29, 0.36], lift: [0.05, 0.06, 0.11], lambert: 0.35, sideK: 0.84, term: 0.2,
    charTint: [1.0, 0.94, 0.92], charShade: 0.86, charGrad: 0.07, bodyGrad: 0.2, sideTint: [0.92, 0.90, 0.96],
    blob: [0.62, 0.58, 0.58], actorShadow: false,
    top: "#3e7fd2", hor: "#b8d0ec", skyCurve: [0.0, 0.5, 0.6], fog: "#b8d0ec", fogNear: 25, fogFar: 300, sunDisc: "#000000",
    sunCol: "#fff3e0", sunI: 2.8, sky: "#dcecff", ground: "#b49a78", hemiI: 0.55,
    bias: -0.00025, normalBias: 0.015,
  },
  golden: {
    az: 6, el: 7,
    lit: [1.5, 0.68, 0.24], shade: [0.15, 0.15, 0.3], lift: [0.04, 0.06, 0.17], lambert: 0.35, sideK: 0.82, term: 0.07,
    charTint: [1.0, 0.78, 0.56], charShade: 0.88, charGrad: 0.1, bodyGrad: 0.25, sideTint: [0.85, 0.80, 0.95],
    blob: [0.75, 0.74, 0.9], actorShadow: true,
    top: "#6a4f8c", hor: "#ffd08a", skyCurve: [0.05, 0.6, 1.0], fog: "#efb489", fogNear: 50, fogFar: 380, sunDisc: "#ffcf9e",
    sunCol: "#ffab5e", sunI: 5.5, sky: "#d8b0b8", ground: "#8a6a60", hemiI: 0.5,
    bias: -0.0006, normalBias: 0.03,
  },
  // THE LAST FORMULA: night-blue for mystery (PDF "light for beats"). Cold moonlight key from high camera-left, deep
  // navy shade with a little lift so nothing crushes; white heads stay readable (charTint only slightly cool).
  night: {
    az: -60, el: 38,
    lit: [0.7, 0.82, 1.3], shade: [0.1, 0.13, 0.34], lift: [0.035, 0.05, 0.13], lambert: 0.4, sideK: 0.8, term: 0.18,
    charTint: [0.86, 0.85, 1.0], charShade: 0.8, charGrad: 0.1, bodyGrad: 0.28, sideTint: [0.78, 0.84, 1.0],
    blob: [0.55, 0.58, 0.72], actorShadow: false,
    top: "#0c1438", hor: "#34408a", skyCurve: [0.0, 0.5, 0.6], fog: "#33377e", fogNear: 18, fogFar: 240, sunDisc: "#000000",
    sunCol: "#a9c0ff", sunI: 1.6, sky: "#3a4a80", ground: "#1c1a2c", hemiI: 0.35,
    bias: -0.00025, normalBias: 0.015,
  },
  // research hall: cold fluorescent strips overhead (teal-white key), deep teal shade, a little warm bounce from the office
  lab: {
    az: 100, el: 62,
    lit: [1.55, 1.38, 1.12], shade: [0.22, 0.16, 0.22], lift: [0.045, 0.035, 0.05], lambert: 0.42, sideK: 0.82, term: 0.16,
    charTint: [1.0, 0.95, 0.86], charShade: 0.86, charGrad: 0.1, bodyGrad: 0.26, sideTint: [0.8, 0.8, 1.0], // Ep 02: morning sun through blown-out windows
    blob: [0.5, 0.6, 0.62], actorShadow: false,
    top: "#0b1a22", hor: "#1c3a44", skyCurve: [0.0, 0.5, 0.6], fog: "#8a6e58", fogNear: 6, fogFar: 34, sunDisc: "#000000",
    sunCol: "#d8f4ff", sunI: 2.0, sky: "#9fd6e0", ground: "#3a3a40", hemiI: 0.4,
    bias: -0.00025, normalBias: 0.015,
  },
  // the apartment at night: the one warm hanging lamp is the key, the blue city through the window fills the far side
  home: {
    az: 55, el: 52,
    lit: [1.6, 1.12, 0.66], shade: [0.17, 0.12, 0.2], lift: [0.045, 0.03, 0.05], lambert: 0.48, sideK: 0.78, term: 0.2,
    charTint: [1.0, 0.87, 0.74], charShade: 0.84, charGrad: 0.12, bodyGrad: 0.3, sideTint: [0.78, 0.76, 1.0],
    blob: [0.45, 0.42, 0.5], actorShadow: false,
    top: "#080c24", hor: "#2c3768", skyCurve: [0.0, 0.5, 0.6], fog: "#3a2a3c", fogNear: 5, fogFar: 34, sunDisc: "#000000",
    sunCol: "#ffc58a", sunI: 1.6, sky: "#6a5a70", ground: "#2a2028", hemiI: 0.3,
    bias: -0.00025, normalBias: 0.015,
  },
  // the basement lab: amber bench lamp key, the V-09 crystal throws teal into the shade
  lamp: {
    az: -50, el: 48,
    lit: [1.58, 1.05, 0.6], shade: [0.08, 0.14, 0.18], lift: [0.03, 0.06, 0.075], lambert: 0.5, sideK: 0.76, term: 0.2,
    charTint: [1.0, 0.88, 0.74], charShade: 0.82, charGrad: 0.13, bodyGrad: 0.32, sideTint: [0.72, 0.96, 1.0],
    blob: [0.4, 0.48, 0.5], actorShadow: false,
    top: "#06121a", hor: "#14303a", skyCurve: [0.0, 0.5, 0.6], fog: "#122830", fogNear: 3, fogFar: 22, sunDisc: "#000000",
    sunCol: "#ffc27a", sunI: 1.6, sky: "#3c6870", ground: "#1c1a20", hemiI: 0.3,
    bias: -0.00025, normalBias: 0.015,
  },
  // Ep 03: Lyra's room at dawn. The sunrise through the window is the key (warm peach, bright), rose-lifted darks
  dawn: {
    az: 70, el: 30,
    lit: [1.85, 1.38, 0.98], shade: [0.27, 0.19, 0.27], lift: [0.07, 0.05, 0.065], lambert: 0.45, sideK: 0.8, term: 0.2,
    charTint: [1.0, 0.92, 0.84], charShade: 0.86, charGrad: 0.11, bodyGrad: 0.28, sideTint: [0.86, 0.8, 1.0],
    blob: [0.5, 0.44, 0.5], actorShadow: false,
    top: "#3a3c78", hor: "#ffb48a", skyCurve: [0.0, 0.5, 0.6], fog: "#6a4a50", fogNear: 6, fogFar: 40, sunDisc: "#000000",
    sunCol: "#ffcf9a", sunI: 1.8, sky: "#c09aa0", ground: "#4a3434", hemiI: 0.35,
    bias: -0.00025, normalBias: 0.015,
  },
  // Ep 03: Director Harrow's office. Cold, orderly grey daylight from the tall window behind his desk; the warm desk
  // lamp and the cyan Veyra lamp are the only colour in it (and the red rug / banners)
  office: {
    az: 40, el: 34,
    lit: [1.5, 1.52, 1.62], shade: [0.2, 0.22, 0.32], lift: [0.05, 0.055, 0.08], lambert: 0.44, sideK: 0.82, term: 0.18,
    charTint: [0.95, 0.97, 1.0], charShade: 0.85, charGrad: 0.1, bodyGrad: 0.26, sideTint: [0.8, 0.86, 1.0],
    blob: [0.45, 0.48, 0.56], actorShadow: false,
    top: "#5a6a88", hor: "#b4c0d4", skyCurve: [0.0, 0.5, 0.6], fog: "#5a6070", fogNear: 7, fogFar: 46, sunDisc: "#000000",
    sunCol: "#e6efff", sunI: 2.0, sky: "#a4b2c8", ground: "#3a3a44", hemiI: 0.4,
    bias: -0.00025, normalBias: 0.015,
  },
  // Ep 03: the corridor outside the Council chamber. Warm sconces on dark stone, a gold blaze through the door gap
  council: {
    az: 20, el: 30,
    lit: [1.62, 1.08, 0.62], shade: [0.12, 0.1, 0.22], lift: [0.04, 0.035, 0.075], lambert: 0.5, sideK: 0.78, term: 0.2,
    charTint: [1.0, 0.88, 0.76], charShade: 0.82, charGrad: 0.13, bodyGrad: 0.32, sideTint: [0.78, 0.8, 1.0],
    blob: [0.4, 0.38, 0.5], actorShadow: false,
    top: "#100c1e", hor: "#2a2040", skyCurve: [0.0, 0.5, 0.6], fog: "#2c2038", fogNear: 6, fogFar: 40, sunDisc: "#000000",
    sunCol: "#ffc78a", sunI: 1.6, sky: "#5a4a68", ground: "#241c26", hemiI: 0.3,
    bias: -0.00025, normalBias: 0.015,
  },
};

/** world-only look per light (sky stops by elevation in degrees, river colours, cloud palette). All colours are
 *  ON-SCREEN targets under the current PBR-Neutral tone map; world.ts pre-inverts the tone map (shade.ts untone). */
export type WorldLook = {
  sky: { c: string[]; e: number[] };                         // 5 stops: c[i] at elevation e[i] (deg), smoothstep between
  water: { near: string; mid: string; far: string; crest: string; trough: string; glint: string; shade: C3 };
  bounce: C3;                                                 // shade.ts uBounce: albedo x bounce on shaded faces turned to the lens
  sat: number;                                                // shade.ts uSat: world albedo saturation (1 = as painted)
  cloud: { lit: string; mid: string; shade: string };
};
export const LOOK: Record<LightName, WorldLook> = {
  day: {
    // depth.md 2.2: horizon #9fb6e6 just above the skyline, upper sky #5e93d9 at ~20 deg (grade: frame top #5997e2)
    sky: { c: ["#b8d0ec", "#9cbfea", "#6a9fe0", "#4f8cdb", "#3373cc"], e: [0, 3, 8, 16, 40] },
    water: { near: "#22a7b6", mid: "#167fb2", far: "#1a5596", crest: "#7ddfe8", trough: "#0e4a80", glint: "#ffffff", shade: [0.5, 0.56, 0.72] },
    cloud: { lit: "#fbf8f1", mid: "#e1e5f3", shade: "#c3cbe9" },
    bounce: [0, 0, 0],
    sat: 1.08,
  },
  golden: {
    // sunset, not dusk: #ffd08a horizon, peach/orange through ~10 deg, warm rose at 20, muted warm mauve only near the top
    // (the golden grade adds ~+11/255 blue to shadows/mids, so these lean warm)
    sky: { c: ["#ffc47c", "#f7ae78", "#e8967c", "#c4848e", "#8a6f8a"], e: [0, 4, 10, 20, 40] },
    water: { near: "#1e3a6e", mid: "#355f96", far: "#d4a48e", crest: "#d9a088", trough: "#16294f", glint: "#ffe2b0", shade: [0.42, 0.46, 0.72] },
    cloud: { lit: "#ffd2a8", mid: "#f2a08f", shade: "#a98fc4" },
    bounce: [0.04, 0.02, 0.0],
    sat: 1.1,
  },
  night: {
    sky: { c: ["#2c3768", "#232d5c", "#18204a", "#10173a", "#070b22"], e: [0, 3, 9, 18, 45] },
    water: { near: "#1a2a52", mid: "#14234a", far: "#0f1a3a", crest: "#3a5a90", trough: "#0a1230", glint: "#9fd0ff", shade: [0.5, 0.56, 0.72] },
    cloud: { lit: "#56679f", mid: "#3a4677", shade: "#262f57" },
    bounce: [0, 0, 0.02],
    sat: 0.95,
  },
  lab: { sky: { c: ["#1c3a44", "#183440", "#122a36", "#0e202c", "#081620"], e: [0, 3, 9, 18, 45] },
    water: { near: "#1a2a52", mid: "#14234a", far: "#0f1a3a", crest: "#3a5a90", trough: "#0a1230", glint: "#9fd0ff", shade: [0.5, 0.56, 0.72] },
    cloud: { lit: "#56679f", mid: "#3a4677", shade: "#262f57" }, bounce: [0.012, 0.008, 0.0], sat: 1.04 },
  home: { sky: { c: ["#2c3768", "#232d5c", "#18204a", "#10173a", "#070b22"], e: [0, 3, 9, 18, 45] },
    water: { near: "#1a2a52", mid: "#14234a", far: "#0f1a3a", crest: "#3a5a90", trough: "#0a1230", glint: "#9fd0ff", shade: [0.5, 0.56, 0.72] },
    cloud: { lit: "#56679f", mid: "#3a4677", shade: "#262f57" }, bounce: [0.02, 0.012, 0.004], sat: 1.06 },
  lamp: { sky: { c: ["#14303a", "#102834", "#0c202a", "#081820", "#040c12"], e: [0, 3, 9, 18, 45] },
    water: { near: "#1a2a52", mid: "#14234a", far: "#0f1a3a", crest: "#3a5a90", trough: "#0a1230", glint: "#9fd0ff", shade: [0.5, 0.56, 0.72] },
    cloud: { lit: "#56679f", mid: "#3a4677", shade: "#262f57" }, bounce: [0.016, 0.01, 0.004], sat: 1.05 },
  dawn: { sky: { c: ["#ffb48a", "#e8a08c", "#b48aa0", "#6a6a9a", "#3a3c78"], e: [0, 3, 9, 18, 45] },
    water: { near: "#1a2a52", mid: "#14234a", far: "#0f1a3a", crest: "#3a5a90", trough: "#0a1230", glint: "#9fd0ff", shade: [0.5, 0.56, 0.72] },
    cloud: { lit: "#ffd2a8", mid: "#f2a08f", shade: "#a98fc4" }, bounce: [0.024, 0.014, 0.008], sat: 1.08 },
  office: { sky: { c: ["#b4c0d4", "#a4b4cc", "#8aa0c0", "#6a84ac", "#5a6a88"], e: [0, 3, 9, 18, 45] },
    water: { near: "#1a2a52", mid: "#14234a", far: "#0f1a3a", crest: "#3a5a90", trough: "#0a1230", glint: "#9fd0ff", shade: [0.5, 0.56, 0.72] },
    cloud: { lit: "#fbf8f1", mid: "#e1e5f3", shade: "#c3cbe9" }, bounce: [0.012, 0.012, 0.016], sat: 1.04 },
  council: { sky: { c: ["#2a2040", "#221a36", "#1a142c", "#140f22", "#100c1e"], e: [0, 3, 9, 18, 45] },
    water: { near: "#1a2a52", mid: "#14234a", far: "#0f1a3a", crest: "#3a5a90", trough: "#0a1230", glint: "#9fd0ff", shade: [0.5, 0.56, 0.72] },
    cloud: { lit: "#56679f", mid: "#3a4677", shade: "#262f57" }, bounce: [0.018, 0.01, 0.006], sat: 1.06 },
};
