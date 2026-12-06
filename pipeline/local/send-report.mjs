// Insights step 4: send the daily report to the Studio app in a fixed, readable layout.
//   node pipeline/local/send-report.mjs <date>
// Numbers come from pipeline/data/insights/<date>.json (computed, never typed by the AI);
// the judgement comes from pipeline/reports/<date>.summary.json, written by the report job:
//   { "headline": "...", "working": ["..."], "notWorking": ["..."], "changes": ["..."], "nextTest": "...",
//     "replyTo": [{ "ep": "e02", "comment": "...", "reply": "..." }] }
import fs from "node:fs";
import path from "node:path";
import { PIPE, readJson, say, esc, epName, card, istDate } from "./lib.mjs";

const date = process.argv[2] ?? istDate();
const I = readJson(path.join(PIPE, "data", "insights", `${date}.json`), null);
if (!I) throw new Error(`no insights for ${date}: run insights.mjs`);
const S = readJson(path.join(PIPE, "reports", `${date}.summary.json`), {});
const n = (x) => (x == null ? "–" : Number(x).toLocaleString("en"));
const delta = (now, before) => {
  if (now == null || !before) return "";
  const pct = Math.round(((now - before) / before) * 100);
  return pct > 0 ? ` (▲ ${pct}%)` : pct < 0 ? ` (▼ ${-pct}%)` : " (=)";
};
const mark = (v) => (v === "up" ? " ▲" : v === "down" ? " ▼" : "");
const A = I.account;
const list = (items) => (items ?? []).map((t) => `• ${esc(t)}`).join("\n");

const day = new Date(Date.parse(I.at) + 330 * 60_000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
await say(
  card(
    "📊",
    `Insights · ${day}`,
    [
      S.headline && `<i>${esc(S.headline)}</i>`,
      `<b>Account</b>\n👥 ${n(A.followers)} followers${A.followersChange != null ? ` (${A.followersChange >= 0 ? "+" : ""}${A.followersChange})` : ""}\n👁️ ${n(A.thisWeek?.views)} views this week${delta(A.thisWeek?.views, A.lastWeek?.views)}\n📣 ${n(A.thisWeek?.reach)} reached · ${A.nonFollowerReachPct ?? "–"}% non-followers\n❤️ ${n(A.thisWeek?.total_interactions)} interactions · ${n(A.thisWeek?.shares)} shares · ${n(A.thisWeek?.saves)} saves`,
      `<b>Episodes</b> (▲▼ = vs your average)\n` +
        I.episodes
          .map(
            (e) =>
              `<b>${epName(e.ep)}</b>${e.permalink ? ` · <a href="${esc(e.permalink)}">open</a>` : ""}\n` +
              `   ${n(e.views)} views${mark(e.verdict.views)} · ${e.completionPct ?? "–"}% watched${mark(e.verdict.completionPct)}\n` +
              `   ${e.sharesPer1k ?? "–"} shares${mark(e.verdict.sharesPer1k)} · ${e.savesPer1k ?? "–"} saves${mark(e.verdict.savesPer1k)} per 1k reached` +
              (e.yt ? `\n   YouTube: ${n(e.yt.views)} views · ${e.yt.avgViewPct ?? "–"}% watched` : ""),
          )
          .join("\n"),
      I.dataNotes?.length && `<i>${esc(I.dataNotes.join(" "))}</i>`,
    ],
  ),
);
await say(
  card(
    "🧠",
    "What it means",
    [
      S.working?.length && `<b>✅ Working</b>\n${list(S.working)}`,
      S.notWorking?.length && `<b>⚠️ Not working</b>\n${list(S.notWorking)}`,
      S.changes?.length && `<b>🔧 Applied to the next episodes</b>\n${list(S.changes)}`,
      S.nextTest && `<b>🧪 Next test</b>\n• ${esc(S.nextTest)}`,
      S.replyTo?.length &&
        `<b>💬 Worth replying to</b>\n${S.replyTo.map((r) => `• ${epName(r.ep)}: “${esc(r.comment)}”\n   ↳ <i>${esc(r.reply)}</i>`).join("\n")}`,
    ],
    "Full report with charts below.",
  ),
);
const html = path.join(PIPE, "reports", `${date}.html`);
