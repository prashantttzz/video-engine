// Trend research step 1 (no AI): what is blowing up right now in this series' genre on YouTube.
//   node pipeline/local/trends.mjs [series=tlf]
// For each search query in series.json "trends": videos published in the last N days, ranked by views per day,
// with their channel's size and cadence. Saves pipeline/data/trends/<date>.json and a contact sheet of the top
// thumbnails (pipeline/data/trends/<date>_thumbs.jpg) for the analyst to look at.
// Quota: ~100 units per query (search) + 25 for comments + a few for details; 6 queries ≈ 640 of the free 10,000 units/day.
// YouTube API policy: stored API data is kept at most 30 days, so older files are deleted here.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ROOT, PIPE, ytToken, readJson, writeJson, log, istDate } from "./lib.mjs";

const seriesId = process.argv[2] ?? "tlf";
const S = readJson(path.join(PIPE, "series", seriesId, "series.json"));
const cfg = S.trends ?? { queries: [S.name], days: 14 };
const OUT = path.join(PIPE, "data", "trends");
fs.mkdirSync(OUT, { recursive: true });
const token = await ytToken();
const yt = async (ep, q) => {
  const r = await fetch(`https://www.googleapis.com/youtube/v3/${ep}?${new URLSearchParams(q)}`, { headers: { authorization: `Bearer ${token}` } });
  const d = await r.json();
  if (d.error) throw new Error(`${ep}: ${d.error.message}`);
  return d;
};
const unhtml = (t = "") => t.replace(/&amp;?/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const iso8601 = (d) => {
  const m = d?.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : null;
};

const after = new Date(Date.now() - (cfg.days ?? 14) * 86400_000).toISOString();
const hits = new Map();
for (const q of cfg.queries) {
  const r = await yt("search", { part: "snippet", type: "video", q, order: "viewCount", publishedAfter: after, videoDuration: "short", maxResults: "15", regionCode: cfg.regionCode ?? "US", relevanceLanguage: "en" });
  for (const it of r.items ?? []) if (!hits.has(it.id.videoId)) hits.set(it.id.videoId, { query: q });
  log(`"${q}": ${r.items?.length ?? 0} videos`);
}
const ids = [...hits.keys()];
const videos = [];
for (let i = 0; i < ids.length; i += 50) {
  const r = await yt("videos", { part: "snippet,statistics,contentDetails", id: ids.slice(i, i + 50).join(",") });
  for (const v of r.items ?? []) {
    const ageD = Math.max(0.25, (Date.now() - Date.parse(v.snippet.publishedAt)) / 86400_000);
    const views = +v.statistics.viewCount || 0;
    videos.push({
      id: v.id, url: `https://youtube.com/shorts/${v.id}`, query: hits.get(v.id).query,
      title: unhtml(v.snippet.title), channelId: v.snippet.channelId, channel: unhtml(v.snippet.channelTitle),
      published: v.snippet.publishedAt, ageDays: +ageD.toFixed(1), durationS: iso8601(v.contentDetails.duration),
      views, likes: +v.statistics.likeCount || 0, comments: +v.statistics.commentCount || 0,
      viewsPerDay: Math.round(views / ageD), likeRate: views ? +((+v.statistics.likeCount || 0) / views * 100).toFixed(2) : null,
      tags: (v.snippet.tags ?? []).slice(0, 12), description: unhtml(v.snippet.description ?? "").slice(0, 1500),
      thumb: v.snippet.thumbnails?.high?.url ?? v.snippet.thumbnails?.default?.url,
    });
  }
}
videos.sort((a, b) => b.viewsPerDay - a.viewsPerDay);
const top = videos.slice(0, 40);
// what viewers say: top comments of the 25 fastest growers (1 quota unit each). Comments name what hooked them.
for (const v of top.slice(0, 25)) {
  try {
    const r = await yt("commentThreads", { part: "snippet", videoId: v.id, order: "relevance", maxResults: "20", textFormat: "plainText" });
    v.topComments = (r.items ?? []).map((c) => ({ text: unhtml(c.snippet.topLevelComment.snippet.textDisplay).slice(0, 280), likes: c.snippet.topLevelComment.snippet.likeCount })).sort((a, b) => b.likes - a.likes).slice(0, 15);
  } catch { v.topComments = []; }
}
const chIds = [...new Set(top.map((v) => v.channelId))];
const channels = [];
for (let i = 0; i < chIds.length; i += 50) {
  const r = await yt("channels", { part: "snippet,statistics", id: chIds.slice(i, i + 50).join(",") });
  for (const c of r.items ?? []) {
    const ageD = (Date.now() - Date.parse(c.snippet.publishedAt)) / 86400_000;
    const vids = top.filter((v) => v.channelId === c.id);
    channels.push({
      id: c.id, name: unhtml(c.snippet.title), url: `https://youtube.com/channel/${c.id}`, subscribers: +c.statistics.subscriberCount || null,
      videoCount: +c.statistics.videoCount || 0, ageDays: Math.round(ageD), videosPerWeek: +(((+c.statistics.videoCount || 0) / Math.max(7, ageD)) * 7).toFixed(1),
      inTop: vids.length, bestViewsPerDay: Math.max(...vids.map((v) => v.viewsPerDay)), thumb: c.snippet.thumbnails?.default?.url,
    });
  }
}
channels.sort((a, b) => b.bestViewsPerDay - a.bestViewsPerDay);

const date = istDate();
writeJson(path.join(OUT, `${date}.json`), { at: new Date().toISOString(), series: seriesId, queries: cfg.queries, days: cfg.days ?? 14, videos: top, channels });

// contact sheet of the 16 fastest-growing thumbnails (the analyst looks at it)
const tmp = fs.mkdtempSync(path.join(OUT, ".t"));
const files = [];
for (const [i, v] of top.slice(0, 16).entries()) {
  try {
    const r = await fetch(v.thumb);
    const f = path.join(tmp, `${String(i).padStart(2, "0")}.jpg`);
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
    files.push(f);
  } catch {}
}
if (files.length) {
  execFileSync(path.join(ROOT, ".venv", "bin", "python"), ["-c", `
import sys, glob
from PIL import Image, ImageDraw
fs = sorted(glob.glob(sys.argv[1] + "/*.jpg")); W, H, C = 320, 180, 4
sheet = Image.new("RGB", (W * C, H * ((len(fs) + C - 1) // C)), (20, 20, 20))
for i, f in enumerate(fs):
    im = Image.open(f).convert("RGB"); im = im.resize((W, int(im.height * W / im.width))).crop((0, 0, W, H))
    sheet.paste(im, ((i % C) * W, (i // C) * H)); ImageDraw.Draw(sheet).text(((i % C) * W + 6, (i // C) * H + 4), str(i + 1), fill=(255, 255, 0))
sheet.save(sys.argv[2], quality=85)`, tmp, path.join(OUT, `${date}_thumbs.jpg`)]);
}
fs.rmSync(tmp, { recursive: true, force: true });

// keep at most 30 days of YouTube API data
for (const f of fs.readdirSync(OUT)) {
  const d = f.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(d) && Date.now() - Date.parse(d) > 30 * 86400_000) fs.rmSync(path.join(OUT, f), { force: true });
}
log(`trends: ${videos.length} videos, top ${top.length} saved, ${channels.length} channels -> data/trends/${date}.json`);
