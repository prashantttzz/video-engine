// Publish a finished episode for approval:
//   node pipeline/local/push.mjs <ep>          (reads shorts/<ep>/publish/manifest.json)
// 1. uploads the reel + cover to the worker's storage (Instagram fetches them from there at post time)
// 2. uploads the reel to YouTube as PRIVATE (+ thumbnail); the worker schedules it when you approve
// 3. registers the package with the worker and puts the episode in the Studio app for you to approve
// Re-running for the same episode (after a change request) replaces the previous upload.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ROOT, E, api, say, buttons, ytToken, log, writeJson, esc, epName, card, fold } from "./lib.mjs";

const ep = process.argv[2];
if (!ep) throw new Error("usage: push.mjs <ep>");
const pubDir = path.join(ROOT, "shorts", ep, "publish");
const M = JSON.parse(fs.readFileSync(path.join(pubDir, "manifest.json"), "utf8"));
const abs = (f) => path.resolve(ROOT, f);
for (const f of [M.video, M.cover]) if (!fs.existsSync(abs(f))) throw new Error(`missing ${f}`);
const ffmpeg = path.join(ROOT, "bin", "ffmpeg");

// The worker accepts uploads up to 100 MB (Cloudflare free plan). Re-encode if the master is bigger.
let video = abs(M.video);
if (fs.statSync(video).size > 95e6) {
  const small = path.join(pubDir, "upload.mp4");
  log("master > 95 MB, re-encoding for upload");
  execFileSync(ffmpeg, ["-y", "-loglevel", "error", "-i", video, "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", small]);
  video = small;
}

// replace a previous pending upload of this episode
const stamp = Date.now().toString(36);
const videoKey = `${ep}/reel_${stamp}.mp4`;
const coverKey = `${ep}/cover_${stamp}.jpg`;
log("uploading reel to worker storage");
await api("PUT", `media/${videoKey}`, await fs.openAsBlob(video), { "content-type": "video/mp4" });
await api("PUT", `media/${coverKey}`, await fs.openAsBlob(abs(M.cover)), { "content-type": "image/jpeg" });

// YouTube: the owner uploads in the YouTube app and schedules it there (API uploads stay private without
// Google's audit, which the owner chose to skip). The worker sends the file link + texts and later finds the upload.
// YT_API_UPLOAD=1 in pipeline/.env switches back to API uploads if the project is ever audited.
let ytId;
if (E.YT_API_UPLOAD === "1") ytId = await apiUpload();

const durationS = Number(execFileSync(path.join(ROOT, "bin", "ffprobe"), ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video], { encoding: "utf8" }).trim());
const reg = await api("POST", "package", {
  ep,
  series: M.series ?? "tlf",
  meta: { igPinned: M.instagram.pinned_comment, ytPinned: M.youtube.pinned_comment ?? M.pinned_comment, qa: M.qa_notes, version: M.version, durationS },
  title: M.youtube.title,
  yt: ytId ? { videoId: ytId } : { manual: true, title: M.youtube.title, description: M.youtube.description, tags: M.youtube.tags ?? [] },
  ig: { caption: M.instagram.caption, videoKey, coverKey, customCover: !!M.cover_final },
});
writeJson(path.join(pubDir, "pushed.json"), { ytVideoId: ytId, videoKey, coverKey, durationS, coverFinal: !!M.cover_final, at: new Date().toISOString() });
const { url: fullUrl } = await api("GET", `sign/${videoKey}`);

async function apiUpload() {
  const token = await ytToken();
  const old = await api("GET", `package/${ep}`).catch(() => null);
  if (old?.yt?.videoId && old.status === "pending")
    await fetch(`https://www.googleapis.com/youtube/v3/videos?id=${old.yt.videoId}`, { method: "DELETE", headers: { authorization: `Bearer ${token}` } });
  const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json; charset=UTF-8",
      "x-upload-content-type": "video/mp4",
      "x-upload-content-length": String(fs.statSync(video).size),
    },
    body: JSON.stringify({
      snippet: { title: M.youtube.title, description: M.youtube.description, tags: M.youtube.tags, categoryId: M.youtube.categoryId ?? "1", defaultLanguage: "en", defaultAudioLanguage: "en" },
      status: { privacyStatus: "private", selfDeclaredMadeForKids: false },
    }),
  });
  if (!init.ok) throw new Error(`YouTube upload init ${init.status}: ${await init.text()}`);
  const up = await fetch(init.headers.get("location"), { method: "PUT", headers: { "content-type": "video/mp4" }, body: await fs.openAsBlob(video) });
  const yt = await up.json();
  if (!yt.id) throw new Error(`YouTube upload failed: ${JSON.stringify(yt)}`);
  const thumb = abs(M.youtube.thumbnail ?? M.cover);
  if (fs.statSync(thumb).size < 2e6)
    await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${yt.id}`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "image/jpeg" },
      body: await fs.openAsBlob(thumb),
    });
  return yt.id;
}

// ---- approval message (in the Studio app) ----
const preview = path.join(pubDir, "preview.mp4");
execFileSync(ffmpeg, ["-y", "-loglevel", "error", "-i", video, "-vf", "scale=540:-2", "-c:v", "libx264", "-crf", "28", "-preset", "fast", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", preview]);
const slotIst = new Date(Date.parse(reg.nextSlot) + 330 * 60_000).toISOString().slice(5, 16).replace(/(\d\d)-(\d\d)T/, "$2/$1 ");
const title = esc(M.title_short ?? M.youtube.title.split("|")[0].trim());
await say(
  card(
    "📦",
    `${epName(ep)} ready for review`,
    [
      `<b>${esc(M.youtube.title)}</b>${M.version ? `\n<i>${esc(M.version)}</i>` : ""}`,
      `⬇️ <a href="${esc(fullUrl)}">Full-quality video</a> (48 h)\n🕒 Posts at <b>${slotIst} IST</b> if you approve now`,
      fold("📸 Instagram caption", M.instagram.caption),
      M.instagram.pinned_comment && fold("📌 Instagram pinned comment", M.instagram.pinned_comment),
      M.youtube.pinned_comment && fold("📌 YouTube pinned comment", M.youtube.pinned_comment),
      M.qa_notes && fold("🔍 QA notes", M.qa_notes),
    ],
    M.cover_final ? "Watch it, then tap a button." : "Watch it, then send your thumbnail (or use the auto cover).",
  ),
  buttons(
    M.cover_final
      ? [[["✅ Schedule (best time)", `pok:${ep}`], ["⚡ Post now", `pnow:${ep}`]], [["🖼️ Different cover", `pthumb:${ep}`], ["✏️ Change", `pno:${ep}`]]]
      : [[["🖼️ Video OK, sending thumbnail", `pthumb:${ep}`]], [["✏️ Change", `pno:${ep}`], ["Use auto cover", `pauto:${ep}`]]],
  ),
);
if (M.thumbnail_prompt) await say(`🎨 <b>ChatGPT thumbnail prompt</b> · tap to copy\n<pre>${esc(M.thumbnail_prompt.slice(0, 3900))}</pre>`);
await api("POST", `thread/${M.series ?? "tlf"}/${ep}`, { kind: "done", text: `${M.youtube.title.replace(/\s*\|.*$/, "")} is ready for review. Watch it on this page, then schedule it (best time: ${slotIst} IST).` }).catch(() => undefined);
log("sent for approval");
