// Live channel numbers for the app's Home and Insights: YouTube + Instagram totals now, and the change over the last 24 h.
// Every call here is free: YouTube channels/videos.list (1 quota unit each) and Instagram media insights.
//   node pipeline/local/growth.mjs          print the numbers (and take a snapshot)
// A snapshot is taken at most every 25 min (data/growth-history.json); 24 h figures compare against the snapshot ~24 h old.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, PIPE, E, log, readJson, writeJson } from "./lib.mjs";

const HIST = path.join(PIPE, "data", "growth-history.json");
const OUT = path.join(PIPE, "data", "growth.json");
const IG = E.IG_GRAPH || "https://graph.facebook.com/v23.0";

async function ytAccess() {
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ client_id: E.YT_CLIENT_ID, client_secret: E.YT_CLIENT_SECRET, refresh_token: E.YT_REFRESH_TOKEN, grant_type: "refresh_token" }) });
  const d = await r.json();
  if (!d.access_token) throw new Error(`YouTube token: ${d.error_description ?? d.error ?? r.status}`);
  return d.access_token;
}
// every posted episode with its video ids: shorts/*/publish/posted.json + data/manual_posts.json
function postedEpisodes() {
  const out = new Map();
  const shorts = path.join(ROOT, "shorts");
  for (const ep of fs.existsSync(shorts) ? fs.readdirSync(shorts) : []) {
    const p = readJson(path.join(shorts, ep, "publish", "posted.json"), null);
    if (p) out.set(ep, { ep, yt: p.yt?.videoId, ig: p.ig?.mediaId, slotUtc: p.slotUtc });
  }
  for (const m of readJson(path.join(PIPE, "data", "manual_posts.json"), [])) if (!out.has(m.ep)) out.set(m.ep, { ep: m.ep, yt: m.yt?.videoId, ig: m.ig?.mediaId, slotUtc: m.slotUtc });
  return [...out.values()].sort((a, b) => a.ep.localeCompare(b.ep));
}
async function igViews(mediaId) {
  for (const metric of ["views", "reach"]) {
    const d = await (await fetch(`${IG}/${mediaId}/insights?metric=${metric}&access_token=${E.IG_TOKEN}`)).json();
    if (!d.error) return d.data?.[0]?.values?.[0]?.value ?? d.data?.[0]?.total_value?.value ?? 0;
  }
  return null;
}
function delta(hist, now, pick) {
  // the snapshot closest to 24 h ago, but at least 20 h old; before that, the oldest one (and say how many hours it covers)
  const old = hist.filter((h) => now.t - h.t >= 20 * 3600_000).sort((a, b) => Math.abs(now.t - 24 * 3600_000 - a.t) - Math.abs(now.t - 24 * 3600_000 - b.t))[0] ?? hist[0];
  if (!old || old.t === now.t || pick(old) == null || pick(now) == null) return { change: null, hours: 0 };
  return { change: pick(now) - pick(old), hours: Math.round((now.t - old.t) / 3600_000) };
}

export async function collectGrowth({ force = false } = {}) {
  const prev = readJson(OUT, null);
  if (!force && prev && Date.now() - Date.parse(prev.at) < 25 * 60_000) return prev;
  const eps = postedEpisodes();
  const out = { at: new Date().toISOString(), yt: null, ig: null, episodes: [] };
  const snap = { t: Date.now() };
  const perEp = Object.fromEntries(eps.map((e) => [e.ep, { ep: e.ep, slotUtc: e.slotUtc }]));

  if (E.YT_REFRESH_TOKEN) {
    try {
      const H = { authorization: `Bearer ${await ytAccess()}` };
      const ch = (await (await fetch("https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true", { headers: H })).json()).items?.[0]?.statistics;
      const ids = eps.filter((e) => e.yt).map((e) => e.yt);
      const vids = ids.length ? (await (await fetch(`https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${ids.join(",")}`, { headers: H })).json()).items ?? [] : [];
      for (const e of eps) {
        const v = vids.find((x) => x.id === e.yt)?.statistics;
        if (v) Object.assign(perEp[e.ep], { ytId: e.yt, ytViews: +v.viewCount, ytLikes: +v.likeCount, ytComments: +v.commentCount });
        const st = readJson(path.join(PIPE, "data", "stats", `${e.ep}.json`), null);
        const last = st?.snapshots?.filter((s) => s.yt).pop()?.yt;
        if (last?.averageViewPercentage > 0) Object.assign(perEp[e.ep], { ytWatchedPct: Math.round(last.averageViewPercentage), ytAvgS: Math.round(last.averageViewDuration), ytSubsGained: last.subscribersGained });
        if (st?.retention?.length) perEp[e.ep].ytRetention = st.retention.map(([x, w]) => [Math.round(x * 100), w]).filter((_, i) => i % 5 === 0);
      }
      snap.ytViews = ch ? +ch.viewCount : null;
      snap.ytSubs = ch && !ch.hiddenSubscriberCount ? +ch.subscriberCount : null;
      out.yt = { subs: snap.ytSubs, views: snap.ytViews, videos: ch ? +ch.videoCount : null };
    } catch (e) { log("growth yt:", e.message); }
  }
  if (E.IG_TOKEN && E.IG_USER_ID) {
    try {
      const f = await (await fetch(`${IG}/${E.IG_USER_ID}?fields=followers_count&access_token=${E.IG_TOKEN}`)).json();
      let total = 0, any = false;
      for (const e of eps.filter((x) => x.ig)) {
        const v = await igViews(e.ig).catch(() => null);
        if (v != null) { perEp[e.ep].igViews = v; total += v; any = true; }
      }
      snap.igFollowers = f.followers_count ?? null;
      snap.igViews = any ? total : null;
      out.ig = { followers: snap.igFollowers, views: snap.igViews };
    } catch (e) { log("growth ig:", e.message); }
  }

  const hist = readJson(HIST, []).filter((h) => snap.t - h.t < 30 * 86400_000);
  const d = (k) => delta(hist, snap, (h) => h[k]);
  if (out.yt) Object.assign(out.yt, { views24h: d("ytViews"), subs24h: d("ytSubs") });
  if (out.ig) Object.assign(out.ig, { views24h: d("igViews"), followers24h: d("igFollowers") });
  hist.push(snap);
  writeJson(HIST, hist.slice(-2500));
  // one point per day for the chart (the last snapshot of each day)
  const days = new Map();
  for (const h of hist) days.set(new Date(h.t + 330 * 60_000).toISOString().slice(0, 10), h);
  out.daily = [...days].slice(-14).map(([day, h]) => ({ day, ytViews: h.ytViews ?? null, igViews: h.igViews ?? null, ytSubs: h.ytSubs ?? null, igFollowers: h.igFollowers ?? null }));
  out.episodes = Object.values(perEp);
  writeJson(OUT, out);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await collectGrowth({ force: true }), null, 1).slice(0, 2500));
