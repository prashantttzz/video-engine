import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { CircleCheck, CircleX, Clock, Info, Zap } from "lucide-react";
import { Page } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { api, useStudio } from "@/store";
import { useDoc } from "@/lib/docs";
import { ago } from "@/lib/studio";
import { cn } from "@/lib/utils";

type Lim = { pct: number; resetsAt: string } | null;
type Usage = {
  updatedAt: string; calibrated: boolean;
  limits: { at: string; plan: string; session: Lim; weekly: Lim; extraUsage: boolean } | null;
  days: { date: string; studio: number | null; chat: number | null; studioCalls: number; chatCalls: number }[];
  studioShare: number;
  models: Record<string, { share: number; output: number }>;
  jobs: { startedAt: string; type: string; ep: string | null; minutes: number; ok: boolean; weeklyPct: number | null; output: number; calls: number; model?: string | null }[];
  types: Record<string, { count: number; avgWeeklyPct: number | null; avgMinutes: number }>;
  episodeWeeklyPct: number | null; episodesPerWeek: number | null; episodeSessionPct: number | null;
};
const tok = (x: number) => Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(x);
const LABEL: Record<string, string> = { build: "Episode build", fix: "Change request", script: "Script", "revise-script": "Script revision", review: "Engine review", report: "Numbers refresh", trends: "Market research", task: "Chat task" };
const MODEL: Record<string, string> = { "claude-opus-5-5": "Opus 5.5", "claude-sonnet-5-5": "Sonnet 5.5", "claude-haiku-5-5": "Haiku 5.5" };
const epTxt = (ep: string | null) => (ep && /^e\d/.test(ep) ? ` · Ep ${Number(ep.slice(1, 3))}` : "");
const pct = (x: number | null | undefined) => (x == null ? "—" : `${x < 1 ? x.toFixed(1) : Math.round(x)}%`);
function until(iso: string) {
  const m = Math.max(0, Math.round((Date.parse(iso) - Date.now()) / 60000));
  if (m < 60) return `${m} min`;
  if (m < 48 * 60) return `${Math.floor(m / 60)} h ${m % 60} min`;
  return `${Math.round(m / 1440)} days`;
}
const at = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
const tone = (p: number) => (p >= 90 ? "bg-destructive" : p >= 70 ? "bg-warning" : "bg-brand");

function Gauge({ title, hint, l }: { title: string; hint: string; l: Lim }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-3xl tabular-nums">{l ? `${l.pct}%` : "—"} <span className="text-base font-normal text-muted-foreground">used</span></CardTitle>
        {l && l.pct >= 70 && <CardAction><Badge variant="outline" className={l.pct >= 90 ? "text-destructive" : "text-warning"}>{l.pct >= 90 ? "Almost full" : "Getting full"}</Badge></CardAction>}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full transition-[width]", tone(l?.pct ?? 0))} style={{ width: `${Math.min(100, l?.pct ?? 0)}%` }} /></div>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </CardContent>
      {l && <CardFooter className="mt-auto gap-2 text-sm"><Clock className="size-4 text-muted-foreground" />Resets in {until(l.resetsAt)} · {at(l.resetsAt)}</CardFooter>}
    </Card>
  );
}

type Cloud = { r2: { writes: number; reads: number; writesCap: number; readsCap: number }; store: { keys: number; bytes: number; dbBytes: number } };
function Meter({ label, used, cap, note }: { label: string; used: number; cap: number; note?: string }) {
  const pct = Math.min(100, Math.round((used / cap) * 100));
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-sm"><span>{label}</span><span className="text-muted-foreground tabular-nums">{used.toLocaleString("en")} / {cap.toLocaleString("en")}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className={pct >= 80 ? "h-full rounded-full bg-warning" : "h-full rounded-full bg-brand"} style={{ width: `${Math.max(1, pct)}%` }} /></div>
      {note && <span className="text-xs text-muted-foreground">{note}</span>}
    </div>
  );
}
function CloudflareCard() {
  const [c, setC] = useState<Cloud | null>(null);
  useEffect(() => { api<Cloud>("/web/cloud").then(setC).catch(() => undefined); }, []);
  return (
    <Card>
      <CardHeader><CardDescription>Cloudflare, free plan</CardDescription><CardTitle>Storage and videos</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!c ? <Skeleton className="h-24 rounded-lg" /> : (
          <>
            <Meter label="Video uploads this month" used={c.r2.writes} cap={c.r2.writesCap} note="Our safety cap is 5% of the free allowance, so nothing can be billed." />
            <Meter label="Video downloads this month" used={c.r2.reads} cap={c.r2.readsCap} />
            <div className="flex justify-between text-sm"><span>App data</span><span className="text-muted-foreground tabular-nums">{c.store.keys.toLocaleString("en")} items · {(c.store.dbBytes / 1e6).toFixed(1)} MB of 5 GB</span></div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

const chartConfig = { studio: { label: "Studio jobs", color: "var(--chart-1)" }, chat: { label: "Chat with Claude", color: "var(--chart-4)" } } satisfies ChartConfig;

export default function UsagePage() {
  const { active, series } = useStudio();
  const { data: u, loading } = useDoc<Usage>(active?.id ?? series[0]?.id, "usage", true);
  if (loading) return <Page title="Claude usage" back="/more"><Skeleton className="h-72 rounded-xl" /></Page>;
  if (!u) return <Page title="Claude usage" back="/more"><Card><CardHeader><CardTitle>No usage yet</CardTitle><CardDescription>It appears within 10 minutes of the laptop being on.</CardDescription></CardHeader></Card></Page>;
  const L = u.limits;
  const chart = u.days.map((d) => ({ day: new Date(d.date).toLocaleDateString(undefined, { day: "numeric", month: "short" }), studio: d.studio ?? 0, chat: d.chat ?? 0 }));
  const types = Object.entries(u.types).sort((a, b) => (b[1].avgWeeklyPct ?? 0) - (a[1].avgWeeklyPct ?? 0));
  const daily = u.episodeWeeklyPct != null ? Math.round(u.episodeWeeklyPct * 7 + (u.types.fix?.avgWeeklyPct ?? 0) * 3 + (u.types.review?.avgWeeklyPct ?? 0) * 2) : null;

  return (
    <Page title="Claude usage" back="/more" actions={L && <Badge variant="secondary" className="gap-1.5"><Zap className="size-3.5" />{L.plan}</Badge>}>
      <div className="grid gap-4 @3xl/main:grid-cols-2 @3xl/main:gap-6">
        <Gauge title="Current session (5 hours)" hint="Everything Claude does counts here: studio jobs and our chats. A build needs about a third of a session." l={L?.session ?? null} />
        <Gauge title="This week" hint={`The studio used ${u.studioShare}% of the last 7 days' Claude work; the rest was chat.`} l={L?.weekly ?? null} />
      </div>

      <Card>
        <CardHeader>
          <CardDescription>On your plan</CardDescription>
          <CardTitle>How much an episode takes</CardTitle>
          {!u.calibrated && <CardAction><Badge variant="outline">Estimating…</Badge></CardAction>}
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 @3xl/main:grid-cols-4">
          {[
            { k: "One episode", v: pct(u.episodeWeeklyPct), s: "of your week (script + build)" },
            { k: "Of a session", v: pct(u.episodeSessionPct), s: "while it builds" },
            { k: "Daily posting", v: daily != null ? `~${daily}%` : "—", s: "of your week, incl. fixes and reviews" },
            { k: "Episodes a week", v: u.episodesPerWeek != null ? `~${u.episodesPerWeek}` : "—", s: "if the studio had the plan to itself" },
          ].map((x) => (
            <div key={x.k} className="flex flex-col gap-1 rounded-lg bg-muted/40 p-3">
              <span className="text-xs text-muted-foreground">{x.k}</span>
              <span className="text-2xl font-semibold tabular-nums">{x.v}</span>
              <span className="text-xs text-muted-foreground">{x.s}</span>
            </div>
          ))}
        </CardContent>
        <CardFooter className="text-sm text-muted-foreground">If a session is too full for a job, the studio waits for the reset and tells you in Chat, instead of failing halfway.</CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardDescription>Share of your weekly limit, per day</CardDescription>
          <CardTitle>Where your limit goes</CardTitle>
          <CardAction><span className="text-xs text-muted-foreground">Updated {ago(u.updatedAt)}</span></CardAction>
        </CardHeader>
        <CardContent>
          <ChartContainer config={chartConfig} className="aspect-auto h-[240px] w-full">
            <BarChart data={chart} margin={{ left: -4 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={(v) => `${v}%`} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="studio" stackId="a" fill="var(--color-studio)" radius={[0, 0, 4, 4]} isAnimationActive={false} />
              <Bar dataKey="chat" stackId="a" fill="var(--color-chat)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <div className="grid gap-4 @5xl/main:grid-cols-[1.4fr_1fr] @5xl/main:gap-6">
        <Card className="gap-0 pb-0">
          <CardHeader className="pb-4"><CardDescription>By kind of work</CardDescription><CardTitle>What each job takes</CardTitle></CardHeader>
          <ul className="divide-y border-t">
            {types.map(([t, v]) => (
              <li key={t} className="flex items-center gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 flex-1"><span className="block">{LABEL[t] ?? t}</span><span className="block text-xs text-muted-foreground">{v.count} run{v.count === 1 ? "" : "s"} · {v.avgMinutes} min each</span></span>
                <span className="w-24 text-right tabular-nums">{pct(v.avgWeeklyPct)}<span className="block text-xs text-muted-foreground">of a week</span></span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader><CardDescription>Models</CardDescription><CardTitle>Who does the work</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-4">
            {Object.entries(u.models).sort((a, b) => b[1].share - a[1].share).map(([m, v]) => (
              <div key={m} className="flex flex-col gap-1.5 text-sm">
                <div className="flex justify-between"><span>{MODEL[m] ?? m}</span><span className="text-muted-foreground tabular-nums">{v.share}% · {tok(v.output)} tokens written</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(1, v.share)}%` }} /></div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="gap-0 pb-0">
        <CardHeader className="pb-4"><CardDescription>Most recent first</CardDescription><CardTitle>Studio jobs</CardTitle></CardHeader>
        <ul className="divide-y border-t">
          {u.jobs.map((j) => (
            <li key={j.startedAt} className="flex items-center gap-3 px-4 py-3 text-sm">
              {j.ok ? <CircleCheck className="size-4 shrink-0 text-success" /> : <CircleX className="size-4 shrink-0 text-destructive" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate">{LABEL[j.type] ?? j.type}{epTxt(j.ep)}</span>
                <span className="block text-xs text-muted-foreground tabular-nums">{j.model ? (j.model.startsWith("ag:") ? `Antigravity ${j.model.slice(3).replace("claude-", "").replace("-thinking", "")} · ` : `${MODEL[`claude-${j.model}-5-5`] ?? j.model} · `) : ""}{j.minutes} min · {tok(j.output)} tokens written · {ago(j.startedAt)}</span>
              </span>
              <Badge variant="secondary" className="tabular-nums">{j.model?.startsWith("ag:") ? "0% of Claude" : `${pct(j.weeklyPct)} of week`}</Badge>
            </li>
          ))}
        </ul>
      </Card>

      <CloudflareCard />

      <Card size="sm">
        <CardContent className="flex gap-2.5 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" />
          <span>The session and weekly numbers are the same ones Claude Code's /usage shows for your account, read every 10 minutes. Per-job shares are estimates: the studio compares the work it measured this week with your plan's weekly %.</span>
        </CardContent>
      </Card>
    </Page>
  );
}
