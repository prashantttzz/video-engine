"""Camera-move QA, two tests over each shot's first frames (run on a 0.5-scale preview before the full render):
  BLOCKED - near-black share jumps vs a reference render without moves (something dark came in front of the lens)
  opening jump - the largest frame-to-frame change in the opening. This does NOT separate a lamp post wiping across
          the lens from a clean fast arc (Ep 05: bad 23/31 and clean 33/49 all scored ~21-26), so it only RANKS shots;
          look at the opening frames of the top 8 and fix bad ones with CAM_OVERRIDES "zoom" in story.ts.
usage: .venv/bin/python -I scripts/cam_qa.py <new.mp4> <ref.mp4> <story.ts> [frames per shot=10]"""
import os, re, subprocess, sys, tempfile
import numpy as np
from PIL import Image
new, ref, story = sys.argv[1:4]; N = int(sys.argv[4]) if len(sys.argv) > 4 else 10
src = open(story).read()
starts = [int(a) for a in re.findall(r'^\s*\[(\d+), "\w+", "\w+"\],', src, re.M)]
total = int(re.search(r"export const TOTAL = (\d+)", src).group(1)); starts.append(total)
ff = os.path.join(os.path.dirname(__file__), "..", "bin", "ffmpeg")
def frames(path, d):
    os.makedirs(d); subprocess.run([ff, "-hide_banner", "-loglevel", "error", "-i", path, "-vf", "scale=135:240,format=gray", f"{d}/%05d.png"], check=True)
    return d
with tempfile.TemporaryDirectory(dir=os.path.expanduser("~/.cache")) as t:
    A, B = frames(new, f"{t}/a"), frames(ref, f"{t}/b")
    dark = lambda d, f: (np.asarray(Image.open(f"{d}/{f + 1:05d}.png"), float) < 30).mean()
    bad, jumps = [], []
    for i in range(len(starts) - 1):
        a, b = starts[i], starts[i + 1]
        worst = max(dark(A, f) - dark(B, f) for f in range(a, min(b, a + N)))
        g = lambda f: np.asarray(Image.open(f"{A}/{f + 1:05d}.png"), float)
        jump = max((np.abs(g(f) - g(f - 1)).mean() for f in range(a + 1, min(b, a + N))), default=0)
        if worst > 0.2: bad.append(i + 1)
        jumps.append((jump, i + 1, a))
        print(f"shot {i + 1:2d} f{a:5d}  dark-share {worst:+.2f}  opening jump {jump:5.1f}  {'BLOCKED?' if worst > 0.2 else ''}")
    print("look at these openings (largest jumps):", ", ".join(f"shot {n} (f{a})" for _, n, a in sorted(jumps, reverse=True)[:8]))
print("blocked:", bad or "none")
