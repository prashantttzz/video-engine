// The laptop's build agent (runs as a systemd user service while the laptop is on).
// Polls the worker for jobs you sent from the Studio app and runs them with Claude Code, one at a time:
//   voice          -> build the episode, render, sound, captions, thumbnails, metadata, push for approval
//   feedback       -> apply your change request, re-render, push again
//   script_change  -> revise the draft script and send it back
//   next_script    -> write the next episode's script and send it (after you approve an episode, or /next)
//   report         -> Instagram + YouTube analysis report to the app, updates LESSONS.md (daily 10:00, or /report)
//   posted         -> record the post ids
//   note           -> saved to pipeline/data/notes.md for the next build
// A job interrupted by shutdown is resumed on the next start (renders are resumable).
import fs from "node:fs";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { ROOT, PIPE, E, api, say, log, readJson, writeJson, card, esc, epName } from "./lib.mjs";
import { readLimits } from "./limits.mjs";

const JOB_FILE = path.join(PIPE, "data", "job.json");
const POLL_MS = 60_000;
const prompt = (name, vars) =>
  fs.readFileSync(path.join(PIPE, "prompts", `${name}.md`), "utf8").replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? "");

// ---- which Claude model does which job (editable in the app: Settings -> Models) ----
// Opus for judgment (engine review, scripts, story/design thinking), Sonnet for building and fixing, Haiku for quick
// answers and for sorting chat messages. Lighter models use far less of the plan's limits.
// model ids: "opus" | "sonnet" | "haiku" (Claude Code, your Claude plan) or "ag:<id>" (Antigravity through T3, its own
// quota; needs the T3 app running, falls back to Claude otherwise). "auto" = chat tasks, sorted per message.
export const DEFAULT_MODELS = {
  // 2026-11-26, owner: cheapest models everywhere. Gemini 3.8 Flash through Antigravity (its own quota), Claude Haiku as
  // the fallback; Sonnet only for build/fix (real code and rendering work). Opus is never used by the agent.
  review: { model: "ag:gemini-3.8-flash", effort: "medium", fallback: "haiku" },
  script: { model: "ag:gemini-3.8-flash", effort: "medium", fallback: "haiku" },
  "revise-script": { model: "ag:gemini-3.8-flash", effort: "medium", fallback: "haiku" },
  build: { model: "ag:gemini-3.8-flash", effort: "high", fallback: "sonnet" },
  fix: { model: "ag:gemini-3.8-flash", effort: "high", fallback: "sonnet" },
  report: { model: "ag:gemini-3.8-flash", effort: "medium", fallback: "haiku" },
  trends: { model: "ag:gemini-3.8-flash", effort: "medium", fallback: "haiku" },
  task: { model: "auto", effort: "medium" },
};
async function routeFor(job) {
  const cfg = await api("GET", "config").catch(() => ({}));
  const r = { ...(DEFAULT_MODELS[job.type] ?? { model: "sonnet", effort: "medium" }), ...(cfg.models?.[job.type] ?? {}) };
  if (r.model !== "auto") return r;
  // chat task: Haiku sorts the request (a few hundred tokens), then the right model does it
  const ask = job.prompt.match(/> ([\s\S]*?)\n\n/)?.[1] ?? job.prompt.slice(0, 600);
  const kind = await new Promise((resolve) => {
    let out = "";
    const p = spawn(E.CLAUDE_BIN || "claude", ["-p", `Classify this request to an animation studio assistant. Answer with ONE word:\nthink = story, world, character or visual design decisions, analysis, strategy\ndo = changes to files, code, renders, rules\nquick = a short question or a note\n\nRequest: ${ask}`, "--model", "haiku", "--effort", "low", "--output-format", "text"], { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] });
    p.stdout.on("data", (d) => (out += d));
    p.on("close", () => resolve((out.toLowerCase().match(/think|do|quick/) ?? ["do"])[0]));
  });
  log(`task sorted as "${kind}"`);
  return { think: { model: "ag:gemini-3.8-flash", effort: "medium", fallback: "haiku" }, do: { model: "ag:gemini-3.8-flash", effort: "high", fallback: "sonnet" }, quick: { model: "ag:gemini-3.8-flash", effort: "medium", fallback: "haiku" } }[kind];
}

// Antigravity job through T3 ("t3 thread start ... --wait"): the reply and status are written to the job log.
function antigravity(job, logFile) {
  return new Promise((resolve) => {
    const model = job.route.model.slice(3);
    const out = fs.openSync(logFile, "a");
    const p = spawn("t3", ["thread", "start", ".", "-", "--title", `[Studio] ${job.type} ${job.ep ?? ""}`.trim(), "--provider", "antigravity", "--model", model, "--wait", "--json"], { cwd: ROOT, stdio: ["pipe", "pipe", out] });
    let buf = "";
    p.stdout.on("data", (d) => (buf += d));
    p.stdin.end(job.prompt);
    p.on("close", (code) => {
      let r = null;
      try { r = JSON.parse(buf.trim().split("\n").pop()); } catch {}
      fs.appendFileSync(logFile, r?.reply ?? buf);
      fs.closeSync(out);
      resolve({ code: code === 0 && r?.status === "completed" ? 0 : code || 1, logFile, unavailable: !r });
    });
  });
}

async function claude(job) {
  if (job.route?.model?.startsWith("ag:")) {
    const logFile = path.join(PIPE, "logs", `${job.ep ?? "x"}-${job.type}-${Date.now()}.log`);
    log(`antigravity: ${job.type} ${job.ep ?? ""} [${job.route.model.slice(3)}] -> ${path.relative(ROOT, logFile)}`);
    const r = await antigravity(job, logFile);
    if (r.code === 0) return r;
    // not reachable (T3 not running) or the run failed: do it with Claude instead
    log(`antigravity ${r.unavailable ? "unavailable" : "failed"}, falling back to Claude ${job.route.fallback ?? "sonnet"}`);
    job.route = { model: job.route.fallback ?? "sonnet", effort: job.route.effort ?? "high" };
  }
  return claudeCode(job);
}

function claudeCode(job) {
  const logFile = path.join(PIPE, "logs", `${job.ep ?? "x"}-${job.type}-${Date.now()}.log`);
  log(`claude: ${job.type} ${job.ep ?? ""} [${job.route?.model ?? "haiku"}/${job.route?.effort ?? "medium"}] -> ${path.relative(ROOT, logFile)}`);
  return new Promise((resolve) => {
    const out = fs.openSync(logFile, "a");
    const route = job.route ?? { model: "haiku", effort: "medium" };
    const p = spawn(E.CLAUDE_BIN || "claude", ["-p", job.prompt, "--model", route.model, "--effort", route.effort, ...(route.model !== "haiku" ? ["--fallback-model", "haiku"] : []), "--permission-mode", "bypassPermissions", "--output-format", "text"], {
      cwd: ROOT,
      stdio: ["ignore", out, out],
      env: { ...process.env, TMPDIR: path.join(process.env.HOME, ".cache", "remotion-tmp") },
    });
    p.on("close", (code) => resolve({ code, logFile }));
  });
}

async function downloadVoice(ev) {
  const dir = path.join(ROOT, "shorts", ev.ep);
  fs.mkdirSync(dir, { recursive: true });
  let ext, bytes;
  if (ev.r2Key) {
    // uploaded in the Studio app: fetch it from the worker's storage, then delete it there
    ext = path.extname(ev.r2Key) || ".mp3";
    const r = await fetch(`${E.WORKER_URL}/api/media/${ev.r2Key}`, { headers: { authorization: `Bearer ${E.API_TOKEN}` } });
    if (!r.ok) throw new Error(`voice download ${r.status}`);
    bytes = Buffer.from(await r.arrayBuffer());
    await api("DELETE", `media/${ev.r2Key}`).catch(() => undefined);
  } else {
    throw new Error("voice event without an uploaded file (send it from the Studio app)");
  }
  const dest = path.join(dir, `voice_orig${ext}`);
  fs.writeFileSync(dest, bytes);
  return path.relative(ROOT, dest);
}

// highest numbered episode folder in shorts/ (e01p2 counts as e01)
const latestEp = () =>
  `e${String(Math.max(0, ...fs.readdirSync(path.join(ROOT, "shorts")).map((d) => Number(d.match(/^e(\d{2})/)?.[1] ?? 0)))).padStart(2, "0")}`;
const nextEp = (ep) => `e${String(Number(ep.match(/\d+/)[0]) + 1).padStart(2, "0")}`;

async function toJob(ev) {
  const ep = ev.ep;
  switch (ev.type) {
    case "voice":
      return { type: "build", ep, prompt: prompt("build", { ep, voice: await downloadVoice(ev), notes: notes() }) };
    case "feedback":
      return { type: "fix", ep, prompt: prompt("fix", { ep, feedback: ev.text }) };
    case "script_change":
      return { type: "revise-script", ep, prompt: prompt("script", { ep, mode: `REVISE the existing draft. The owner asked: "${ev.text}"`, notes: notes() }) };
    case "script_ok":
      fs.writeFileSync(path.join(ROOT, "shorts", ep, "SCRIPT_APPROVED"), new Date().toISOString());
      return null;
    case "next_script": {
      // a draft that is written but not approved yet is re-sent instead of writing another one
      const draft = fs.readdirSync(path.join(ROOT, "shorts")).filter((d) => /^e\d{2}$/.test(d)).sort().reverse()
        .find((d) => fs.existsSync(path.join(ROOT, "shorts", d, "script.txt")) && !fs.existsSync(path.join(ROOT, "shorts", d, "SCRIPT_APPROVED")) && !fs.existsSync(path.join(ROOT, "shorts", d, "publish")));
      const n = ep ?? draft ?? nextEp(latestEp());
      // the series has a fixed end (series.json lastEpisode; TLF = 18, owner 2026-11-29): never write past it
      const last = readJson(path.join(PIPE, "series", "tlf", "series.json"), {}).lastEpisode;
      if (last && Number(n.slice(1)) > last) { log(`next_script: ${n} is past the last episode (${last}), skipped`); return null; }
      if (fs.existsSync(path.join(ROOT, "shorts", n, "script.txt")) && !fs.existsSync(path.join(ROOT, "shorts", n, "SCRIPT_APPROVED"))) {
        execFileSync("node", [path.join(PIPE, "local", "send-script.mjs"), n], { cwd: ROOT, stdio: "inherit" });
        return null;
      }
      return { type: "script", ep: n, prompt: prompt("script", { ep: n, mode: "WRITE this episode (the previous one is approved or posted).", notes: notes() }) };
    }
    case "posted":
      writeJson(path.join(ROOT, "shorts", ep, "publish", "posted.json"), JSON.parse(ev.text));
      return null;
    case "report":
      return { type: "report", ep: new Date().toISOString().slice(0, 10), prompt: prompt("report", {}) };
    case "task": {
      const t = JSON.parse(ev.text);
      return { type: "task", ep: t.thread, prompt: prompt("task", { thread: t.thread, text: t.text }) };
    }
    case "review":
      return { type: "review", ep: "", prompt: prompt("review", {}) };
    case "trends":
      return { type: "trends", ep: "", prompt: prompt("trends", {}) };
    case "new_series": {
      // created from the app: a folder with the series config; story files are added later
      const r = JSON.parse(ev.text);
      const id = String(r.id || r.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24);
      const dir = path.join(PIPE, "series", id);
      if (!fs.existsSync(path.join(dir, "series.json"))) {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, "CANON.md"), `# ${r.name}: canon ledger\n\nNo episodes yet.\n`);
        fs.writeFileSync(path.join(dir, "LESSONS.md"), `# ${r.name}: lessons\n\n## From analytics\n- (no data yet)\n`);
        writeJson(path.join(dir, "series.json"), {
          id, name: r.name, tagline: r.tagline ?? "", accent: r.accent ?? "#a78bfa",
          channels: { youtube: r.youtube ?? "", instagram: r.instagram ?? "" },
          files: { canon: `pipeline/series/${id}/CANON.md`, lessons: `pipeline/series/${id}/LESSONS.md`, bible: "" },
          trends: { queries: [r.name], days: 14 }, episodes: [],
        });
        log("created series", id);
      }
      return null;
    }
    case "note":
      fs.appendFileSync(path.join(PIPE, "data", "notes.md"), `- ${ev.ts.slice(0, 10)}: ${ev.text}\n`);
      return null;
  }
  return null;
}
const notes = () => {
  const f = path.join(PIPE, "data", "notes.md");
  return fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "(none)";
};

// every job is recorded, so the app's "Engine" feed can show what ran, how long it took and whether it worked
function record(job, code, startedAt, logFile) {
  const line = { type: job.type, ep: job.ep ?? null, model: job.route?.model ?? null, startedAt, endedAt: new Date().toISOString(), ok: code === 0, minutes: +((Date.now() - Date.parse(startedAt)) / 60000).toFixed(1), log: logFile ? path.relative(ROOT, logFile) : null };
  fs.appendFileSync(path.join(PIPE, "data", "jobs.jsonl"), JSON.stringify(line) + "\n");
}
// Plan-limit guard (Claude Pro): don't start a job that would run out of the 5-hour session or the weekly limit
// halfway; wait for the reset and say so in the chat. A build needs ~30% of a session, a script ~2%.
const NEED = { build: 35, fix: 15, review: 5, report: 5, trends: 5, task: 10 };
async function waitForLimits(job) {
  let told = false;
  for (;;) {
    let l;
    try { l = await readLimits(); } catch { return; } // can't read the limits: just run
    if (job.route?.model?.startsWith("ag:")) return; // Antigravity has its own quota
    const need = Math.ceil((NEED[job.type] ?? 5) * ({ opus: 1, sonnet: 0.5, haiku: 0.1 }[job.route?.model] ?? 1));
    const sessionFull = l.session && l.session.pct + need > 100;
    const weekFull = l.weekly && l.weekly.pct >= 98;
    if (!sessionFull && !weekFull) return;
    const until = weekFull ? l.weekly.resetsAt : l.session.resetsAt;
    if (!told) {
      const when = new Date(until).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", hour: "numeric", minute: "2-digit" });
      const thread = job.ep && /^e\d/.test(job.ep) ? job.ep : "general";
      await api("POST", `thread/tlf/${thread}`, { kind: "status", text: weekFull
        ? `Your Claude weekly limit is ${l.weekly.pct}% used, so I'm pausing this ${job.type} until it resets (${when}).`
        : `Your Claude 5-hour session is ${l.session.pct}% used and this ${job.type} needs about ${need}%. I'll start it when the session resets (${when}).` }).catch(() => undefined);
      told = true;
      log(`waiting for limits (${job.type}) until ${until}`);
    }
    await new Promise((r) => setTimeout(r, Math.min(10 * 60_000, Math.max(60_000, Date.parse(until) - Date.now() + 60_000))));
  }
}
async function run(job) {
  job.route = job.route ?? (await routeFor(job));
  await waitForLimits(job);
  const startedAt = new Date().toISOString();
  writeJson(JOB_FILE, { ...job, startedAt });
  const { code, logFile } = await claude(job);
  fs.rmSync(JOB_FILE, { force: true });
  record(job, code, startedAt, logFile);
  if (code !== 0) {
    const tail = fs.readFileSync(logFile, "utf8").slice(-1500);
    await say(card("⚠️", `${esc(job.type)} failed · ${epName(job.ep ?? "")}`, [`<pre>${esc(tail.slice(-1200))}</pre>`], `Log on the laptop: <code>${esc(path.relative(ROOT, logFile))}</code>`)).catch(() => undefined);
  }
}

async function main() {
  for (const k of ["WORKER_URL", "API_TOKEN"]) if (!E[k]) throw new Error(`pipeline/.env is missing ${k}`);
  fs.mkdirSync(path.join(PIPE, "logs"), { recursive: true });
  fs.mkdirSync(path.join(process.env.HOME, ".cache", "remotion-tmp"), { recursive: true });
  const unfinished = readJson(JOB_FILE, null);
  if (unfinished) {
    log("resuming interrupted job", unfinished.type, unfinished.ep);
    await run({ ...unfinished, prompt: `${unfinished.prompt}\n\nNOTE: this job was interrupted (laptop shut down). Check what is already done (renders resume from finished chunks) and continue from there.` });
  }
  for (;;) {
    try {
      const evs = await api("GET", "events");
      for (const ev of evs) {
        const job = await toJob(ev);
        await api("DELETE", `events/${ev.id}`);
        if (job) await run(job);
      }
    } catch (e) {
      log("poll error:", e.message);
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}
main();
