import { useCallback, useEffect, useState } from "react";
import { api } from "@/store";
import { DEMO } from "@/lib/studio";
import { demoDoc } from "@/demo";

/** Text documents the laptop syncs to the cloud (scripts, prompts, canon, lessons, bible, insights, trends, jobs). */
export async function getDoc(series: string, name: string): Promise<string | null> {
  if (DEMO) return demoDoc(name);
  const r = await fetch(`/web/doc/${series}/${name}`, { credentials: "same-origin" });
  if (r.status === 401) throw new Error("signed-out");
  return r.ok ? r.text() : null;
}
export function useDoc<T = string>(series: string | undefined, name: string, json = false) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!series) return;
    setLoading(true);
    const t = await getDoc(series, name).catch(() => null);
    setData(t == null ? null : json ? (JSON.parse(t) as T) : (t as T));
    setLoading(false);
  }, [series, name, json]);
  useEffect(() => { load(); }, [load]);
  return { data, loading, reload: load };
}
export const run = (what: "next-script" | "report" | "trends" | "review") => (DEMO ? Promise.resolve({ ok: true }) : api<{ ok: boolean }>(`/web/run/${what}`, { method: "POST" }));
export const postJson = <T = { ok?: boolean; error?: string },>(path: string, body: unknown) =>
  DEMO ? Promise.resolve({ ok: true } as T) : api<T>(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
