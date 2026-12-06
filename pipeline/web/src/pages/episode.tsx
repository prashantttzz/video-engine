import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { Check, Copy, Download, ExternalLink, ImageUp, Loader2, MessageSquarePlus, Sparkles } from "lucide-react";
import { Page } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Section } from "@/components/section";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { fitCover } from "@/lib/fitcover";
import { Instagram, PlatformDot, StageBadge, Stepper, Thumb, YouTube } from "@/components/brand";
import { api, useStudio } from "@/store";
import { DEMO, fmtDay, fmtTime } from "@/lib/studio";
import { demoPackage } from "@/demo";
import { CopyPrompt } from "@/components/copy-prompt";
import { ScriptPanel, VoiceUpload } from "@/components/script-panel";
import { Chat } from "@/components/chat";
import type { Episode } from "@/types";

export type Pkg = {
  id: string; status: "pending" | "approved" | "posted"; title: string; slotUtc?: string;
  meta: { igPinned?: string; ytPinned?: string; qa?: string; version?: string; durationS?: number };
  ig: { caption: string; customCover: boolean; permalink?: string; error?: string; commentPosted?: boolean };
  yt: { manual: boolean; title: string; description: string; tags: string[]; videoId?: string; done: boolean; error?: string };
  video: string | null; cover: string | null;
};
type Detail = { pkg: Pkg | null; bestSlot?: string };

const post = (path: string, body: unknown) => api<{ ok?: boolean; error?: string }>(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

function useCopy() {
  const [copied, set] = useState<string | null>(null);
  return { copied, copy: async (key: string, text: string) => { await navigator.clipboard.writeText(text); set(key); setTimeout(() => set(null), 1600); } };
}
const Note = ({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "ok" | "bad" }) => (
  <p className={tone === "ok" ? "text-sm text-success" : tone === "bad" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{children}</p>
);

/* ---------- QA notes: first lines, tap for all ---------- */
function QaNotes({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Card size="sm">
      <CardHeader><CardDescription>QA notes from the build</CardDescription></CardHeader>
      <CardContent className={open ? "whitespace-pre-line text-sm leading-relaxed" : "line-clamp-4 whitespace-pre-line text-sm leading-relaxed"}>{text}</CardContent>
      {text.length > 220 && <CardFooter><Button variant="ghost" size="sm" onClick={() => setOpen(!open)}>{open ? "Show less" : "Show all"}</Button></CardFooter>}
    </Card>
  );
}

/* ---------- When to post ---------- */
function Publish({ pkg, best, onDone }: { pkg: Pkg; best?: string; onDone: () => void }) {
  const [mode, setMode] = useState<"best" | "now" | "custom">("best");
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const go = async () => {
    setBusy(true); setMsg(null);
    try {
      const when = mode === "custom" ? new Date(custom).toISOString() : mode;
      const r = DEMO ? { ok: true } : await post(`/web/episode/${pkg.id}/schedule`, { when });
      setMsg(r.error ? { t: r.error, ok: false } : { t: "Scheduled. Instagram will post itself.", ok: true });
      onDone();
    } catch (e) { setMsg({ t: String(e).includes("400") ? "Pick a time at least 10 minutes from now." : "Couldn't schedule. Try again.", ok: false }); }
    finally { setBusy(false); }
  };
  const scheduled = pkg.status === "approved" && pkg.slotUtc;
  return (
    <Card>
      <CardHeader>
        <CardDescription>Publishing</CardDescription>
        <CardTitle>{scheduled ? `${fmtDay(pkg.slotUtc!)} · ${fmtTime(pkg.slotUtc!)}` : "When should it go out?"}</CardTitle>
        {scheduled && <CardAction><span className="text-sm text-success">Scheduled</span></CardAction>}
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <ToggleGroup value={[mode]} onValueChange={(v) => v[0] && setMode(v[0] as typeof mode)} variant="outline" className="w-full">
          <ToggleGroupItem value="best" className="flex-1 flex-col gap-0 py-6"><span className="flex items-center gap-1.5"><Sparkles className="size-3.5" />Best time</span>{best && <span className="text-xs text-muted-foreground">{new Date(best).toLocaleDateString(undefined, { weekday: "short" })} {fmtTime(best)}</span>}</ToggleGroupItem>
          <ToggleGroupItem value="now" className="flex-1 py-6">Now</ToggleGroupItem>
          <ToggleGroupItem value="custom" className="flex-1 py-6">Pick…</ToggleGroupItem>
        </ToggleGroup>
        {mode === "custom" && (
          <div className="grid gap-2"><Label htmlFor="when">Date and time</Label><Input id="when" type="datetime-local" value={custom} onChange={(e) => setCustom(e.target.value)} className="h-11" /></div>
        )}
        <div className="flex flex-col gap-3 text-sm">
          <div className="flex items-center gap-3"><PlatformDot kind="instagram" p={{ state: scheduled ? "scheduled" : "ready" }} /><span className="flex-1">Instagram</span><span className="text-muted-foreground">posts itself</span></div>
          <Separator />
          <div className="flex items-center gap-3"><PlatformDot kind="youtube" p={{ state: pkg.yt.videoId ? "scheduled" : scheduled ? "needs-upload" : "ready", manual: pkg.yt.manual }} /><span className="flex-1">YouTube</span><span className="text-muted-foreground">{!pkg.yt.manual ? "uploaded, schedules itself" : pkg.yt.videoId ? "found on your channel" : "you upload (1 min)"}</span></div>
        </div>
      </CardContent>
      <CardFooter className="flex-col items-stretch gap-3">
        <Button size="lg" className="h-11" onClick={go} disabled={busy || (mode === "custom" && !custom)}>
          {busy ? <Loader2 className="animate-spin" /> : <Check />}{scheduled ? "Reschedule" : mode === "now" ? "Post now" : "Schedule"}
        </Button>
        {msg && <Note tone={msg.ok ? "ok" : "bad"}>{msg.t}</Note>}
      </CardFooter>
    </Card>
  );
}

/* ---------- Cover ---------- */
function Cover({ pkg, ep, onDone }: { pkg: Pkg; ep: Episode; onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const pick = async (f?: File) => {
    if (!f) return;
    setBusy(true); setMsg(null);
    try {
      const jpg = await fitCover(f); // grid-safe, 1080x1920, under 2 MB: the same fit on every upload
      setPreview(URL.createObjectURL(jpg));
      let note = "Cover replaced";
      if (!DEMO) {
        const r = (await api(`/web/episode/${pkg.id}/cover`, { method: "POST", headers: { "content-type": "image/jpeg" }, body: jpg })) as { youtube?: string; instagram?: string } | undefined;
        if (r?.youtube === "updated") note = "Cover replaced. YouTube thumbnail updated";
        if (r?.instagram === "posted") note += ". Instagram can't change a cover after posting: open the post > Edit > Cover to change it there";
      }
      setMsg(note); onDone();
    } catch { setMsg("Couldn't upload. Try a JPG or PNG."); } finally { setBusy(false); }
  };
  return (
    <Card>
      <CardHeader><CardDescription>Cover</CardDescription><CardTitle>{pkg.ig.customCover ? "Your thumbnail" : "Auto cover"}</CardTitle></CardHeader>
      <CardContent className="flex items-center gap-4">
        {preview || pkg.cover ? <img src={preview ?? pkg.cover!} alt="" className="aspect-[9/16] w-20 rounded-md object-cover ring-1 ring-foreground/10" /> : <Thumb ep={ep} className="w-20" />}
        <div className="flex flex-1 flex-col gap-2">
          <p className="text-sm text-muted-foreground">Any picture you add is fitted automatically so the profile grid doesn't cut it, then used as the Instagram cover and set as the YouTube thumbnail (also after posting; Instagram can't change a posted cover).</p>
          <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
          <Button variant="outline" onClick={() => input.current?.click()} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <ImageUp />}Replace cover</Button>
          <CopyPrompt ep={ep} />
          {msg && <Note tone={msg.startsWith("Cover") ? "ok" : "bad"}>{msg}</Note>}
        </div>
      </CardContent>
    </Card>
  );
}

/* ---------- Texts ---------- */
function Texts({ pkg, onDone }: { pkg: Pkg; onDone: () => void }) {
  const [ig, setIg] = useState(pkg.ig.caption);
  const [title, setTitle] = useState(pkg.yt.title);
  const [desc, setDesc] = useState(pkg.yt.description);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const dirty = ig !== pkg.ig.caption || title !== pkg.yt.title || desc !== pkg.yt.description;
  const save = async () => {
    setState("saving");
    try { if (!DEMO) await post(`/web/episode/${pkg.id}/text`, { igCaption: ig, ytTitle: title, ytDescription: desc }); setState("saved"); onDone(); } catch { setState("error"); }
  };
  const count = (n: number, max: number) => <span className={n > max ? "text-destructive" : "text-muted-foreground"}>{n}/{max}</span>;
  return (
    <Card>
      <CardHeader><CardDescription>Texts</CardDescription><CardTitle>Caption and title</CardTitle></CardHeader>
      <CardContent>
        <Tabs defaultValue="ig">
          <TabsList className="w-full"><TabsTrigger value="ig" className="flex-1"><Instagram />Instagram</TabsTrigger><TabsTrigger value="yt" className="flex-1"><YouTube />YouTube</TabsTrigger></TabsList>
          <TabsContent value="ig" className="mt-4 grid gap-2">
            <div className="flex justify-between text-sm"><Label htmlFor="ig">Caption</Label>{count(ig.length, 2200)}</div>
            <Textarea id="ig" value={ig} onChange={(e) => (setIg(e.target.value), setState("idle"))} className="min-h-48 text-[15px] leading-relaxed" />
            {pkg.meta.igPinned && <p className="text-xs text-muted-foreground">{pkg.ig.commentPosted ? "Posted under the reel. Long-press it in Instagram and tap Pin" : "Posted as your comment when the reel goes live (then you tap Pin)"}: “{pkg.meta.igPinned}”</p>}
          </TabsContent>
          <TabsContent value="yt" className="mt-4 grid gap-4">
            <div className="grid gap-2"><div className="flex justify-between text-sm"><Label htmlFor="t">Title</Label>{count(title.length, 70)}</div><Input id="t" value={title} onChange={(e) => (setTitle(e.target.value), setState("idle"))} className="h-11" /></div>
            <div className="grid gap-2"><div className="flex justify-between text-sm"><Label htmlFor="d">Description</Label>{count(desc.length, 5000)}</div><Textarea id="d" value={desc} onChange={(e) => (setDesc(e.target.value), setState("idle"))} className="min-h-40 text-[15px] leading-relaxed" /></div>
          </TabsContent>
        </Tabs>
      </CardContent>
      <CardFooter className="justify-between gap-3">
        <span className="text-sm text-muted-foreground">{state === "saved" ? "Saved" : state === "error" ? "Couldn't save" : dirty ? "Unsaved changes" : "Up to date"}</span>
        <Button onClick={save} disabled={!dirty || state === "saving"}>{state === "saving" && <Loader2 className="animate-spin" />}Save</Button>
      </CardFooter>
    </Card>
  );
}

/* ---------- YouTube (manual upload) ---------- */
function YoutubeSteps({ pkg }: { pkg: Pkg }) {
  const { copied, copy } = useCopy();
  const row = (key: string, label: string, text: string) => (
    <Button variant="outline" className="h-11 justify-start" onClick={() => copy(key, text)}>{copied === key ? <Check className="text-success" /> : <Copy />}{copied === key ? "Copied" : `Copy ${label}`}</Button>
  );
  return (
    <Card>
      <CardHeader>
        <CardDescription>YouTube</CardDescription>
        <CardTitle>{pkg.yt.videoId ? "Found on your channel" : "Upload it yourself (1 min)"}</CardTitle>
        {pkg.yt.videoId && <CardAction><Button nativeButton={false} variant="ghost" size="sm" render={<a href={`https://youtube.com/shorts/${pkg.yt.videoId}`} target="_blank" rel="noreferrer" />}>Open<ExternalLink /></Button></CardAction>}
      </CardHeader>
      {!pkg.yt.videoId && (
        <CardContent className="grid gap-3">
          <ol className="grid gap-1.5 text-sm text-muted-foreground">
            <li>1. Download the video</li><li>2. YouTube app → ＋ → upload it</li><li>3. Paste the title, description and tags</li>
            <li>4. Visibility → Schedule → <span className="text-foreground">{pkg.slotUtc ? `${fmtDay(pkg.slotUtc)}, ${fmtTime(pkg.slotUtc)}` : "same time as Instagram"}</span></li>
          </ol>
          {pkg.video && <Button nativeButton={false} variant="secondary" className="h-11" render={<a href={pkg.video} download={`${pkg.id}.mp4`} />}><Download />Download video</Button>}
          <div className="grid gap-2 @md/main:grid-cols-3">{row("t", "title", pkg.yt.title)}{row("d", "description", pkg.yt.description)}{row("g", "tags", pkg.yt.tags.join(", "))}</div>
        </CardContent>
      )}
    </Card>
  );
}

export default function EpisodePage() {
  const { id } = useParams();
  const { episodes, refresh } = useStudio();
  const ep = episodes.find((e) => e.id === id);
  const [d, setD] = useState<Detail | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const chatRef = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => setD(DEMO ? demoPackage(id!) : await api<Detail>(`/web/episode/${id}`).catch(() => ({ pkg: null }))), [id]);
  useEffect(() => { load(); }, [load]);
  const after = () => { load(); refresh(); };
  const toggle = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const askChange = () => { setOpen((o) => ({ ...o, chat: true })); setTimeout(() => chatRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); };
  if (!ep) return <Page title="Episode" back="/episodes"><Card><CardContent className="text-muted-foreground">Loading…</CardContent></Card></Page>;
  const pkg = d?.pkg && d.pkg.status !== "posted" ? d.pkg : null;
  const livePkg = d?.pkg && d.pkg.status === "posted" ? d.pkg : null; // posted: only the cover can still change (YouTube)
  const pct = Math.round((ep.progress ?? 0) * 100);
  const showScriptExtra = ep.hasScript && ep.stage !== "script";

  return (
    <Page title={`Ep ${ep.number}`} back="/episodes">
      <Card>
        <CardHeader>
          <CardDescription className="flex flex-wrap items-center gap-2">{pkg?.meta.durationS ? `${Math.round(pkg.meta.durationS)} s` : "Episode"}<StageBadge ep={ep} /></CardDescription>
          <CardTitle className="text-xl leading-snug">{(pkg?.title ?? ep.title).replace(/\s*\|\s*The Last Formula.*$/i, "")}</CardTitle>
        </CardHeader>
        <CardContent><Stepper ep={ep} /></CardContent>
      </Card>

      {/* ---- the current stage, and only that ---- */}
      {ep.stage === "script" && (ep.hasScript ? <ScriptPanel ep={ep} onChange={after} /> : <Card><CardHeader><CardDescription>Script</CardDescription><CardTitle>{ep.step}</CardTitle></CardHeader></Card>)}
      {ep.stage === "voice" && <VoiceUpload ep={ep} onDone={after} />}
      {ep.stage === "build" && (
        <Card>
          <CardHeader><CardDescription>Building</CardDescription><CardTitle>{ep.step}</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Progress value={pct} className="[&_[data-slot=progress-indicator]]:bg-brand" />
            <span className="text-right text-sm text-muted-foreground tabular-nums">{pct}%</span>
          </CardContent>
        </Card>
      )}
      {pkg && (ep.stage === "review" || ep.stage === "post") && (
        <>
          <Card className="gap-0 py-0">
            {pkg.video ? (
              <video src={pkg.video} poster={pkg.cover ?? undefined} controls playsInline preload="metadata" className="aspect-[9/16] max-h-[65svh] w-full bg-black object-contain" />
            ) : <div className="grid aspect-[9/16] max-h-[40svh] place-items-center text-sm text-muted-foreground">Preview unavailable</div>}
          </Card>
          <Publish pkg={pkg} best={d?.bestSlot} onDone={after} />
          {ep.stage === "review" && <Button variant="outline" className="h-11" onClick={askChange}><MessageSquarePlus />Request a change</Button>}
          {pkg.yt.manual && <YoutubeSteps pkg={pkg} />}
          {pkg.meta.qa && <QaNotes text={pkg.meta.qa} />}
        </>
      )}
      {!pkg && ep.stage !== "script" && ep.stage !== "voice" && ep.stage !== "build" && ep.publish && (
        <Card>
          <CardHeader><CardDescription>{ep.stage === "live" ? "Live" : "Publishing"}</CardDescription><CardTitle>{ep.publish.slotUtc ? `${fmtDay(ep.publish.slotUtc)} · ${fmtTime(ep.publish.slotUtc)}` : "Not scheduled"}</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            {ep.metrics?.views != null && <p className="text-muted-foreground tabular-nums">{ep.metrics.views.toLocaleString("en")} views{ep.metrics.completionPct != null ? ` · ${ep.metrics.completionPct}% watched` : ""}</p>}
            <div className="flex items-center gap-3"><PlatformDot kind="instagram" p={ep.publish.ig} /><span className="flex-1">Instagram</span>
              {ep.publish.ig?.permalink && <Button nativeButton={false} variant="outline" size="sm" render={<a href={ep.publish.ig.permalink} target="_blank" rel="noreferrer" />}>Open<ExternalLink /></Button>}</div>
            <Separator />
            <div className="flex items-center gap-3"><PlatformDot kind="youtube" p={ep.publish.yt} /><span className="flex-1">YouTube</span>
              {ep.publish.yt?.videoId && <Button nativeButton={false} variant="outline" size="sm" render={<a href={`https://youtube.com/shorts/${ep.publish.yt.videoId}`} target="_blank" rel="noreferrer" />}>Open<ExternalLink /></Button>}</div>
          </CardContent>
        </Card>
      )}
      {!pkg && <CopyPrompt ep={ep} size="sm" />}

      {/* ---- everything else, folded away ---- */}
      {showScriptExtra && <Section title="Script" open={!!open.script} onToggle={() => toggle("script")}><ScriptPanel ep={ep} onChange={after} /></Section>}
      {livePkg && <Section title="Cover" hint="Update YouTube thumbnail" open={!!open.texts} onToggle={() => toggle("texts")}><Cover pkg={livePkg} ep={ep} onDone={after} /></Section>}
      {pkg && <Section title="Caption, title and cover" hint="Edit" open={!!open.texts} onToggle={() => toggle("texts")}><Texts key={pkg.id + pkg.status} pkg={pkg} onDone={after} /><Cover pkg={pkg} ep={ep} onDone={after} /></Section>}
      <div ref={chatRef} className="scroll-mt-20">
        <Section title={`Chat about Ep ${ep.number}`} hint="Ask or request changes" open={!!open.chat} onToggle={() => toggle("chat")}><Chat series={ep.series} ep={ep.id} episode={ep} title={`About Ep ${ep.number}`} /></Section>
      </div>
    </Page>
  );
}
