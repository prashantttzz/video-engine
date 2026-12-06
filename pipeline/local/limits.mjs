// Your Claude plan's limits, as Claude Code's /usage shows them (5-hour session + weekly), read with the laptop's
// Claude Code login. The token never leaves this laptop; only percentages are synced to the app.
//   node pipeline/local/limits.mjs        print + record a snapshot in pipeline/data/limits.jsonl
// Note: this is the endpoint Claude Code itself uses for /usage; it is not a documented public API.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PIPE } from "./lib.mjs";

const LOG = path.join(PIPE, "data", "limits.jsonl");

export async function readLimits() {
  const c = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".claude", ".credentials.json"), "utf8")).claudeAiOauth ?? {};
  const r = await fetch("https://api.anthropic.com/api/oauth/usage", { headers: { authorization: `Bearer ${c.accessToken}`, "anthropic-beta": "oauth-2025-04-20" } });
  if (!r.ok) throw new Error(`limits ${r.status}`);
  const d = await r.json();
  const pick = (x) => (x ? { pct: Math.round(x.utilization ?? 0), resetsAt: x.resets_at } : null);
  return {
    at: new Date().toISOString(),
    plan: { pro: "Claude Pro", max: "Claude Max" }[c.subscriptionType] ?? c.subscriptionType ?? "Claude",
    session: pick(d.five_hour),
    weekly: pick(d.seven_day),
    weeklyOpus: pick(d.seven_day_opus),
    extraUsage: !!d.extra_usage?.is_enabled,
  };
}

export async function snapshot() {
  const l = await readLimits();
  fs.appendFileSync(LOG, JSON.stringify(l) + "\n");
  // keep 8 days
  const keep = Date.now() - 8 * 86400_000;
  const lines = fs.readFileSync(LOG, "utf8").trim().split("\n").filter((x) => { try { return Date.parse(JSON.parse(x).at) > keep; } catch { return false; } });
  fs.writeFileSync(LOG, lines.join("\n") + "\n");
  return l;
}

if (process.argv[1]?.endsWith("limits.mjs")) console.log(JSON.stringify(await snapshot(), null, 1));
