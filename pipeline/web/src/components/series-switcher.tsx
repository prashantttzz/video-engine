import { useState } from "react";
import { Check, ChevronDown, Plus } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useStudio } from "@/store";
import { AddSeriesDialog } from "@/components/add-series";

/** Header chip: the active series, with a menu to switch or add one. */
export function SeriesSwitcher() {
  const { series, active, seriesId, setSeriesId } = useStudio();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="flex h-9 max-w-44 items-center gap-2 rounded-full border bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="size-2.5 shrink-0 rounded-full bg-brand" />
          <span className="truncate">{active?.name ?? "All series"}</span>
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="min-w-56" align="end" sideOffset={6}>
          <DropdownMenuGroup>
            <DropdownMenuLabel className="text-xs text-muted-foreground">Series</DropdownMenuLabel>
            {series.map((s) => (
              <DropdownMenuItem key={s.id} onClick={() => setSeriesId(s.id)} className="gap-2.5 p-2">
                <span className="size-2.5 rounded-full" style={{ background: s.accent }} />
                <span className="flex-1 truncate">{s.name}</span>
                {seriesId === s.id && <Check className="size-4" />}
              </DropdownMenuItem>
            ))}
            {series.length > 1 && (
              <DropdownMenuItem onClick={() => setSeriesId("all")} className="gap-2.5 p-2">
                <span className="size-2.5 rounded-full bg-muted-foreground" />
                <span className="flex-1">All series</span>
                {seriesId === "all" && <Check className="size-4" />}
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setAdding(true)} className="gap-2.5 p-2">
            <span className="grid size-5 place-items-center rounded-md border"><Plus className="size-3.5" /></span>
            Add series
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AddSeriesDialog open={adding} onOpenChange={setAdding} />
    </>
  );
}
