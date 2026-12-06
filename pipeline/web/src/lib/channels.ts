import { useDoc } from "@/lib/docs";
import { useStudio } from "@/store";

type Delta = { change: number | null; hours: number };
export type GrowthEp = {
  ep: string; slotUtc?: string; ytId?: string; ytViews?: number; ytLikes?: number; ytComments?: number; ytWatchedPct?: number; ytAvgS?: number; ytSubsGained?: number;
  ytRetention?: [number, number][]; igViews?: number;
};
export type Growth = {
  at: string;
  yt: { subs: number | null; views: number | null; videos: number | null; views24h: Delta; subs24h: Delta } | null;
  ig: { followers: number | null; views: number | null; views24h: Delta; followers24h: Delta } | null;
  daily: { day: string; ytViews: number | null; igViews: number | null; ytSubs: number | null; igFollowers: number | null }[];
  episodes: GrowthEp[];
};

/** Live YouTube + Instagram numbers synced from the laptop (data/growth.json). */
export function useChannels() {
  const { active, series } = useStudio();
  return useDoc<Growth>(active?.id ?? series[0]?.id, "channels", true).data;
}
export const add = (a?: number | null, b?: number | null) => (a == null && b == null ? null : (a ?? 0) + (b ?? 0));
/** "+12 in 24 h" (or "since yesterday" while the history is short); null when there is no baseline yet */
export function deltaText(...ds: (Delta | undefined)[]) {
  const have = ds.filter((d): d is Delta => !!d && d.change != null);
  if (!have.length) return null;
  const c = have.reduce((s, d) => s + (d.change ?? 0), 0);
  const h = Math.min(...have.map((d) => d.hours));
  return `${c >= 0 ? "+" : ""}${c.toLocaleString("en")} in ${h >= 20 ? "24 h" : `${h} h`}`;
}
