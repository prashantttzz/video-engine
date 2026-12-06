import { useEffect, useState } from "react";
import { Check, CircleCheck, CircleX, Loader2, LogOut, Plus, X } from "lucide-react";
import { Page } from "@/components/layout";
import { NotificationsCard } from "@/components/notifications";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Instagram, YouTube } from "@/components/brand";
import { EngineCard } from "@/components/engine";
import { api } from "@/store";
import { DEMO } from "@/lib/studio";
import { postJson } from "@/lib/docs";

type Route = { model: string; effort: "low" | "medium" | "high" | "xhigh" | "max"; fallback?: string };
type Settings = { models: Record<string, Route>; slots: string[]; bestSlot: string | null; postedCount: number; connections: { youtube: boolean; instagram: boolean }; usage: { ops: { a: number; b: number }; caps: { classA: number; classB: number } } };
const DEMO_SETTINGS: Settings = { models: {}, slots: ["06:30", "18:30", "22:30"], bestSlot: null, postedCount: 1, connections: { youtube: true, instagram: true }, usage: { ops: { a: 31, b: 12 }, caps: { classA: 50000, classB: 500000 } } };

// defaults mirror pipeline/local/agent.mjs DEFAULT_MODELS
const JOBS: { key: string; label: string; why: string; def: Route }[] = [
  { key: "review", label: "Engine review", why: "Judgment: what works, next direction", def: { model: "opus", effort: "high" } },
  { key: "script", label: "Writing scripts", why: "Creative, must follow the canon", def: { model: "opus", effort: "medium" } },
  { key: "revise-script", label: "Script changes", why: "Same care as writing", def: { model: "opus", effort: "medium" } },
  { key: "build", label: "Building episodes", why: "Scene code, render, checks: the biggest job", def: { model: "ag:gemini-3.8-flash", effort: "high", fallback: "sonnet" } },
  { key: "fix", label: "Change requests", why: "Targeted fixes", def: { model: "ag:gemini-3.8-flash", effort: "high", fallback: "sonnet" } },
  { key: "report", label: "Numbers refresh", why: "Runs scripts, short summary", def: { model: "ag:gemini-3.8-flash", effort: "medium", fallback: "haiku" } },
  { key: "task", label: "Chat tasks", why: "Auto: each message goes to the model it needs", def: { model: "auto", effort: "medium" } },
];
const MODELS: { v: string; label: string; group: "Claude" | "Antigravity" | ""; note: string }[] = [
  { v: "opus", label: "Opus 5.5", group: "Claude", note: "deepest thinking; uses your Claude plan the most" },
  { v: "sonnet", label: "Sonnet 5.5", group: "Claude", note: "strong, about half the usage" },
  { v: "haiku", label: "Haiku 5.5", group: "Claude", note: "quick and light" },
  { v: "ag:gemini-3.8-flash", label: "Gemini 3.8 Flash", group: "Antigravity", note: "fast; Antigravity quota" },
  { v: "auto", label: "Auto", group: "", note: "pick per message" },
];
const label = (v: string) => MODELS.find((x) => x.v === v)?.label ?? v;

function ModelsCard({ saved }: { saved: Record<string, Route> }) {
  const [m, setM] = useState<Record<string, Route>>(() => Object.fromEntries(JOBS.map((j) => [j.key, saved[j.key] ?? j.def])));
  const [state, setState] = useState<"idle" | "busy" | "saved" | "error">("idle");
  const dirty = JOBS.some((j) => (saved[j.key] ?? j.def).model !== m[j.key].model);
  void label;
  const save = async () => { setState("busy"); try { await postJson("/web/settings/models", { models: m }); setState("saved"); } catch { setState("error"); } };
  return (
    <Card className="@4xl/main:col-span-2">
      <CardHeader>
        <CardDescription>Models</CardDescription>
        <CardTitle>Which Claude model does what</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <p className="mb-3 text-sm text-muted-foreground">Claude models use your Claude Pro limits; <span className="text-foreground">AG</span> models run on your Antigravity account (its own quota, needs the T3 app running). If Antigravity isn't reachable or a run fails, the job is redone with Claude.</p>
        {JOBS.map((j) => (
          <div key={j.key} className="flex flex-col gap-2 border-t py-3 first:border-t-0 @2xl/main:flex-row @2xl/main:items-center @2xl/main:gap-4">
            <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{j.label}</span><span className="block text-xs text-muted-foreground">{j.why}</span></span>
            <div className="flex flex-wrap gap-1.5">
              {MODELS.filter((x) => x.v !== "auto" || j.key === "task").map((x) => (
                <button key={x.v} title={x.note} onClick={() => (setM({ ...m, [j.key]: { model: x.v, effort: j.def.effort === "low" ? "medium" : j.def.effort, ...(x.v.startsWith("ag:") ? { fallback: "sonnet" } : {}) } }), setState("idle"))}
                  className={`h-9 rounded-lg border px-3 text-sm transition-colors ${m[j.key].model === x.v ? "border-brand bg-brand/15 text-foreground" : "text-muted-foreground hover:bg-muted"}`}>
                  {x.group === "Antigravity" && <span className="mr-1 text-xs text-muted-foreground">AG</span>}{x.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </CardContent>
      <CardFooter className="justify-between">
        <span className="text-sm text-muted-foreground">{state === "saved" ? "Saved. Used from the next job." : state === "error" ? "Couldn't save" : dirty ? "Unsaved changes" : "Recommended setup"}</span>
        <Button onClick={save} disabled={!dirty || state === "busy"}>{state === "busy" ? <Loader2 className="animate-spin" /> : <Check />}Save</Button>
      </CardFooter>
    </Card>
  );
}

const Conn = ({ icon, name, ok, note }: { icon: React.ReactNode; name: string; ok: boolean; note: string }) => (
  <div className="flex items-center gap-3 py-1">
    <span className="grid size-9 place-items-center rounded-lg bg-muted">{icon}</span>
    <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{name}</span><span className="block text-xs text-muted-foreground">{note}</span></span>
    {ok ? <CircleCheck className="size-4 text-success" /> : <CircleX className="size-4 text-destructive" />}
  </div>
);

export default function SettingsPage() {
  const [s, setS] = useState<Settings | null>(null);
  const [slots, setSlots] = useState<string[]>([]);
  const [add, setAdd] = useState("");
  const [saving, setSaving] = useState<"idle" | "busy" | "saved" | "error">("idle");
  useEffect(() => { (DEMO ? Promise.resolve(DEMO_SETTINGS) : api<Settings>("/web/settings")).then((x) => (setS(x), setSlots(x.slots))).catch(() => undefined); }, []);
  const dirty = s && slots.join() !== s.slots.join();
  const save = async () => { setSaving("busy"); try { await postJson("/web/settings/slots", { slots }); setSaving("saved"); setS((x) => (x ? { ...x, slots } : x)); } catch { setSaving("error"); } };
  const signOut = async () => { await fetch("/web/logout", { method: "POST", headers: { "x-studio": "1" } }); location.href = "/app/"; };

  return (
    <Page title="Settings" back="/more">
      <NotificationsCard />
      <div className="grid gap-4 @4xl/main:grid-cols-2 @4xl/main:gap-6">
        <Card>
          <CardHeader><CardDescription>Posting</CardDescription><CardTitle>Posting times (India time)</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">{s?.bestSlot ? `The data picked ${s.bestSlot} as your best time; every post uses it.` : "The studio rotates through these times and, after a few episodes each, keeps the one that gets the most views."}</p>
            <div className="flex flex-wrap gap-2">
              {slots.map((t) => (
                <Badge key={t} variant="secondary" className="h-9 gap-2 rounded-lg px-3 text-sm tabular-nums">{t}
                  <button aria-label={`Remove ${t}`} onClick={() => setSlots(slots.filter((x) => x !== t))} className="-mr-1 grid size-5 place-items-center rounded hover:bg-background/50"><X className="size-3.5" /></button>
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input type="time" value={add} onChange={(e) => setAdd(e.target.value)} className="h-10 w-36" aria-label="New posting time" />
              <Button variant="outline" className="h-10" disabled={!add || slots.includes(add)} onClick={() => (setSlots([...slots, add].sort()), setAdd(""))}><Plus />Add</Button>
            </div>
          </CardContent>
          <CardFooter className="justify-between">
            <span className="text-sm text-muted-foreground">{saving === "saved" ? "Saved" : saving === "error" ? "Couldn't save" : dirty ? "Unsaved changes" : `${s?.postedCount ?? 0} posted so far`}</span>
            <Button onClick={save} disabled={!dirty || slots.length === 0 || saving === "busy"}>{saving === "busy" ? <Loader2 className="animate-spin" /> : <Check />}Save</Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader><CardDescription>Accounts</CardDescription><CardTitle>Connections</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Conn icon={<Instagram />} name="Instagram · @thetownfile" ok={!!s?.connections.instagram} note="Posts Reels automatically, reads insights and comments" />
            <Separator />
            <Conn icon={<YouTube />} name="YouTube · The Town Files" ok={!!s?.connections.youtube} note="Reads analytics, finds your uploads, researches trends" />
          </CardContent>
        </Card>

        {s && <ModelsCard saved={s.models ?? {}} />}
        <EngineCard />

        <Card>
          <CardHeader><CardDescription>Cloudflare · free plan</CardDescription><CardTitle>Usage this month</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-5 text-sm">
            {s && (["a", "b"] as const).map((k) => {
              const used = s.usage.ops[k], cap = k === "a" ? s.usage.caps.classA : s.usage.caps.classB;
              return (
                <div key={k} className="flex flex-col gap-2">
                  <div className="flex justify-between"><span>{k === "a" ? "Storage writes" : "Storage reads"}</span><span className="text-muted-foreground tabular-nums">{used.toLocaleString("en")} / {cap.toLocaleString("en")}</span></div>
                  <Progress value={Math.max(1, (used / cap) * 100)} />
                </div>
              );
            })}
            <p className="text-muted-foreground">Safety caps sit at 5% of the free tier. If a cap is ever reached, the studio pauses instead of costing money.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardDescription>Account</CardDescription><CardTitle>This device</CardTitle></CardHeader>
          <CardContent className="text-sm text-muted-foreground">Signed in for 30 days. Sign out on devices you don't use.</CardContent>
          <CardFooter><Button variant="outline" onClick={signOut}><LogOut />Sign out</Button></CardFooter>
        </Card>
      </div>
    </Page>
  );
}
