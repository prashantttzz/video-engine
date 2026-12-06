// What WE did in each episode (no AI): the craft side of the self-aware loop.
//   node pipeline/local/craft.mjs [series=tlf]   -> pipeline/data/craft/<date>.json
// Per episode: hook line, words, speaking pace, shot count / average shot length / first-shot length, how many
// shots are dialogue, music bed and sound effects (from the cue sheet), loudness, title and caption hook, cover
// type, and the results (views, % watched, shares, saves). The engine review compares this with the market.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ROOT, PIPE, readJson, writeJson, log, istDate } from "./lib.mjs";

const sid = process.argv[2] ?? "tlf";
const S = readJson(path.join(PIPE, "series", sid, "series.json"));
const home = (p) => p?.replace(/^~/, os.homedir());
const read = (f) => (f && fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null);
const dur = (f) => {
  try { return +Number(execFileSync(path.join(ROOT, "bin", "ffprobe"), ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" })).toFixed(1); } catch { return null; }
};
const ins = (() => {
  const d = path.join(PIPE, "data", "insights");
  const f = fs.existsSync(d) ? fs.readdirSync(d).filter((x) => x.endsWith(".json")).sort().pop() : null;
  return f ? readJson(path.join(d, f)) : { episodes: [] };
})();
const posts = readJson(path.join(PIPE, "data", "manual_posts.json"), []);

// new episode folders (shorts/eNN) appear automatically, as in status.mjs
const known = [...S.episodes];
for (const d of fs.readdirSync(path.join(ROOT, "shorts")).filter((x) => /^e\d{2}$/.test(x)).sort()) {
  const n = Number(d.slice(1));
  if (!known.some((k) => k.number === n)) known.push({ id: d, number: n, title: readJson(path.join(ROOT, "shorts", d, "publish", "manifest.json"), null)?.youtube?.title ?? `Episode ${n}`, dir: d });
}

const episodes = [];
for (const e of known) {
  const D = path.join(ROOT, "shorts", e.dir ?? e.id);
  const script = read(path.join(D, "script.txt")) ?? read(home(posts.find((p) => p.ep === e.id)?.script));
  if (!script) continue;
  const words = script.trim().split(/\s+/).length;
  const sentences = script.replace(/\s+/g, " ").split(/(?<=[.!?…"])\s+/).filter(Boolean);
  const dialogue = (script.match(/"[^"]+"|“[^”]+”/g) ?? []).length;
  // story engine v2 measures (pipeline/ENGINE.md section 13; same counts as scripts/script_check.py)
  const quoted = script.match(/"[^"]+"|“[^”]+”/g) ?? [];
  const dialoguePct = +((100 * quoted.join(" ").split(/\s+/).filter(Boolean).length) / words).toFixed(1);
  const narr = script.replace(/"[^"]+"|“[^”]+”/g, " ");
  const firstPersonPer100 = +((100 * (narr.match(/\b(I|me|my|mine|I'm|I'd|I'll|I've|myself)\b/g) ?? []).length) / Math.max(1, narr.trim().split(/\s+/).length)).toFixed(1);
  const turnPct = +((100 * sentences.filter((s) => /^\W*(so|then|but|until|that night|that's why|now|and then|by morning|by the end|that morning|the next)\b/i.test(s)).length) / Math.max(1, sentences.length)).toFixed(1);
  const voice = ["voice.wav", "voice_orig.mp3", "voice_orig.wav", "voice.mp3"].map((n) => path.join(D, n)).find((f) => fs.existsSync(f));
  const voiceS = voice ? dur(voice) : null;
  const shots = readJson(path.join(D, "shots.json"), null)?.shots ?? [];
  const lens = shots.map((s) => (s.b - s.a) / 30);
  const cues = read(path.join(D, "audio", "cues.md")) ?? "";
  const sfx = (cues.split("## SFX events")[1] ?? "").split("\n").filter((l) => /^\|\s*\d/.test(l)).map((l) => l.split("|")[2]?.trim()).filter(Boolean);
  const music = (cues.split("## Music map")[1] ?? "").split("\n").filter((l) => /^\|\s*\d/.test(l)).map((l) => l.split("|")[2]?.trim()).filter(Boolean);
  const lufs = cues.match(/mix LUFS \| ([-\d.]+)/)?.[1];
  const man = readJson(path.join(ROOT, "shorts", e.id, "publish", "manifest.json"), null);
  const m = ins.episodes.find((x) => x.ep === e.id);
  episodes.push({
    ep: e.id, number: e.number, title: e.title,
    hook: sentences.slice(0, 2).join(" ").slice(0, 200), lastLine: sentences.at(-1)?.slice(0, 160),
    words, sentences: sentences.length, dialogueLines: dialogue, dialoguePct, firstPersonPer100, turnPct, voiceS,
    wordsPerSec: voiceS ? +(words / voiceS).toFixed(2) : null,
    shots: shots.length || null, avgShotS: lens.length ? +(lens.reduce((a, b) => a + b, 0) / lens.length).toFixed(2) : null,
    firstShotS: lens[0] ? +lens[0].toFixed(2) : null, longestShotS: lens.length ? +Math.max(...lens).toFixed(2) : null,
    music, sfxCount: sfx.length, sfxExamples: sfx.slice(0, 8), mixLufs: lufs ? +lufs : null,
    ytTitle: man?.youtube?.title ?? null, captionHook: man?.instagram?.caption?.split("\n")[0] ?? null,
    cover: man?.cover_final ? "owner thumbnail" : man ? "auto frame" : e.cover ? "ChatGPT painted" : null,
    results: m ? { views: m.views, completionPct: m.completionPct, avgWatchS: m.avgWatchS, sharesPer1k: m.sharesPer1k, savesPer1k: m.savesPer1k, commentsPer1k: m.commentsPer1k } : null,
  });
}
const out = path.join(PIPE, "data", "craft", `${istDate()}.json`);
writeJson(out, { at: new Date().toISOString(), series: sid, episodes });
for (const e of episodes) log(`${e.ep}: ${e.words} words, ${e.wordsPerSec ?? "?"} w/s, ${e.shots ?? "?"} shots (avg ${e.avgShotS ?? "?"} s), ${e.dialogueLines} quoted lines (${e.dialoguePct}% of words), turn words ${e.turnPct}%, first person ${e.firstPersonPer100}/100, ${e.sfxCount} sfx${e.results ? `, ${e.results.completionPct}% watched` : ""}`);
