// Studio-specific building blocks on top of shadcn/ui.
import { Check, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { STAGES, stageIndex, thumbUrl } from "@/lib/studio";
import type { Episode, PlatformState, Stage } from "@/types";

export const Instagram = ({ className = "size-4" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden>
    <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
    <circle cx="12" cy="12" r="3.9" />
    <circle cx="17.2" cy="6.8" r=".6" fill="currentColor" />
  </svg>
);
export const YouTube = ({ className = "size-4" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" aria-hidden>
    <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
    <path d="M10.2 9.4v5.2l4.4-2.6z" fill="currentColor" />
  </svg>
);

/** 9:16 cover, falls back to the episode number */
export function Thumb({ ep, className, play }: { ep: Pick<Episode, "id" | "series" | "thumbV" | "number">; className?: string; play?: boolean }) {
  return (
    <div className={cn("relative aspect-[9/16] shrink-0 overflow-hidden rounded-md bg-muted ring-1 ring-foreground/10", className)}>
      <span className="absolute inset-0 grid place-items-center text-sm font-medium text-muted-foreground tabular-nums">{ep.number}</span>
      <img src={thumbUrl(ep)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />
      {play && (
        <span className="absolute left-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-black/60 backdrop-blur">
          <Play className="size-2.5 fill-current" strokeWidth={0} />
        </span>
      )}
    </div>
  );
}

const STAGE_LABEL: Record<Stage, string> = { script: "Script", voice: "Voice", build: "Building", review: "Review", post: "Scheduled", live: "Live" };
export function StageBadge({ ep }: { ep: Episode }) {
  if (ep.needsYou) return <Badge variant="outline" className="gap-1.5 text-warning"><span className="size-1.5 rounded-full bg-warning" />{ep.needsYou}</Badge>;
  if (ep.stage === "live") return <Badge variant="outline" className="gap-1.5"><span className="size-1.5 rounded-full bg-success" />Live</Badge>;
  if (ep.stage === "build") return <Badge variant="outline" className="gap-1.5"><span className="size-1.5 animate-pulse rounded-full bg-brand" />Building</Badge>;
  return <Badge variant="outline" className="gap-1.5"><span className="size-1.5 rounded-full bg-muted-foreground" />{STAGE_LABEL[ep.stage]}</Badge>;
}

const word = (s?: PlatformState["state"]) => ({ live: "Live", scheduled: "Scheduled", "needs-upload": "Needs upload", failed: "Failed", ready: "Not scheduled" })[s ?? "ready"];
const dot = (s?: PlatformState["state"]) => (s === "live" || s === "scheduled" ? "bg-success" : s === "needs-upload" ? "bg-warning" : s === "failed" ? "bg-destructive" : "bg-muted-foreground/50");
export function PlatformDot({ kind, p }: { kind: "instagram" | "youtube"; p?: PlatformState }) {
  const name = kind === "instagram" ? "Instagram" : "YouTube";
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="relative inline-flex text-muted-foreground" aria-label={`${name}: ${word(p?.state)}`} />}>
        {kind === "instagram" ? <Instagram /> : <YouTube />}
        <span className={cn("absolute -bottom-0.5 -right-1 size-2 rounded-full ring-2 ring-card", dot(p?.state))} />
      </TooltipTrigger>
      <TooltipContent>{name}: {word(p?.state)}</TooltipContent>
    </Tooltip>
  );
}

/** Script → Voice → Build → Review → Post → Live */
export function Stepper({ ep }: { ep: Episode }) {
  const cur = stageIndex(ep);
  return (
    <ol className="grid grid-cols-6 gap-1.5" aria-label="Pipeline">
      {STAGES.map((s, i) => (
        <li key={s} className="flex flex-col gap-2" aria-current={i === cur ? "step" : undefined}>
          <span className={cn("h-1 rounded-full", i < cur ? "bg-brand" : i === cur ? "bg-brand/60" : "bg-muted")} />
          <span className={cn("flex items-center gap-1 text-xs", i <= cur ? "text-foreground" : "text-muted-foreground")}>
            {i < cur && <Check className="size-3 text-brand" />}
            {s}
          </span>
        </li>
      ))}
    </ol>
  );
}
