import fs from "node:fs";
process.env.TEMP = process.env.TMP = process.env.REMOTION_TMP; fs.mkdirSync(process.env.REMOTION_TMP, { recursive: true });
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
const [outDir, comp, frames, modes] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
for (const gl of modes.split(",")) {
  const chromiumOptions = { gl };
  const composition = await selectComposition({ serveUrl, id: comp, chromiumOptions });
  for (const f of frames.split(",").map(Number)) {
    const t0 = Date.now();
    await renderStill({ composition, serveUrl, frame: f, output: `${outDir}/${gl}_${f}.png`, imageFormat: "png", chromiumOptions, timeoutInMilliseconds: 240000,
      onBrowserLog: (l) => { if (l.type === "error") console.log(`[${gl} err]`, l.text.slice(0, 200)); } });
    console.log(gl.padEnd(10), "frame", f, ((Date.now() - t0) / 1000).toFixed(1) + "s");
  }
}
