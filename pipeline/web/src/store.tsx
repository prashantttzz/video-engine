import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Episode, Series, StudioState } from "./types";
import { applyAccent, DEMO } from "@/lib/studio";
import { demoState } from "./demo";

type Err = "signed-out" | "offline" | null;
type Ctx = {
  state: StudioState | null;
  error: Err;
  loading: boolean;
  refresh: () => Promise<void>;
  seriesId: string; // "all" or a series id
  setSeriesId: (id: string) => void;
  series: Series[];
  active: Series | undefined;
  episodes: Episode[]; // filtered by the active series
};
const C = createContext<Ctx>(null as never);
export const useStudio = () => useContext(C);

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, { credentials: "same-origin", ...init, headers: { "x-studio": "1", ...(init?.headers ?? {}) } });
  if (r.status === 401) throw new Error("signed-out");
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export function StudioProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StudioState | null>(null);
  const [error, setError] = useState<Err>(null);
  const [loading, setLoading] = useState(true);
  const [seriesId, setSid] = useState(() => localStorage.getItem("series") ?? "all");
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      setState(DEMO ? demoState() : await api<StudioState>("/web/state"));
      setError(null);
    } catch (e) {
      setError(String(e).includes("signed-out") ? "signed-out" : "offline");
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, []);

  // live: refresh every 15 s while the app is visible (KV read budget on the free plan), and when it comes back to the foreground
  useEffect(() => {
    refresh();
    const tick = () => document.visibilityState === "visible" && refresh();
    const id = setInterval(tick, 15_000);
    document.addEventListener("visibilitychange", tick);
    return () => (clearInterval(id), document.removeEventListener("visibilitychange", tick));
  }, [refresh]);

  const series = state?.series ?? [];
  // with a single series there is nothing to choose: it is simply "the" series
  const sid = series.length === 1 ? series[0].id : seriesId;
  const active = series.find((s) => s.id === sid);
  useEffect(() => { applyAccent(active); }, [active]);
  const setSeriesId = (id: string) => (localStorage.setItem("series", id), setSid(id));
  const episodes = useMemo(() => (state?.episodes ?? []).filter((e) => sid === "all" || e.series === sid), [state, sid]);

  return <C.Provider value={{ state, error, loading, refresh, seriesId: sid, setSeriesId, series, active, episodes }}>{children}</C.Provider>;
}
