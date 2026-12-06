import type { Episode, Series } from "@/types";

export const DEMO = new URLSearchParams(location.search).has("demo");

/** the active series' brand colour (series dot, charts, progress) */
export function applyAccent(s?: Series) {
  document.documentElement.style.setProperty("--brand", s?.accent ?? "#63f3ff");
}

const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });
export const fmtTime = (iso: string) => time.format(new Date(iso));
export const fmtDay = (iso: string) => dayFmt.format(new Date(iso));
const sod = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export function dayLabel(iso: string, now = new Date()) {
  const diff = Math.round((sod(new Date(iso)) - sod(now)) / 86400000);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff < 7) return "This week";
  return "Later";
}
export function ago(iso: string | null, now = Date.now()) {
  if (!iso) return "never";
  const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 48 * 60) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
}
export const STAGES = ["Script", "Voice", "Build", "Review", "Post", "Live"] as const;
export const stageIndex = (e: Episode) => ({ script: 0, voice: 1, build: 2, review: 3, post: 4, live: 5 })[e.stage];
export const thumbUrl = (e: Pick<Episode, "id" | "series" | "thumbV">) =>
  DEMO ? `/app/demo/${e.id}.jpg` : `/web/thumb/${e.series}/${e.id}?v=${e.thumbV ?? "0"}`;
/** "in 3 h 20 min" style countdown */
export function until(iso: string, now = Date.now()) {
  const m = Math.round((Date.parse(iso) - now) / 60000);
  if (m <= 0) return "now";
  if (m < 60) return `in ${m} min`;
  if (m < 48 * 60) return `in ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
  return `in ${Math.round(m / 1440)} days`;
}
