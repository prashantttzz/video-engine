import type { StudioState } from "./types";

// Fixture used with ?demo (design review, screenshots). Real titles and numbers from the channel.
const iso = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();
export const demoState = (): StudioState => ({
  now: new Date().toISOString(),
  series: [
    { id: "tlf", name: "The Last Formula", tagline: "Dark fantasy · 90-second episodes", accent: "#63f3ff", channels: { youtube: "The Town Files", instagram: "@thetownfile" } },
  ],
  agent: { job: { type: "build", ep: "e04" } },
  episodes: [
    { id: "e04", series: "tlf", number: 4, title: "A Hundred Years of Silence", stage: "build", step: "Checking shots · round 1 of 3", progress: 0.46, words: 276 },
    { id: "e03", series: "tlf", number: 3, title: "They Want a Hundred Drops of His Blood", stage: "post", step: "Scheduled", needsYou: "Upload to YouTube",
      publish: { slotUtc: iso(5), ig: { state: "scheduled" }, yt: { state: "needs-upload", manual: true } } },
    { id: "e02", series: "tlf", number: 2, title: "The crystal worked. That was the problem.", stage: "live", step: "Live",
      publish: { slotUtc: iso(-22), ig: { state: "live", permalink: "#" }, yt: { state: "live", videoId: "x" } }, metrics: { views: 2006, completionPct: 55, shares: 8 } },
    { id: "e01", series: "tlf", number: 1, title: "The walls were never built to keep the monsters out", stage: "live", step: "Live",
      publish: { slotUtc: iso(-46), ig: { state: "live", permalink: "#" }, yt: { state: "live", videoId: "y" } }, metrics: { views: 212, completionPct: 39, shares: 0 } },
  ],
  needs: [{ ep: "e03", series: "tlf", title: "They Want a Hundred Drops of His Blood", number: 3, action: "Upload to YouTube", stage: "post", due: iso(5) }],
  insights: null,
  usage: { ops: { a: 14, b: 9 } },
});

// Review page fixture for ?demo
export const demoPackage = (id: string) => ({
  bestSlot: new Date(Date.now() + 5 * 3600_000).toISOString(),
  pkg: id === "e04" || id === "e03" ? {
    id, status: "pending" as const, title: "The Monster Bowed to Him Like a King | The Last Formula Ep 4",
    meta: { qa: "87 s · −14.4 LUFS · captions in the safe area.\nShot 31 (blackout) is planned.", durationS: 87, igPinned: "Who did the Nameless think Elias was? 👇" },
    ig: { caption: "It climbed the wall. It walked past everyone. Then it bowed to Elias. 👁️\n\nNobody had killed a Nameless in a hundred years.\n\nTHE LAST FORMULA · Episode 4\n#TheLastFormula #DarkFantasy #Animation", customCover: false },
    yt: { manual: true, title: "The Monster Bowed to Him Like a King | The Last Formula Ep 4", description: "Seven cities hide behind walls powered by a blue crystal…", tags: ["the last formula", "dark fantasy animation"], done: false },
    video: null, cover: `/app/demo/${id}.jpg`,
  } : null,
});

// synced documents for ?demo (real files are fetched from the cloud)
export function demoDoc(name: string): string | null {
  if (name.startsWith("prompt-")) return "Create a cover for this episode in the same art style as the attached covers…";
  if (name === "jobs") return JSON.stringify([
    { type: "build", ep: "e04", startedAt: new Date(Date.now() - 7.2e6).toISOString(), endedAt: new Date(Date.now() - 3.6e6).toISOString(), ok: true, minutes: 48 },
    { type: "report", ep: "2026-11-24", startedAt: new Date(Date.now() - 4e6).toISOString(), endedAt: new Date(Date.now() - 3.8e6).toISOString(), ok: true, minutes: 3.1 },
    { type: "script", ep: "e04", startedAt: new Date(Date.now() - 9e6).toISOString(), endedAt: new Date(Date.now() - 8.6e6).toISOString(), ok: true, minutes: 6.2 },
  ]);
  if (name.startsWith("script-")) return JSON.stringify({ script: "\"They always stop,\" the guard laughs.\nNot this time.\nOn the fourth night, the bells ring.", notes: null, approved: false });
  if (name === "canon" || name === "lessons" || name === "bible") return `# ${name}\n\nDemo text. The real file is synced from the laptop.\n\n## Section\n- A point\n- Another point`;
  return null;
}
