import { useState } from "react";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function Login() {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    if (!pw) return;
    setBusy(true); setErr(null);
    try {
      const r = await fetch("/web/login", { method: "POST", headers: { "x-studio": "1", "content-type": "application/json" }, body: JSON.stringify({ password: pw }) });
      if (r.ok) { location.replace("/app/"); return; }
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      setErr(j.error ?? "Couldn't sign in.");
    } catch { setErr("No connection. Try again."); } finally { setBusy(false); }
  };
  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <form onSubmit={(e) => { e.preventDefault(); void go(); }}>
          <CardHeader>
            <div className="mb-2 grid size-10 place-items-center rounded-lg bg-brand/15 ring-1 ring-brand/30">
              <svg className="size-5" viewBox="0 0 24 24" fill="none"><path d="M12 2.8 20 12l-8 9.2L4 12z" stroke="var(--brand)" strokeWidth="1.75" strokeLinejoin="round" /></svg>
            </div>
            <CardTitle className="text-xl">Town Files Studio</CardTitle>
            <CardDescription>Enter your password.</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <Input type="password" autoComplete="current-password" inputMode="numeric" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
            {err && <p className="mt-2 text-sm text-destructive">{err}</p>}
          </CardContent>
          <CardFooter className="flex-col gap-2">
            <Button type="submit" className="w-full" size="lg" disabled={busy || !pw}><LogIn />Sign in</Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
