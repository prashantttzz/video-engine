// usage: SERVE=<bundle dir or http url> node scripts/lfstill_multi.mjs <comp> <jobs.json> [scale]
// jobs.json = [{ out, frame, input? }, ...]; one browser for all stills (use with a running `npm run dev` studio url or a prebuilt bundle)
import fs from "node:fs";
import path from "node:path";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
const [comp, jobsFile, scale = "0.5"] = process.argv.slice(2);
const serveUrl = /^https?:/.test(process.env.SERVE) ? process.env.SERVE : path.resolve(process.env.SERVE);
const chromiumOptions = { gl: process.env.GL || "vulkan" };
const browser = await openBrowser("chrome", { browserExecutable: null, chromiumOptions });
for (const j of JSON.parse(fs.readFileSync(jobsFile, "utf8"))) {
  const t0 = Date.now(), inputProps = j.input || {};
  const composition = await selectComposition({ serveUrl, id: comp, browserExecutable: null, chromiumOptions, inputProps });
  fs.mkdirSync(path.dirname(j.out), { recursive: true });
  await renderStill({ composition, serveUrl, frame: j.frame || 0, output: j.out, imageFormat: j.out.endsWith(".png") ? "png" : "jpeg", jpegQuality: j.out.endsWith(".png") ? undefined : 88, scale: Number(scale), inputProps,
    browserExecutable: null, chromiumOptions, timeoutInMilliseconds: 180000, puppeteerInstance: browser,
    onBrowserLog: (l) => { if (l.type === "error") console.log("[err]", l.text.slice(0, 300)); } });
  console.log("still", j.out, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
await browser.close({ silent: true });
