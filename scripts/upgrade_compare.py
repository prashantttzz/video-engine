"""Old vs new side-by-side stills from two rendered pictures at the same frames (PIL; Remotion's ffmpeg has no hstack).
usage: .venv/bin/python -I scripts/upgrade_compare.py <old.mp4> <new.mp4> <out dir> <f1,f2,...> [tile width=360]"""
import os, subprocess, sys
from PIL import Image, ImageDraw
old, new, out, frames = sys.argv[1], sys.argv[2], sys.argv[3], [int(x) for x in sys.argv[4].split(",")]
tw = int(sys.argv[5]) if len(sys.argv) > 5 else 360
os.makedirs(out, exist_ok=True)
FF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "bin", "ffmpeg")
def grab(src, f, dst):
    subprocess.run([FF, "-loglevel", "error", "-y", "-ss", f"{f / 30:.4f}", "-i", src, "-frames:v", "1", dst], check=True)
    return Image.open(dst).convert("RGB")
pairs = []
for f in frames:
    a = grab(old, f, f"{out}/old_{f}.png"); b = grab(new, f, f"{out}/new_{f}.png")
    th = round(tw * a.height / a.width); im = Image.new("RGB", (tw * 2 + 12, th + 30), (18, 18, 24))
    im.paste(a.resize((tw, th)), (0, 30)); im.paste(b.resize((tw, th)), (tw + 12, 30))
    d = ImageDraw.Draw(im); d.text((8, 8), f"today  f{f}", fill=(230, 230, 230)); d.text((tw + 20, 8), f"premium v3  f{f}", fill=(120, 240, 255))
    im.save(f"{out}/cmp_{f}.jpg", quality=90); pairs.append(im)
cols = 3; W, H = pairs[0].size; rows = (len(pairs) + cols - 1) // cols
sheet = Image.new("RGB", (W * cols, H * rows), (18, 18, 24))
for i, p in enumerate(pairs): sheet.paste(p, ((i % cols) * W, (i // cols) * H))
sheet.save(f"{out}/compare_sheet.jpg", quality=88); print(out, len(pairs))
