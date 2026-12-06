// Keeps the Studio app's copies of laptop files up to date: scripts, thumbnail prompts, canon, lessons, bible,
// the latest insights + report summary, the latest trend research and the job history.
// Uploads a document only when its content changed (hashes in data/docs.json), so KV writes stay tiny.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT, PIPE, api, readJson, writeJson, log, istDate } from "./lib.mjs";

const home = (p) => (!p ? p : p.startsWith("~") ? p.replace(/^~/, os.homedir()) : path.isAbsolute(p) ? p : path.join(ROOT, p));
const read = (f) => (f && fs.existsSync(home(f)) ? fs.readFileSync(home(f), "utf8") : null);
const latest = (dir, suffix = ".json") => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(suffix) && !f.includes(".summary")).sort().pop() : null);
const STATE = path.join(PIPE, "data", "docs.json");

export function docsFor(series, episodes) {
  const docs = {};
  const f = series.files ?? {};
  docs.canon = read(f.canon);
  docs.lessons = read(f.lessons);
  docs.bible = read(f.bible);
  // insights: latest scored data + the analyst's summary of the same day
  const idir = path.join(PIPE, "data", "insights");
  const ifile = latest(idir);
  if (ifile) {
    const date = ifile.replace(".json", "");
    docs.insights = JSON.stringify({ date, data: readJson(path.join(idir, ifile)), summary: readJson(path.join(PIPE, "reports", `${date}.summary.json`), null) });
  }
  // trends: latest research + summary
  const tdir = path.join(PIPE, "data", "trends");
  const tfile = latest(tdir);
  if (tfile) {
    const date = tfile.replace(".json", "");
    docs.trends = JSON.stringify({ date, data: readJson(path.join(tdir, tfile)), summary: readJson(path.join(tdir, `${date}.summary.json`), null) });
  }
  // engine review (direction) + the experiments log
  const rdir = path.join(PIPE, "data", "review");
  const rfile = latest(rdir);
  if (rfile) docs.review = JSON.stringify({ date: rfile.replace(".json", ""), ...readJson(path.join(rdir, rfile)) });
  docs.experiments = read(f.experiments);
  // live channel numbers (YouTube + Instagram totals, 24 h change, per-episode)
  docs.channels = read(path.join(PIPE, "data", "growth.json"));
  // Claude usage against the plan's limits (no money: a fixed-price plan). The plan % comes from the latest limits
  // snapshot; each job's share of the weekly limit is estimated by calibrating our measured work in the current
  // weekly window against the plan's weekly %.
  const U = readJson(path.join(PIPE, "data", "usage.json"), null);
  const lim = (() => { const f = path.join(PIPE, "data", "limits.jsonl"); if (!fs.existsSync(f)) return null; const l = fs.readFileSync(f, "utf8").trim().split("\n").pop(); try { return JSON.parse(l); } catch { return null; } })();
  if (U) {
    const sumT = (o) => Object.values(o ?? {}).reduce((a, m) => ({ w: a.w + m.cost, output: a.output + m.output, calls: a.calls + m.calls }), { w: 0, output: 0, calls: 0 });
    const since = (iso) => Object.entries(U.hours ?? {}).filter(([h]) => h >= iso.slice(0, 13)).reduce((a, [, v]) => a + v.pipeline + v.chat, 0);
    let perW = null, perS = null; // plan % per unit of work
    if (lim?.weekly && Number.isFinite(Date.parse(lim.weekly.resetsAt))) { const w = since(new Date(Date.parse(lim.weekly.resetsAt) - 7 * 86400_000).toISOString()); if (w > 1 && lim.weekly.pct >= 2) perW = lim.weekly.pct / w; }
    if (lim?.session && Number.isFinite(Date.parse(lim.session.resetsAt))) { const w = since(new Date(Date.parse(lim.session.resetsAt) - 5 * 3600_000).toISOString()); if (w > 0.5 && lim.session.pct >= 2) perS = lim.session.pct / w; }
    const pctW = (w) => (perW ? +(w * perW).toFixed(1) : null);
    const days = Object.entries(U.days).sort(([a], [b]) => a.localeCompare(b)).slice(-14).map(([date, v]) => { const p2 = sumT(v.pipeline), c = sumT(v.chat); return { date, studio: pctW(p2.w), chat: pctW(c.w), studioCalls: p2.calls, chatCalls: c.calls, studioOut: p2.output, chatOut: c.output }; });
    const last7 = Object.entries(U.days).sort(([a], [b]) => a.localeCompare(b)).slice(-7).reduce((a, [, v]) => ({ p: a.p + sumT(v.pipeline).w, c: a.c + sumT(v.chat).w }), { p: 0, c: 0 });
    const share = last7.p + last7.c ? Math.round((last7.p / (last7.p + last7.c)) * 100) : 0;
    const models = {}; let mt = 0;
    for (const v of Object.values(U.days)) for (const src of ["pipeline", "chat"]) for (const [m, x] of Object.entries(v[src] ?? {})) { const t = (models[m] ??= { w: 0, output: 0 }); t.w += x.cost; t.output += x.output; mt += x.cost; }
    const jl = path.join(PIPE, "data", "jobs.jsonl");
    const logged = fs.existsSync(jl) ? fs.readFileSync(jl, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
    const jobsList = logged.slice(-30).reverse().map((j) => { const t = sumT(U.jobs[j.startedAt]?.models); return { startedAt: j.startedAt, type: j.type, ep: j.ep, minutes: j.minutes, ok: j.ok, model: j.model ?? null, weeklyPct: pctW(t.w), output: t.output, calls: t.calls }; });
    const byType = {};
    for (const j of Object.values(U.jobs)) { const t = sumT(j.models), x = (byType[j.type] ??= { count: 0, w: 0, minutes: 0 }); x.count++; x.w += t.w; x.minutes += j.minutes ?? 0; }
    const types = Object.fromEntries(Object.entries(byType).map(([k, v]) => [k, { count: v.count, avgWeeklyPct: pctW(v.w / v.count), avgMinutes: Math.round(v.minutes / v.count) }]));
    const ep = (types.script?.avgWeeklyPct ?? 0) + (types.build?.avgWeeklyPct ?? 0);
    docs.usage = JSON.stringify({
      updatedAt: U.updatedAt, limits: lim, calibrated: !!perW, sessionCalibrated: !!perS, days, studioShare: share,
      models: Object.fromEntries(Object.entries(models).map(([m, v]) => [m, { share: Math.round((v.w / (mt || 1)) * 100), output: v.output }])),
      jobs: jobsList, types, episodeWeeklyPct: perW && ep ? +ep.toFixed(1) : null, episodesPerWeek: perW && ep ? Math.floor(100 / ep) : null,
      episodeSessionPct: perS && ep && perW ? +((ep / perW) * perS).toFixed(0) : null,
    });
  }
  // engine activity: last 25 jobs
  const jl = path.join(PIPE, "data", "jobs.jsonl");
  if (fs.existsSync(jl)) docs.jobs = JSON.stringify(fs.readFileSync(jl, "utf8").trim().split("\n").slice(-25).map((l) => JSON.parse(l)).reverse());
  // per episode: script (+ notes) and the ChatGPT thumbnail prompt
  for (const e of episodes) {
    const D = path.join(ROOT, "shorts", e.dir ?? e.id);
    const script = read(path.join(D, "script.txt"));
    if (script) docs[`script-${e.id}`] = JSON.stringify({ script: script.trim(), notes: read(path.join(D, "SCRIPT_NOTES.md")), approved: fs.existsSync(path.join(D, "SCRIPT_APPROVED")) });
    const man = readJson(path.join(ROOT, "shorts", e.id, "publish", "manifest.json"), null);
    const prompt = man?.thumbnail_prompt ?? read(e.thumbPrompt);
    // prompt files often wrap the prompt in notes: copy only the first fenced block when there is one
    const block = prompt?.match(/```[a-z]*\n([\s\S]*?)```/)?.[1];
    if (prompt) docs[`prompt-${e.id}`] = (block ?? prompt).trim();
  }
  return Object.fromEntries(Object.entries(docs).filter(([, v]) => v));
}

const VOLATILE = new Set(["usage", "channels"]);
export async function syncDocs(series, episodes) {
  const known = readJson(STATE, {});
  const docs = docsFor(series, episodes);
  let sent = 0;
  for (const [name, body] of Object.entries(docs)) {
    const key = `${series.id}:${name}`;
    const h = crypto.createHash("sha1").update(body).digest("hex");
    if (known[key] === h) continue;
    // KV Free plan = 1,000 writes/day: the usage doc changes on every 10-min refresh, so send it at most every 30 min
    if (VOLATILE.has(name) && known[key] && Date.now() - (known[`${key}@`] ?? 0) < 30 * 60_000) continue;
    await api("PUT", `doc/${series.id}/${name}`, new Blob([body], { type: "text/plain" }), { "content-type": "text/plain; charset=utf-8" });
    known[key] = h;
    known[`${key}@`] = Date.now();
    sent++;
  }
  if (sent) { writeJson(STATE, known); log(`synced ${sent} document(s) for ${series.id}`); }
  return Object.keys(docs);
}
