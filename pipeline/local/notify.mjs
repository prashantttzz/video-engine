// A message from the laptop to the owner, shown in the Studio app's chat ("Studio notes", or an episode's chat).
//   node pipeline/local/notify.mjs "Title" "body" ["more lines"...]       -> general chat
//   THREAD=e05 node pipeline/local/notify.mjs "Title" "body"              -> that episode's chat
//   node pipeline/local/notify.mjs --file <path> "caption"                -> an image goes into the chat; other files are noted
import path from "node:path";
import { execFileSync } from "node:child_process";
import { api } from "./lib.mjs";

const a = process.argv.slice(2);
const thread = process.env.THREAD ?? "general";
if (a[0] === "--file") {
  const f = a[1], caption = a.slice(2).join(" ") || path.basename(f);
  if (/\.(jpe?g|png)$/i.test(f)) execFileSync("node", [new URL("./reply.mjs", import.meta.url).pathname, "tlf", thread, caption, "--image", f], { stdio: "inherit" });
  else await api("POST", `thread/tlf/${thread}`, { kind: "reply", text: `${caption}\n(on the laptop: ${f})` });
} else {
  const html = a[0] === "--html";
  const parts = html ? [a.slice(1).join(" ").replace(/<[^>]+>/g, "")] : a;
  await api("POST", `thread/tlf/${thread}`, { kind: "reply", text: parts.filter(Boolean).join("\n\n") });
}
