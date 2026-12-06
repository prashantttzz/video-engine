# Monster — build log ("It Becomes What It Eats")

Film A for the 70s-style pitch. All geometry is procedural (Three.js through the shared
`Core`/cast/FX engine); no external models or textures were added.

## Build

- `src/films/monster/monsterRig.ts` — procedural hamster-sized gray plush fuzzball:
  86 tufted fur spikes (flat when calm, upright + emissive amber/cyan when charged),
  blinking button eyes, ears, breathing, purr/eat animation, cheek `Spark` arcs and a
  soft halo + point light that only reads once the creature is electrified.
- `src/films/monster/world.ts` — all sets built once at separated world coordinates:
  beach with washed-up eggs, classroom + backpack, lunchroom bench, frozen Ohio street,
  bedroom (window/desk/nightstand lamp/outlet/bitten charger), night street with
  streetlights, cars with hazards, a self-moving garage door, and a distant power plant.
  Practicals (lamp, kitchen window, school, street, plant, hazard, fridge, garage) are
  exported handles driven per shot.
- `src/films/monster/looks.ts` — `BEACH_DUSK`, `DAY_CLASS`, `DAY_CAFE`,
  `FROZEN_STREET`, `BEDROOM_WARM/DARK/GLOW`, `STREET_NIGHT/BLACKOUT`, `KITCHEN_DARK`,
  `END_WINDOW`.
- `src/films/monster/film.ts` — 22 base shots joined into 17 entries; every cut/beat is
  anchored to `W` lookups from `words.json` (never raw seconds). Continuous camera moves
  and `joinAt` blends are >= 0.9 s; every resulting shot is >= 1.8 s. Cast: Kid
  (`#3b557a` hoodie, `#c84b31` beanie), Jake (`#d67a2a` sweater, `#262c38` cap), Ohio
  Girl (`#e04c68` scarf), Mom (`#d46a6a` apron/robe).
- `src/films/monster/index.ts` — `FilmDef` (`id: 'Monster'`), word-anchored `bursts`
  (`out`, `sparks`), `captions: { minHold: 0.33 }`, `voice: 'monster/voice.wav'`.
- `src/films/monster/sound.json` — bed set to `bed_under: 18.0` (STYLE.md's
  -17.5..-18.5 dB target); the 11 spatial SFX events stay anchored to word times.
- `src/films/index.ts` — exports both `[warden, monster, mill, starterDay, starterNight]`
  cleanly on the unified `engine-core` / GitHub `main` tree.

## Stills review

Contact sheets rendered at 0.5 scale with `scripts/stills.mjs` + `scripts/sheet.py`
(`out/sheet_monster_a..f.jpg`).

Fixes applied across rounds:
- Hook macro: cleared the desk-leg/black edge and centred the bitten outlet.
- Fuzzball/backpack and "harmless" wide: re-aimed the classroom camera at
  `MONSTER.backpack`, pulled the wide back to stop the white wall blowing out, and moved
  classmates so the creature reads.
- Rule close-up: pulled back/lowered FOV so the creature and the toy both read.
- Lunch: put the creature on Jake's shoulder, then re-aimed the pan so he is on the
  bench beside it.
- Frozen Ohio: the creature was behind the girl and off the right edge; moved
  `MONSTER.ohio` in front of her (`FROZEN + (0.78, 0.4, 2.72)`) so both read.
- Lettuce close-up: the creature was oversized and clipping; pulled the camera back to
  ~1.5 m, stopped down to f/1.5-equivalent, and widened to 31–34°.
- Bitten-cord macro: focus was metres off (0.85 vs 1.45 m) and too shallow; set
  `focus: 1.45`, `aperture: 1.5`, so the outlet and bitten end are readable.
- Glow/socket/end: reduced the charged halo, point light and fur emissive so the
  spiky silhouette and the power plant stay visible instead of a white blow-out; final
  window shot lowered to `charged: 0.62`.
- Kitchen: re-aimed at the dead fridge so Mom + the open, unlit fridge read as the beat.

`npx tsc --noEmit` is clean.

## Render / mix

Per the two-machine split, the full 1080x1920 render and the `scripts/mix.py` pass are
run on the Linux (12-thread) machine, not on Windows:

```
node scripts/render.mjs --id Monster        # -> out/monster/v1.mp4
python scripts/mix.py --film monster out/monster/v1.mp4 out/monster/Monster_v1.mp4
```

No full render was started on Windows.
