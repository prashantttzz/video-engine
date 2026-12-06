// One-time setup / redeploy of the cloud worker. Reads pipeline/.env, creates the KV namespace and R2 bucket,
// pushes the secrets, deploys, (Telegram was removed 2026-11-26; the app login is the APP_PASSWORD worker variable, default in cloud/src/web.ts).
//   node pipeline/local/setup.mjs            (needs CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID in pipeline/.env)
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { PIPE, E, setEnv, log } from "./lib.mjs";

const CLOUD = path.join(PIPE, "cloud");
const env = { ...process.env, CLOUDFLARE_API_TOKEN: E.CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID: E.CLOUDFLARE_ACCOUNT_ID };
const wr = (args, input) => execFileSync("npx", ["wrangler", ...args], { cwd: CLOUD, env, input, encoding: "utf8", stdio: [input ? "pipe" : "ignore", "pipe", "pipe"] });

for (const k of ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"]) if (!E[k]) throw new Error(`pipeline/.env is missing ${k}`);
for (const k of ["API_TOKEN", "SIGN_KEY"]) if (!E[k]) setEnv(k, (E[k] = crypto.randomBytes(24).toString("hex")));

// KV namespace + R2 bucket (idempotent)
let toml = fs.readFileSync(path.join(CLOUD, "wrangler.toml"), "utf8");
if (toml.includes("SET_BY_SETUP")) {
  const list = JSON.parse(wr(["kv", "namespace", "list"]));
  let ns = list.find((n) => n.title.endsWith("STATE") || n.title === "tlf-state");
  if (!ns) {
    const out = wr(["kv", "namespace", "create", "tlf-state"]);
    ns = { id: out.match(/id = "([0-9a-f]+)"/)?.[1] ?? out.match(/"id": "([0-9a-f]+)"/)?.[1] };
  }
  toml = toml.replace("SET_BY_SETUP", ns.id);
  fs.writeFileSync(path.join(CLOUD, "wrangler.toml"), toml);
  log("KV namespace", ns.id);
}
if (!wr(["r2", "bucket", "list"]).includes("tlf-media")) {
  try {
    wr(["r2", "bucket", "create", "tlf-media"]);
    log("R2 bucket tlf-media created");
  } catch (e) {
    throw new Error(`R2: ${e.stdout}${e.stderr}\n(R2 must be enabled once in the Cloudflare dashboard: R2 > Get started)`);
  }
}

// deploy, then learn the URL
const out = wr(["deploy"]);
const url = out.match(/https:\/\/[\w.-]+\.workers\.dev/)?.[0];
if (!url) throw new Error("deploy output had no workers.dev URL:\n" + out);
setEnv("WORKER_URL", url);
if (!toml.includes(`PUBLIC_URL = "${url}"`)) {
  fs.writeFileSync(path.join(CLOUD, "wrangler.toml"), toml.replace(/PUBLIC_URL = ".*"/, `PUBLIC_URL = "${url}"`));
  wr(["deploy"]);
}
log("deployed", url);

const secrets = ["API_TOKEN", "SIGN_KEY", "YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN", "IG_USER_ID", "IG_TOKEN"];
for (const k of secrets) {
  if (!E[k]) {
    log(`(skip ${k}: not set yet)`);
    continue;
  }
  wr(["secret", "put", k], E[k]);
  log("secret", k);
}
