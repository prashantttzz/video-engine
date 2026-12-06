import { useMemo, useState } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { Page } from "@/components/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useStudio } from "@/store";
import { useDoc } from "@/lib/docs";

const TABS = {
  canon: { label: "Canon", hint: "What has happened on screen so far, what stays hidden until later, and the rules against drift. Every script and build reads this first." },
  lessons: { label: "Lessons", hint: "Rules learned from your numbers, trends and feedback. The writer and the builder follow them." },
  bible: { label: "Bible", hint: "The whole story, from Episode 1 to the finale." },
} as const;
type T = keyof typeof TABS;

function Markdown({ text }: { text: string }) {
  const html = useMemo(() => DOMPurify.sanitize(marked.parse(text, { async: false, gfm: true }) as string), [text]);
  return <div className="md" dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function Story() {
  const { active, series } = useStudio();
  const sid = active?.id ?? series[0]?.id;
  const [t, setT] = useState<T>("canon");
  const doc = useDoc(sid, t);
  return (
    <Page title="Story" back="/more">
      <Tabs value={t} onValueChange={(v) => setT(v as T)}>
        <TabsList>{(Object.keys(TABS) as T[]).map((k) => <TabsTrigger key={k} value={k} className="px-3">{TABS[k].label}</TabsTrigger>)}</TabsList>
      </Tabs>
      <Card>
        <CardHeader><CardTitle>{TABS[t].label}</CardTitle><CardDescription>{TABS[t].hint}</CardDescription></CardHeader>
        <CardContent>
          {doc.loading ? <Skeleton className="h-96" /> : doc.data ? <Markdown text={doc.data} /> : <p className="text-sm text-muted-foreground">Not synced yet. It appears when the laptop is next on.</p>}
        </CardContent>
      </Card>
    </Page>
  );
}
