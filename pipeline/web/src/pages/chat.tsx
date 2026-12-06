import { Link, useParams } from "react-router-dom";
import { ChevronRight, MessageSquare } from "lucide-react";
import { Page } from "@/components/layout";
import { Card } from "@/components/ui/card";
import { Chat } from "@/components/chat";
import { StageBadge, Thumb } from "@/components/brand";
import { useStudio } from "@/store";

/** Inbox: the general thread on top, one thread per episode below. */
export default function ChatPage() {
  const { ep } = useParams();
  const { active, series, episodes } = useStudio();
  const sid = active?.id ?? series[0]?.id ?? "tlf";
  if (ep) {
    const e = episodes.find((x) => x.id === ep);
    return (
      <Page title={ep === "general" || !e ? "Studio notes" : `Ep ${e.number}`} back="/chat">
        <Chat series={e?.series ?? sid} ep={ep} episode={e} title={ep === "general" || !e ? "Studio notes" : `About Ep ${e.number}`} />
      </Page>
    );
  }
  const sorted = [...episodes].sort((a, b) => b.number - a.number);
  return (
    <Page title="Chat">
      <Card className="gap-0 py-0">
        <ul className="divide-y">
          <li>
            <Link to="/chat/general" className="flex items-center gap-3 px-4 py-3.5 hover:bg-muted/40">
              <span className="grid size-9 place-items-center rounded-full bg-brand/15 text-brand"><MessageSquare className="size-4" /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-medium">Studio notes</span><span className="block text-xs text-muted-foreground">General requests and questions</span></span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          </li>
          {sorted.map((e) => (
            <li key={e.id}>
              <Link to={`/chat/${e.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-muted/40">
                <Thumb ep={e} className="w-9" />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">Ep {e.number} · {e.title.replace(/\s*\|\s*The Last Formula.*$/i, "")}</span><span className="mt-1 block"><StageBadge ep={e} /></span></span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </Page>
  );
}
