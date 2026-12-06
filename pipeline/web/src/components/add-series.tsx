import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { postJson } from "@/lib/docs";

const SWATCHES = ["#63f3ff", "#a78bfa", "#f472b6", "#fbbf24", "#34d399", "#fb7185", "#60a5fa"];

/** A new series = its own channels, colour, canon and lessons. The laptop creates the folder the next time it's on. */
export function AddSeriesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [f, setF] = useState({ name: "", tagline: "", accent: SWATCHES[1], youtube: "", instagram: "" });
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("busy");
    try { const r = await postJson("/web/series", f); setState(r.error ? "error" : "done"); } catch { setState("error"); }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => (onOpenChange(o), !o && setState("idle"))}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a series</DialogTitle>
          <DialogDescription>Each series has its own channels, colour, story canon and lessons. Episodes, insights and trends are kept separate.</DialogDescription>
        </DialogHeader>
        {state === "done" ? (
          <p className="flex items-center gap-2 py-4 text-sm text-success"><Check className="size-4" />Created when the laptop is next on. It appears in the series menu.</p>
        ) : (
          <form id="add-series" onSubmit={submit} className="grid gap-4">
            <div className="grid gap-2"><Label htmlFor="sn">Name</Label><Input id="sn" required value={f.name} onChange={set("name")} placeholder="e.g. The Silent Choir" className="h-10" /></div>
            <div className="grid gap-2"><Label htmlFor="st">One line about it</Label><Input id="st" value={f.tagline} onChange={set("tagline")} placeholder="Horror · 60-second episodes" className="h-10" /></div>
            <div className="grid gap-2">
              <Label>Colour</Label>
              <div className="flex gap-2">
                {SWATCHES.map((c) => (
                  <button type="button" key={c} onClick={() => setF({ ...f, accent: c })} aria-label={`Colour ${c}`} className="grid size-8 place-items-center rounded-full ring-offset-2 ring-offset-background" style={{ background: c, boxShadow: f.accent === c ? `0 0 0 2px var(--background), 0 0 0 4px ${c}` : undefined }}>
                    {f.accent === c && <Check className="size-4 text-black/70" />}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2"><Label htmlFor="sy">YouTube channel</Label><Input id="sy" value={f.youtube} onChange={set("youtube")} placeholder="Channel name" className="h-10" /></div>
              <div className="grid gap-2"><Label htmlFor="si">Instagram</Label><Input id="si" value={f.instagram} onChange={set("instagram")} placeholder="@handle" className="h-10" /></div>
            </div>
            {state === "error" && <p className="text-sm text-destructive">Couldn't create it. Try again.</p>}
          </form>
        )}
        <DialogFooter>
          {state === "done" ? <Button onClick={() => onOpenChange(false)}>Done</Button> : <Button type="submit" form="add-series" disabled={!f.name.trim() || state === "busy"}>{state === "busy" && <Loader2 className="animate-spin" />}Create series</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
