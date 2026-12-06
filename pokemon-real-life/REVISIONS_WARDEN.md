# Revisions — Film C (`Warden`: "The Quiet Reason")

## Pre-v1 Visual Stills Passes (`out/warden/v1_sheet.jpg` -> `v3_sheet.jpg`)
- **Pass 1 (`v1_sheet.jpg` -> `v2_sheet.jpg`):**
  - Caught & fixed `Actor` canvas right-edge clipping in `ritual` (`f0400`) caused by stacked `turn: 0.38, lean: 0.26` shifting the billboard past `+256 px`. Capped lean `<= 0.12`.
  - Fixed two-shot in `desk + counting` (`f0650`): staggered Warden & New Guard in Z-depth (`-4.80` vs `-5.85`) and pulled camera back with wider FOV (`48`).
  - Split Cell 41 floor around `(4.68, 5.42)` into 4 concrete slabs so the hidden dirt escape shaft is a real open 3D cavity.
  - Added tail joint spheres & fine ink whiskers in `ratRig.ts`; moved `rule` tracking camera (`f1700`) to a 3/4 diagonal angle.
- **Pass 2 (`v2_sheet.jpg` -> `v3_sheet.jpg`):**
  - Reversed `looseTile` hinge lift direction to `-X` (toward toilet) so it rests tilted aside instead of occluding the right-side camera in `reveal` (`f2060`).
  - Centered rat dead-center in `morning` (`f0850`), softened `crackGlowMat` + `steelMat` metalness so toilet specular doesn't blow out cyan glow (`f2060`), and delayed rat reveal until `liftK > 0.25`.

---

## v1 Full Render (`out/warden/Warden_v1.mp4`) Audit
Rendered `1080×1920`, `30 fps`, `quality 1`, `scale 1` (`544 s`). Mix: `-14.26 LUFS`, `-1.27 dBTP`, `LRA 1.90`.

**Measured metrics vs targets:**
- `look.py`: `ALL brightness 0.218, black 0.091, white 0.762, dark 71.6%` (`Cell 41` dipped to `0.132–0.166`, `YARD_NIGHT` `0.159`).
- `detail.py`: `edge pixels median 0.49%` (walls & bunks read too clean/sparse relative to `3–5%` target).
- `Warden_v1_sheet.jpg` visual inspection (`s_01..s_17`):
  - `s_01..s_10` clean, expressive, well-paced (`>= 3s` cuts, `Counting.` & `coffee.` speedlines pop cleanly).
  - `s_12` / `s_13` (`toilet` `44.52–52.40s`): Warden's face/hat sits slightly tight against the right border.

## v2 Fixes Applied (`Warden_v2.mp4`)
1. **Lighting & Mobile Readability (`looks.ts`):** Raised `WARDEN_TRIM` (`exposure 1.38 -> 1.48, gamma 0.88 -> 0.84`), lifted `CELL_41` (`hemi 0.38 -> 0.62, exposure 1.02 -> 1.15`), `TUNNEL_REVEAL`, and `YARD_NIGHT` while preserving plum-navy black floor (`~0.095–0.105`).
2. **Set Prop & Texture Density (`world.ts`):** Added corridor electrical conduit pipes + breaker boxes, Cell 41 barred vent grate & bunk ladder rungs + footlocker, and brass keys / clipboard ledger on the guard desk.
3. **Shot 10 Framing (`film.ts`):** Centered `toilet` camera target slightly `-X` (`3.95`) and pulled FOV `44 -> 48` so the full kneeling warden & stainless toilet have clean margin.
4. **Audio Calibration (`sound.json`):** Tuned `bed_under` from `21.0` to `18.0` LU to match `STYLE.md` (`-17.5` to `-18.5 dB` under voice).

**Measured v2 Results (`out/warden/Warden_v2.mp4`, `63M`, `514 s`):**
- `mix.py`: `-14.25 LUFS` (target `-14.0`), `-1.27 dBTP` (ceiling `-1.0`), `LRA 1.90`, bed `-19.4 dB` gain (`18.0 LU` under voice).
- `look.py`: `ALL brightness 0.248` (`+0.030` vs v1), `black 0.094`, `white 0.784`, `dark` reduced `71.6% -> 55.2%` (`Cell 41` lifted `0.132..0.164 -> 0.184..0.241`).
- `detail.py`: `edge pixels median 0.68%` (up `+39%` from `0.49%`), `laplacian median 28` (up from `17`).
- Contact sheet check (`out/warden/Warden_v2_sheet.jpg`): verified clean framing across `s_01..s_17`.

## v3 Fixes Applied (`Warden_v3.mp4` — per `STYLE.md` & `Big-Pickle` Audit)
1. **Caption Hold Alignment (`warden/index.ts`):** Set `captions: { minHold: 0.33 }` matching the 3-video Shorts median (`0.33s` instead of `0.65s`).
2. **Word-Start Cut Lock & Pacing (`warden/film.ts`):** Aligned the `desk -> counting` join strictly to word start `Finally` (`21.64s`) and split morning return cleanly at `smiles` (`31.18s`), raising cut pace to `9.5 cuts/min` (`8.7–24.5` target range).

**Measured v3 Results (`out/warden/Warden_v3.mp4`, `523 s`):**
- `mix.py`: `-14.25 LUFS`, `-1.27 dBTP`, `LRA 1.90` (`18.0 LU` bed under voice).
- `look.py`: `ALL brightness 0.251`, `black 0.094`, `white 0.789`, `dark 53.8%` (`30-33s` brightened `0.210 -> 0.264`).
- `detail.py`: `edge pixels median 0.68%`, `laplacian median 28`, 70 frames sampled.
