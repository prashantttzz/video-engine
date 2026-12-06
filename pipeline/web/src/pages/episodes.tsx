import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, ChevronRight, List } from "lucide-react";
import { Page } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { EpisodeTable } from "@/components/episode-table";
import { PlatformDot, Thumb } from "@/components/brand";
import { useStudio } from "@/store";
import { fmtDay, fmtTime } from "@/lib/studio";
import type { Episode } from "@/types";

/** What posts when: scheduled and live episodes grouped by day, soonest first; unscheduled work on top. */
function Calendar({ episodes }: { episodes: Episode[] }) {
  const open = episodes.filter((e) => !e.publish?.slotUtc).sort((a, b) => b.number - a.number);
  const dated = episodes.filter((e) => e.publish?.slotUtc).sort((a, b) => b.publish!.slotUtc!.localeCompare(a.publish!.slotUtc!));
  const days = new Map<string, Episode[]>();
  for (const e of dated) days.set(fmtDay(e.publish!.slotUtc!), [...(days.get(fmtDay(e.publish!.slotUtc!)) ?? []), e]);
  const row = (e: Episode, when?: string) => (
    <li key={e.id}>
      <Link to={`/e/${e.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/40">
        <Thumb ep={e} className="w-9" />
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">Ep {e.number} · {e.title.replace(/\s*\|\s*The Last Formula.*$/i, "")}</span><span className="block text-xs text-muted-foreground">{when ?? e.step}</span></span>
        <span className="flex gap-2"><PlatformDot kind="instagram" p={e.publish?.ig} /><PlatformDot kind="youtube" p={e.publish?.yt} /></span>
        <ChevronRight className="size-4 text-muted-foreground" />
      </Link>
    </li>
  );
  return (
    <div className="flex flex-col gap-4">
      {open.length > 0 && <Card className="gap-0 py-0"><div className="px-4 pb-2 pt-4 text-xs uppercase tracking-wider text-muted-foreground">Not scheduled yet</div><ul className="divide-y border-t">{open.map((e) => row(e))}</ul></Card>}
      {[...days].map(([day, eps]) => (
        <Card key={day} className="gap-0 py-0"><div className="px-4 pb-2 pt-4 text-xs uppercase tracking-wider text-muted-foreground">{day}</div>
          <ul className="divide-y border-t">{eps.map((e) => row(e, `${fmtTime(e.publish!.slotUtc!)} · ${e.stage === "live" ? "Live" : "Scheduled"}`))}</ul></Card>
      ))}
    </div>
  );
}

export default function Episodes() {
  const { episodes } = useStudio();
  const [view, setView] = useState<"list" | "calendar">("list");
  return (
    <Page title="Episodes" actions={
      <ToggleGroup value={[view]} onValueChange={(v) => v[0] && setView(v[0] as typeof view)} variant="outline" size="sm" aria-label="View">
        <ToggleGroupItem value="list" aria-label="List"><List /></ToggleGroupItem>
        <ToggleGroupItem value="calendar" aria-label="Calendar"><CalendarDays /></ToggleGroupItem>
      </ToggleGroup>
    }>
      {view === "list" ? <EpisodeTable episodes={episodes} title={`${episodes.length} episodes`} /> : <Calendar episodes={episodes} />}
    </Page>
  );
}
