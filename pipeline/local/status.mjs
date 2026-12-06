// Laptop -> Studio: tells the cloud what is happening, so the app shows live progress even when this laptop is off later.
// Runs as its own service (tlf-status), independent of the build agent, so it can be restarted any time.
// Everything is derived from files: it never guesses and never changes anything.
//   node pipeline/local/status.mjs          loop (every 60 s)       node pipeline/local/status.mjs --once   print the status
// Free-tier note: the worker only writes to KV when something changed or every 4 min, so this stays well inside the limits.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ROOT, PIPE, E, api, log, readJson, writeJson } from "./lib.mjs";
import { syncDocs } from "./sync.mjs";
import { updateUsage } from "./usage.mjs";
import { collectGrowth } from "./growth.mjs";
import { snapshot as limitsSnapshot } from "./limits.mjs";

const home = (p) => p?.replace(/^~/, os.homedir());
const exists = (...p) => fs.existsSync(path.join(...p));
const ls = (d) => (fs.existsSync(d) ? fs.readdirSync(d) : []);
const SHORTS = path.join(ROOT, "shorts");

function loadSeries() {
  const dir = path.join(PIPE, "series");
  return ls(dir).map((s) => readJson(path.join(dir, s, "series.json"), null)).filter(Boolean);
}

function voiceSeconds(D) {
  const f = ["voice.wav", "voice_orig.mp3", "voice_orig.wav"].map((n) => path.join(D, n)).find(fs.existsSync);
  if (!f) return 0;
  try { return Number(execFileSync(path.join(ROOT, "bin", "ffprobe"), ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" })) || 0; } catch { return 0; }
}

// one episode -> where it is in the pipeline
function stageOf(entry, job, posts) {
  const id = entry.id, dir = entry.dir ?? id, D = path.join(SHORTS, dir), PUB = path.join(SHORTS, id, "publish");
  const out = path.join(ROOT, "out", dir);
  const NN = String(entry.number).padStart(2, "0");
  const base = { id, series: entry.series, number: entry.number, title: entry.title };
  const post = posts.find((p) => p.ep === id);
  if (entry.posted || exists(PUB, "posted.json")) return { ...base, stage: "live", step: "Live", publish: post && { slotUtc: post.slotUtc, ig: { state: "live", permalink: post.ig?.permalink }, yt: { state: "live", videoId: post.yt?.videoId } } };
  if (exists(PUB, "manifest.json") && exists(PUB, "pushed.json")) return { ...base, stage: "review", step: "Ready for your review", needsYou: "Review and schedule" };
  if (exists(PUB, "manifest.json")) return { ...base, stage: "build", step: "Sending it to you for review", progress: 0.98 };
  const running = job?.ep === id || job?.ep === dir;
  const finals = [path.join(out, `the-last-formula-${dir}.mp4`), ...ls(path.join(home(entry.folder ?? "~/TheLastFormula"), `${NN}_Episode-${NN}`)).filter((f) => /Final_Captioned\.mp4$/.test(f))];
  if (finals.some((f) => fs.existsSync(f))) return { ...base, stage: "build", step: "Writing the upload text and cover", progress: 0.95 };
  if (exists(out, "picture.mp4")) return { ...base, stage: "build", step: "Adding sound and captions", progress: 0.85 };
  const parts = ls(path.join(out, "parts")).filter((f) => /^p\d+\.mp4$/.test(f)).length;
  if (parts > 0 || (running && exists(out, "parts"))) {
    const total = Math.max(parts, Math.ceil((voiceSeconds(D) * 30 + 30) / 240)) || parts;
    return { ...base, stage: "build", step: `Rendering · ${parts} of ${total} parts`, progress: 0.55 + 0.3 * Math.min(1, parts / total) };
  }
  const qc = ls(out).filter((d) => /^qc\d*$/.test(d)).length;
  if (qc > 0) return { ...base, stage: "build", step: `Checking the shots · round ${qc}`, progress: Math.min(0.5, 0.3 + 0.1 * qc) };
  if (ls(path.join(ROOT, "src", "videos")).some((d) => d === `lfe${dir.slice(1)}`)) return { ...base, stage: "build", step: "Writing the scenes", progress: 0.2 };
  if (["voice.wav", "voice_orig.mp3", "voice_orig.wav"].some((n) => exists(D, n))) return { ...base, stage: "build", step: running ? "Planning the shots" : "Waiting for the build to start", progress: 0.08 };
  if (exists(D, "SCRIPT_APPROVED")) return { ...base, stage: "voice", step: "Waiting for your voice recording", needsYou: "Send the voice recording" };
  if (exists(D, "script.txt")) return { ...base, stage: "script", step: "Script is ready", needsYou: "Approve the script", words: fs.readFileSync(path.join(D, "script.txt"), "utf8").trim().split(/\s+/).length };
  return { ...base, stage: "script", step: "Writing the script" };
}

function latestMetrics() {
  const dir = path.join(PIPE, "data", "insights");
  const f = ls(dir).filter((x) => x.endsWith(".json")).sort().pop();
  const out = {};
  if (f) for (const e of readJson(path.join(dir, f), { episodes: [] }).episodes) out[e.ep] = { views: e.views, reach: e.reach, completionPct: e.completionPct, avgWatchS: e.avgWatchS, shares: e.raw?.shares ?? null, sharesPer1k: e.sharesPer1k };
  return out;
}

// a 240 px cover for the app (the big files are deleted after posting)
const thumbState = path.join(PIPE, "data", "thumbs.json");
// the cover that actually went out on Instagram (the owner's own thumbnail, not the auto one): fetched once after posting
async function postedCover(id) {
  const pub = path.join(SHORTS, id, "publish");
  const out = path.join(pub, "cover_posted.jpg");
  if (fs.existsSync(out)) return out;
  const mediaId = readJson(path.join(pub, "posted.json"), null)?.ig?.mediaId;
  if (!mediaId || !E.IG_TOKEN) return null;
  const d = await (await fetch(`${E.IG_GRAPH || "https://graph.facebook.com/v23.0"}/${mediaId}?fields=thumbnail_url&access_token=${E.IG_TOKEN}`)).json();
  if (!d.thumbnail_url) return null;
  fs.writeFileSync(out, Buffer.from(await (await fetch(d.thumbnail_url)).arrayBuffer()));
  return out;
}
async function syncThumb(ep, entry) {
  const D = path.join(SHORTS, entry.dir ?? ep.id);
  let src = home(entry.cover);
  const man = readJson(path.join(SHORTS, ep.id, "publish", "manifest.json"), null);
  if (!src) src = await postedCover(ep.id).catch(() => null);
  if (!src && man?.cover) src = man.cover.startsWith("/") ? man.cover : path.join(ROOT, man.cover);
  if (!src) {
    const stills = ls(path.join(ROOT, "out", entry.dir ?? ep.id)).filter((d) => /^qc/.test(d)).flatMap((d) => ls(path.join(ROOT, "out", entry.dir ?? ep.id, d)).filter((f) => /^s_.*\.jpg$/.test(f)).sort().map((f) => path.join(ROOT, "out", entry.dir ?? ep.id, d, f)));
    src = stills[Math.floor(stills.length * 0.4)];
  }
  void D;
  if (!src || !fs.existsSync(src)) return;
  const st = fs.statSync(src);
  const v = `${Math.round(st.mtimeMs / 1000).toString(36)}${st.size.toString(36)}`;
  ep.thumbV = v;
  const key = `${ep.series}:${ep.id}`;
  const known = readJson(thumbState, {});
  if (known[key] === v) return;
  const tmp = path.join(os.tmpdir(), `thumb-${ep.id}.jpg`);
  execFileSync(path.join(ROOT, "bin", "ffmpeg"), ["-y", "-loglevel", "error", "-i", src, "-vf", "scale=240:-2", "-q:v", "5", tmp]);
  await api("PUT", `thumb/${ep.series}/${ep.id}`, new Blob([fs.readFileSync(tmp)], { type: "image/jpeg" }), { "content-type": "image/jpeg" });
  known[key] = v;
  writeJson(thumbState, known);
}

// ---- chat: tell the owner, in the episode's thread, when a job starts and how it ended ----
const START = { fix: "Working on your change now. I'll re-render only what's needed.", build: "Building the episode: scenes, render, sound, captions, cover.", script: "Writing the script from the bible, every earlier episode and the lessons.", "revise-script": "Revising the script with your notes.", review: "Running the engine review.", report: "Refreshing the numbers.", trends: "Researching the market.", task: "Looking into it now." };
const threadState = path.join(PIPE, "data", "threads.json");
function threadOf(ep, allSeries) {
  if (!ep || !/^e\d/.test(ep)) return { series: allSeries[0]?.id ?? "tlf", ep: "general" };
  const s = allSeries.find((x) => x.episodes.some((e) => e.id === ep || e.dir === ep)) ?? allSeries[0];
  return { series: s?.id ?? "tlf", ep: s?.episodes.find((e) => e.dir === ep)?.id ?? ep };
}
function replyFrom(logFile) {
  const f = logFile && path.join(ROOT, logFile);
  if (!f || !fs.existsSync(f)) return "";
  const t = fs.readFileSync(f, "utf8").trim().replace(/\*\*/g, "");
  const cut = t.length > 1600 ? t.slice(t.indexOf("\n\n", t.length - 1600) + 2 || t.length - 1600) : t;
  return cut.trim();
}
async function syncThreads(allSeries) {
  const st = readJson(threadState, { active: null, lines: null });
  const job = readJson(path.join(PIPE, "data", "job.json"), null);
  const jl = path.join(PIPE, "data", "jobs.jsonl");
  const lines = fs.existsSync(jl) ? fs.readFileSync(jl, "utf8").trim().split("\n").filter(Boolean) : [];
  if (st.lines == null) st.lines = lines.length; // first run: don't replay history
  const post = (t, kind, text) => api("POST", `thread/${t.series}/${t.ep}`, { kind, text });
  const key = job ? `${job.type}:${job.ep}:${job.startedAt}` : null;
  if (key && key !== st.active) {
    await post(threadOf(job.ep, allSeries), "status", START[job.type] ?? `Working: ${job.type}`);
    st.active = key;
  }
  for (const l of lines.slice(st.lines)) {
    const j = JSON.parse(l);
    const t = threadOf(j.ep, allSeries);
    const body = j.type === "task" ? "" : replyFrom(j.log); // task jobs reply themselves (reply.mjs)
    await post(t, j.ok ? "done" : "error", j.ok ? `Done in ${j.minutes} min.${body ? `\n\n${body}` : ""}` : `That didn't work (stopped after ${j.minutes} min). I'll need another try; the log is on the laptop: ${j.log}`);
  }
  st.lines = lines.length;
  if (!job) st.active = null;
  writeJson(threadState, st);
}

export async function collect({ thumbs = true } = {}) {
  const job = readJson(path.join(PIPE, "data", "job.json"), null);
  const posts = readJson(path.join(PIPE, "data", "manual_posts.json"), []);
  const metrics = latestMetrics();
  const allSeries = loadSeries();
  const episodes = [];
  for (const s of allSeries) {
    const known = s.episodes.map((e) => ({ ...e, series: s.id }));
    // new episode folders (shorts/eNN) appear automatically
    for (const d of ls(SHORTS).filter((x) => /^e\d{2}$/.test(x))) {
      const n = Number(d.slice(1));
      if (!known.some((k) => k.number === n)) {
        const man = readJson(path.join(SHORTS, d, "publish", "manifest.json"), null);
        const heading = !fs.existsSync(path.join(SHORTS, d, "SCRIPT_NOTES.md")) ? undefined : fs.readFileSync(path.join(SHORTS, d, "SCRIPT_NOTES.md"), "utf8").match(/^#\s*(?:Episode \d+\s*[:·\-—]\s*)?(.+)$/m)?.[1];
        // best name first: the published title, then a quoted title in the notes heading ("The Wardens"), then the heading
        const title = man?.youtube?.title?.replace(/\s*\|.*$/, "") || heading?.match(/["“]([^"”]+)["”]/)?.[1] || heading?.replace(/^e\d+:\s*/i, "") || `Episode ${n}`;
        known.push({ id: d, number: n, title, dir: d, series: s.id });
      }
    }
    const docNames = thumbs ? await syncDocs(s, known).catch((e) => (log("sync:", e.message), [])) : [];
    for (const entry of known) {
      const ep = stageOf(entry, job, posts);
      ep.hasPrompt = docNames.includes(`prompt-${entry.id}`);
      ep.hasScript = docNames.includes(`script-${entry.id}`);
      if (metrics[entry.id]) ep.metrics = metrics[entry.id];
      if (thumbs) await syncThumb(ep, entry).catch((e) => log("thumb:", entry.id, e.message));
      episodes.push(ep);
    }
  }
  if (thumbs) await syncThreads(allSeries).catch((e) => log("threads:", e.message));
  return {
    at: new Date().toISOString(),
    series: allSeries.map(({ id, name, tagline, accent, channels }) => ({ id, name, tagline, accent, channels })),
    episodes,
    job: job ? { type: job.type, ep: job.ep } : null,
  };
}

if (process.argv.includes("--once")) {
  console.log(JSON.stringify(await collect({ thumbs: false }), null, 1));
} else {
  for (const k of ["WORKER_URL", "API_TOKEN"]) if (!E[k]) throw new Error(`pipeline/.env is missing ${k}`);
  log("status service started");
  let usageAt = 0;
  // phone alert when the Claude plan is nearly full (the agent pauses builds then); at most once per window
  const alertFile = path.join(PIPE, "data", "limit-alert.json");
  const alertLimits = async (l) => {
    const sent = readJson(alertFile, {});
    for (const [k, win, label, hours] of [["session", l.session, "5-hour", 5], ["weekly", l.weekly, "weekly", 24]]) {
      if (!win || win.pct < 85 || Date.now() - (sent[k] ?? 0) < hours * 3600_000) continue;
      await api("POST", "notify", { title: `Claude ${label} limit at ${win.pct}%`, body: "Builds wait until it resets. Open Usage to see when.", url: "/app/usage", tag: `limit-${k}` });
      sent[k] = Date.now();
      writeJson(alertFile, sent);
    }
  };
  for (;;) {
    try {
      if (Date.now() - usageAt > 10 * 60_000) {
        try { updateUsage(); } catch (e) { log("usage:", e.message); }
        await limitsSnapshot().then(alertLimits).catch((e) => log("limits:", e.message));
        usageAt = Date.now();
      }
      await collectGrowth().catch((e) => log("growth:", e.message)); // throttled to one snapshot per 25 min
      const r = await api("POST", "agent/status", await collect());
      if (!r.skipped) log("status sent");
    } catch (e) {
      log("status error:", e.message);
    }
    await new Promise((r) => setTimeout(r, 60_000));
  }
}
