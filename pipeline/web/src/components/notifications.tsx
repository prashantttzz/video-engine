import { useCallback, useEffect, useState } from "react";
import { Bell, BellOff, Check, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/store";
import { DEMO } from "@/lib/studio";

const b64ToBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
const post = (path: string, body?: unknown) => api<{ ok?: boolean }>(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);
const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

/** Phone notifications: on/off for this device. On iPhone they only work once the app is on the home screen. */
export function usePush() {
  const supported = !DEMO && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [perm, setPerm] = useState<NotificationPermission>(typeof Notification === "undefined" ? "default" : Notification.permission);
  const refresh = useCallback(async () => {
    if (!supported) return;
    const reg = await navigator.serviceWorker.getRegistration("/app/");
    setOn(!!(await reg?.pushManager.getSubscription()));
    setPerm(Notification.permission);
  }, [supported]);
  useEffect(() => { refresh(); }, [refresh]);

  const enable = async () => {
    setBusy(true); setErr(null);
    try {
      const p = await Notification.requestPermission();
      setPerm(p);
      if (p !== "granted") throw new Error("Notifications are blocked for this site. Allow them in your browser settings.");
      const reg = (await navigator.serviceWorker.getRegistration("/app/")) ?? (await navigator.serviceWorker.register("/app/sw.js", { scope: "/app/" }));
      await navigator.serviceWorker.ready;
      const { key } = await api<{ key: string }>("/web/push/key");
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) }));
      await post("/web/push/subscribe", { endpoint: sub.endpoint });
      setOn(true);
    } catch (e) { setErr(e instanceof Error ? e.message : "Couldn't turn notifications on."); } finally { setBusy(false); }
  };
  const disable = async () => {
    setBusy(true);
    try {
      const sub = await (await navigator.serviceWorker.getRegistration("/app/"))?.pushManager.getSubscription();
      if (sub) { await post("/web/push/unsubscribe", { endpoint: sub.endpoint }).catch(() => undefined); await sub.unsubscribe(); }
      setOn(false);
    } finally { setBusy(false); }
  };
  const test = () => post("/web/push/test").catch(() => undefined);
  return { supported, on, busy, err, perm, enable, disable, test, needsInstall: isIos && !standalone };
}

export function NotificationsCard() {
  const n = usePush();
  const [sent, setSent] = useState(false);
  return (
    <Card>
      <CardHeader><CardDescription>Alerts</CardDescription><CardTitle>Phone notifications</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
        <p>A buzz when an episode needs your approval, a post fails, or your Claude limit is nearly full. Nothing else.</p>
        {n.needsInstall && <p className="text-warning">On iPhone, first tap Share → Add to Home Screen, then open Studio from there and turn this on.</p>}
        {!n.supported && !n.needsInstall && <p>This browser can't receive notifications.</p>}
        {n.err && <p className="text-destructive">{n.err}</p>}
      </CardContent>
      {n.supported && (
        <CardFooter className="flex-wrap gap-2">
          {n.on ? (
            <>
              <Button variant="outline" disabled={n.busy} onClick={n.disable}><BellOff />Turn off</Button>
              <Button variant="secondary" onClick={async () => { await n.test(); setSent(true); setTimeout(() => setSent(false), 2500); }}>{sent ? <Check /> : <Bell />}{sent ? "Sent" : "Send a test"}</Button>
            </>
          ) : (
            <Button disabled={n.busy || n.perm === "denied"} onClick={n.enable}>{n.busy ? <Loader2 className="animate-spin" /> : <Bell />}Turn on notifications</Button>
          )}
        </CardFooter>
      )}
    </Card>
  );
}

/** One-time nudge on Home until notifications are on (or dismissed). */
export function EnableAlertsPrompt() {
  const n = usePush();
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem("alerts-dismissed") === "1"; } catch { return false; } });
  if (hidden || n.on || (!n.supported && !n.needsInstall) || n.perm === "denied") return null;
  return (
    <Card size="sm">
      <CardContent className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand/15 text-brand"><Bell className="size-4" /></span>
        <span className="min-w-0 flex-1 text-sm"><span className="block font-medium">Get a buzz when it needs you</span><span className="block text-xs text-muted-foreground">{n.needsInstall ? "Add Studio to your Home Screen first." : "Approvals and failures only."}</span></span>
        {!n.needsInstall && <Button size="sm" disabled={n.busy} onClick={n.enable}>{n.busy ? <Loader2 className="animate-spin" /> : "Turn on"}</Button>}
        <button aria-label="Dismiss" onClick={() => { try { localStorage.setItem("alerts-dismissed", "1"); } catch { /* private mode */ } setHidden(true); }} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted"><X className="size-4" /></button>
      </CardContent>
    </Card>
  );
}
