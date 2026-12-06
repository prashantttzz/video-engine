// Studio web app backend (served under /web/*; the app itself under /app/*).
// Sign-in: one password, sets a 30-day cookie. Telegram is gone (2026-11-26).
// Free-tier discipline (the owner's rule: nothing may cost money): KV allows 1,000 writes/day on the Free plan, so
// the laptop status push is skipped when nothing changed (see ingestAgent), and logins are rate limited.
import { addSub, removeSub, lastNotice, notify, pushKey } from "./push";
import { CAP, type Env, type Pkg, kget, kput, getPkg, putPkg, pushEvent, r2op, r2Delete, signedUrl, chooseSlot, approve, card, esc, ytToken } from "./index";

const DAY = 86400;
const DEFAULT_PASSWORD = "123123"; // owner's choice (2026-11-26); set a stronger APP_PASSWORD worker variable to override
const enc = new TextEncoder();

// ---------- types shared with the app (keep in sync with web/src/types.ts) ----------
export type SeriesCfg = {
  id: string;
  name: string;
  tagline?: string;
  accent: string; // brand colour; the app themes itself with it
  channels: { youtube?: string; instagram?: string };
};
export type AgentEpisode = {
  id: string;
  series: string;
  number: number;
  title: string;
  stage: "script" | "voice" | "build" | "review" | "post" | "live";
  step: string; // human text: "Checking shots (round 2)"
  progress?: number; // 0..1 inside the stage
  needsYou?: string; // what the owner has to do, if anything
  thumbV?: string;
  publish?: { slotUtc?: string; ig?: { state: string; permalink?: string }; yt?: { state: string; videoId?: string; manual?: boolean } };
  metrics?: Record<string, number | null>;
  words?: number;
};
export type AgentStatus = {
  at: string;
  series: SeriesCfg[];
  episodes: AgentEpisode[];
  job: { type: string; ep?: string; startedAt?: string } | null;
  insights?: unknown;
};

// ---------- sessions ----------
async function hmacHex(env: Env, msg: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(`${env.SIGN_KEY}:web`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const safeEq = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
async function makeCookie(env: Env) {
  const exp = Math.floor(Date.now() / 1000) + 30 * DAY;
  return `tlf_s=${exp}.${await hmacHex(env, `s:${exp}`)}; Max-Age=${30 * DAY}; Path=/; HttpOnly; Secure; SameSite=Strict`;
}
export async function hasSession(env: Env, req: Request) {
  const m = (req.headers.get("cookie") ?? "").match(/(?:^|;\s*)tlf_s=(\d+)\.([0-9a-f]{64})/);
  if (!m || Number(m[1]) < Date.now() / 1000) return false;
  return safeEq(m[2], await hmacHex(env, `s:${m[1]}`));
}
// minted by the laptop for local testing: node pipeline/local/web-login.mjs
export const mintCookie = makeCookie;

const seriesOf = (u: URL) => u.searchParams.get("series") ?? "tlf";
const json = (d: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

// ---------- agent status ingest (laptop -> worker) ----------
// KV Free plan = 1,000 writes/day for the whole account: one key, written only when the pipeline state
// changes (at most every 2 min; the signature rides in the key's metadata). No heartbeat.
const CHANGE_MS = 120_000;
async function sigOf(s: AgentStatus) {
  const d = await crypto.subtle.digest("SHA-1", enc.encode(JSON.stringify({ ...s, at: undefined })));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function ingestAgent(env: Env, body: AgentStatus) {
  const { metadata: prev } = await env.STATE.getWithMetadata<{ sig: string; wroteAt: number; needs?: string[] }>("agent");
  const sig = await sigOf(body);
  const now = Date.now();
  const changed = !prev || prev.sig !== sig;
  if (prev && (!changed || now - prev.wroteAt < CHANGE_MS)) return { skipped: true };
  // something new needs the owner (a script to approve, a video to review, a voice to send): tell the phone
  const needs = (body.episodes ?? []).filter((e) => e.needsYou).map((e) => `${e.id}|${e.needsYou}`);
  if (prev?.needs) {
    for (const k of needs.filter((x) => !prev.needs!.includes(x)).slice(0, 2)) {
      const [id, what] = k.split("|");
      const e = body.episodes.find((x) => x.id === id)!;
      await notify(env, { title: `Ep ${e.number} needs you`, body: what, url: `/app/e/${id}`, tag: `need-${id}` });
    }
  }
  await env.STATE.put("agent", JSON.stringify({ ...body, at: new Date().toISOString() }), { metadata: { sig, wroteAt: now, needs } });
  return { skipped: false };
}

// ---------- conversation per episode (and a "general" thread) ----------
export type Msg = { id: string; at: string; from: "you" | "studio"; kind: "request" | "status" | "reply" | "done" | "error" | "note"; text: string; image?: string; copy?: string };
export async function addMsg(env: Env, series: string, ep: string, m: Omit<Msg, "id" | "at">) {
  const key = `thread:${series}:${ep}`;
  const list = await kget<Msg[]>(env, key, []);
  list.push({ ...m, id: crypto.randomUUID().slice(0, 8), at: new Date().toISOString() });
  await kput(env, key, list.slice(-100));
}

// ---------- state for the app ----------
async function buildState(env: Env, seriesId?: string) {
  const agent = await kget<AgentStatus | null>(env, "agent", null);
  // no heartbeat: a job the laptop never reported ending (shut down mid-job) stops showing after 3 h
  const job = agent?.job && Date.now() - Date.parse(agent.at) < 3 * 3600_000 ? agent.job : null;
  const series = agent?.series?.length ? agent.series : [DEFAULT_SERIES];
  const eps: AgentEpisode[] = [];
  for (const e of agent?.episodes ?? []) {
    if (seriesId && e.series !== seriesId) continue;
    const pkg = await getPkg(env, e.id);
    const ep: AgentEpisode = { ...e };
    if (pkg && pkg.status !== "rejected") {
      const slot = pkg.slotUtc;
      const igState = pkg.ig.mediaId ? "live" : pkg.ig.error ? "failed" : pkg.status === "approved" ? "scheduled" : "ready";
      const ytState = pkg.yt.done ? "live" : pkg.yt.error ? "failed" : pkg.yt.manual ? (pkg.yt.videoId ? "scheduled" : pkg.status === "approved" ? "needs-upload" : "ready") : pkg.status === "approved" ? "scheduled" : "ready";
      ep.publish = {
        slotUtc: slot,
        ig: { state: igState, permalink: pkg.ig.permalink },
        yt: { state: ytState, videoId: pkg.yt.videoId, manual: !!pkg.yt.manual },
      };
      if (pkg.status === "pending") {
        ep.stage = "review";
        ep.step = "Ready for your review";
        ep.needsYou = "Review and schedule";
      } else if (pkg.status === "approved") {
        ep.stage = "post";
        ep.step = "Scheduled";
        ep.needsYou = ytState === "needs-upload" ? "Upload to YouTube" : undefined;
      } else if (pkg.status === "posted") {
        ep.stage = "live";
        ep.step = "Live";
        ep.needsYou = undefined;
      }
    }
    eps.push(ep);
  }
  const needs = eps
    .filter((e) => e.needsYou)
    .map((e) => ({ ep: e.id, series: e.series, title: e.title, number: e.number, action: e.needsYou!, stage: e.stage, due: e.publish?.slotUtc }));
  const ops = await kget<{ a: number; b: number }>(env, `r2ops:${new Date().toISOString().slice(0, 7)}`, { a: 0, b: 0 });
  return {
    now: new Date().toISOString(),
    series,
    agent: { job },
    episodes: eps.sort((a, b) => b.number - a.number),
    needs,
    insights: agent?.insights ?? null,
    usage: { ops },
  };
}
const DEFAULT_SERIES: SeriesCfg = { id: "tlf", name: "The Last Formula", accent: "#63f3ff", channels: { youtube: "The Town Files", instagram: "@thetownfile" } };

// ---------- router ----------
export async function handleWeb(req: Request, env: Env, url: URL): Promise<Response> {
  const p = url.pathname;

  // sign-in: one password (APP_PASSWORD worker variable, default below); 10 wrong tries lock it for 10 minutes
  if (p === "/web/login" && req.method === "POST") {
    if (req.headers.get("x-studio") !== "1") return json({ error: "bad request" }, 400);
    const fails = Number((await env.STATE.get("loginfail")) ?? 0);
    if (fails >= 10) return json({ error: "Too many tries. Wait 10 minutes." }, 429);
    const b = (await req.json().catch(() => ({}))) as { password?: string };
    const want = env.APP_PASSWORD || DEFAULT_PASSWORD, got = String(b.password ?? "");
    if (got.length !== want.length || !safeEq(got, want)) {
      await env.STATE.put("loginfail", String(fails + 1), { expirationTtl: 600 });
      return json({ error: "Wrong password." }, 401);
    }
    if (fails) await env.STATE.delete("loginfail");
    return json({ ok: true }, 200, { "set-cookie": await makeCookie(env), "cache-control": "no-store" });
  }
  if (p === "/web/logout" && req.method === "POST") return json({ ok: true }, 200, { "set-cookie": "tlf_s=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Strict" });

  // everything below needs the cookie
  if (!(await hasSession(env, req))) return json({ error: "signed-out" }, 401);
  if (req.method !== "GET" && req.headers.get("x-studio") !== "1") return json({ error: "bad request" }, 400);

  if (p === "/web/state" && req.method === "GET") return json(await buildState(env, url.searchParams.get("series") ?? undefined));

  // ---- Cloudflare free-tier usage (the Usage page) ----
  if (p === "/web/cloud" && req.method === "GET") {
    const ops = await kget<{ a: number; b: number }>(env, `r2ops:${new Date().toISOString().slice(0, 7)}`, { a: 0, b: 0 });
    return json({ r2: { writes: ops.a, reads: ops.b, writesCap: CAP.classA, readsCap: CAP.classB }, store: await env.STATE.stats() });
  }

  // ---- phone notifications ----
  if (p === "/web/push/key" && req.method === "GET") return json({ key: pushKey(env) });
  if (p === "/web/push/latest" && req.method === "GET") return json((await lastNotice(env)) ?? { title: "Studio", body: "Something changed. Open the app." });
  if (p === "/web/push/subscribe" && req.method === "POST") {
    const b = (await req.json().catch(() => ({}))) as { endpoint?: string };
    try { await addSub(env, String(b.endpoint ?? "")); } catch { return json({ error: "bad subscription" }, 400); }
    return json({ ok: true });
  }
  if (p === "/web/push/unsubscribe" && req.method === "POST") {
    await removeSub(env, String(((await req.json().catch(() => ({}))) as { endpoint?: string }).endpoint ?? ""));
    return json({ ok: true });
  }
  if (p === "/web/push/test" && req.method === "POST") {
    await notify(env, { title: "Notifications are on", body: "You'll hear from the studio when something needs you.", url: "/app/", tag: "test" });
    return json({ ok: true });
  }

  // ---- documents synced from the laptop (scripts, prompts, canon, lessons, bible, insights, trends, jobs) ----
  const dm = p.match(/^\/web\/doc\/([a-z0-9_-]+)\/([a-z0-9_-]+)$/);
  if (dm && req.method === "GET") {
    const body = await env.STATE.get(`doc:${dm[1]}:${dm[2]}`);
    return body == null ? json({ error: "not synced yet" }, 404) : new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  }

  // ---- chat ----
  const tm = p.match(/^\/web\/thread\/([a-z0-9_-]+)\/([a-z0-9_-]+)$/);
  if (tm && req.method === "GET") return json(await kget<Msg[]>(env, `thread:${tm[1]}:${tm[2]}`, []));
  if (tm && req.method === "POST") {
    // general notes (and notes about an episode that has nothing pending): saved for the next scripts and builds
    const b = (await req.json().catch(() => ({}))) as { text?: string };
    const text = String(b.text ?? "").trim().slice(0, 2000);
    if (!text) return json({ error: "Write a message." }, 400);
    await addMsg(env, tm[1], tm[2], { from: "you", kind: "request", text });
    await pushEvent(env, { type: "task", ep: tm[2], text: JSON.stringify({ series: tm[1], thread: tm[2], text }) });
    await addMsg(env, tm[1], tm[2], { from: "studio", kind: "status", text: "Got it. The studio will look at this when the laptop is on and reply here." });
    return json({ ok: true });
  }

  // ---- actions that queue a job for the laptop ----
  const queue = async (type: string, extra: Record<string, unknown> = {}) => (await pushEvent(env, { type, ...extra }), json({ ok: true }));
  if (p === "/web/run/next-script" && req.method === "POST") return queue("next_script");
  if (p === "/web/run/report" && req.method === "POST") return queue("report");
  if (p === "/web/run/trends" && req.method === "POST") return queue("trends");
  if (p === "/web/run/review" && req.method === "POST") return queue("review");
  if (p === "/web/series" && req.method === "POST") {
    const b = (await req.json().catch(() => ({}))) as Record<string, string>;
    const name = String(b.name ?? "").trim().slice(0, 60);
    if (!name) return json({ error: "Give the series a name." }, 400);
    const accent = /^#[0-9a-f]{6}$/i.test(b.accent ?? "") ? b.accent : "#a78bfa";
    return queue("new_series", { text: JSON.stringify({ name, accent, tagline: String(b.tagline ?? "").slice(0, 80), youtube: String(b.youtube ?? "").slice(0, 60), instagram: String(b.instagram ?? "").slice(0, 60) }) });
  }

  // ---- settings ----
  if (p === "/web/settings" && req.method === "GET") {
    const cfg = await kget<{ bestSlot?: string; slots?: string[]; postedCount?: number; models?: Record<string, { model: string; effort: string }> }>(env, "config", {});
    const ops = await kget<{ a: number; b: number }>(env, `r2ops:${new Date().toISOString().slice(0, 7)}`, { a: 0, b: 0 });
    return json({
      models: cfg.models ?? {},
      slots: cfg.slots?.length ? cfg.slots : env.SLOTS_IST.split(",").map((x) => x.trim()),
      bestSlot: cfg.bestSlot ?? null, postedCount: cfg.postedCount ?? 0,
      connections: { youtube: !!env.YT_REFRESH_TOKEN, instagram: !!env.IG_TOKEN },
      usage: { ops, caps: { classA: 50_000, classB: 500_000, storageGb: 2 } },
    });
  }
  if (p === "/web/settings/models" && req.method === "POST") {
    const b = (await req.json().catch(() => ({}))) as { models?: Record<string, { model: string; effort: string; fallback?: string }> };
    const ok = (m: { model: string; effort: string }) => (["opus", "sonnet", "haiku", "auto"].includes(m?.model) || /^ag:[a-z0-9.-]{3,40}$/.test(m?.model ?? "")) && ["low", "medium", "high", "xhigh", "max"].includes(m?.effort);
    const models = Object.fromEntries(Object.entries(b.models ?? {}).filter(([k, v]) => /^[a-z-]{2,20}$/.test(k) && ok(v)));
    const cfg = await kget<Record<string, unknown>>(env, "config", {});
    await kput(env, "config", { ...cfg, models });
    return json({ ok: true, models });
  }
  if (p === "/web/settings/slots" && req.method === "POST") {
    const b = (await req.json().catch(() => ({}))) as { slots?: string[] };
    const slots = [...new Set((b.slots ?? []).filter((x) => /^([01]\d|2[0-3]):[0-5]\d$/.test(x)))].sort().slice(0, 6);
    if (!slots.length) return json({ error: "Keep at least one time." }, 400);
    const cfg = await kget<Record<string, unknown>>(env, "config", {});
    await kput(env, "config", { ...cfg, slots });
    return json({ ok: true, slots });
  }

  // ---- script approval and voice upload ----
  const sm = p.match(/^\/web\/episode\/([a-z0-9_-]+)\/(script-approve|script-change|voice)$/);
  if (sm && req.method === "POST") {
    const [, id, act] = sm;
    if (act === "script-approve") {
      await env.STATE.put("await_voice", id);
      await addMsg(env, seriesOf(url), id, { from: "you", kind: "note", text: "Approved the script." });
      return queue("script_ok", { ep: id });
    }
    if (act === "script-change") {
      const b = (await req.json().catch(() => ({}))) as { text?: string };
      const text = String(b.text ?? "").trim().slice(0, 2000);
      if (!text) return json({ error: "Write what should change." }, 400);
      await addMsg(env, seriesOf(url), id, { from: "you", kind: "request", text });
      await addMsg(env, seriesOf(url), id, { from: "studio", kind: "status", text: "Got it. The writer will revise the script when the laptop is on, keeping to the story bible and earlier episodes." });
      return queue("script_change", { ep: id, text });
    }
    // voice: stored in R2 until the laptop picks it up (then deleted); 7-day expiry as a backstop
    const type = req.headers.get("content-type") ?? "";
    const size = Number(req.headers.get("content-length") ?? 0);
    if (!/^audio\//.test(type) || size < 10_000 || size > 95e6) return json({ error: "Send an audio file (mp3, wav or m4a) under 95 MB." }, 400);
    const ext = type.includes("wav") ? "wav" : type.includes("mp4") || type.includes("m4a") || type.includes("aac") ? "m4a" : type.includes("ogg") ? "ogg" : "mp3";
    const key = `voice/${id}-${Date.now().toString(36)}.${ext}`;
    await r2op(env, "a");
    await env.MEDIA.put(key, req.body, { httpMetadata: { contentType: type } });
    await env.STATE.delete("await_voice");
    return queue("voice", { ep: id, r2Key: key, fileName: `voice.${ext}` });
  }

  // ---- one episode: everything the Review page needs ----
  const em = p.match(/^\/web\/episode\/([a-z0-9_-]+)(?:\/(schedule|text|cover|change))?$/);
  if (em) {
    const [, id, action] = em;
    const pkg = await getPkg(env, id);
    if (!action && req.method === "GET") {
      if (!pkg || pkg.status === "rejected") return json({ pkg: null });
      const live = pkg.status === "posted";
      return json({
        pkg: {
          id: pkg.ep, status: pkg.status, title: pkg.title, slotUtc: pkg.slotUtc, meta: pkg.meta ?? {},
          ig: { caption: pkg.ig.caption, customCover: !!pkg.ig.customCover, permalink: pkg.ig.permalink, error: pkg.ig.error, commentPosted: !!pkg.ig.commentId },
          yt: { manual: !!pkg.yt.manual, title: pkg.yt.title ?? pkg.title, description: pkg.yt.description ?? "", tags: pkg.yt.tags ?? [], videoId: pkg.yt.videoId, done: !!pkg.yt.done, error: pkg.yt.error },
          // media is deleted once posted; links are short-lived and signed
          video: live ? null : await signedUrl(env, env.PUBLIC_URL || url.origin, pkg.ig.videoKey, 6 * 3600),
          cover: live ? null : await signedUrl(env, env.PUBLIC_URL || url.origin, pkg.ig.coverKey, 6 * 3600),
        },
        bestSlot: await chooseSlot(env),
      });
    }
    if (!pkg || pkg.status === "rejected" || pkg.status === "posted") return json({ error: "This episode can't be changed any more." }, 409);
    const body = req.method === "POST" && action !== "cover" ? ((await req.json().catch(() => ({}))) as Record<string, unknown>) : {};
    if (action === "schedule" && req.method === "POST") {
      const when = String(body.when ?? "best");
      if (when !== "best" && when !== "now" && !(Date.parse(when) > Date.now() + 10 * 60_000)) return json({ error: "Pick a time at least 10 minutes from now." }, 400);
      await approve(env, id, when);
      return json({ ok: true, pkg: await getPkg(env, id) });
    }
    if (action === "text" && req.method === "POST") {
      const s = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : undefined);
      const igCaption = s(body.igCaption, 2200), ytTitle = s(body.ytTitle, 100), ytDescription = s(body.ytDescription, 5000);
      if (igCaption != null) pkg.ig.caption = igCaption;
      if (ytTitle != null) { pkg.yt.title = ytTitle; pkg.title = ytTitle; }
      if (ytDescription != null) pkg.yt.description = ytDescription;
      await putPkg(env, pkg as Pkg);
      return json({ ok: true });
    }
    if (action === "cover" && req.method === "POST") {
      const bytes = await req.arrayBuffer();
      if (req.headers.get("content-type") !== "image/jpeg" || bytes.byteLength < 1000 || bytes.byteLength > 8e6) return json({ error: "Send a JPEG under 8 MB." }, 400);
      const posted = (pkg.status as string) === "posted";
      if (!posted) { // not posted yet: Instagram takes this as the reel cover when the container is made
        const old = pkg.ig.coverKey;
        pkg.ig.coverKey = `${pkg.ep}/cover_custom_${Date.now().toString(36)}.jpg`;
        pkg.ig.customCover = true;
        await r2op(env, "a");
        await env.MEDIA.put(pkg.ig.coverKey, bytes, { httpMetadata: { contentType: "image/jpeg" } });
        await putPkg(env, pkg as Pkg);
        await r2Delete(env, [old]);
      }
      // YouTube: the thumbnail can be changed at any time, also after posting, also on a video the owner uploaded by hand
      let youtube = "none";
      if (pkg.yt.videoId && bytes.byteLength < 2_000_000) {
        const r = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${pkg.yt.videoId}`, {
          method: "POST",
          headers: { authorization: `Bearer ${await ytToken(env)}`, "content-type": "image/jpeg" },
          body: bytes,
        }).catch(() => null);
        youtube = r?.ok ? "updated" : "failed";
      }
      // Instagram has no API to change the cover of a reel that is already published
      return json({ ok: true, youtube, instagram: posted ? "posted" : "next-post" });
    }
    if (action === "change" && req.method === "POST") {
      const text = String(body.text ?? "").trim().slice(0, 2000);
      if (!text) return json({ error: "Write what should change." }, 400);
      await pushEvent(env, { type: "feedback", ep: id, text });
      await addMsg(env, pkg.series ?? seriesOf(url), id, { from: "you", kind: "request", text });
      await addMsg(env, pkg.series ?? seriesOf(url), id, { from: "studio", kind: "status", text: "Got it. Queued for the laptop: it fixes this, re-renders if needed and sends the new version here." });
      return json({ ok: true });
    }
    return json({ error: "not found" }, 404);
  }

  const am = p.match(/^\/web\/asset\/([a-z0-9_-]+)\/([a-z0-9_.-]+)$/);
  if (am && req.method === "GET") {
    const buf = await env.STATE.get(`asset:${am[1]}:${am[2]}`, "arrayBuffer");
    return buf ? new Response(buf, { headers: { "content-type": am[2].endsWith(".png") ? "image/png" : "image/jpeg", "cache-control": "private, max-age=31536000, immutable" } }) : new Response("not found", { status: 404 });
  }
  const th = p.match(/^\/web\/thumb\/([a-z0-9_-]+)\/([a-z0-9_-]+)$/);
  if (th && req.method === "GET") {
    const buf = await env.STATE.get(`thumb:${th[1]}:${th[2]}`, "arrayBuffer");
    if (!buf) return new Response("not found", { status: 404 });
    return new Response(buf, { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=31536000, immutable" } });
  }
  return json({ error: "not found" }, 404);
}

// laptop -> worker: tiny episode thumbnails (shown in the app after the big files are deleted)
export async function putThumb(env: Env, series: string, ep: string, body: ArrayBuffer) {
  if (body.byteLength < 200 || body.byteLength > 120_000) return json({ error: "thumbnail must be 200 B–120 KB" }, 413);
  await env.STATE.put(`thumb:${series}:${ep}`, body);
  return json({ ok: true });
}
