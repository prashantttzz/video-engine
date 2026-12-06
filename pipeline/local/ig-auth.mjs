// Instagram check: validates IG_TOKEN against IG_USER_ID and reports which permissions work (read-only).
//   node pipeline/local/ig-auth.mjs
import { E, log } from "./lib.mjs";

const G = E.IG_GRAPH || "https://graph.facebook.com/v23.0";
const get = async (p, q = {}) => (await fetch(`${G}/${p}?${new URLSearchParams({ ...q, access_token: E.IG_TOKEN })}`)).json();
const prof = await get(E.IG_USER_ID, { fields: "username,followers_count,media_count" });
if (prof.error) throw new Error(`Instagram: ${prof.error.message}`);
log(`@${prof.username}: ${prof.followers_count} followers, ${prof.media_count} posts`);
const media = await get(`${E.IG_USER_ID}/media`, { fields: "id", limit: "1" });
const id = media.data?.[0]?.id;
for (const [name, r] of [
  ["comments", id && (await get(`${id}/comments`, { fields: "text" }))],
  ["post insights", id && (await get(`${id}/insights`, { metric: "reach" }))],
  ["account insights", await get(`${E.IG_USER_ID}/insights`, { metric: "reach", period: "day", metric_type: "total_value", since: String(Math.floor(Date.now() / 1000) - 86400 * 7), until: String(Math.floor(Date.now() / 1000)) })],
])
  log(`${r?.error ? "✗" : "✓"} ${name}${r?.error ? `: ${r.error.message}` : ""}`);
