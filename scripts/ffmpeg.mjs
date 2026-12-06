// Runs the ffmpeg/ffprobe bundled with Remotion (ffmpeg 7.1, x264/x265/vp9/aac/mp3).
// Usage: npm run ffmpeg -- -i in.mp4 -vf scale=1280:-2 out.mp4
//        npm run ffmpeg -- probe in.mp4
import { spawnSync } from "node:child_process";

const [first, ...rest] = process.argv.slice(2);
const args =
  first === "probe" ? ["remotion", "ffprobe", ...rest] : ["remotion", "ffmpeg", first, ...rest].filter(Boolean);
const r = spawnSync("npx", args, { stdio: "inherit" });
process.exit(r.status ?? 1);
