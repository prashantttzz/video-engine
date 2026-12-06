// How much Claude the studio uses (no AI): reads Claude Code's local session logs for this project incrementally and
// totals tokens per day, per source and per model, and per pipeline job.
//   node pipeline/local/usage.mjs            update pipeline/data/usage.json
// Sources: "pipeline" = the unattended jobs (entrypoint sdk-cli), "chat" = conversations with Claude in T3 Code.
// $ = API list-price equivalent (what the same tokens would cost on the API). On a Claude subscription you are not
// billed per token; the figure shows relative weight and counts toward the plan's usage limits.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PIPE, ROOT, readJson, writeJson, log, istDate } from "./lib.mjs";

// $ per million tokens (Anthropic first-party list prices; cache write 5 min = 1.25x input, 1 h = 2x input)
const PRICE = {
  "claude-opus-5-5": { in: 4, out: 20, cr: 0.2 },
  "claude-sonnet-5-5": { in: 2, out: 10, cr: 0.2 },
  "claude-haiku-5-5": { in: 0.1, out: 0.5, cr: 0.01 },
  "claude-fable-5-1": { in: 10, out: 50, cr: 0.25 },
};
const costOf = (model, u) => {
  const p = PRICE[model] ?? PRICE["claude-opus-5-5"];
  const w5 = u.cache_creation?.ephemeral_5m_input_tokens ?? 0;
  const w1 = u.cache_creation?.ephemeral_1h_input_tokens ?? Math.max(0, (u.cache_creation_input_tokens ?? 0) - w5);
  return ((u.input_tokens ?? 0) * p.in + (u.output_tokens ?? 0) * p.out + (u.cache_read_input_tokens ?? 0) * p.cr + w5 * p.in * 1.25 + w1 * p.in * 2) / 1e6;
};

const DIR = path.join(os.homedir(), ".claude", "projects", ROOT.replace(/[/.]/g, "-"));
const STATE = path.join(PIPE, "data", "usage-state.json");
const OUT = path.join(PIPE, "data", "usage.json");
export function updateUsage() {
const st = readJson(STATE, { offsets: {}, seen: [] });
const agg = readJson(OUT, { days: {}, jobs: {}, updatedAt: null });
const seen = new Set(st.seen);
const jobs = fs.existsSync(path.join(PIPE, "data", "jobs.jsonl"))
  ? fs.readFileSync(path.join(PIPE, "data", "jobs.jsonl"), "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l))
  : [];
const jobAt = (t) => jobs.find((j) => t >= Date.parse(j.startedAt) - 5000 && t <= Date.parse(j.endedAt) + 5000);
const add = (o, model, u, cost) => {
  const m = (o[model] ??= { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0, calls: 0 });
  m.input += u.input_tokens ?? 0; m.output += u.output_tokens ?? 0; m.cacheRead += u.cache_read_input_tokens ?? 0;
  m.cacheWrite += u.cache_creation_input_tokens ?? 0; m.cost += cost; m.calls += 1;
};

let lines = 0;
for (const f of fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((x) => x.endsWith(".jsonl")) : []) {
  const file = path.join(DIR, f), size = fs.statSync(file).size;
  let off = st.offsets[f] ?? 0;
  if (off > size) off = 0; // file was replaced
  if (off === size) continue;
  const fd = fs.openSync(file, "r");
  // read the new part in 8 MB slices; only complete lines are consumed
  while (off < size) {
    const len = Math.min(8 * 1024 * 1024, size - off), buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, off);
    const text = buf.toString("utf8"), cut = text.lastIndexOf("\n");
    if (cut < 0) break;
    for (const line of text.slice(0, cut).split("\n")) {
      if (!line.includes('"usage"') || !line.includes('"assistant"')) continue;
      let d;
      try { d = JSON.parse(line); } catch { continue; }
      const u = d.message?.usage, model = d.message?.model;
      if (d.type !== "assistant" || !u || !model || model === "<synthetic>") continue;
      const id = `${d.message.id ?? ""}:${d.requestId ?? ""}`; // one API call can be logged in several lines
      if (seen.has(id)) continue;
      seen.add(id);
      const t = Date.parse(d.timestamp), cost = costOf(model, u);
      const source = d.entrypoint === "sdk-cli" ? "pipeline" : "chat";
      add(((agg.days[istDate(t)] ??= {})[source] ??= {}), model, u, cost);
      const hk = new Date(t).toISOString().slice(0, 13);
      const h = ((agg.hours ??= {})[hk] ??= { pipeline: 0, chat: 0 });
      h[source] += cost;
      if (source === "pipeline") {
        const j = jobAt(t);
        if (j) add(((agg.jobs[j.startedAt] ??= { type: j.type, ep: j.ep, minutes: j.minutes, ok: j.ok, models: {} }).models), model, u, cost);
      }
      lines++;
    }
    off += Buffer.byteLength(text.slice(0, cut + 1), "utf8");
  }
  fs.closeSync(fd);
  st.offsets[f] = off;
}
// keep 60 days
const keep = istDate(Date.now() - 60 * 86400_000);
for (const d of Object.keys(agg.days)) if (d < keep) delete agg.days[d];
for (const h of Object.keys(agg.hours ?? {})) if (h < new Date(Date.now() - 9 * 86400_000).toISOString().slice(0, 13)) delete agg.hours[h];
agg.updatedAt = new Date().toISOString();
writeJson(OUT, agg);
writeJson(STATE, { offsets: st.offsets, seen: [...seen].slice(-20000) });
log(`usage: ${lines} new API calls counted -> data/usage.json`);
  return agg;
}
if (process.argv[1]?.endsWith("usage.mjs")) updateUsage();
