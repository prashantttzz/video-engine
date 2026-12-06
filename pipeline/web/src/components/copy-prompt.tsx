import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDoc } from "@/lib/docs";
import type { Episode } from "@/types";

/** One tap copies this episode's ChatGPT thumbnail prompt. The text is fetched ahead, so copying works on phones. */
export function CopyPrompt({ ep, size = "default", className }: { ep: Episode; size?: "default" | "sm"; className?: string }) {
  const [text, setText] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => { if (ep.hasPrompt) getDoc(ep.series, `prompt-${ep.id}`).then(setText).catch(() => undefined); }, [ep.id, ep.series, ep.hasPrompt]);
  if (!ep.hasPrompt) return null;
  const copy = async () => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setDone(true);
    setTimeout(() => setDone(false), 1800);
  };
  return (
    <Button variant="outline" size={size} onClick={copy} disabled={!text} className={className}>
      {done ? <Check className="text-success" /> : <Copy />}{done ? "Prompt copied" : "Copy thumbnail prompt"}
    </Button>
  );
}
