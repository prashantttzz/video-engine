// Shapes returned by the worker's /web/state (keep in sync with cloud/src/web.ts)
export type Stage = "script" | "voice" | "build" | "review" | "post" | "live";
export type Series = { id: string; name: string; tagline?: string; accent: string; channels: { youtube?: string; instagram?: string } };
export type PlatformState = { state: "ready" | "scheduled" | "live" | "failed" | "needs-upload"; permalink?: string; videoId?: string; manual?: boolean };
export type Episode = {
  id: string;
  series: string;
  number: number;
  title: string;
  stage: Stage;
  step: string;
  progress?: number;
  needsYou?: string;
  thumbV?: string;
  words?: number;
  publish?: { slotUtc?: string; ig?: PlatformState; yt?: PlatformState };
  metrics?: Record<string, number | null>;
  hasPrompt?: boolean;
  hasScript?: boolean;
};
export type Need = { ep: string; series: string; title: string; number: number; action: string; stage: Stage; due?: string };
export type StudioState = {
  now: string;
  series: Series[];
  agent: { job: { type: string; ep?: string; startedAt?: string } | null };
  episodes: Episode[];
  needs: Need[];
  insights: unknown;
  usage: { ops: { a: number; b: number } };
};
