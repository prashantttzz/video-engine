import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PlatformDot, StageBadge, Thumb } from "@/components/brand";
import { fmtDay, fmtTime } from "@/lib/studio";
import type { Episode } from "@/types";

const FILTERS = { upcoming: "Upcoming", live: "Live", all: "All" } as const;
type F = keyof typeof FILTERS;

export function EpisodeTable({ episodes, title = "Episodes" }: { episodes: Episode[]; title?: string }) {
  const [f, setF] = useState<F>("upcoming");
  const nav = useNavigate();
  const rows = episodes
    .filter((e) => (f === "all" ? true : f === "live" ? e.stage === "live" : e.stage !== "live"))
    .sort((a, b) => b.number - a.number);
  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="pb-4">
        <CardDescription>Pipeline</CardDescription>
        <CardTitle>{title}</CardTitle>
        <CardAction>
          <Tabs value={f} onValueChange={(v) => setF(v as F)}>
            <TabsList>
              {Object.entries(FILTERS).map(([k, l]) => <TabsTrigger key={k} value={k} className="px-2.5">{l}</TabsTrigger>)}
            </TabsList>
          </Tabs>
        </CardAction>
      </CardHeader>
      {/* phones: a list; wider screens: the table */}
      <ul className="divide-y border-t @2xl/main:hidden">
        {rows.length === 0 && <li className="py-10 text-center text-sm text-muted-foreground">Nothing here yet.</li>}
        {rows.map((e) => (
          <li key={e.id}>
            <button onClick={() => nav(`/e/${e.id}`)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-muted/50">
              <Thumb ep={e} className="w-10" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{e.title}</span>
                <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                  Ep {e.number}
                  {e.publish?.slotUtc && <>· {fmtDay(e.publish.slotUtc)}, {fmtTime(e.publish.slotUtc)}</>}
                  {e.metrics?.completionPct != null && <>· {e.metrics.completionPct}% watched</>}
                </span>
                <span className="mt-2 flex items-center gap-3"><StageBadge ep={e} /><PlatformDot kind="instagram" p={e.publish?.ig} /><PlatformDot kind="youtube" p={e.publish?.yt} /></span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto border-t @2xl/main:block">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow>
              <TableHead className="pl-4">Episode</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>When</TableHead>
              <TableHead>Where</TableHead>
              <TableHead className="pr-4 text-right">Watched</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && <TableRow><TableCell colSpan={5} className="h-24 text-center text-muted-foreground">Nothing here yet.</TableCell></TableRow>}
            {rows.map((e) => (
              <TableRow key={e.id} className="cursor-pointer" onClick={() => nav(`/e/${e.id}`)}>
                <TableCell className="pl-4">
                  <div className="flex items-center gap-3">
                    <Thumb ep={e} className="w-8" />
                    <div className="min-w-0">
                      <div className="max-w-[200px] truncate font-medium">{e.title}</div>
                      <div className="text-xs text-muted-foreground tabular-nums">Ep {e.number}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell><StageBadge ep={e} /></TableCell>
                <TableCell className="text-muted-foreground tabular-nums">{e.publish?.slotUtc ? `${fmtDay(e.publish.slotUtc)}, ${fmtTime(e.publish.slotUtc)}` : "—"}</TableCell>
                <TableCell><span className="flex gap-3"><PlatformDot kind="instagram" p={e.publish?.ig} /><PlatformDot kind="youtube" p={e.publish?.yt} /></span></TableCell>
                <TableCell className="pr-4 text-right tabular-nums">{e.metrics?.completionPct != null ? `${e.metrics.completionPct}%` : "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
