// Collect everything the Instagram API offers about @thetownfile into pipeline/data/ig/<date>.json:
// profile, account insights (this week vs last week), reach by follower/non-follower and by format, follower growth,
// audience demographics (country, city, age, gender), when followers are online, and for every recent post its
// insights (views, reach, watch time, saves, shares, follows, profile visits) and comments.
//   node pipeline/local/ig-report.mjs
// Metrics the account can't get (too few followers, deprecated, missing permission) are recorded under "errors".
import path from "node:path";
import { PIPE, E, log, writeJson, istDate } from "./lib.mjs";

const G = E.IG_GRAPH || "https://graph.facebook.com/v23.0";
const errors = [];
async function g(p, params = {}) {
  const q = new URLSearchParams({ ...params, access_token: E.IG_TOKEN });
  const d = await (await fetch(`${G}/${p}?${q}`)).json();
  if (d.error) {
    errors.push(`${p} ${params.metric ?? params.fields ?? ""} ${params.breakdown ?? ""}: ${d.error.message}`);
    return null;
  }
  return d;
}
// ask for metrics together, fall back to one at a time so one unsupported metric doesn't lose the rest
async function metrics(p, list, params = {}) {
  const all = await g(p, { ...params, metric: list.join(",") });
  if (all) return all.data;
  errors.pop();
  const out = [];
  for (const m of list) {
    const d = await g(p, { ...params, metric: m });
    if (d) out.push(...d.data);
  }
  return out;
}
const flat = (data) =>
  Object.fromEntries(
    (data ?? []).map((m) => [m.name, m.total_value?.breakdowns ? m.total_value.breakdowns[0].results : (m.total_value?.value ?? m.values?.at(-1)?.value ?? m.values)]),
  );

const day = 86400;
const now = Math.floor(Date.now() / 1000);
const week = (from, to) => ({ period: "day", metric_type: "total_value", since: String(from), until: String(to) });
const ACCOUNT = ["reach", "views", "accounts_engaged", "total_interactions", "likes", "comments", "shares", "saves", "replies", "follows_and_unfollows", "profile_links_taps"];

const report = { at: new Date().toISOString() };
const me = E.IG_USER_ID;
report.profile = await g(me, { fields: "username,name,followers_count,follows_count,media_count" });

report.thisWeek = flat(await metrics(`${me}/insights`, ACCOUNT, week(now - 7 * day, now)));
report.lastWeek = flat(await metrics(`${me}/insights`, ACCOUNT, week(now - 14 * day, now - 7 * day)));
report.reachByFollowType = flat((await g(`${me}/insights`, { metric: "reach", breakdown: "follow_type", ...week(now - 28 * day, now) }))?.data);
report.reachByFormat = flat((await g(`${me}/insights`, { metric: "reach", breakdown: "media_product_type", ...week(now - 28 * day, now) }))?.data);
report.followerGrowth = (await g(`${me}/insights`, { metric: "follower_count", period: "day", since: String(now - 29 * day), until: String(now) }))?.data?.[0]?.values;
report.onlineFollowers = (await g(`${me}/insights`, { metric: "online_followers", period: "lifetime" }))?.data?.[0]?.values?.at(-1)?.value;
report.demographics = {};
for (const metric of ["follower_demographics", "engaged_audience_demographics"])
  for (const breakdown of ["country", "city", "age", "gender"]) {
    const d = await g(`${me}/insights`, { metric, breakdown, period: "lifetime", metric_type: "total_value", timeframe: "this_month" });
    if (d) (report.demographics[metric] ??= {})[breakdown] = d.data?.[0]?.total_value?.breakdowns?.[0]?.results?.map((r) => [r.dimension_values.join("/"), r.value]);
  }

const media = (await g(`${me}/media`, { fields: "id,caption,media_type,media_product_type,timestamp,permalink,like_count,comments_count", limit: "40" }))?.data ?? [];
const REEL = ["views", "reach", "likes", "comments", "shares", "saved", "total_interactions", "ig_reels_avg_watch_time", "ig_reels_video_view_total_time", "follows", "profile_visits", "reposts"];
const POST = ["views", "reach", "likes", "comments", "shares", "saved", "total_interactions", "follows", "profile_visits"];
report.media = [];
for (const m of media) {
  const ins = flat(await metrics(`${m.id}/insights`, m.media_product_type === "REELS" ? REEL : POST));
  const comments = (await g(`${m.id}/comments`, { fields: "text,timestamp,like_count,username,replies{text,username}", limit: "50" }))?.data ?? [];
  report.media.push({
    id: m.id,
    when: m.timestamp,
    type: m.media_product_type,
    permalink: m.permalink,
    caption: m.caption?.slice(0, 300),
    insights: ins,
    avgWatchS: ins.ig_reels_avg_watch_time != null ? +(ins.ig_reels_avg_watch_time / 1000).toFixed(1) : undefined,
    comments: comments.map((c) => ({ by: c.username, text: c.text, likes: c.like_count, when: c.timestamp, replies: c.replies?.data?.map((r) => `${r.username}: ${r.text}`) })),
  });
}
report.errors = [...new Set(errors)];

const file = path.join(PIPE, "data", "ig", `${istDate(Date.parse(report.at))}.json`);
writeJson(file, report);
log(`Instagram: ${report.profile?.followers_count ?? "?"} followers, ${report.media.length} posts, ${report.errors.length} metrics unavailable -> ${path.relative(process.cwd(), file)}`);
