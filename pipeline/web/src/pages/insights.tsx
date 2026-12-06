import { useState } from "react";
import { Check, ChevronRight, Copy, FlaskConical, Loader2, RefreshCw, Sparkles, TriangleAlert } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Page } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Section } from "@/components/section";
import { Instagram, YouTube } from "@/components/brand";
import { DirectionView, type Experiment, type Review } from "@/components/direction";
import { useStudio } from "@/store";
import { run, useDoc } from "@/lib/docs";
import { add, deltaText, useChannels, type GrowthEp } from "@/lib/channels";

type Plat = "both" | "ig" | "yt";
type InsEp = { ep: string; views: number | null; completionPct: number | null; sharesPer1k: number | null; savesPer1k: number | null };
type Insights = {
  data: { account: { followers: number | null; thisWeek?: Record<string, number> }; episodes: InsEp[]; dataNotes: string[] };
  summary: { headline?: string; working?: string[]; notWorking?: string[]; changes?: string[]; nextTest?: string; replyTo?: { ep: string; comment: string; reply: string }[] } | null;
};
type Row = { ep: string; label: string; ig: number | null; yt: number | null; igW: number | null; ytW: number | null; g?: GrowthEp };
const n = (x?: number | null) => (x == null ? "—" : Math.round(x).toLocaleString("en"));
const epNum = (id: string) => Number(id.match(/\d+/)?.[0] ?? 0);
const mean = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };

function RefreshButton() {
  const [s, setS] = useState<"idle" | "busy" | "queued">("idle");
  return (
    <Button variant="outline" size="sm" disabled={s !== "idle"} onClick={async () => { setS("busy"); await run("report").catch(() => undefined); setS("queued"); }}>
      {s === "busy" ? <Loader2 className="animate-spin" /> : s === "queued" ? <Check /> : <RefreshCw />}{s === "queued" ? "Queued" : "Refresh"}
    </Button>
  );
}

/* ---------- 1. what to change in the next episode ---------- */
function ChangeNext({ review, fallback }: { review: Review | null; fallback?: string[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const items = review?.direction?.slice(0, 3).map((d) => ({ title: d.title, do: d.do })) ?? (fallback ?? []).slice(0, 3).map((t) => ({ title: t, do: "" }));
  return (
    <Card className="border-brand/30 bg-gradient-to-b from-brand/[0.07] to-card">
      <CardHeader><CardDescription className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-brand"><Sparkles className="size-3.5" />Change in the next episode</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-2">
        {items.length === 0 && <p className="text-sm text-muted-foreground">Set at the next engine review (Mondays and Thursdays).</p>}
        {items.map((it, i) => (
          <button key={i} type="button" onClick={() => it.do && setOpen(open === i ? null : i)} aria-expanded={open === i} className="flex gap-3 rounded-xl border bg-card/60 p-3 text-left">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand/15 text-xs font-semibold text-brand">{i + 1}</span>
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="text-sm font-medium leading-snug">{it.title}</span>
              {open === i && it.do && <span className="text-sm leading-relaxed text-muted-foreground">{it.do}</span>}
            </span>
            {it.do && <ChevronRight className={`mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform ${open === i ? "rotate-90" : ""}`} />}
          </button>
        ))}
      </CardContent>
    </Card>
  );
}

/* ---------- 2. the numbers ---------- */
const viewsCfg = { ig: { label: "Instagram", color: "var(--chart-1)" }, yt: { label: "YouTube", color: "var(--chart-2)" } } satisfies ChartConfig;
function Retention({ rows }: { rows: Row[] }) {
  const withCurve = rows.filter((r) => r.g?.ytRetention?.length);
  const [pick, setPick] = useState<string | null>(null);
  const cur = withCurve.find((r) => r.ep === pick) ?? withCurve[withCurve.length - 1];
  return (
    <Card>
      <CardHeader><CardDescription>YouTube retention</CardDescription><CardTitle>Where viewers leave</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!cur ? (
          <p className="text-sm text-muted-foreground">Curves appear about 2–3 days after a video is public (YouTube reports with a delay).</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">{withCurve.map((r) => <Button key={r.ep} size="sm" variant={r.ep === cur.ep ? "secondary" : "outline"} onClick={() => setPick(r.ep)}>{r.label}</Button>)}</div>
            <ChartContainer config={{ w: { label: "Still watching", color: "var(--chart-2)" } } satisfies ChartConfig} className="aspect-auto h-[190px] w-full">
              <AreaChart data={cur.g!.ytRetention!.map(([x, w]) => ({ x, w: Math.round(w * 100) }))} margin={{ left: 0, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="x" tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                <YAxis width={36} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} domain={[0, 100]} />
                <ChartTooltip content={<ChartTooltipContent hideIndicator labelFormatter={(v) => `${v}% into the video`} />} />
                <Area dataKey="w" type="monotone" stroke="var(--color-w)" fill="var(--color-w)" fillOpacity={0.2} isAnimationActive={false} />
              </AreaChart>
            </ChartContainer>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, delta }: { label: string; value: string; delta?: string | null }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
      {delta && <span className={delta.startsWith("-") ? "text-xs text-destructive" : "text-xs text-success"}>{delta}</span>}
    </div>
  );
}

function Numbers({ rows, ins, plat }: { rows: Row[]; ins?: Insights["data"]; plat: Plat }) {
  const ch = useChannels();
  const views = plat === "ig" ? ch?.ig?.views : plat === "yt" ? ch?.yt?.views : add(ch?.ig?.views, ch?.yt?.views);
  const vDelta = plat === "ig" ? deltaText(ch?.ig?.views24h) : plat === "yt" ? deltaText(ch?.yt?.views24h) : deltaText(ch?.ig?.views24h, ch?.yt?.views24h);
  const aud = plat === "ig" ? ch?.ig?.followers ?? ins?.account.followers : plat === "yt" ? ch?.yt?.subs : add(ch?.ig?.followers ?? ins?.account.followers, ch?.yt?.subs);
  const aDelta = plat === "ig" ? deltaText(ch?.ig?.followers24h) : plat === "yt" ? deltaText(ch?.yt?.subs24h) : deltaText(ch?.ig?.followers24h, ch?.yt?.subs24h);
  const val = (r: Row) => (plat === "ig" ? r.ig : plat === "yt" ? r.yt : add(r.ig, r.yt));
  const wat = (r: Row) => (plat === "ig" ? r.igW : plat === "yt" ? r.ytW : mean([r.igW, r.ytW]));
  const avgW = mean(rows.map(wat));
  const ranked = [...rows].sort((a, b) => (val(b) ?? 0) - (val(a) ?? 0));
  const top = Math.max(1, ...ranked.map((r) => val(r) ?? 0));
  return (
    <>
      <Card>
        <CardContent className="flex gap-4">
          <Stat label="Views" value={n(views)} delta={vDelta} />
          <Stat label={plat === "yt" ? "Subscribers" : plat === "ig" ? "Followers" : "Followers"} value={n(aud)} delta={aDelta} />
          <Stat label="Watched" value={avgW != null ? `${avgW}%` : "—"} />
        </CardContent>
      </Card>
      <Card className="gap-0 pb-0">
        <CardHeader className="pb-3"><CardDescription>Episodes, best first</CardDescription></CardHeader>
        <ul className="divide-y border-t">
          {ranked.length === 0 && <li className="px-4 py-6 text-sm text-muted-foreground">Numbers appear after the first episode is live.</li>}
          {ranked.map((r) => (
            <li key={r.ep} className="flex flex-col gap-2 px-4 py-3 text-sm">
              <div className="flex items-baseline gap-3">
                <span className="flex-1 font-medium">{r.label}</span>
                <span className="font-medium tabular-nums">{n(val(r))} views</span>
                <span className="w-20 text-right text-xs text-muted-foreground tabular-nums">{wat(r) != null ? `${wat(r)}% watched` : ""}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(2, ((val(r) ?? 0) / top) * 100)}%` }} /></div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

/* ---------- 3. the analyst's longer read, folded ---------- */
function MoreDetail({ rows, S, review, experiments, at }: { rows: Row[]; S?: Insights["summary"]; review: Review | null; experiments: Experiment[]; at?: string }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const tog = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const chart = [...rows].sort((a, b) => epNum(a.ep) - epNum(b.ep)).map((r) => ({ ep: r.label, ig: r.ig ?? 0, yt: r.yt ?? 0 }));
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader><CardDescription>Views per episode</CardDescription></CardHeader>
        <CardContent>
          <ChartContainer config={viewsCfg} className="aspect-auto h-[200px] w-full">
            <BarChart data={chart} margin={{ top: 8, left: 0, right: 4 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="ep" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis width={40} tickLine={false} axisLine={false} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="ig" stackId="v" fill="var(--color-ig)" maxBarSize={48} isAnimationActive={false} />
              <Bar dataKey="yt" stackId="v" fill="var(--color-yt)" radius={[6, 6, 0, 0]} maxBarSize={48} isAnimationActive={false} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>
      <Retention rows={rows} />
      {S && <Section title="The analyst's read" open={!!open.read} onToggle={() => tog("read")}><Analysis S={S} /></Section>}
      <Section title="Craft areas and experiments" open={!!open.craft} onToggle={() => tog("craft")}><DirectionView review={review} experiments={experiments} /></Section>
      {at && <p className="text-xs text-muted-foreground">Live numbers from {new Date(at).toLocaleString(undefined, { hour: "numeric", minute: "2-digit" })}, updated every 30 minutes while the laptop is on.</p>}
    </div>
  );
}

function Analysis({ S }: { S: NonNullable<Insights["summary"]> }) {
  const [copied, setCopied] = useState<number | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <Card className="border-success/20"><CardHeader><CardDescription className="text-success">Working</CardDescription></CardHeader>
        <CardContent><ul className="flex flex-col gap-3 text-sm leading-relaxed">{(S.working ?? ["Not enough data yet."]).map((t, i) => <li key={i} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-success" />{t}</li>)}</ul></CardContent></Card>
      <Card className="border-warning/20"><CardHeader><CardDescription className="text-warning">Not working</CardDescription></CardHeader>
        <CardContent><ul className="flex flex-col gap-3 text-sm leading-relaxed">{(S.notWorking ?? ["Not enough data yet."]).map((t, i) => <li key={i} className="flex gap-2.5"><TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />{t}</li>)}</ul></CardContent></Card>
      {S.nextTest && <Card size="sm"><CardContent className="flex gap-2.5 text-sm"><FlaskConical className="mt-0.5 size-4 shrink-0 text-brand" /><span><span className="font-medium">Next test: </span>{S.nextTest}</span></CardContent></Card>}
      {(S.replyTo ?? []).length > 0 && (
        <Card><CardHeader><CardDescription>Comments worth replying to</CardDescription></CardHeader>
          <CardContent className="flex flex-col gap-3">
            {S.replyTo!.map((r, i) => (
              <div key={i} className="flex flex-col gap-2 rounded-lg border p-3 text-sm">
                <span className="text-muted-foreground">Ep {epNum(r.ep)} · “{r.comment}”</span><span>{r.reply}</span>
                <Button variant="ghost" size="sm" className="self-start" onClick={async () => { await navigator.clipboard.writeText(r.reply); setCopied(i); setTimeout(() => setCopied(null), 1500); }}>{copied === i ? <Check /> : <Copy />}{copied === i ? "Copied" : "Copy reply"}</Button>
              </div>
            ))}
          </CardContent></Card>
      )}
    </div>
  );
}

export default function InsightsPage() {
  const { active, series, episodes } = useStudio();
  const sid = active?.id ?? series[0]?.id;
  const ins = useDoc<Insights>(sid, "insights", true);
  const rev = useDoc<Review>(sid, "review", true);
  const exp = useDoc<{ experiments: Experiment[] }>(sid, "experiments", true);
  const ch = useChannels();
  const [plat, setPlat] = useState<Plat>("both");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const tog = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }));

  // one row per live episode, joining Instagram's per-episode numbers with YouTube's
  const ids = new Set([...(ch?.episodes ?? []).map((e) => e.ep), ...(ins.data?.data.episodes ?? []).map((e) => e.ep)]);
  const rows: Row[] = [...ids].map((id) => {
    const g = ch?.episodes.find((e) => e.ep === id);
    const i = ins.data?.data.episodes.find((e) => e.ep === id);
    const num = episodes.find((e) => e.id === id)?.number ?? epNum(id);
    return { ep: id, label: `Ep ${num}`, ig: g?.igViews ?? i?.views ?? null, yt: g?.ytViews ?? null, igW: i?.completionPct || null, ytW: g?.ytWatchedPct || null, g };
  });
  const S = ins.data?.summary;
  const loading = ins.loading || rev.loading;

  return (
    <Page title="Insights" actions={<RefreshButton />}>
      {loading ? <><Skeleton className="h-56 rounded-xl" /><Skeleton className="h-40 rounded-xl" /></> : (
        <>
          <ChangeNext review={rev.data} fallback={S?.changes} />
          <ToggleGroup value={[plat]} onValueChange={(v) => v[0] && setPlat(v[0] as Plat)} variant="outline" className="w-full" aria-label="Platform">
            <ToggleGroupItem value="both" className="h-11 flex-1">Both</ToggleGroupItem>
            <ToggleGroupItem value="ig" className="h-11 flex-1 gap-1.5"><Instagram />Instagram</ToggleGroupItem>
            <ToggleGroupItem value="yt" className="h-11 flex-1 gap-1.5"><YouTube />YouTube</ToggleGroupItem>
          </ToggleGroup>
          <Numbers rows={rows} ins={ins.data?.data} plat={plat} />
          <Section title="More detail" hint="Charts, retention, analysis" open={!!open.more} onToggle={() => tog("more")}>
            <MoreDetail rows={rows} S={S} review={rev.data} experiments={exp.data?.experiments ?? []} at={ch?.at} />
          </Section>
        </>
      )}
    </Page>
  );
}
