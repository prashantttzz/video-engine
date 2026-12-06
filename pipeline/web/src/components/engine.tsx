import { useState } from "react";
import { CircleCheck, CircleX, Loader2, PenLine } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useStudio } from "@/store";
import { ago } from "@/lib/studio";
import { run, useDoc } from "@/lib/docs";

type Job = { type: string; ep: string | null; startedAt: string; endedAt: string; ok: boolean; minutes: number };
const LABEL: Record<string, string> = { build: "Built", script: "Wrote script", "revise-script": "Revised script", fix: "Applied your change", report: "Refreshed numbers", trends: "Market research", review: "Engine review", "next-script": "Wrote script" };
const NOW: Record<string, string> = { build: "Building", script: "Writing script", "revise-script": "Revising script", fix: "Applying your change", report: "Refreshing numbers", trends: "Researching the market", review: "Engine review" };
const epTxt = (ep: string | null) => (ep && /^e\d/.test(ep) ? ` · Ep ${Number(ep.slice(1, 3))}` : "");

/** The engine, live: what the laptop is doing now, what ran recently (and whether it worked), and what runs next. */
export function EngineCard({ compact = false }: { compact?: boolean }) {
  const { state, active, series } = useStudio();
  const jobs = useDoc<Job[]>(active?.id ?? series[0]?.id, "jobs", true).data ?? [];
  const a = state?.agent;
  const now = a?.job;
  const next = [
    { what: "Engine review", when: "Mon & Thu, 10:00" },
    { what: "Publishing check", when: "Every 5 minutes, in the cloud" },
  ];
  return (
    <Card>
      <CardHeader>
        <CardDescription>Engine</CardDescription>
        <CardTitle>{now ? `${NOW[now.type] ?? now.type}${epTxt(now.ep ?? null)}` : "Idle"}</CardTitle>
        {now && <CardAction><Badge variant="outline" className="gap-1.5"><span className="size-1.5 animate-pulse rounded-full bg-success" />Working</Badge></CardAction>}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ul className="flex flex-col gap-2.5 text-sm">
          {jobs.length === 0 && <li className="text-muted-foreground">No jobs recorded yet.</li>}
          {jobs.slice(0, compact ? 4 : 8).map((j, i) => (
            <li key={i} className="flex items-center gap-2.5">
              {j.ok ? <CircleCheck className="size-4 shrink-0 text-success" /> : <CircleX className="size-4 shrink-0 text-destructive" />}
              <span className="flex-1 truncate">{LABEL[j.type] ?? j.type}{epTxt(j.ep)}</span>
              <span className="text-xs text-muted-foreground tabular-nums">{j.minutes} min · {ago(j.endedAt)}</span>
            </li>
          ))}
        </ul>
        {!compact && (
          <div className="flex flex-col gap-2 border-t pt-4 text-sm">
            {next.map((x) => <div key={x.what} className="flex justify-between gap-3"><span>{x.what}</span><span className="text-muted-foreground">{x.when}</span></div>)}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Shown when nothing is in production: start the next episode. */
export function NextScriptCard() {
  const [s, setS] = useState<"idle" | "busy" | "queued">("idle");
  return (
    <Card>
      <CardHeader><CardDescription>Nothing in production</CardDescription><CardTitle>Start the next episode</CardTitle></CardHeader>
      <CardContent className="text-sm text-muted-foreground">The writer reads the story bible, every earlier script and your lessons, then sends the script here for approval.</CardContent>
      <CardFooter><Button disabled={s !== "idle"} onClick={async () => { setS("busy"); await run("next-script").catch(() => undefined); setS("queued"); }}>{s === "busy" ? <Loader2 className="animate-spin" /> : <PenLine />}{s === "queued" ? "Queued for the laptop" : "Write next script"}</Button></CardFooter>
    </Card>
  );
}
