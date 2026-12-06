// Publish one reel straight to Instagram, as a TRIAL reel (shown to non-followers only) or as a normal reel.
//   node pipeline/local/trial.mjs --video out/x.mp4 --cover out/cover.png --caption caption.txt --name npcv2e1_B [--mode MANUAL|SS_PERFORMANCE|none] [--comment "pinned text"] [--dry]
// pipeline/VIRAL_PLAN.md section 5: 3 openings are posted as trial reels, the winner graduates or goes out as the main reel.
// Instagram fetches the file from the worker's storage (same signed-URL route push.mjs uses); nothing else is uploaded.
// --mode none = a normal reel. A refused trial_params is reported and NOTHING is posted as a normal reel in its place.
import fs from "node:fs";
import { E, api, log, writeJson } from "./lib.mjs";

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith("--") ? [a.slice(2), all[i + 1]?.startsWith("--") || all[i + 1] === undefined ? true : all[i + 1]] : [])).filter((x) => x.length));
const need = (k) => args[k] || (() => { throw new Error(`missing --${k}`); })();
const video = need("video"), cover = need("cover"), name = need("name");
const caption = fs.readFileSync(need("caption"), "utf8").trim();
const mode = args.mode ?? "MANUAL";
const GRAPH = E.IG_GRAPH, ID = E.IG_USER_ID;

const ig = async (p, params, method = "POST") => {
  const q = new URLSearchParams({ ...params, access_token: E.IG_TOKEN });
  const r = method === "GET" ? await fetch(`${GRAPH}/${p}?${q}`) : await fetch(`${GRAPH}/${p}`, { method, body: q });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error(`Instagram ${p}: ${d.error?.message ?? r.status} ${JSON.stringify(d.error ?? {})}`);
  return d;
};

const stamp = Date.now().toString(36);
const up = async (file, ext, type) => {
  const key = `trial/${name}_${stamp}.${ext}`;
  await api("PUT", `media/${key}`, await fs.openAsBlob(file), { "content-type": type });
  return (await api("GET", `sign/${key}`)).url;
};
log("uploading", video);
const videoUrl = await up(video, "mp4", "video/mp4");
const coverUrl = await up(cover, "jpg", "image/jpeg");
if (args.dry) { console.log({ videoUrl, coverUrl, mode, caption }); process.exit(0); }

const params = { media_type: "REELS", video_url: videoUrl, cover_url: coverUrl, caption, share_to_feed: "true" };
if (mode !== "none") params.trial_params = JSON.stringify({ graduation_strategy: mode });
log("creating container", mode === "none" ? "(normal reel)" : `(trial, ${mode})`);
const c = await ig(`${ID}/media`, params);
for (let i = 0; i < 90; i++) {
  const s = await ig(c.id, { fields: "status_code,status" }, "GET");
  if (s.status_code === "FINISHED") break;
  if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`container ${s.status_code}: ${s.status ?? ""}`);
  await new Promise((r) => setTimeout(r, 10_000));
}
const m = await ig(`${ID}/media_publish`, { creation_id: c.id });
const info = await ig(m.id, { fields: "permalink,media_product_type,is_shared_to_feed" }, "GET").catch(() => ({}));
let commentId;
if (args.comment) commentId = (await ig(`${m.id}/comments`, { message: args.comment }).catch((e) => ({ id: `error: ${e}` }))).id;
const rec = { name, mode, mediaId: m.id, permalink: info.permalink, at: new Date().toISOString(), commentId };
writeJson(`pipeline/data/trials/${name}.json`, rec);
console.log(JSON.stringify(rec));
