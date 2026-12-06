// Screenshot the deployed Studio app as a phone, signed in with a temporary cookie (for design QA from this laptop).
//   node pipeline/local/shot.mjs <path> <out.png> [width=390] [height=1500]
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import WebSocket from "ws";
import { E } from "./lib.mjs";

const [, , route = "/app/", out = "shot.png", w = "390", h = "1500"] = process.argv;
const cookie = execFileSync("node", [new URL("./web-login.mjs", import.meta.url).pathname, "--cookie"], { encoding: "utf8" }).trim().split("=");
const port = 9300 + Math.floor(Math.random() * 500);
const dir = fs.mkdtempSync("/tmp/chrome-shot-");
const chrome = spawn("/opt/google/chrome/chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.on("open", r));
let id = 0; const pending = new Map();
ws.on("message", (m) => { const d = JSON.parse(m); pending.get(d.id)?.(d.result); });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const host = new URL(E.WORKER_URL).hostname;
await send("Network.setCookie", { name: cookie[0], value: cookie.slice(1).join("="), domain: host, path: "/", secure: true, httpOnly: true, sameSite: "Strict" });
await send("Runtime.enable"); await send("Log.enable");
ws.on("message", (m) => { const d = JSON.parse(m); if (d.method === "Runtime.exceptionThrown") console.log("PAGE ERROR:", d.params.exceptionDetails.exception?.description?.split("\n").slice(0, 4).join(" | ")); if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") console.log("CONSOLE:", d.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 300)); });
await send("Emulation.setDeviceMetricsOverride", { width: +w, height: +h, deviceScaleFactor: 2, mobile: true });
await send("Page.navigate", { url: `${process.env.BASE ?? E.WORKER_URL}${route}` });
await sleep(4500);
const { data } = await send("Page.captureScreenshot", { format: "png" });
fs.writeFileSync(out, Buffer.from(data, "base64"));
ws.close(); chrome.kill(); await sleep(800); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
console.log("saved", out);
