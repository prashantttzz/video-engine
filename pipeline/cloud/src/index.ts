// THE LAST FORMULA autopost worker (Cloudflare, free plan).
// - The Studio web app (web.ts) is the only way in: sign-in with a password, approvals, voice files, change requests.
// - Cron (every 5 min): publishes approved episodes on Instagram at their slot; YouTube publishes itself via publishAt.
// - /api/*: the laptop's build agent uploads media, registers packages and pulls events (voice files, feedback).
// The laptop only has to be on while an episode is being BUILT. Approving and posting need nothing but this worker.

export interface Env {
  STATE: StateStore; // Durable Object store (see store.ts); the router fills it in
  STORE: DurableObjectNamespace<Store>;
  VAPID_PUBLIC: string; // phone notifications: public key (var) and private JWK (secret)
  VAPID_PRIVATE: string;
  LEGACY: KVNamespace; // the old KV namespace, read-only fallback
  MEDIA: R2Bucket;
  APP_PASSWORD?: string; // the app login (default in web.ts)
  API_TOKEN: string; // laptop -> worker auth
  SIGN_KEY: string; // signs the media URLs Instagram downloads from
  YT_CLIENT_ID: string;
  YT_CLIENT_SECRET: string;
  YT_REFRESH_TOKEN: string;
  IG_USER_ID: string;
  IG_TOKEN: string; // system-user token (never expires) or an Instagram-login token refreshed into KV
  IG_GRAPH: string; // https://graph.facebook.com/v23.0 (system-user token) or https://graph.instagram.com/v23.0
  SLOTS_IST: string; // candidate posting times, "06:30,18:30,22:30"
  PUBLIC_URL: string; // this worker's https URL (Instagram downloads media from it)
  ASSETS: Fetcher; // the Studio web app (static files, free)
}

export type Pkg = {
  ep: string;
  title: string;
  status: "pending" | "approved" | "posted" | "rejected";
  series?: string;
  meta?: { igPinned?: string; ytPinned?: string; qa?: string; version?: string; durationS?: number };
  createdAt: string;
  slotUtc?: string;
  // manual: the owner uploads in the YouTube app and schedules it there; the worker finds the upload by title
  yt: { videoId?: string; manual?: boolean; title?: string; description?: string; tags?: string[]; reminded?: boolean; done?: boolean; error?: string };
  ig: {
    caption: string;
    videoKey: string;
    coverKey: string;
    customCover?: boolean;
    containerId?: string;
    mediaId?: string;
    permalink?: string;
    commentId?: string; // the pinned-comment text, posted as the owner right after publishing (pinning itself has no API)
    commentError?: string;
    error?: string;
    tries?: number;
  };
};
type Ev = { id: string; type: string; ep?: string; text?: string; fileId?: string; fileName?: string; r2Key?: string; ts: string };
type Await = { kind: "feedback" | "script_change"; ep: string } | null;

const IST_MS = 330 * 60_000;
const json = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d, null, 1), { status, headers: { "content-type": "application/json" } });

import { PAGES } from "./pages";
import { notify } from "./push";
import { kvLike, Store, type StateStore } from "./store";
export { Store };
import { handleWeb, ingestAgent, putThumb, addMsg, type AgentStatus, type Msg } from "./web";

// ---------- KV helpers ----------
export const kget = async <T>(env: Env, k: string, dflt: T): Promise<T> => (await env.STATE.get<T>(k, "json")) ?? dflt;
export const kput = (env: Env, k: string, v: unknown) => env.STATE.put(k, JSON.stringify(v));
export const getPkg = (env: Env, ep: string) => env.STATE.get<Pkg>(`pkg:${ep}`, "json");
export async function putPkg(env: Env, p: Pkg) {
  await kput(env, `pkg:${p.ep}`, p);
  const active = await kget<string[]>(env, "active", []);
  const live = p.status === "pending" || p.status === "approved";
  const next = live ? [...new Set([...active, p.ep])] : active.filter((e) => e !== p.ep);
  if (next.join() !== active.join()) await kput(env, "active", next);
}
export async function pushEvent(env: Env, e: Omit<Ev, "id" | "ts">) {
  const evs = await kget<Ev[]>(env, "events", []);
  evs.push({ ...e, id: crypto.randomUUID().slice(0, 8), ts: new Date().toISOString() });
  await kput(env, "events", evs);
}

// ---------- cost guard (R2 is the only part of this setup that can bill) ----------
// R2 free tier per month: 10 GB storage, 1M Class A ops (writes/lists), 10M Class B ops (reads); egress is free.
// We stop at a small fraction of that: the worker refuses the operation and messages the owner instead.
export const CAP = { storageBytes: 2e9, classA: 50_000, classB: 500_000, uploadBytes: 99e6 };
const month = () => new Date().toISOString().slice(0, 7);
// The counter lives in KV, whose Free plan allows only 1,000 writes/day, so counts are batched per isolate and
// flushed every 20 ops or 10 min. An evicted isolate can lose <20 unflushed ops, which is noise against caps at 5%.
const pend = { a: 0, b: 0 };
let flushedAt = Date.now();
export async function r2op(env: Env, cls: "a" | "b") {
  const k = `r2ops:${month()}`;
  const c = await kget<{ a: number; b: number }>(env, k, { a: 0, b: 0 });
  if ((cls === "a" && c.a + pend.a >= CAP.classA) || (cls === "b" && c.b + pend.b >= CAP.classB)) {
    if (!(await env.STATE.get(`capwarn:${month()}`))) {
      await env.STATE.put(`capwarn:${month()}`, "1");
      await say(env, card("🛑", "Cost guard", [`Cloudflare storage ${cls === "a" ? "writes" : "reads"} reached this month's safety cap (5% of the free tier).`, "Storage is paused until the 1st, so nothing can ever be billed."]));
    }
    throw new Error("cost guard: monthly R2 operation cap reached");
  }
  pend[cls]++;
  if (pend.a + pend.b < 20 && Date.now() - flushedAt < 600_000) return;
  const add = { ...pend };
  pend.a = pend.b = 0;
  flushedAt = Date.now();
  // a failed write (e.g. KV daily limit) must not block media: keep the counts for the next flush
  await kput(env, k, { a: c.a + add.a, b: c.b + add.b }).catch(() => { pend.a += add.a; pend.b += add.b; });
}
async function r2Used(env: Env) {
  let bytes = 0;
  let cursor: string | undefined;
  do {
    await r2op(env, "a");
    const l = await env.MEDIA.list({ cursor, limit: 1000 });
    for (const o of l.objects) bytes += o.size;
    cursor = l.truncated ? l.cursor : undefined;
  } while (cursor);
  return bytes;
}
export async function r2Delete(env: Env, keys: (string | undefined)[]) {
  const ks = keys.filter((k): k is string => !!k);
  if (ks.length) await env.MEDIA.delete(ks); // deletes are free
}

// Every notification goes to the Studio app's chat (and to the phone as a web push for failures, "it's live" and reminders).
const htmlToText = (t: string) => t.replace(/<br\s*\/?>/g, "\n").replace(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g, "$2 ($1)").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/┈+\n?/g, "").replace(/\n{3,}/g, "\n\n").trim();
const say = async (env: Env, text: string, extra: Record<string, unknown> = {}, thread = "general") => {
  // failures, "it's live" and reminders also go to the phone
  if (/^(⚠️|🛑|🎬|⏰)/u.test(text)) {
    const [head, ...rest] = htmlToText(text).split("\n").filter((l) => l.trim() && !l.startsWith("┈") && !l.startsWith("👉"));
    await notify(env, { title: head.replace(/^(⚠️|🛑|🎬|⏰)\s*/u, ""), body: rest.join(" ").slice(0, 140), url: thread === "general" ? "/app/" : `/app/e/${thread}`, tag: `card-${thread}` });
  }
  if (extra.reply_markup) return { ok: true }; // button prompts are not used any more (the app has the buttons)
  await addMsg(env, "tlf", thread, { from: "studio", kind: "reply", text: htmlToText(text) });
  return { ok: true };
};
// Message layout: bold header, short sections, a divider and one "Next" line. Callers escape dynamic text.
export const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const epName = (ep: string) => `Ep ${Number(ep.match(/\d+/)?.[0] ?? 0)}`;
const LINE = "┈┈┈┈┈┈┈┈┈┈┈┈┈┈";
export const card = (icon: string, title: string, body: (string | false | undefined | null)[] = [], next?: string) =>
  [`${icon} <b>${title}</b>`, ...body.filter(Boolean), next && `${LINE}\n👉 ${next}`].filter(Boolean).join("\n\n");

// ---------- signed media URLs (Instagram downloads the reel from here) ----------
async function hmac(env: Env, msg: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.SIGN_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
export async function signedUrl(env: Env, origin: string, key: string, ttlS = 3 * 3600) {
  const e = Math.floor(Date.now() / 1000) + ttlS;
  return `${origin}/m/${key}?e=${e}&s=${await hmac(env, `${key}:${e}`)}`;
}
async function serveMedia(env: Env, req: Request, key: string) {
  const u = new URL(req.url);
  const e = Number(u.searchParams.get("e"));
  if (!e || e < Date.now() / 1000 || u.searchParams.get("s") !== (await hmac(env, `${key}:${e}`))) return new Response("forbidden", { status: 403 });
  const range = req.headers.get("range");
  await r2op(env, "b");
  const obj = await env.MEDIA.get(key, range ? { range: req.headers } : {});
  if (!obj) return new Response("not found", { status: 404 });
  const h = new Headers();
  obj.writeHttpMetadata(h);
  h.set("accept-ranges", "bytes");
  if (range && obj.range && "offset" in obj.range) {
    const off = obj.range.offset ?? 0;
    const len = obj.range.length ?? obj.size - off;
    h.set("content-range", `bytes ${off}-${off + len - 1}/${obj.size}`);
    h.set("content-length", String(len));
    return new Response(obj.body, { status: 206, headers: h });
  }
  h.set("content-length", String(obj.size));
  return new Response(obj.body, { headers: h });
}

// ---------- YouTube ----------
export async function ytToken(env: Env) {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: env.YT_CLIENT_ID,
      client_secret: env.YT_CLIENT_SECRET,
      refresh_token: env.YT_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
  });
  const d = (await r.json()) as { access_token?: string; error?: string };
  if (!d.access_token) throw new Error(`YouTube token: ${d.error ?? r.status}`);
  return d.access_token;
}
async function ytSchedule(env: Env, videoId: string, publishAt: string) {
  const r = await fetch("https://www.googleapis.com/youtube/v3/videos?part=status", {
    method: "PUT",
    headers: { authorization: `Bearer ${await ytToken(env)}`, "content-type": "application/json" },
    body: JSON.stringify({ id: videoId, status: { privacyStatus: "private", publishAt, selfDeclaredMadeForKids: false } }),
  });
  if (!r.ok) throw new Error(`YouTube schedule ${r.status}: ${(await r.text()).slice(0, 300)}`);
}
async function ytStatus(env: Env, videoId: string) {
  const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=status&id=${videoId}`, {
    headers: { authorization: `Bearer ${await ytToken(env)}` },
  });
  const d = (await r.json()) as { items?: { status: { privacyStatus: string; uploadStatus: string; rejectionReason?: string } }[] };
  return d.items?.[0]?.status;
}

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
async function ytFindUpload(env: Env, title: string) {
  const token = await ytToken(env);
  const h = { authorization: `Bearer ${token}` };
  const ch = (await (await fetch("https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true", { headers: h })).json()) as any;
  const uploads = ch.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploads) return undefined;
  const pl = (await (await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=15&playlistId=${uploads}`, { headers: h })).json()) as any;
  const want = norm(title).slice(0, 30);
  const hit = (pl.items ?? []).find((i: any) => norm(i.snippet.title).startsWith(want) || want.startsWith(norm(i.snippet.title).slice(0, 30)));
  return hit?.snippet?.resourceId?.videoId as string | undefined;
}

// ---------- Instagram ----------
async function igToken(env: Env) {
  const t = await env.STATE.get<{ token: string; at: string }>("ig_token", "json");
  return t?.token ?? env.IG_TOKEN;
}
async function ig(env: Env, path: string, params: Record<string, string>, method = "POST") {
  const q = new URLSearchParams({ ...params, access_token: await igToken(env) });
  const url = `${env.IG_GRAPH}/${path}`;
  const r = method === "GET" ? await fetch(`${url}?${q}`) : await fetch(url, { method, body: q });
  const d = (await r.json().catch(() => ({}))) as any;
  if (!r.ok || d.error) throw new Error(`Instagram ${path}: ${d.error?.message ?? r.status}`);
  return d;
}
async function igRefresh(env: Env) {
  if (!env.IG_GRAPH.includes("graph.instagram.com")) return; // system-user tokens (graph.facebook.com) never expire
  const t = await env.STATE.get<{ token: string; at: string }>("ig_token", "json");
  if (t && Date.now() - Date.parse(t.at) < 20 * 86400_000) return;
  const r = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${await igToken(env)}`);
  const d = (await r.json()) as { access_token?: string };
  if (d.access_token) await kput(env, "ig_token", { token: d.access_token, at: new Date().toISOString() });
  else await say(env, card("⚠️", "Instagram token needs renewing", ["Make a new token in the Meta dashboard."], "Send <code>/igtoken YOUR_TOKEN</code>"));
}

// ---------- posting time ----------
// Exploration: rotate through SLOTS_IST until the laptop's analytics pick a winner (config.bestSlot).
// Never two posts within 16 h of each other.
export async function chooseSlot(env: Env, now = Date.now()) {
  const cfg = await kget<{ bestSlot?: string; postedCount?: number; slots?: string[] }>(env, "config", {});
  const slots = (cfg.bestSlot ? [cfg.bestSlot] : cfg.slots?.length ? cfg.slots : env.SLOTS_IST.split(",")).map((s) => s.trim());
  const want = slots[(cfg.postedCount ?? 0) % slots.length];
  const taken: number[] = [];
  for (const ep of await kget<string[]>(env, "active", [])) {
    const p = await getPkg(env, ep);
    if (p?.status === "approved" && p.slotUtc) taken.push(Date.parse(p.slotUtc));
  }
  const last = await kget<string | null>(env, "lastPostedAt", null);
  if (last) taken.push(Date.parse(last));
  const [h, m] = want.split(":").map(Number);
  const istMidnight = Math.floor((now + IST_MS) / 86400_000) * 86400_000 - IST_MS;
  for (let d = 0; d < 7; d++) {
    const t = istMidnight + d * 86400_000 + (h * 60 + m) * 60_000;
    if (t < now + 20 * 60_000) continue;
    if (taken.some((x) => Math.abs(x - t) < 16 * 3600_000)) continue;
    return new Date(t).toISOString();
  }
  return new Date(now + 24 * 3600_000).toISOString();
}
const ist = (iso: string) =>
  new Date(Date.parse(iso) + IST_MS).toISOString().replace("T", " ").slice(5, 16).replace(/^(\d\d)-(\d\d)/, "$2/$1") + " IST";

// "HH:MM" or "DD/MM HH:MM" (IST) -> ISO; the next occurrence when no date is given
function parseIst(text: string, now = Date.now()) {
  const m = text.match(/(?:(\d{1,2})\/(\d{1,2})\s+)?(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const [, dd, mm, hh, mi] = m;
  const n = new Date(now + IST_MS);
  let t = Date.UTC(n.getUTCFullYear(), dd ? Number(mm) - 1 : n.getUTCMonth(), dd ? Number(dd) : n.getUTCDate(), Number(hh), Number(mi)) - IST_MS;
  if (!dd && t < now + 10 * 60_000) t += 86400_000;
  if (dd && t < now) t = Date.UTC(n.getUTCFullYear() + 1, Number(mm) - 1, Number(dd), Number(hh), Number(mi)) - IST_MS;
  return t < now + 10 * 60_000 ? null : new Date(t).toISOString();
}
const nextEp = (ep: string) => `e${String(Number(ep.match(/\d+/)?.[0] ?? 0) + 1).padStart(2, "0")}`;

// when: "best" (next best slot), "now" (in ~6 min), or an ISO time
export async function approve(env: Env, ep: string, when: string, origin = env.PUBLIC_URL) {
  const p = await getPkg(env, ep);
  if (!p || p.status === "posted" || p.status === "rejected") return say(env, card("ℹ️", `Nothing waiting for ${epName(ep)}`));
  const first = p.status === "pending";
  p.slotUtc = when === "now" ? new Date(Date.now() + 6 * 60_000).toISOString() : when === "best" ? await chooseSlot(env) : when;
  p.yt.error = undefined;
  if (p.yt.videoId && !p.yt.manual) {
    try {
      await ytSchedule(env, p.yt.videoId, p.slotUtc);
    } catch (e) {
      p.yt.error = String(e);
    }
  }
  p.status = "approved";
  await putPkg(env, p);
  await say(
    env,
    card(
      "✅",
      `${epName(ep)} scheduled`,
      [
        `<b>${esc(p.title)}</b>`,
        `🕒 <b>${ist(p.slotUtc)}</b>\n📸 Instagram: posts automatically${p.ig.customCover ? " with your cover" : " with the auto cover"}\n📺 YouTube: ${p.yt.manual ? "you upload + schedule it (steps below)" : "posts automatically"}`,
        p.yt.error && `⚠️ YouTube refused the schedule:\n<code>${esc(p.yt.error)}</code>`,
      ],
      `Laptop can be off.${p.yt.manual ? " The YouTube steps are on the episode page." : ""}`,
    ),
    {},
    ep,
  );
  // start the next episode's script right away, so you can record tomorrow's voice today
  if (first) await pushEvent(env, { type: "next_script", ep: nextEp(ep) });
}

// ---------- cron: publish ----------
async function tick(env: Env, origin: string) {
  const now = Date.now();
  for (const ep of await kget<string[]>(env, "active", [])) {
    const p = await getPkg(env, ep);
    if (!p || p.status !== "approved" || !p.slotUtc) continue;
    const slot = Date.parse(p.slotUtc);
    let dirty = false;
    // Instagram: make the container ~25 min early (Meta needs time to process), publish at the slot
    if (!p.ig.mediaId && !p.ig.error && now >= slot - 25 * 60_000) {
      try {
        if (!p.ig.containerId) {
          const c = await ig(env, `${env.IG_USER_ID}/media`, {
            media_type: "REELS",
            video_url: await signedUrl(env, origin, p.ig.videoKey),
            cover_url: await signedUrl(env, origin, p.ig.coverKey),
            caption: p.ig.caption,
            share_to_feed: "true",
          });
          p.ig.containerId = c.id;
          dirty = true;
        } else {
          const s = await ig(env, p.ig.containerId, { fields: "status_code,status" }, "GET");
          if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`container ${s.status_code}: ${s.status ?? ""}`);
          if (s.status_code === "FINISHED" && now >= slot) {
            const m = await ig(env, `${env.IG_USER_ID}/media_publish`, { creation_id: p.ig.containerId });
            p.ig.mediaId = m.id;
            const info = await ig(env, m.id, { fields: "permalink" }, "GET").catch(() => ({}));
            p.ig.permalink = info.permalink;
            if (p.meta?.igPinned)
              await ig(env, `${m.id}/comments`, { message: p.meta.igPinned })
                .then((c) => (p.ig.commentId = c.id))
                .catch((e) => (p.ig.commentError = String(e)));
            dirty = true;
          }
        }
      } catch (e) {
        p.ig.tries = (p.ig.tries ?? 0) + 1;
        delete p.ig.containerId; // retry from a fresh container
        if (p.ig.tries >= 3) {
          p.ig.error = String(e);
          await say(env, card("⚠️", `Instagram failed · ${epName(ep)}`, [`<code>${esc(p.ig.error)}</code>`], `Fix it, then <code>/retry ${ep}</code>, or post it by hand.`), {}, ep);
        }
        dirty = true;
      }
    }
    // manual YouTube: find the owner's upload by title; remind once if it isn't there 30 min before the slot
    if (p.yt.manual && !p.yt.videoId && !p.yt.error) {
      const id = await ytFindUpload(env, p.yt.title ?? p.title).catch(() => undefined);
      if (id) {
        p.yt.videoId = id;
        dirty = true;
      } else if (!p.yt.reminded && now >= slot - 30 * 60_000) {
        p.yt.reminded = true;
        dirty = true;
        await say(env, card("⏰", `${epName(ep)} posts at ${ist(p.slotUtc)}`, ["I can't see it on your YouTube channel yet."], "Upload and schedule it now with the exact title (open the episode page for the steps)."), {}, ep);
      } else if (now >= slot + 6 * 3600_000) {
        p.yt.error = "never uploaded to YouTube";
        dirty = true;
      }
    }
    // YouTube publishes itself at publishAt; confirm it went public
    if (p.yt.videoId && !p.yt.done && now >= slot + 5 * 60_000) {
      const s = await ytStatus(env, p.yt.videoId!).catch(() => undefined);
      if (s?.privacyStatus === "public") p.yt.done = true;
      else if (now >= slot + 30 * 60_000 && !p.yt.error) {
        p.yt.error = `still ${s?.privacyStatus ?? "unknown"} (${s?.rejectionReason ?? s?.uploadStatus ?? "no status"})`;
        await say(env, card("⚠️", `YouTube hasn't published ${epName(ep)}`, [`<code>${esc(p.yt.error)}</code>`], "Check its visibility in YouTube Studio."), {}, ep);
      }
      dirty = true;
    }
    const igDone = !!p.ig.mediaId || !!p.ig.error;
    const ytDone = !!p.yt.done || !!p.yt.error;
    if (igDone && ytDone && p.status === "approved") {
      p.status = "posted";
      const cfg = await kget<{ bestSlot?: string; postedCount?: number }>(env, "config", {});
      cfg.postedCount = (cfg.postedCount ?? 0) + 1;
      await kput(env, "config", cfg);
      await kput(env, "lastPostedAt", p.slotUtc);
      if (p.ig.mediaId) await r2Delete(env, [p.ig.videoKey, p.ig.coverKey]); // Instagram has its copy; free the storage
      await pushEvent(env, { type: "posted", ep, text: JSON.stringify({ yt: p.yt, ig: { mediaId: p.ig.mediaId, permalink: p.ig.permalink }, slotUtc: p.slotUtc }) });
      await say(
        env,
        card(
          "🎬",
          `${epName(ep)} is live`,
          [
            `<b>${esc(p.title)}</b>`,
            `📸 ${p.ig.permalink ? `<a href="${esc(p.ig.permalink)}">Instagram</a>` : "Instagram failed"}\n📺 ${p.yt.videoId ? `<a href="https://youtube.com/shorts/${p.yt.videoId}">YouTube</a>${p.yt.done ? "" : " (not public yet)"}` : "YouTube: not uploaded"}`,
          ],
          p.ig.commentId
            ? "Your comment is already posted under the reel. Open the reel, long-press that comment and tap Pin (Instagram doesn't let apps pin). Then pin the YouTube comment from the episode page."
            : `${p.ig.commentError ? `Couldn't post the Instagram comment (${esc(p.ig.commentError.slice(0, 120))}). ` : ""}Pin the comments from the episode page.`,
        ),
        {},
        ep,
      );
      dirty = true;
    }
    if (dirty) await putPkg(env, p);
  }
  const istNow = new Date(now + IST_MS);
  if (istNow.getUTCHours() === 4 && istNow.getUTCMinutes() < 5) await igRefresh(env).catch(() => undefined);
  // engine review twice a week (Monday and Thursday, 10:00 IST): our numbers + our craft + the market -> direction
  if ((istNow.getUTCDay() === 1 || istNow.getUTCDay() === 4) && istNow.getUTCHours() === 10 && istNow.getUTCMinutes() < 5) {
    const evs = await kget<Ev[]>(env, "events", []);
    if (!evs.some((e) => e.type === "review")) await pushEvent(env, { type: "review" });
  }
}

const withStore = (env: Env): Env => ({ ...env, STATE: kvLike(env.STORE, env.LEGACY) });

// ---------- router ----------
export default {
  async fetch(req: Request, rawEnv: Env): Promise<Response> {
    const env = withStore(rawEnv);
    const u = new URL(req.url);
    const p = u.pathname;
    if (PAGES[p] && req.method === "GET") return new Response(PAGES[p], { headers: { "content-type": "text/html; charset=utf-8" } });
    if (p === "/app") return Response.redirect(`${u.origin}/app/`, 301);
    if (p.startsWith("/app/")) {
      // the Studio web app: files with an extension are static assets; every other path is an app route -> index.html
      if (/\.[a-z0-9]+$/i.test(p)) return env.ASSETS.fetch(req);
      return env.ASSETS.fetch(new Request(`${u.origin}/app/index.html`, { headers: req.headers }));
    }
    if (p.startsWith("/web/")) return handleWeb(req, env, u);
    if (p.startsWith("/m/") && (req.method === "GET" || req.method === "HEAD")) return serveMedia(env, req, decodeURIComponent(p.slice(3)));
    if (!p.startsWith("/api/")) return new Response("not found", { status: 404 });
    if (req.headers.get("authorization") !== `Bearer ${env.API_TOKEN}`) return new Response("unauthorized", { status: 401 });

    const [, , what, ...rest] = p.split("/");
    const arg = decodeURIComponent(rest.join("/"));
    if (what === "media" && req.method === "PUT") {
      const size = Number(req.headers.get("content-length") ?? 0);
      if (!size || size > CAP.uploadBytes) return json({ error: `cost guard: upload must be 1 B–${CAP.uploadBytes / 1e6} MB` }, 413);
      if ((await r2Used(env)) + size > CAP.storageBytes) return json({ error: `cost guard: storage would exceed ${CAP.storageBytes / 1e9} GB` }, 507);
      await r2op(env, "a");
      await env.MEDIA.put(arg, req.body, { httpMetadata: { contentType: req.headers.get("content-type") ?? "application/octet-stream" } });
      return json({ ok: true, key: arg });
    }
    if (what === "media" && req.method === "GET") {
      await r2op(env, "b");
      const obj = await env.MEDIA.get(arg);
      return obj ? new Response(obj.body, { headers: { "content-type": obj.httpMetadata?.contentType ?? "application/octet-stream" } }) : new Response("not found", { status: 404 });
    }
    if (what === "doc" && req.method === "PUT") {
      const [series, name] = rest;
      if (!/^[a-z0-9_-]+$/.test(series ?? "") || !/^[a-z0-9_-]+$/.test(name ?? "")) return json({ error: "bad name" }, 400);
      const body = await req.text();
      if (body.length > 2_000_000) return json({ error: "too big" }, 413);
      await env.STATE.put(`doc:${series}:${name}`, body);
      return json({ ok: true });
    }
    if (what === "media" && req.method === "DELETE") {
      await env.MEDIA.delete(arg);
      return json({ ok: true });
    }
    if (what === "package" && req.method === "POST") {
      const body = (await req.json()) as Omit<Pkg, "status" | "createdAt">;
      const prev = await getPkg(env, body.ep);
      if (prev && prev.ig.videoKey !== body.ig.videoKey) await r2Delete(env, [prev.ig.videoKey, prev.ig.coverKey]);
      const pkg: Pkg = { ...body, status: "pending", createdAt: new Date().toISOString() };
      await putPkg(env, pkg);
      return json({ ok: true, nextSlot: await chooseSlot(env) });
    }
    if (what === "package" && req.method === "GET") return json(await getPkg(env, arg));
    if (what === "package" && req.method === "DELETE") {
      const pk = await getPkg(env, arg);
      if (pk) await putPkg(env, { ...pk, status: "rejected" });
      return json({ ok: true });
    }
    if (what === "sign" && req.method === "GET") return json({ url: await signedUrl(env, env.PUBLIC_URL || u.origin, arg, 48 * 3600) });
    if (what === "thread" && req.method === "POST") {
      const [series, ep] = rest;
      const b = (await req.json()) as Pick<Msg, "kind" | "text" | "from" | "image" | "copy">;
      await addMsg(env, series, ep, { from: b.from === "you" ? "you" : "studio", kind: b.kind ?? "reply", text: String(b.text ?? "").slice(0, 4000),
        ...(b.image ? { image: String(b.image).slice(0, 80) } : {}), ...(b.copy ? { copy: String(b.copy).slice(0, 8000) } : {}) });
      return json({ ok: true });
    }
    if (what === "agent" && rest[0] === "status" && req.method === "POST") return json(await ingestAgent(env, (await req.json()) as AgentStatus));
    if (what === "asset" && req.method === "PUT") {
      const [series, name] = rest;
      const body = await req.arrayBuffer();
      if (!/^[a-z0-9_-]+$/.test(series ?? "") || !/^[a-z0-9_.-]+\.(jpg|png)$/.test(name ?? "") || body.byteLength > 1_500_000) return json({ error: "jpg/png under 1.5 MB" }, 400);
      await env.STATE.put(`asset:${series}:${name}`, body);
      return json({ ok: true });
    }
    if (what === "thumb" && req.method === "PUT") {
      const [series, ep] = rest;
      return putThumb(env, series, ep, await req.arrayBuffer());
    }
    if (what === "notify" && req.method === "POST") {
      const b = (await req.json()) as { title?: string; body?: string; url?: string; tag?: string };
      if (!b.title) return json({ error: "title" }, 400);
      await notify(env, { title: String(b.title).slice(0, 80), body: String(b.body ?? "").slice(0, 160), url: b.url?.startsWith("/app/") ? b.url : "/app/", tag: b.tag });
      return json({ ok: true });
    }
    if (what === "events" && req.method === "GET") return json(await kget<Ev[]>(env, "events", []));
    if (what === "events" && req.method === "DELETE") {
      const ids = arg.split(",");
      await kput(env, "events", (await kget<Ev[]>(env, "events", [])).filter((e) => !ids.includes(e.id)));
      return json({ ok: true });
    }
    if (what === "await-voice" && req.method === "POST") {
      await env.STATE.put("await_voice", arg);
      return json({ ok: true });
    }
    if (what === "config" && req.method === "POST") {
      const cfg = { ...(await kget<object>(env, "config", {})), ...((await req.json()) as object) };
      await kput(env, "config", cfg);
      return json(cfg);
    }
    if (what === "config" && req.method === "GET") return json({ ...(await kget<object>(env, "config", {})), slots: env.SLOTS_IST });
    if (what === "usage" && req.method === "GET")
      return json({ month: month(), ops: await kget(env, `r2ops:${month()}`, { a: 0, b: 0 }), storageBytes: await r2Used(env), caps: CAP });
    if (what === "tick" && req.method === "POST") {
      await tick(env, env.PUBLIC_URL || u.origin);
      return json({ ok: true });
    }
    return new Response("not found", { status: 404 });
  },

  async scheduled(_c: ScheduledController, rawEnv: Env, ctx: ExecutionContext) {
    const env = withStore(rawEnv);
    ctx.waitUntil(tick(env, env.PUBLIC_URL));
  },
};
