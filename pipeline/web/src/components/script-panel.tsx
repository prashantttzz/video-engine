import { useRef, useState } from "react";
import { Check, Copy, Loader2, Mic, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useDoc, postJson } from "@/lib/docs";
import { DEMO } from "@/lib/studio";
import type { Episode } from "@/types";

type ScriptDoc = { script: string; notes: string | null; approved: boolean };

/** The episode's narration: read, copy for ElevenLabs, approve or ask for changes. */
export function ScriptPanel({ ep, onChange }: { ep: Episode; onChange: () => void }) {
  const { data, loading } = useDoc<ScriptDoc>(ep.series, `script-${ep.id}`, true);
  const [copied, setCopied] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "approved" | "error">("idle");
  if (loading) return <Card><CardContent className="text-sm text-muted-foreground">Loading the script…</CardContent></Card>;
  if (!data) return null;
  const words = data.script.split(/\s+/).length;
  const lines = data.script.split(/\n+/).filter(Boolean);
  const reviewing = ep.stage === "script" && !data.approved;
  const act = async (fn: () => Promise<unknown>, ok: typeof state) => { setState("busy"); try { await fn(); setState(ok); onChange(); } catch { setState("error"); } };
  return (
    <Card>
      <CardHeader>
        <CardDescription>Script · {words} words · about {Math.round(words / 3.3)} s</CardDescription>
        <CardTitle>{reviewing ? "Read and approve" : "Narration"}</CardTitle>
        <CardAction>{data.approved || state === "approved" ? <Badge variant="outline" className="text-success"><Check />Approved</Badge> : <Badge variant="outline" className="text-warning">Draft</Badge>}</CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ol className="flex flex-col gap-3 rounded-lg bg-muted/40 p-4 text-[15px] leading-relaxed">
          {lines.map((l, i) => <li key={i} className="flex gap-3"><span className="w-5 shrink-0 pt-0.5 text-right text-xs text-muted-foreground tabular-nums">{i + 1}</span><span>{l}</span></li>)}
        </ol>
        <Button variant="outline" onClick={async () => { await navigator.clipboard.writeText(data.script); setCopied(true); setTimeout(() => setCopied(false), 1600); }}>
          {copied ? <Check className="text-success" /> : <Copy />}{copied ? "Copied" : "Copy narration for ElevenLabs"}
        </Button>
      </CardContent>
      {reviewing && state !== "approved" && (
        <CardFooter className="flex-col items-stretch gap-2 @md/main:flex-row @md/main:justify-end">
          <span className="text-sm text-muted-foreground @md/main:mr-auto">Want changes? Write them in the chat below.</span>
          {state === "error" && <span className="text-sm text-destructive @md/main:mr-auto">Something went wrong. Try again.</span>}
          <Button disabled={state === "busy"} onClick={() => act(() => postJson(`/web/episode/${ep.id}/script-approve`, {}), "approved")}>{state === "busy" ? <Loader2 className="animate-spin" /> : <Check />}Approve script</Button>
        </CardFooter>
      )}
    </Card>
  );
}

/** Upload the recorded voice (no size limit worth worrying about: up to 95 MB). Shows real upload progress. */
export function VoiceUpload({ ep, onDone }: { ep: Episode; onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const send = (f?: File) => {
    if (!f) return;
    setMsg(null);
    if (DEMO) { setMsg({ t: "Uploaded (demo)", ok: true }); return; }
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/web/episode/${ep.id}/voice`);
    xhr.setRequestHeader("x-studio", "1");
    xhr.setRequestHeader("content-type", f.type || "audio/mpeg");
    xhr.upload.onprogress = (e) => e.lengthComputable && setPct(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setPct(null);
      if (xhr.status < 300) { setMsg({ t: "Voice received. The build starts as soon as the laptop is on.", ok: true }); onDone(); }
      else setMsg({ t: (() => { try { return JSON.parse(xhr.responseText).error; } catch { return "Upload failed."; } })(), ok: false });
    };
    xhr.onerror = () => { setPct(null); setMsg({ t: "Upload failed. Check your connection.", ok: false }); };
    xhr.send(f);
  };
  return (
    <Card>
      <CardHeader>
        <CardDescription>Voice</CardDescription>
        <CardTitle>Upload the recording</CardTitle>
        <CardAction><Mic className="size-4 text-muted-foreground" /></CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">Record the approved script in ElevenLabs, then upload the file here (mp3, wav or m4a).</p>
        <input ref={input} type="file" accept="audio/*" hidden onChange={(e) => send(e.target.files?.[0])} />
        <Button size="lg" className="h-11" onClick={() => input.current?.click()} disabled={pct != null}>{pct != null ? <Loader2 className="animate-spin" /> : <Upload />}{pct != null ? `Uploading ${pct}%` : "Choose voice file"}</Button>
        {pct != null && <Progress value={pct} />}
        {msg && <p className={msg.ok ? "text-sm text-success" : "text-sm text-destructive"}>{msg.t}</p>}
      </CardContent>
    </Card>
  );
}
