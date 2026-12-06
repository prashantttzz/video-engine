// Post a message from the studio into a chat thread in the app (optionally with an image or a copyable text).
//   node pipeline/local/reply.mjs <series> <thread: eNN|general> "message" [--image file.jpg] [--copy "text to copy"]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ROOT, api } from "./lib.mjs";

const [series, thread, text, ...rest] = process.argv.slice(2);
const opt = (k) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : undefined; };
let image;
const img = opt("--image");
if (img) {
  // keep it light for phones (and the 1.5 MB limit): max 1400 px wide JPEG
  const out = path.join(ROOT, "out", `.chat-${Date.now()}.jpg`);
  execFileSync(path.join(ROOT, "bin", "ffmpeg"), ["-y", "-loglevel", "error", "-i", img, "-vf", "scale='min(1400,iw)':-2", "-q:v", "4", out]);
  image = `${thread}-${Date.now().toString(36)}.jpg`;
  await api("PUT", `asset/${series}/${image}`, new Blob([fs.readFileSync(out)], { type: "image/jpeg" }), { "content-type": "image/jpeg" });
  fs.rmSync(out, { force: true });
}
await api("POST", `thread/${series}/${thread}`, { kind: "reply", text, ...(image ? { image } : {}), ...(opt("--copy") ? { copy: opt("--copy") } : {}) });
console.log("posted");
