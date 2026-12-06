// Insights step 2 (deterministic, no AI): turn the raw Instagram pull (ig-report.mjs) and YouTube stats (analytics.mjs)
// into one scored table per episode, plus account trends, and save it for the report writer.
//   node pipeline/local/insights.mjs            -> pipeline/data/insights/<date>.json + prints a scoreboard
// Each episode metric is compared with the channel median: "up" = 25%+ better, "down" = 25%+ worse.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT, PIPE, readJson, writeJson, log, istDate } from "./lib.mjs";

const dir = (d) => path.join(PIPE, "data", d);
const latest = (d, n = 1) => (fs.existsSync(dir(d)) ? fs.readdirSync(dir(d)).filter((f) => f.endsWith(".json")).sort().slice(-n) : []);
const [igPrevFile, igFile] = latest("ig", 2).length === 2 ? latest("ig", 2) : [null, latest("ig")[0]];
if (!igFile) throw new Error("no Instagram data yet: run ig-report.mjs first");
const ig = readJson(path.join(dir("ig"), igFile));
const igPrev = igPrevFile ? readJson(path.join(dir("ig"), igPrevFile)) : null;
const home = (p) => p?.replace(/^~/, os.homedir());

// ---- registry: which post is which episode ----
const posts = readJson(path.join(dir(""), "manual_posts.json"), []);
for (const ep of fs.readdirSync(path.join(ROOT, "shorts"))) {
  const pd = path.join(ROOT, "shorts", ep, "publish");
  const posted = readJson(path.join(pd, "posted.json"), null);
  if (!posted || posts.some((p) => p.ep === ep)) continue;
  const pushed = readJson(path.join(pd, "pushed.json"), {});
  const m = readJson(path.join(pd, "manifest.json"), {});
  posts.push({ ep, title: m.youtube?.title, durationS: pushed.durationS, cover: pushed.coverFinal ? "owner thumbnail" : "auto cover", slotUtc: posted.slotUtc, caption: m.instagram?.caption, ...posted });
}

const IST = 330 * 60_000;
const r1 = (x, d = 1) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d);
const per1k = (n, reach) => (reach ? r1((n / reach) * 1000) : null);

const eps = posts
  .map((p) => {
    const m = ig.media.find((x) => x.id === p.ig?.mediaId);
    const prev = igPrev?.media.find((x) => x.id === p.ig?.mediaId);
    const i = m?.insights ?? {};
    const when = Date.parse(p.ig?.postedUtc ?? p.slotUtc ?? m?.when);
    const ageH = r1((Date.parse(ig.at) - when) / 3600_000, 0);
    const avgWatchS = i.ig_reels_avg_watch_time != null ? i.ig_reels_avg_watch_time / 1000 : null;
    const yt = readJson(path.join(dir("stats"), `${p.ep}.json`), null);
    const ytLast = yt?.snapshots?.at(-1)?.yt;
    const script = home(p.script) ?? [path.join(ROOT, "shorts", `${p.ep}b`, "script.txt"), path.join(ROOT, "shorts", p.ep, "script.txt")].find((f) => fs.existsSync(f));
    const caption = p.caption ?? m?.caption ?? "";
    const istDate = new Date(when + IST);
    return {
      ep: p.ep,
      title: p.title,
      permalink: p.ig?.permalink ?? m?.permalink,
      postedIst: istDate.toISOString().slice(0, 16).replace("T", " "),
      weekday: istDate.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }),
      ageH,
      durationS: p.durationS ?? null,
      cover: p.cover ?? null,
      // Instagram
      views: i.views ?? null,
      reach: i.reach ?? null,
      avgWatchS: r1(avgWatchS),
      completionPct: avgWatchS && p.durationS ? r1((avgWatchS / p.durationS) * 100, 0) : null,
      watchHours: i.ig_reels_video_view_total_time != null ? r1(i.ig_reels_video_view_total_time / 3600_000) : null,
      viewsPerReach: i.views && i.reach ? r1(i.views / i.reach, 2) : null,
      likesPer1k: per1k(i.likes, i.reach),
      sharesPer1k: per1k(i.shares, i.reach),
      savesPer1k: per1k(i.saved, i.reach),
      commentsPer1k: per1k(i.comments, i.reach),
      repostsPer1k: per1k(i.reposts, i.reach),
      engagementPct: i.total_interactions && i.reach ? r1((i.total_interactions / i.reach) * 100) : null,
      viewsPerHourSinceLast: prev?.insights?.views != null && i.views != null ? r1((i.views - prev.insights.views) / ((Date.parse(ig.at) - Date.parse(igPrev.at)) / 3600_000)) : null,
      raw: i,
      comments: m?.comments ?? [],
      // YouTube
      yt: ytLast ? { views: ytLast.views, avgViewPct: r1(ytLast.averageViewPercentage), likes: ytLast.likes, shares: ytLast.shares, subs: ytLast.subscribersGained } : null,
      ytRetentionDrops: yt?.retention ? drops(yt.retention, p.durationS) : null,
      // what the episode was (for "what's working" comparisons)
      features: {
        hook: script && fs.existsSync(script) ? fs.readFileSync(script, "utf8").trim().split(/(?<=[.!?"])\s+/)[0].slice(0, 140) : null,
        captionFirstLine: caption.split("\n")[0].slice(0, 140),
        captionChars: caption.length,
        hashtags: (caption.match(/#\w+/g) ?? []).length,
      },
    };
  })
  .sort((a, b) => a.ep.localeCompare(b.ep));

// biggest retention drops on YouTube: [atSeconds, drop in audience share]
function drops(curve, dur) {
  const out = [];
  for (let k = 1; k < curve.length; k++) out.push([curve[k][0], r1(curve[k - 1][1] - curve[k][1], 3)]);
  return out
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([x, d]) => ({ atS: dur ? r1(x * dur, 0) : null, atPct: r1(x * 100, 0), drop: d }));
}

// ---- verdicts vs channel median ----
const KEYS = ["views", "reach", "completionPct", "avgWatchS", "sharesPer1k", "savesPer1k", "likesPer1k", "commentsPer1k", "engagementPct", "viewsPerReach"];
const median = (a) => {
  const v = a.filter((x) => x != null).sort((x, y) => x - y);
  return v.length ? v[Math.floor((v.length - 1) / 2)] : null;
};
const medians = Object.fromEntries(KEYS.map((k) => [k, median(eps.map((e) => e[k]))]));
for (const e of eps)
  e.verdict = Object.fromEntries(
    KEYS.filter((k) => e[k] != null && medians[k]).map((k) => [k, e[k] >= medians[k] * 1.25 ? "up" : e[k] <= medians[k] * 0.75 ? "down" : "even"]),
  );

// ---- account ----
const nf = ig.reachByFollowType?.reach;
const nonFollower = nf?.find?.((r) => r.dimension_values?.[0] === "NON_FOLLOWER")?.value ?? null;
const follower = nf?.find?.((r) => r.dimension_values?.[0] === "FOLLOWER")?.value ?? null;
const account = {
  followers: ig.profile?.followers_count ?? null,
  followersChange: igPrev?.profile ? (ig.profile?.followers_count ?? 0) - (igPrev.profile.followers_count ?? 0) : null,
  sinceLastReport: igPrev?.at ?? null,
  thisWeek: ig.thisWeek,
  lastWeek: ig.lastWeek,
  nonFollowerReachPct: nonFollower != null && follower != null && nonFollower + follower ? r1((nonFollower / (nonFollower + follower)) * 100, 0) : null,
  demographics: ig.demographics,
  onlineFollowers: ig.onlineFollowers ?? null,
  unavailable: ig.errors,
};

const out = { at: ig.at, account, medians, episodes: eps, dataNotes: [] };
if (eps.length < 4) out.dataNotes.push(`Only ${eps.length} episode(s) with data: treat comparisons as early signals, not proof.`);
if ((account.followers ?? 0) < 100) out.dataNotes.push("Under 100 followers: Instagram hides audience demographics and online hours.");
const file = path.join(dir("insights"), `${istDate(Date.parse(ig.at))}.json`);
writeJson(file, out);

// ---- scoreboard ----
const arrow = (v) => (v === "up" ? "▲" : v === "down" ? "▼" : "•");
for (const e of eps)
  log(
    `${e.ep} ${String(e.views ?? "-").padStart(6)} views · reach ${e.reach ?? "-"} · watch ${e.avgWatchS ?? "-"}s (${e.completionPct ?? "-"}%) ${arrow(e.verdict.completionPct)} · shares/1k ${e.sharesPer1k ?? "-"} ${arrow(e.verdict.sharesPer1k)} · saves/1k ${e.savesPer1k ?? "-"} · eng ${e.engagementPct ?? "-"}%`,
  );
log(`account: ${account.followers} followers (${account.followersChange ?? "n/a"} since last), non-follower reach ${account.nonFollowerReachPct ?? "-"}% -> ${path.relative(ROOT, file)}`);
