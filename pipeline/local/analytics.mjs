// Pull viewer stats for every posted episode into pipeline/data/stats/<ep>.json (snapshots over time),
// and pick the best posting slot once each candidate has 2+ samples.
//   node pipeline/local/analytics.mjs
// YouTube: views, average view %, retention curve (audienceWatchRatio per 1% of the video), likes, shares, subs gained.
// Instagram: views, reach, saves, shares, average watch time.
import fs from "node:fs";
import path from "node:path";
import { ROOT, PIPE, E, api, ytToken, log, readJson, writeJson } from "./lib.mjs";

const today = new Date().toISOString().slice(0, 10);
const posted = fs
  .readdirSync(path.join(ROOT, "shorts"))
  .map((ep) => ({ ep, p: readJson(path.join(ROOT, "shorts", ep, "publish", "posted.json"), null) }))
  .filter((x) => x.p);
// earlier episodes posted by hand can be listed in pipeline/data/manual_posts.json: [{ep, yt:{videoId}, ig:{mediaId}, slotUtc}]
for (const m of readJson(path.join(PIPE, "data", "manual_posts.json"), [])) if (!posted.some((x) => x.ep === m.ep)) posted.push({ ep: m.ep, p: m });

const token = E.YT_REFRESH_TOKEN ? await ytToken() : null;
async function yta(params) {
  const q = new URLSearchParams({ ids: "channel==MINE", startDate: "2026-01-01", endDate: today, ...params });
  const r = await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${q}`, { headers: { authorization: `Bearer ${token}` } });
  const d = await r.json();
  if (d.error) throw new Error(d.error.message);
  return d;
}
async function igInsights(mediaId) {
  const tok = E.IG_TOKEN;
  for (const metric of ["views,reach,saved,shares,likes,comments,ig_reels_avg_watch_time", "reach,saved,shares,likes,comments"]) {
    const r = await fetch(`${E.IG_GRAPH || "https://graph.facebook.com/v23.0"}/${mediaId}/insights?metric=${metric}&access_token=${tok}`);
    const d = await r.json();
    if (!d.error) return Object.fromEntries(d.data.map((m) => [m.name, m.values?.[0]?.value ?? m.total_value?.value]));
  }
  return null;
}

for (const { ep, p } of posted) {
  const file = path.join(PIPE, "data", "stats", `${ep}.json`);
  const s = readJson(file, { ep, slotUtc: p.slotUtc, yt: p.yt?.videoId, ig: p.ig?.mediaId, snapshots: [] });
  const ageH = p.slotUtc ? (Date.now() - Date.parse(p.slotUtc)) / 3600_000 : null;
  const snap = { at: new Date().toISOString(), ageH: ageH && Math.round(ageH) };
  try {
    if (token && p.yt?.videoId) {
      const f = `video==${p.yt.videoId}`;
      const t = await yta({ metrics: "views,averageViewDuration,averageViewPercentage,likes,shares,comments,subscribersGained", filters: f });
      snap.yt = Object.fromEntries(t.columnHeaders.map((h, i) => [h.name, t.rows?.[0]?.[i] ?? 0]));
      const ret = await yta({ metrics: "audienceWatchRatio,relativeRetentionPerformance", dimensions: "elapsedVideoTimeRatio", filters: f });
      s.retention = (ret.rows ?? []).map(([x, w, rel]) => [x, +w.toFixed(3), +rel.toFixed(3)]);
    }
  } catch (e) {
    snap.ytError = e.message;
  }
  try {
    if (p.ig?.mediaId && E.IG_TOKEN) snap.ig = await igInsights(p.ig.mediaId);
  } catch (e) {
    snap.igError = e.message;
  }
  s.snapshots.push(snap);
  writeJson(file, s);
  log(ep, JSON.stringify({ yt: snap.yt?.views, avgPct: snap.yt?.averageViewPercentage, ig: snap.ig?.views ?? snap.ig?.reach }));
}

// Best slot: compare views at 40–72 h after posting (YouTube + Instagram), per IST slot. Needs 2+ samples per slot.
const bySlot = {};
for (const f of fs.readdirSync(path.join(PIPE, "data", "stats"))) {
  const s = readJson(path.join(PIPE, "data", "stats", f));
  if (!s.slotUtc) continue;
  const snap = s.snapshots.find((x) => x.ageH >= 40 && x.ageH <= 72);
  if (!snap) continue;
  const slot = new Date(Date.parse(s.slotUtc) + 330 * 60_000).toISOString().slice(11, 16);
  (bySlot[slot] ??= []).push((snap.yt?.views ?? 0) + (snap.ig?.views ?? snap.ig?.reach ?? 0));
}
const cfg = await api("GET", "config").catch(() => null);
if (cfg) {
  const cands = cfg.slots.split(",");
  if (cands.every((c) => (bySlot[c]?.length ?? 0) >= 2)) {
    const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
    const best = cands.reduce((a, b) => (med(bySlot[a]) >= med(bySlot[b]) ? a : b));
    if (best !== cfg.bestSlot) {
      await api("POST", "config", { bestSlot: best });
      log("best posting slot ->", best, "IST", JSON.stringify(bySlot));
    }
  }
  writeJson(path.join(PIPE, "data", "slots.json"), bySlot);
}
