# claude-videos

Code-driven videos: Remotion 4 (React) + three.js (`@remotion/three`, r3f, drei, postprocessing), rendered headless.
Remotion agent skills live in `.claude/skills/remotion-*` (symlinks into `.agents/skills`); read `remotion-best-practices` before writing compositions.

## Commands
- `npm run dev` — Remotion Studio (preview, scrub, tweak props)
- `npx remotion still <Id> out/x.png --frame=N` — check a single frame (do this before full renders)
- `npx remotion render <Id> out/<name>.mp4` — full render (h264, CRF 16, set in `remotion.config.ts`)
- `npm run lint` — `tsc --noEmit`
- `npm run ffmpeg -- <args>` / `npm run ffmpeg -- probe <file>` — Remotion's bundled ffmpeg 7.1 / ffprobe (no system ffmpeg; no sudo on this box)

## Rules
- All motion is a pure function of `useCurrentFrame()`. No CSS animations/transitions, no `requestAnimationFrame`, no r3f `useFrame()`, no `Math.random()` (use `random("seed")` from remotion).
- GPU: AMD Radeon 680M iGPU, used through `--gl=vulkan` (Mesa RADV; the default in `remotion.config.ts`, ~4x faster than CPU, identical pixels). `--gl=angle`/`egl` get no WebGL here; `--gl=swangle` is the CPU (SwiftShader) fallback.
- Compositions in `src/compositions/`, registered in `src/Root.tsx`. Shared theme/fonts in `src/lib/theme.ts`. Static assets in `public/` (use `staticFile()`).
- Only the `remotion` and `@remotion/*` packages must stay on the exact same version (pinned 4.0.545).

## Video creation (GrowKaz Stickman Studio)

Whenever asked to create a video (from a voiceover, script, or idea), use the GrowKaz Stickman Studio skills in `.claude/skills/`:

1. `/new-video`: intake, studio install, timestamps, story breakdown
2. `/video-styles`: pick a look
3. `/render-video`: build scenes, preview, render
4. `/video-sound`: music, SFX, final mix

The pipeline and references live in `.claude/skills/make-2d-video/` (the studio kit is in its `kit/` folder). On first use it copies the kit into `growkaz-stickman-studio/` in this project.

## Story engine v2 (THE LAST FORMULA, owner 2026-11-26)
How every episode is told, shot, captioned and paced is decided by `pipeline/ENGINE.md` alone (built from `references/thetownrules/ANALYSIS.md`):
- Elias narrates in the first person; dialogue ≤ 15% and always tagged; every line causes the next.
- Line 1 restates the last twist as the hook; 5-episode parts.
- The series is **18 episodes** (bible v6, owner 2026-11-29: Part 3 = Ep 11–14, Part 4 = Ep 15–18; Ep 10/14/18 have end cards). The story from Ep 14 on is the owner's **Orin Varn** logic in `~/TheLastFormula/00_Series/TLF_Story-Bible_v6.md` (no soul-drinking vault, the giant is Orin Varn, not "Elias Varn"); v5/v4/v3 are archived reference and lose to v6. Elias narrates all of it from after the end; scenes he wasn't at use "I wasn't there. But I remember it anyway." sparingly.
- Voice: Kokoro with per-line pace (`pipeline/local/voice_kokoro.py --pace shorts/<ep>/pace.txt --speed 1.3 --target 3.78`): fast and slow lines plus acted quotes; never run `tighten_voice.py` over a paced voice.
- One shot per sentence; one-word captions (`Captions.tsx` `mode="word"`).

Gate every script with `.venv/bin/python scripts/script_check.py shorts/<ep>/script.txt`. The old story rules are archived in `pipeline/archive/2026-11-26-old-engine/`; never reintroduce one. The render engine below is unchanged.

## Animation Master Engine (stickman in a toon 3D world)

The user's "ANIMATION MASTER ENGINE" PDF (coding-agent workflow) is the active pipeline for THE LAST FORMULA. Engine = `mromidev/claude-animated-shorts` (MIT), copied into `src/videos/bridge/` (reference short, composition `BridgeShort`); its docs/reports are in `references/` (`ENGINE_SKILL.md` is the engine's own pipeline).
- Shared engine: `src/engine/` (render shell `Short.tsx` → `makeShort()`, post chain, ink, lens blur, glare, grade, lights, shade, toon, warden). Fix or upgrade things there once, never in an episode copy. Premium modules (opt-in per episode, Ep 05 uses all): `camera.ts` (`withMoves`: every shot eases into its authored framing; build sets/lights from `baseCamAt`, not the moved camera; `"zoom"` override for shots whose move sweeps geometry across the lens), `look.ts` (tone lift per light + dither via `makeShort({ look })`), `idle.ts` (breath + weight shift on person cards). Premium cards (Ep 06 v3, `src/videos/lfe06v3/cards.ts` `PREMIUM`): `FrontOpts.premium = { hair: "clump" (men; `hair.ts`) | true (smooth flow style, `hairflow.ts`), face (needs `mood`; `face.ts`), arms (shaped white hands, `limbs.ts`), chin }`; women (cute) keep their original hair + eyes (owner). `mood.ts` has 28 moods; `life.ts` = ease / pose (anticipation + overshoot) / squash / tremble / `lagOf` spring follower. Premium sets: `dress.ts` (Dresser, prop library, contact-shadow + wall-foot AO) with `paint2.ts` painterly canvas maps; Ep 06 v3 dressing in `lfe06v3/aptdress.ts` + `streetdress.ts`. Cast sheets: composition `CastSheet` (`scripts/upgrade_sheet.sh <frames>`). QA moves with `scripts/cam_qa.py` plus a look at every shot's opening frames. Episodes keep only content (story, world, stage, sets, cards, build, captions). New shorts: copy the newest `src/videos/lfe*/` and register a composition. `bridge/` and `lastformula/` are frozen legacy.
- Golden frames: before and after any engine change, `scripts/golden.sh <bundle> out/gold/<name>` then `.venv/bin/python -I scripts/golden_cmp.py out/gold/before out/gold/<name>` (renders are bit-exact, so any diff is a real change).
- Stills: `PATH="$PWD/bin:$PATH" REMOTION_TMP=<scratch>/remotion-tmp node scripts/bridge-stills.mjs out/<name>/x_ 100,400 0.5` (`COMP=<Id>` for another composition, `INPUT='{"post":{...}}'` for A/B toggles).
- Contact sheet: `.venv/bin/python scripts/sheet.py out/<name>/x_ out/<name>/sheet.jpg`. Voice timing: `.venv/bin/python scripts/timing.py voice.mp3 script.txt --out work`.
- Python tools run from `.venv` (numpy, scipy, Pillow, faster-whisper); `bin/ffmpeg`/`bin/ffprobe` shim Remotion's ffmpeg onto PATH for the engine's audio/QA scripts.
- `Bridge.tsx` uses a synchronous `SyncComposer`, not `@react-three/postprocessing`'s `<EffectComposer>` (v3 builds asynchronously, so headless frames rendered blank). Keep that for every new short.
- Kenney GLB props (`public/bridge/kenney/*.glb`) are optional; missing ones are skipped (404s in the log are expected).
- Full render (resumable, survives restarts if launched with `setsid nohup`): `scripts/render_chunks.sh <CompId> <frames> out/<name> [chunk] [concurrency]` → `out/<name>/picture.mp4` (re-run to resume; finished chunks are skipped).
- Sound: `.venv/bin/python shorts/<name>/audio.py` (score + SFX + master to `shorts/<name>/audio/mix.wav`, cue sheet `cues.md`). Finish + QA: `scripts/finish.sh <picture.mp4> <mix.wav> <out.mp4> [shots.json] [title]`. Remotion's ffmpeg has `loudnorm` but no `ebur128`.

## Voice + camera guide the viewer (owner 2026-11-30)
The voice and the camera together tell the viewer what is happening: the voice stops and continues at the punctuation, the camera moves while the voice moves and lands on the word that matters. Every new episode uses both.
- **Voice:** `.venv/bin/python pipeline/local/voice_build.py <script.txt> <out dir> --names "Leo, Ava, Rex" [--direction direction.txt] [--wpm 205]`. Use `--plan` to print the units first.
  - Speech units are at least 6 words. The clone model drops 1–2 word inputs (the old NPC voice lost "Ava", "Remember" and "Fresh potions").
  - Delivery per unit: tell / brisk / reveal / ask / act / punch. `direction.txt` (pace.txt format plus `ex=`, `cfg=`, `emph=word`) overrides it per line.
  - Every unit is checked with Whisper medium.en and re-recorded on any word difference.
  - Pauses follow the punctuation (comma 0.16 s, full stop 0.34 s, ? 0.40 s, dash or ... 0.36–0.5 s, plus a little at a line end).
  - It writes `voice.wav`, `words.json`, `phrases.json`, `beats.json` and `qa.txt`.
  - Never run `tighten_voice.py` over it.
  - The final check is `.venv/bin/python -I scripts/voice_qa.py voice.wav script.txt --names ...`, which must report 0 differences before a build.
- **Camera:** `src/engine/guide.ts`.
  - `planGuide(shot, beats, opts)` / `guideShots(shots, beats, overrides)` turn beats.json into per-shot moves: push / pull / look (carry the eye from A to B) / rise / punch / hold.
  - A move starts with the sentence, lands on its emphasis word, then nearly holds through the pause.
  - It's opt-in per shot (`ShotDef.guide` in `src/videos/npc/VillageScenery.tsx`). Shots without it render exactly as before.
  - Moves stay gentle (owner taste); what's new is their timing.
- Growth format and posting: `pipeline/VIRAL_PLAN.md`. NPC relaunch: `series/npc/v2/` (viewer-voted parts on `series/npc/BIBLE.md`).
