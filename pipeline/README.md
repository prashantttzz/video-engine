# THE LAST FORMULA: daily autopost pipeline

> **2026-11-26: Telegram is gone.** Everything runs in the Studio app (sign-in with a password, scripts, voice, approvals, covers, chat). Messages from the laptop land in the app's chat. Any Telegram mention below is history. Login password: the `APP_PASSWORD` worker variable, default in `cloud/src/web.ts`.


```
 PHONE (Telegram bot)              CLOUD (Cloudflare worker, free, always on)        LAPTOP (only while building)
 ───────────────────               ─────────────────────────────────────────         ────────────────────────────
 📝 script arrives  ◄──────────────────────────────────────────────────────────────── next-script job (Claude)
 ✅ approve script ──► event ─────────────────────────────────────────────────────────►
 🎙️ send voice.mp3 ──► event ─────────────────────────────────────────────────────────► build job (Claude): scenes,
                                                                                        render, sound, captions,
                                                                                        covers, metadata
 📦 preview + covers ◄─────────── package registered ◄─── reel + cover to R2 ◄──────── push.mjs (YouTube: private)
 ✅ approve ─────────► schedule YouTube (publishAt) + pick slot
 ✏️ change ──────────► event ─────────────────────────────────────────────────────────► fix job → push again
                       cron */5: Instagram container → publish at slot; confirm YouTube public
 🎬 "live" message ◄── posted ──► event ──────────────────────────────────────────────► analytics → LESSONS.md
                                                                                        → next-script job
```

Approving and posting need only the worker; the laptop can be off. Building needs the laptop (GPU render).

## Studio web app
`https://tlf-autopost.thetownfiles.workers.dev/app/` (phone-first; "Add to Home Screen" installs it). Source: `web/` (Vite + React + Tailwind) → `npm run build` writes into `cloud/public/app`, then `wrangler deploy`. Sign-in: the app asks the bot to send a one-time link on Telegram (no passwords). `local/status.mjs` (service `tlf-status`) pushes live pipeline progress and thumbnails; series are defined in `series/<id>/series.json`, so a second series is a new folder. `?demo` shows fixtures; `local/shot.mjs` screenshots the live app for design QA.

## Daily loop
1. **Script** for the next episode arrives on Telegram (automatically after you approve the previous episode, or send `/next`). The narration is a tap-to-copy block for ElevenLabs. **Approve** or **Change it**.
2. **Voice:** record it and send the mp3 to the bot.
3. **Build** (laptop on, 10–20 min on the GPU): scenes, render, QA, SFX, music mix, captions, title/description/hashtags. You get the preview video, a full-quality private YouTube link, all texts and a ChatGPT thumbnail prompt.
4. **Verify:** tap **Video OK, I'll send the thumbnail** and send your image as a photo (or **Change something**, or **Use auto cover**).
5. **Schedule:** tap **Schedule at best time** or **Post right now**, or `/schedule e04 19:30`. It goes live on YouTube and Instagram; you get both links. Laptop can be off from step 4 on.
6. **Report:** every day at 10:00 IST (or `/report`) the agent pulls Instagram + YouTube analytics, writes a full report (Telegram summary + HTML file) and puts data facts into `LESSONS.md`; engine changes are proposals for the owner (`ENGINE.md` is the owner's).

Bot commands: `/next`, `/report`, `/schedule <ep> HH:MM` or `DD/MM HH:MM`, `/retry <ep>`, `/status`, `/igtoken <token>`. Any other text is saved as a note for the next builds.

## Insights pipeline (daily 10:00 IST, or `/report`)
1. Collect: `ig-report.mjs` (Instagram) + `analytics.mjs` (YouTube) → `data/ig/`, `data/stats/`
2. Score: `insights.mjs` → per-episode numbers and ▲/▼ vs your average, plus each episode's features (hook, caption, time, length, cover)
3. Explain: Claude (`prompts/report.md`) finds what's working / not, maps YouTube drop-offs to the exact line and shot, picks comments to answer
4. Decide + send: data facts go into `LESSONS.md`, engine changes are proposed to the owner (never story changes), `send-report.mjs` posts the summary + HTML report

## Telegram message style
Every message uses one layout (`card()` in `local/lib.mjs` and `cloud/src/index.ts`): emoji + bold header, short sections, links instead of raw URLs, long texts folded (tap to expand), copyable texts in tap-to-copy blocks, and one "👉 Next" line saying what to do.

## Posting time
The worker tests `SLOTS_IST` in `cloud/wrangler.toml` in rotation (06:30 = US evening, 18:30 = India evening / EU afternoon, 22:30 = EU evening / US midday). When every slot has 2+ episodes measured at 40–72 h, `local/analytics.mjs` sets the winner and all later posts use it. Never two posts within 16 h.

## Files
| | |
|---|---|
| `cloud/src/index.ts` | worker: Telegram webhook, approvals, scheduling, Instagram publishing, signed media URLs |
| `local/agent.mjs` | laptop service: pulls jobs, runs Claude Code headless with `prompts/*.md` |
| `local/push.mjs <ep>` | uploads a finished episode and asks for approval |
| `local/thumbs.py` | auto cover from a clean frame + series logo (1080×1920 cover, 1080×1440 grid) |
| `local/analytics.mjs` | YouTube Analytics + Instagram Insights per episode → `data/stats/`, best slot |
| `local/ig-report.mjs` | full Instagram pull (account, audience, every post, comments) → `data/ig/<date>.json`; `prompts/report.md` turns it into the report |
| `CANON.md` | story ledger: final script per episode, established facts, what is not revealed yet, anti-drift rules. Read before every script/build; updated after each episode |
| `ENGINE.md` | story engine v2 (2026-11-26): how stories are told, shot, captioned and paced; only the owner changes it |
| `LESSONS.md` | data facts from stats + the owner's build-quality and social-text rules; every script and build reads it |
| `local/insights.mjs` | insights step 2: scores every episode vs the channel median (no AI) → `data/insights/<date>.json` |
| `local/send-report.mjs` | insights step 4: the daily Telegram report in a fixed layout + the HTML file |
| `data/notes.md` | free-text notes you send the bot |
| `data/manual_posts.json` | Ep 1–3 links (posted by hand) so their stats count too |

## `shorts/<ep>/publish/manifest.json`
```json
{
  "ep": "e04",
  "video": "out/e04/the-last-formula-e04.mp4",
  "cover": "shorts/e04/publish/cover_1080x1920.jpg",
  "grid": "shorts/e04/publish/grid_1080x1440.jpg",
  "youtube": { "title": "≤ 70 chars | The Last Formula Ep 4", "description": "…", "tags": ["the last formula", "…"], "categoryId": "1" },
  "instagram": { "caption": "hook line\n\nstory teaser…\n\n#TheLastFormula #DarkFantasy …" },
  "pinned_comment": "…",
  "thumbnail_prompt": "ChatGPT prompt for a painted cover (optional)",
  "qa_notes": "what the build agent is unsure about"
}
```

## One-time setup
All keys go in `pipeline/.env` (gitignored, mode 600). Order:
1. **Telegram:** @BotFather → `/newbot` → `TG_TOKEN`. Press Start in your bot, then `node pipeline/local/setup.mjs chatid`.
2. **Cloudflare** (free account): enable R2 once in the dashboard. Create an API token with *Workers Scripts: Edit*, *Workers KV Storage: Edit*, *Workers R2 Storage: Edit* → `CLOUDFLARE_API_TOKEN`, plus `CLOUDFLARE_ACCOUNT_ID`.
3. **YouTube:** Google Cloud project → enable *YouTube Data API v3* and *YouTube Analytics API* → OAuth consent screen (External, add yourself, then **Publish app / In production**, or the token dies after 7 days) → Credentials → OAuth client *Desktop app* → `YT_CLIENT_ID`, `YT_CLIENT_SECRET` → `node pipeline/local/yt-auth.mjs`.
   The owner chose NOT to do Google's API audit, so API uploads would stay locked private. Instead: on approval the bot sends a full-quality download link plus tap-to-copy title/description/tags; the owner uploads in the YouTube app and sets Visibility → Schedule to the same slot. The worker finds the upload by title, confirms when it's public, and analytics/reports still work (reading needs no audit). `YT_API_UPLOAD=1` in `.env` switches to API uploads if the project is ever audited.
4. **Instagram:** switch @thetownfile to Creator. developers.facebook.com → new app → *Instagram API with Instagram login* → add your account as tester → Generate token with permissions `instagram_business_basic`, `instagram_business_content_publish`, `instagram_business_manage_insights`, `instagram_business_manage_comments` → `IG_TOKEN` → `node pipeline/local/ig-auth.mjs`.
5. `node pipeline/local/setup.mjs` (deploys the worker, sets secrets and the webhook), then `node pipeline/local/install-agent.mjs`.

## Cost guard (Cloudflare must stay free)
The owner's rule: nothing on Cloudflare may ever cost money. R2 is the only part that could bill (pay-as-you-go above its free tier); Workers, KV and cron on the Free plan just stop at their limits.
- The API token has no billing permission, so no script can upgrade a plan or buy anything.
- `CAP` in `cloud/src/index.ts`: storage ≤ 2 GB (free: 10 GB), ≤ 50k write and ≤ 500k read operations a month (free: 1M / 10M). At a cap the worker refuses and messages you; it never goes past.
- Uploads over 99 MB are refused. Media is deleted as soon as Instagram has published it, a replaced upload deletes the old one, and the bucket rule `expire-7d` deletes anything older than 7 days.
- Media links expire after 3 h and are checked before storage is touched, so strangers can't run up reads.
- `/status` on the bot shows this month's usage. Never raise the caps or add a Cloudflare feature without checking its pricing and asking first.
