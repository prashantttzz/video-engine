import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** A folded-away block: one tappable row, content only when open. */
export function Section({ title, hint, open, onToggle, children }: { title: string; hint?: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex h-12 w-full items-center gap-3 rounded-xl border bg-card px-4 text-left">
        <span className="flex-1 text-sm font-medium">{title}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && children}
    </div>
  );
}
