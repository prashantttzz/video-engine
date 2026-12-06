# Two Piles — `monster` (Pitch A) & `warden` (Pitch C)

Following `style-short` Step 3 (`references/yours.md`): every film splits **the house's engine/palette discipline** (`Keep`) from **the film's own original world, cast, creatures, props, looks, and soundtrack** (`Yours`).

---

## Pile 1: Keep (Shared House Architecture & Measurement Discipline)

| Piece | What stays unchanged |
|---|---|
| **Renderer & Post** | `engine/core.ts` (3-pass normal+depth → HDR colour → ink + FX → bloom → ACES + grade + dither) |
| **Sky & Materials** | `engine/sky.ts` (`uRanges: 0`), `engine/paint.ts` (`brick`, `plaster`, `tiles`, `wood`, `stone`, `burlap`, `slabs`, `grass`), box/plane UVs |
| **Cast Drawing Rules** | `engine/cast.ts` 2× crisp billboard actors with `#141016` ink outlines, smooth `armsFrom` → `arms` blends, blinking, `talk` shapes |
| **Caption Layout & Lead** | `Captions.tsx`: 1 word/pop, `#FCFCFA` Archivo Black (`weight: 900`), `#141016` outline stroke `6`, `lead: 0.13`, `y: 0.704`, `minHold: 0.65` (calibrated against `STYLE.md`) |
| **Timing & Camera Continuity** | Shot cuts & SFX events anchored by word lookup `W = { ... at(...) }`, continuous `joinAt` camera blends (`>= 0.7s`) + subtle motion blur, no dead/static frames |
| **Audio Mastering** | `scripts/mix.py` (`-14 LUFS`, `<= -1.0 dBTP` true peak, non-ducking music bed measured with `reverse-video`) |
| **Verification** | `npx tsc --noEmit` → `stills.mjs` + `sheet.py` visual inspection → full `render.mjs` → `mix.py` → `reverse-video` compare + `REVISIONS.md` polish log |

---

## Pile 2A: Yours — Film 1: `Monster` ("It Becomes What It Eats", 69.1 s)

| Element | Original Design |
|---|---|
| **Premise & Turn** | Beach eggs hatch harmless hamster-sized fuzzballs — whatever they eat, they become. Kid feeds it "safe" lettuce, falls asleep with phone charging, wakes up to bitten charger, neighborhood blackout, and a hungry spark monster staring at the power plant. |
| **Cast** | Kid narrator (boy/teen hoodie `#3b557a`, beanie `#c84b31`), Jake (striped shirt `#d67a2a`, cap `#262c38`), Girl in Ohio (winter scarf `#e04c68`, knit beanie), Mom (apron `#d46a6a`, nightrobe) |
| **Hero Creature Prop** | Procedural 3D **Gray Fuzzball** (`monsterRig.ts`): plush sphere + tufted fur spikes (`spikes`), floppy ears, dark button eyes, glowing amber/cyan emissive state morphs (calm lettuce-nibble → standing electrified fur + cheek sparks via `engine/fx2.ts` `Spark`) |
| **Connected World & Props** | Coastal shoreline w/ glowing translucent **eggs** → Classroom desk + unzipped backpack → Lunch cafeteria / Jake sneezing sparks → Suburban frozen Ohio street (ice glaze + frost sparkles) → Kid's bedroom (bed, nightstand lamp flickering in time, wall socket + chewed charger cord + crisp lettuce leaf) → Suburban cul-de-sac street (streetlights, parked cars w/ flashing hazard lights, motorized garage door moving up/down) → Distant industrial **power plant** smokestacks & pulsing transformer glow on horizon |
| **Looks** | `DAY_CLASS` (crisp daylight `#fff1dc` key), `BEACH_DAWN` (cool mist cyan `#9cc8df`), `FROZEN_STREET` (icy blue `#c8e4ff`), `BEDROOM_LAMP` (`ROOM` warm desk pool flickering dynamically with `lampGlow`), `BLACKOUT_STREET` (deep royal blue `NIGHT` dropping suddenly from warm streetlamps to pitch blackout + pulsing orange car hazard glow) |
| **Soundtrack (`synth_audio.py`)** | `public/monster/music.mp3` (111 BPM curious vibes ostinato → charger pluck buildup → 4s blackout drop → dark sub outro) + 10 bespoke WAV SFX (`beach_waves`, `hatch_pop`, `firecracker_spark`, `ice_freeze`, `crunch_bite`, `arc_zap`, `power_out`, `car_alarm`, `garage_rattle`, `purr_threat`) |

---

## Pile 2B: Yours — Film 2: `Warden` ("The Quiet Reason", 69.4 s)

| Element | Original Design |
|---|---|
| **Premise & Turn** | Every midnight, an old warden releases a gray rat from a wooden box inside a prison with zero escapes in 40 years. Every morning it returns through the one air crack by the gate — until one night it doesn't. The warden rushes to Cell 41, feels a draft behind the toilet, lifts a loose tile, and finds the rat waiting at a fresh escape tunnel. |
| **Cast** | Old Warden (dark navy coat `#2a3444`, flatcap `#1f2633`, silver mustache & hair, brass keys), New Guard (steel blue uniform `#3e4d63`, cap, flashlight/baton), Two Sleeping Prisoners in Cell 41 (orange jumpsuits `#d07a3c` on metal bunks) |
| **Hero Creature Prop** | Procedural 3D **Gray Rat** (`ratRig.ts`): articulated body, twitching nose & ears, bead eyes, scurrying limbs, multi-segment sweeping tail, smooth path/idle/wait choreography (`sitting at tunnel mouth, ears perked, tail gently curling`) |
| **Connected World & Props** | Iron-barred Main Prison Corridor & Heavy Steel Gate (`1 cm floor air crack` emitting moonlight shaft) → Guard Desk w/ steaming **coffee mug**, brass keyring, hinged **wooden rat box** → Exterior Prison Wall & Watchtower under midnight moon (`40 years`) → **Cell 41** (`CELL 41` stencil on concrete lintel, double steel bunks, metal sink, steel toilet, crooked **loose floor tile** hiding dirt rim & deep **escape tunnel** shaft catching cool outside moonlight) |
| **Looks** | `PRISON_MIDNIGHT` (cold steel corridor slate `#464b54`, warm amber guard-desk lamp pool + cold blue moonlight under gate crack), `WATCHTOWER_EXT` (`NIGHT` heavy mist & searchlight rim), `CELL_41` (dim oppressive cold slate fill + harsh overhead corridor spill + flashlight beam cone), `TUNNEL_REVEAL` (plum-black lifted slab rim with crisp cyan-blue fresh-air glow from outside tunnel mouth) |
| **Soundtrack (`synth_audio.py`)** | `public/warden/music.mp3` (slow midnight cello/pad drone + clockwork ticks → dead drop before coffee slam → cold tension + tunnel sub sting) + 9 bespoke WAV SFX (`box_latch`, `rat_scurry`, `coffee_sip`, `mug_slam`, `corridor_boots`, `cell_clank`, `cold_breeze`, `tile_pry`, `reveal_boom`) |
