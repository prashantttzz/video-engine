import { Link } from "react-router-dom";
import { BookOpen, ChevronRight, Gauge, Settings2 } from "lucide-react";
import { Page } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { EngineCard } from "@/components/engine";

const ITEMS = [
  { to: "/story", label: "Story", hint: "Bible, canon and lessons", Icon: BookOpen },
  { to: "/usage", label: "Usage and limits", hint: "Claude plan and Cloudflare free tier", Icon: Gauge },
  { to: "/settings", label: "Settings", hint: "Posting times, models, series", Icon: Settings2 },
];

export default function More() {
  return (
    <Page title="More">
      <Card className="gap-0 py-0">
        <ul className="divide-y">
          {ITEMS.map(({ to, label, hint, Icon }) => (
            <li key={to}>
              <Link to={to} className="flex items-center gap-3 px-4 py-3.5 hover:bg-muted/40">
                <span className="grid size-9 place-items-center rounded-full bg-muted"><Icon className="size-4" /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{label}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <EngineCard />
    </Page>
  );
}
