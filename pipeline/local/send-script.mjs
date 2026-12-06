// node pipeline/local/send-script.mjs <ep>  -> sends shorts/<ep>/script.txt to the owner with Approve / Change buttons.
// Message 1: summary card (length, beats, continuity). Message 2: the narration as one tap-to-copy block for ElevenLabs.
import fs from "node:fs";
import path from "node:path";
import { ROOT, say, buttons, esc, epName, card } from "./lib.mjs";

const ep = process.argv[2];
const script = fs.readFileSync(path.join(ROOT, "shorts", ep, "script.txt"), "utf8").trim();
const words = script.split(/\s+/).length;
const notesFile = path.join(ROOT, "shorts", ep, "SCRIPT_NOTES.md");
const notes = fs.existsSync(notesFile) ? fs.readFileSync(notesFile, "utf8") : "";
const title = notes.match(/^#\s*(.+)$/m)?.[1];
const beats = notes.split("\n").filter((l) => /^\s*(\d+\.|-)\s+\S/.test(l)).slice(0, 8).map((l) => `• ${esc(l.replace(/^\s*(\d+\.|-)\s+/, "").replace(/\*\*/g, "").slice(0, 110))}`);
await say(
  card("📝", `${epName(ep)} script${title ? ` · ${esc(title.replace(/^.*?:\s*/, ""))}` : ""}`, [
    `<b>${words} words</b> · about ${Math.round(words / 3.3)} s at your pace`,
    beats.length && `<b>Beats</b>\n${beats.join("\n")}`,
  ], "Read the script below, then approve or ask for changes."),
);
await say(`🎙️ <b>Narration</b> · tap to copy for ElevenLabs\n<pre>${esc(script)}</pre>`, buttons([[["✅ Approve script", `sok:${ep}`], ["✏️ Change it", `sno:${ep}`]]]));
