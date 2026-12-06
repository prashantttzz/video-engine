import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, ChevronRight, CircleAlert, CircleCheck, Loader2, MessageSquare, PenLine } from "lucide-react";
import { Page } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { PlatformDot, StageBadge, Thumb } from "@/components/brand";
import { api, useStudio } from "@/store";
import { postJson, run, useDoc } from "@/lib/docs";
import { DEMO, ago, fmtDay, fmtTime, until } from "@/lib/studio";
import { demoPackage } from "@/demo";
import { EnableAlertsPrompt } from "@/components/notifications";
import { add, deltaText, useChannels } from "@/lib/channels";
import type { Episode, Need } from "@/types";

type Job = { type: string; ep: string | null; endedAt: string; ok: boolean; minutes: number };
type Insights = { data?: { account?: { followers?: number; followersChange?: number | null; thisWeek?: { views?: number } } } };
const DID: Record<string, [string, string]> = { build: ["Built", "Build failed"], script: ["Wrote script", "Script failed"], "revise-script": ["Revised script", "Script revision failed"], fix: ["Applied your change", "Change failed"], report: ["Refreshed numbers", "Numbers refresh failed"], trends: ["Market research", "Research failed"], review: ["Engine review", "Review failed"], "next-script": ["Wrote script", "Script failed"], task: ["Answered your request", "Request failed"] };
const epTxt = (ep: string | null) => (ep && /^e\d/.test(ep) ? ` · Ep ${Number(ep.slice(1, 3))}` : "");
const clean = (t: string) => t.replace(/\s*\|\s*The Last Formula.*$/i, "");

/* ---------- the one thing to do next ---------- */
function Hero({ ep, label, children }: { ep?: Episode; label: string; children: React.ReactNode }) {
  return (
    <Card className="border-brand/30 bg-gradient-to-b from-brand/[0.07] to-card">
      <CardHeader>
        <CardDescription className="text-xs font-medium uppercase tracking-wider text-brand">{label}</CardDescription>
        {ep && <CardTitle className="text-xl leading-snug">Ep {ep.number} · {clean(ep.title)}</CardTitle>}
      </CardHeader>
      {children}
    </Card>
  );
}

function ApproveHero({ ep, onDone }: { ep: Episode; onDone: () => void }) {
  const [best, setBest] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  useEffect(() => {
    (DEMO ? Promise.resolve(demoPackage(ep.id)) : api<{ bestSlot?: string }>(`/web/episode/${ep.id}`)).then((d) => setBest(d.bestSlot)).catch(() => undefined);
  }, [ep.id]);
  const go = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await postJson<{ error?: string }>(`/web/episode/${ep.id}/schedule`, { when: "best" });
      if (r.error) setMsg({ t: r.error, ok: false });
      else { setMsg({ t: "Scheduled. It posts itself at the best time.", ok: true }); onDone(); }
    } catch { setMsg({ t: "Couldn't schedule. Open the episode to try again.", ok: false }); }
    finally { setBusy(false); }
  };
  return (
    <Hero ep={ep} label="Next for you · review">
      <CardContent className="text-sm text-muted-foreground">Built and ready. Watch it once, then approve. It goes to Instagram and YouTube at the best time{best ? `: ${fmtDay(best)}, ${fmtTime(best)}` : ""}.</CardContent>
      <CardFooter className="flex-col items-stretch gap-3">
        <Button size="lg" className="h-12 text-base" onClick={go} disabled={busy || msg?.ok}>
          {busy ? <Loader2 className="animate-spin" /> : <Check />}{msg?.ok ? "Scheduled" : best ? `Approve · post ${fmtDay(best)} ${fmtTime(best)}` : "Approve + schedule"}
        </Button>
        <Button nativeButton={false} variant="outline" className="h-11" render={<Link to={`/e/${ep.id}`} />}>Watch it first<ArrowRight /></Button>
        {msg && <p className={msg.ok ? "text-sm text-success" : "text-sm text-destructive"}>{msg.t}</p>}
      </CardFooter>
    </Hero>
  );
}

function NextScriptHero() {
  const [s, setS] = useState<"idle" | "busy" | "queued">("idle");
  return (
    <Hero label="Nothing in production">
      <CardHeader className="-mt-4"><CardTitle className="text-xl">Start the next episode</CardTitle></CardHeader>
      <CardContent className="text-sm text-muted-foreground">The writer reads the story bible, every earlier script and your lessons, then sends the script here for approval.</CardContent>
      <CardFooter>
        <Button size="lg" className="h-12 w-full text-base" disabled={s !== "idle"} onClick={async () => { setS("busy"); await run("next-script").catch(() => undefined); setS("queued"); }}>
          {s === "busy" ? <Loader2 className="animate-spin" /> : <PenLine />}{s === "queued" ? "Queued for the laptop" : "Write next script"}
        </Button>
      </CardFooter>
    </Hero>
  );
}

function HeroCard({ episodes, needs, onDone }: { episodes: Episode[]; needs: Need[]; onDone: () => void }) {
  const need = needs[0];
  const needEp = need && episodes.find((e) => e.id === need.ep);
  const next = episodes.filter((e) => e.stage === "post" && e.publish?.slotUtc).sort((a, b) => a.publish!.slotUtc!.localeCompare(b.publish!.slotUtc!))[0];
  const prod = episodes.find((e) => e.stage === "script" || e.stage === "voice" || e.stage === "build");

  if (needEp?.stage === "review") return <ApproveHero ep={needEp} onDone={onDone} />;
  if (needEp)
    return (
      <Hero ep={needEp} label="Next for you">
        <CardContent className="text-sm text-muted-foreground">{needEp.step}</CardContent>
        <CardFooter><Button nativeButton={false} size="lg" className="h-12 w-full text-base" render={<Link to={`/e/${needEp.id}`} />}>{need.action}<ArrowRight /></Button></CardFooter>
      </Hero>
    );
  if (prod) {
    const pct = Math.round((prod.progress ?? 0) * 100);
    return (
      <Hero ep={prod} label="In production">
        <CardContent className="flex flex-col gap-2">
          {prod.stage === "build" && <Progress value={pct} className="[&_[data-slot=progress-indicator]]:bg-brand" />}
          <div className="flex justify-between text-sm text-muted-foreground tabular-nums"><span>{prod.step}</span>{prod.stage === "build" && <span>{pct}%</span>}</div>
        </CardContent>
        <CardFooter><Button nativeButton={false} variant="outline" className="h-11 w-full" render={<Link to={`/e/${prod.id}`} />}>Open episode<ArrowRight /></Button></CardFooter>
      </Hero>
    );
  }
  if (next)
    return (
      <Hero ep={next} label="All set · up next">
        <CardContent className="flex items-center gap-3">
          <span className="flex gap-2.5"><PlatformDot kind="instagram" p={next.publish?.ig} /><PlatformDot kind="youtube" p={next.publish?.yt} /></span>
          <span className="text-sm text-muted-foreground">Goes live {fmtDay(next.publish!.slotUtc!)}, {fmtTime(next.publish!.slotUtc!)} ({until(next.publish!.slotUtc!)})</span>
        </CardContent>
        <CardFooter><Button nativeButton={false} variant="outline" className="h-11 w-full" render={<Link to={`/e/${next.id}`} />}>Open episode<ArrowRight /></Button></CardFooter>
      </Hero>
    );
  return <NextScriptHero />;
}

/* ---------- quick glance: swipe row ---------- */
function Glance({ label, value, sub, children }: { label: string; value: string; sub?: string; children?: React.ReactNode }) {
  return (
    <Card size="sm" className="min-w-[44%] shrink-0 snap-start @md/main:min-w-0 @md/main:flex-1">
      <CardHeader><CardDescription>{label}</CardDescription><CardTitle className="text-2xl font-semibold tabular-nums">{value}</CardTitle></CardHeader>
      <CardContent className="flex min-h-5 items-center gap-2 text-xs text-muted-foreground">{children}{sub}</CardContent>
    </Card>
  );
}

export default function Home() {
  const { state, episodes, seriesId, loading, error, active, series, refresh } = useStudio();
  const sid = active?.id ?? series[0]?.id;
  const jobs = useDoc<Job[]>(sid, "jobs", true).data ?? [];
  const ins = useDoc<Insights>(sid, "insights", true).data?.data?.account;
  const ch = useChannels();
  const needs = (state?.needs ?? []).filter((n) => seriesId === "all" || n.series === seriesId);
  const live = episodes.filter((e) => e.stage === "live").sort((a, b) => b.number - a.number);
  const next = episodes.filter((e) => e.stage === "post" && e.publish?.slotUtc).sort((a, b) => a.publish!.slotUtc!.localeCompare(b.publish!.slotUtc!))[0];
  const views = add(ch?.ig?.views, ch?.yt?.views) ?? live.reduce((s, e) => s + (e.metrics?.views ?? 0), 0);
  const followers = add(ch?.ig?.followers, ch?.yt?.subs) ?? ins?.followers ?? null;
  const h = new Date().getHours();
  const hello = h < 5 ? "Late night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";

  return (
    <Page title={hello}>
      {!state && loading && <><Skeleton className="h-52 rounded-xl" /><Skeleton className="h-24 rounded-xl" /></>}
      {!state && error === "offline" && <Card><CardContent className="text-muted-foreground">Can't reach the studio. Check your connection.</CardContent></Card>}
      {state && (
        <>
          <HeroCard episodes={episodes} needs={needs} onDone={refresh} />
          <EnableAlertsPrompt />

          <section aria-label="At a glance" className="-mx-4 flex snap-x scroll-pl-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] @md/main:mx-0 @md/main:px-0">
            <Glance label="Next post" value={next ? fmtTime(next.publish!.slotUtc!) : "—"} sub={next ? `${fmtDay(next.publish!.slotUtc!)} · ${until(next.publish!.slotUtc!)}` : "Nothing scheduled"}>
              {next && <span className="flex gap-2"><PlatformDot kind="instagram" p={next.publish?.ig} /><PlatformDot kind="youtube" p={next.publish?.yt} /></span>}
            </Glance>
            <Glance label="Views" value={views.toLocaleString("en")}
              sub={deltaText(ch?.ig?.views24h, ch?.yt?.views24h) ?? (ch?.yt ? `Instagram ${(ch.ig?.views ?? 0).toLocaleString("en")} · YouTube ${(ch.yt.views ?? 0).toLocaleString("en")}` : "Instagram")} />
            <Glance label="Followers" value={followers != null ? followers.toLocaleString("en") : "—"}
              sub={deltaText(ch?.ig?.followers24h, ch?.yt?.subs24h) ?? (ch ? `Instagram ${ch.ig?.followers ?? "—"} · YouTube ${ch.yt?.subs ?? "—"}` : "Instagram")} />
          </section>

          <Link to="/chat/general" className="flex h-12 items-center gap-3 rounded-full border bg-card px-4 text-sm text-muted-foreground hover:bg-muted/40">
            <MessageSquare className="size-4" />Ask Claude anything…
          </Link>

          <Card className="gap-0 pb-0">
            <CardHeader className="pb-3"><CardDescription>Latest posts</CardDescription></CardHeader>
            <ul className="divide-y border-t">
              {live.length === 0 && <li className="px-4 py-6 text-sm text-muted-foreground">Numbers appear after the first episode has been live for a day.</li>}
              {live.slice(0, 3).map((e) => (
                <li key={e.id}>
                  <Link to={`/e/${e.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40">
                    <Thumb ep={e} className="w-9" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">Ep {e.number} · {clean(e.title)}</span>
                      <span className="block text-xs text-muted-foreground tabular-nums">{e.metrics?.views != null ? `${e.metrics.views.toLocaleString("en")} views` : "No numbers yet"}{e.metrics?.completionPct != null ? ` · ${e.metrics.completionPct}% watched` : ""}</span>
                    </span>
                    <StageBadge ep={e} />
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          {jobs.length > 0 && (
            <Card className="gap-0 pb-0">
              <CardHeader className="pb-3"><CardDescription>Recent activity</CardDescription></CardHeader>
              <ul className="divide-y border-t">
                {jobs.slice(0, 5).map((j, i) => (
                  <li key={i} className="flex items-center gap-3 px-4 py-3 text-sm">
                    {j.ok ? <CircleCheck className="size-4 shrink-0 text-success" /> : <CircleAlert className="size-4 shrink-0 text-destructive" />}
                    <span className="flex-1 truncate">{(DID[j.type] ?? [j.type, `${j.type} failed`])[j.ok ? 0 : 1]}{epTxt(j.ep)}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{ago(j.endedAt)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </Page>
  );
}
