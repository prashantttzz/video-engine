import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, Check, CircleAlert, CircleCheck, Copy, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { api, useStudio } from "@/store";
import { DEMO, ago } from "@/lib/studio";
import { postJson } from "@/lib/docs";
import { cn } from "@/lib/utils";
import type { Episode } from "@/types";

type Msg = { id: string; at: string; from: "you" | "studio"; kind: "request" | "status" | "reply" | "done" | "error" | "note"; text: string; image?: string; copy?: string };
const DEMO_MSGS: Msg[] = [
  { id: "1", at: new Date(Date.now() - 6e5).toISOString(), from: "you", kind: "request", text: "In one frame Elias is on the wall, fix that. And the dead Nameless looks flat: make it a 3D giant body." },
  { id: "2", at: new Date(Date.now() - 5.9e5).toISOString(), from: "studio", kind: "status", text: "Got it. Queued for the laptop." },
  { id: "3", at: new Date(Date.now() - 4e5).toISOString(), from: "studio", kind: "status", text: "Working on your change now. I'll re-render only what's needed." },
];

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button variant="outline" size="sm" className="mt-2.5 flex bg-background/40" onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1600); }}>
      {done ? <Check className="text-success" /> : <Copy />}{done ? "Copied" : "Copy prompt"}
    </Button>
  );
}

/**
 * The conversation with the studio about one episode (or "general").
 * What you send goes to the right place: script notes while the script is a draft, change requests while the
 * video waits for review, otherwise a note for the next builds. Replies arrive live from the laptop.
 */
export function Chat({ series, ep, episode, title = "Messages" }: { series: string; ep: string; episode?: Episode; title?: string }) {
  const { state } = useStudio();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const working = state?.agent.job?.ep === ep;

  const load = useCallback(async () => {
    const m = DEMO ? DEMO_MSGS : await api<Msg[]>(`/web/thread/${series}/${ep}`).catch(() => null);
    if (m) setMsgs(m);
  }, [series, ep]);
  useEffect(() => {
    load();
    const id = setInterval(() => document.visibilityState === "visible" && load(), 8000);
    return () => clearInterval(id);
  }, [load]);
  // scroll methods return a Promise in new Chrome: never return it from an effect
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [msgs.length]);

  const mode = !episode ? "note" : episode.stage === "script" ? "script" : episode.stage === "review" ? "change" : "note";
  const placeholder = { script: "Ask for a script change…", change: "Ask for a change to the video, cover or text…", note: episode ? "Ask or tell the studio something about this episode…" : "Ask the studio anything, or give it a job…" }[mode];
  const send = async () => {
    const t = text.trim();
    if (!t) return;
    setBusy(true);
    try {
      if (mode === "script") await postJson(`/web/episode/${ep}/script-change?series=${series}`, { text: t });
      else if (mode === "change") await postJson(`/web/episode/${ep}/change?series=${series}`, { text: t });
      else await postJson(`/web/thread/${series}/${ep}`, { text: t });
      setText("");
      await load();
    } finally { setBusy(false); }
  };

  return (
    <Card className="gap-0">
      <CardHeader className="pb-4">
        <CardDescription>Chat with the studio</CardDescription>
        <CardTitle>{title}</CardTitle>
        {working && <CardAction><span className="flex items-center gap-1.5 text-sm text-brand"><Loader2 className="size-3.5 animate-spin" />Working</span></CardAction>}
      </CardHeader>
      <CardContent className="flex max-h-[60svh] flex-col gap-3 overflow-y-auto border-t py-4">
        {msgs.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No messages yet. Ask for a change or leave a note.</p>}
        {msgs.map((m) => (
          <div key={m.id} className={cn("flex max-w-[88%] flex-col gap-1", m.from === "you" ? "items-end self-end" : "items-start self-start")}>
            <div className={cn("whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed",
              m.from === "you" ? "rounded-br-md bg-primary text-primary-foreground" : m.kind === "error" ? "rounded-bl-md bg-destructive/15 text-foreground" : m.kind === "done" ? "rounded-bl-md bg-success/12 text-foreground" : "rounded-bl-md bg-muted text-foreground")}>
              {m.from === "studio" && m.kind === "done" && <CircleCheck className="mb-0.5 mr-1.5 inline size-3.5 text-success" />}
              {m.from === "studio" && m.kind === "error" && <CircleAlert className="mb-0.5 mr-1.5 inline size-3.5 text-destructive" />}
              {m.text}
              {m.image && (
                <a href={`/web/asset/${series}/${m.image}`} target="_blank" rel="noreferrer" className="mt-2.5 block">
                  <img src={`/web/asset/${series}/${m.image}`} alt="" loading="lazy" className="max-h-96 w-full rounded-lg object-contain ring-1 ring-foreground/10" />
                </a>
              )}
              {m.copy && <CopyButton text={m.copy} />}
            </div>
            <span className="px-1 text-[11px] text-muted-foreground">{m.from === "you" ? "You" : "Studio"} · {ago(m.at)}</span>
          </div>
        ))}
        {working && (
          <div className="flex items-center gap-2 self-start rounded-2xl rounded-bl-md bg-muted px-3.5 py-2.5 text-sm text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" />{episode?.step ?? "Working…"}
          </div>
        )}
        <div ref={end} />
      </CardContent>
      <CardFooter className="gap-2 border-t pt-4">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} rows={1}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer:fine)").matches) { e.preventDefault(); send(); } }}
          className="max-h-40 min-h-11 flex-1 resize-none text-[15px]" />
        <Button size="icon-lg" className="size-11 shrink-0 rounded-full" onClick={send} disabled={!text.trim() || busy} aria-label="Send">
          {busy ? <Loader2 className="animate-spin" /> : <ArrowUp />}
        </Button>
      </CardFooter>
    </Card>
  );
}
