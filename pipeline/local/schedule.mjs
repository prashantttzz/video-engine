// Schedule an episode at an exact time (autopilot; an explicit time skips the 16 h gap rule).
//   node pipeline/local/schedule.mjs <ep> <ISO time | best | now>
import { E } from "./lib.mjs";
const [ep, when] = process.argv.slice(2);
if (!ep || !when) throw new Error("usage: schedule.mjs <ep> <ISO|best|now>");
const base = E.WORKER_URL, h = { "x-studio": "1", "content-type": "application/json" };
const login = await fetch(`${base}/web/login`, { method: "POST", headers: h, body: JSON.stringify({ password: E.APP_PASSWORD || "123123" }) });
if (!login.ok) throw new Error(`login ${login.status}`);
const cookie = login.headers.get("set-cookie").split(";")[0];
const r = await fetch(`${base}/web/episode/${ep}/schedule`, { method: "POST", headers: { ...h, cookie }, body: JSON.stringify({ when }) });
const d = await r.json();
if (!r.ok || d.error) throw new Error(`schedule ${r.status}: ${d.error}`);
const ist = new Date(Date.parse(d.pkg.slotUtc) + 330 * 60_000).toISOString().replace("T", " ").slice(0, 16);
console.log(`${ep}: ${d.pkg.status}, posts ${ist} IST (${d.pkg.slotUtc})`);
