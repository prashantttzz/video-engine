import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, ChartNoAxesColumn, Ellipsis, Film, House, MessageSquare } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SeriesSwitcher } from "@/components/series-switcher";
import { useStudio } from "@/store";
import { cn } from "@/lib/utils";

const MORE = ["/more", "/story", "/usage", "/settings"];
const TABS = [
  { to: "/", label: "Home", Icon: House, on: (p: string) => p === "/" },
  { to: "/episodes", label: "Episodes", Icon: Film, on: (p: string) => p.startsWith("/episodes") || p.startsWith("/e/") },
  { to: "/insights", label: "Insights", Icon: ChartNoAxesColumn, on: (p: string) => p.startsWith("/insights") },
  { to: "/chat", label: "Chat", Icon: MessageSquare, on: (p: string) => p.startsWith("/chat") },
  { to: "/more", label: "More", Icon: Ellipsis, on: (p: string) => MORE.some((m) => p.startsWith(m)) },
];

function TabBar() {
  const { pathname } = useLocation();
  const { state, seriesId } = useStudio();
  const needs = (state?.needs ?? []).filter((n) => seriesId === "all" || n.series === seriesId).length;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur" aria-label="Main">
      <ul className="mx-auto grid max-w-3xl grid-cols-5">
        {TABS.map(({ to, label, Icon, on }) => {
          const active = on(pathname);
          return (
            <li key={to}>
              <Link to={to} aria-current={active ? "page" : undefined} className={cn("flex h-16 flex-col items-center justify-center gap-1 text-xs", active ? "text-brand" : "text-muted-foreground")}>
                <span className="relative">
                  <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} />
                  {to === "/" && needs > 0 && <span className="absolute -right-1.5 -top-1 grid size-4 place-items-center rounded-full bg-warning text-[10px] font-semibold text-background">{needs}</span>}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Phone-first shell: slim header (title + series), page content, bottom tab bar. */
export function Page({ title, actions, back, children }: { title: string; actions?: ReactNode; back?: string; children: ReactNode }) {
  return (
    <TooltipProvider>
      <div className="min-h-svh bg-background">
        <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-4">
            {back && <Link to={back} aria-label="Back" className="-ml-2 grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-muted"><ArrowLeft className="size-5" /></Link>}
            <h1 className="flex-1 truncate text-lg font-semibold">{title}</h1>
            {actions}
            {!back && <SeriesSwitcher />}
          </div>
        </header>
        <main className="@container/main mx-auto flex max-w-3xl flex-col gap-5 p-4 pb-28">{children}</main>
        <TabBar />
      </div>
    </TooltipProvider>
  );
}
