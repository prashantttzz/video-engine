// Shared helpers for the laptop side of the autopost pipeline. Secrets live in pipeline/.env (gitignored).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const PIPE = path.join(ROOT, "pipeline");
export const ENV_FILE = path.join(PIPE, ".env");

export function loadEnv() {
  const env = {};
  if (fs.existsSync(ENV_FILE))
    for (const line of fs.readFileSync(ENV_FILE, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
    }
  return { ...env, ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k in env)) };
}
export function setEnv(key, value) {
  const lines = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf8").split("\n").filter((l) => l && !l.startsWith(`${key}=`)) : [];
  lines.push(`${key}=${value}`);
  fs.writeFileSync(ENV_FILE, lines.join("\n") + "\n", { mode: 0o600 });
}
export const E = loadEnv();
// today's date in India (file names for daily reports)
export const istDate = (t = Date.now()) => new Date(t + 330 * 60_000).toISOString().slice(0, 10);
export const log = (...a) => console.log(`[${new Date().toLocaleTimeString("en-GB")}]`, ...a);

// ---- worker API ----
export async function api(method, p, body, headers = {}) {
  const r = await fetch(`${E.WORKER_URL}/api/${p}`, {
    method,
    headers: { authorization: `Bearer ${E.API_TOKEN}`, ...(body && !(body instanceof Blob) ? { "content-type": "application/json" } : {}), ...headers },
    body: body == null ? undefined : body instanceof Blob ? body : JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`worker ${method} ${p}: ${r.status} ${await r.text()}`);
  return r.json();
}

// ---- Messages to the owner: the Studio app's chat (Telegram was removed 2026-11-26) ----
const htmlToText = (t) => String(t).replace(/<br\s*\/?>/g, "\n").replace(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g, "$2 ($1)").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
// say(text, _ignored, thread): the card text becomes a message in the app (thread = an episode id, or "general"); buttons are not used any more
export async function say(text, _extra = {}, thread = "general") {
  try { await api("POST", `thread/tlf/${thread}`, { kind: "reply", text: htmlToText(text).slice(0, 3500) }); } catch { /* the app is optional for the pipeline to run */ }
  return {};
}
// Same message layout as the worker: bold header, short sections, divider, one "Next" line. Escape dynamic text with esc().
export const esc = (t = "") => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const epName = (ep) => `Ep ${Number(String(ep).match(/\d+/)?.[0] ?? 0)}`;
export const LINE = "┈┈┈┈┈┈┈┈┈┈┈┈┈┈";
export const card = (icon, title, body = [], next) =>
  [`${icon} <b>${title}</b>`, ...body.filter(Boolean), next && `${LINE}\n👉 ${next}`].filter(Boolean).join("\n\n");
// long text that can be expanded with a tap
export const fold = (label, text) => `<b>${label}</b>\n<blockquote expandable>${esc(text)}</blockquote>`;
export const buttons = (rows) => ({ reply_markup: { inline_keyboard: rows.map((r) => r.map(([text, data]) => ({ text, callback_data: data }))) } });

// ---- YouTube ----
export async function ytToken() {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id: E.YT_CLIENT_ID, client_secret: E.YT_CLIENT_SECRET, refresh_token: E.YT_REFRESH_TOKEN, grant_type: "refresh_token" }),
  });
  const d = await r.json();
  if (!d.access_token) throw new Error(`YouTube token: ${JSON.stringify(d)}`);
  return d.access_token;
}

export const readJson = (f, dflt) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : dflt);
export const writeJson = (f, d) => (fs.mkdirSync(path.dirname(f), { recursive: true }), fs.writeFileSync(f, JSON.stringify(d, null, 1)));
