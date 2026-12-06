import { useState } from "react";
import { AudioLines, Clapperboard, Compass, Eye, FileText, FlaskConical, Gauge, Megaphone, Mic, Sparkles, TriangleAlert, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export type Area = { winners?: string; us?: string; next?: string; evidence?: string[] };
export type Review = {
  date: string; headline?: string; dropped?: number;
  direction?: { title: string; why: string; do: string }[];
  areas?: Partial<Record<AreaKey, Area>>;
  wins?: string[]; risks?: string[];
};
export type Experiment = { id: string; area: string; change: string; since: string; metric: string; baseline?: string; status: "planned" | "testing" | "adopted" | "dropped"; result: string | null };
type AreaKey = "hook" | "script" | "narration" | "audio" | "visuals" | "packaging" | "pacing";

export const AREAS: { key: AreaKey; label: string; Icon: typeof Eye }[] = [
  { key: "hook", label: "Hook", Icon: Megaphone },
  { key: "script", label: "Script", Icon: FileText },
  { key: "narration", label: "Narration", Icon: Mic },
  { key: "audio", label: "Audio", Icon: AudioLines },
  { key: "visuals", label: "Visuals", Icon: Clapperboard },
  { key: "packaging", label: "Packaging", Icon: Eye },
  { key: "pacing", label: "Pacing", Icon: Gauge },
];
const STATUS: Record<Experiment["status"], { label: string; cls: string }> = {
  planned: { label: "Planned", cls: "text-muted-foreground" },
  testing: { label: "Testing", cls: "text-brand" },
  adopted: { label: "Adopted", cls: "text-success" },
  dropped: { label: "Dropped", cls: "text-destructive" },
};
const epLabel = (id: string) => (/^e\d+/.test(id) ? `Ep ${Number(id.slice(1, 3))}` : id);

/** This week's direction: the 3 priorities the writer and builder follow. Used on Overview (compact) and Insights. */
export function DirectionCard({ review, compact = false }: { review: Review | null; compact?: boolean }) {
  if (!review?.direction?.length)
    return (
      <Card>
        <CardHeader><CardDescription className="flex items-center gap-1.5"><Compass className="size-3.5" />Direction</CardDescription><CardTitle>Set at the next engine review</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">Twice a week (Monday and Thursday) the engine compares our episodes with what is working in the genre and sets the next priorities.</CardContent>
      </Card>
    );
  return (
    <Card className="bg-gradient-to-br from-brand/10 to-card">
      <CardHeader>
        <CardDescription className="flex items-center gap-1.5"><Compass className="size-3.5 text-brand" />Direction · {new Date(review.date).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</CardDescription>
        <CardTitle className="text-lg leading-snug">{review.headline}</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col gap-4">
          {review.direction.slice(0, 3).map((d, i) => (
            <li key={i} className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand/15 text-xs font-semibold text-brand tabular-nums">{i + 1}</span>
              <span className="flex flex-col gap-1">
                <span className="text-sm font-medium leading-snug">{d.title}</span>
                {!compact && <span className="text-sm text-muted-foreground">{d.why}</span>}
                <span className="text-sm"><span className="text-brand">Do: </span>{d.do}</span>
              </span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

function AreaPanel({ a }: { a?: Area }) {
  if (!a?.winners && !a?.us) return <p className="text-sm text-muted-foreground">No read on this yet. It fills in at the next engine review.</p>;
  const row = (label: string, text?: string, tone?: string) => text && (
    <div className="grid gap-1 @md/main:grid-cols-[120px_1fr] @md/main:gap-4">
      <span className={cn("text-xs font-medium uppercase tracking-wide text-muted-foreground", tone)}>{label}</span>
      <span className="text-sm leading-relaxed">{text}</span>
    </div>
  );
  return (
    <div className="flex flex-col gap-4">
      {row("What works", a.winners)}
      {row("What we do", a.us)}
      {row("Next", a.next, "text-brand")}
      {a.evidence?.length ? (
        <div className="flex flex-wrap gap-2 pt-1">{a.evidence.map((e, i) => <Badge key={i} variant="secondary" className="h-auto max-w-full whitespace-normal py-1 text-left font-normal leading-snug">{e}</Badge>)}</div>
      ) : null}
    </div>
  );
}

/** The full engine view: per craft area, what works in the genre vs what we do, and the experiments that close the gap. */
export function DirectionView({ review, experiments }: { review: Review | null; experiments: Experiment[] }) {
  const [area, setArea] = useState<AreaKey>("hook");
  const active = experiments.filter((e) => e.status !== "dropped");
  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <DirectionCard review={review} />
      <Card>
        <CardHeader>
          <CardDescription className="flex items-center gap-1.5"><Sparkles className="size-3.5" />What cracks it, area by area</CardDescription>
          <CardTitle>Craft</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="-mx-1 overflow-x-auto px-1 pb-1">
            <Tabs value={area} onValueChange={(v) => setArea(v as AreaKey)}>
              <TabsList>
                {AREAS.map(({ key, label, Icon }) => <TabsTrigger key={key} value={key} className="gap-1.5 px-2.5"><Icon className="size-3.5" />{label}</TabsTrigger>)}
              </TabsList>
            </Tabs>
          </div>
          <AreaPanel a={review?.areas?.[area]} />
        </CardContent>
        {review?.dropped ? <CardFooter className="text-xs text-muted-foreground">Based on on-genre videos only ({review.dropped} off-genre ignored), their viewers' comments, and our own episodes.</CardFooter> : null}
      </Card>

      <Card className="gap-0 pb-0">
        <CardHeader className="pb-4">
          <CardDescription className="flex items-center gap-1.5"><FlaskConical className="size-3.5" />What we are testing</CardDescription>
          <CardTitle>Experiments</CardTitle>
          <CardAction><span className="text-sm text-muted-foreground tabular-nums">{active.length} active</span></CardAction>
        </CardHeader>
        <ul className="divide-y border-t">
          {experiments.map((x) => (
            <li key={x.id} className="flex flex-col gap-1.5 px-4 py-3.5">
              <div className="flex items-start gap-3">
                <span className="flex-1 text-sm font-medium leading-snug">{x.change}</span>
                <Badge variant="outline" className={cn("shrink-0", STATUS[x.status].cls)}>{STATUS[x.status].label}</Badge>
              </div>
              <span className="text-xs text-muted-foreground">{AREAS.find((a) => a.key === x.area)?.label ?? x.area} · since {epLabel(x.since)} · measured by {x.metric}</span>
              {x.result && <span className="text-sm">{x.result}</span>}
            </li>
          ))}
        </ul>
      </Card>

      {(review?.wins?.length || review?.risks?.length) ? (
        <div className="grid gap-4 @5xl/main:grid-cols-2 @5xl/main:gap-6">
          <Card><CardHeader><CardDescription className="text-success">Going right</CardDescription></CardHeader>
            <CardContent><ul className="flex flex-col gap-3 text-sm">{(review.wins ?? []).map((w, i) => <li key={i} className="flex gap-2.5"><Trophy className="mt-0.5 size-4 shrink-0 text-success" />{w}</li>)}</ul></CardContent></Card>
          <Card><CardHeader><CardDescription className="text-warning">Watch out</CardDescription></CardHeader>
            <CardContent><ul className="flex flex-col gap-3 text-sm">{(review.risks ?? []).map((w, i) => <li key={i} className="flex gap-2.5"><TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />{w}</li>)}</ul></CardContent></Card>
        </div>
      ) : null}
    </div>
  );
}
