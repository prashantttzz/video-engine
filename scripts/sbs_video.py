"""Side-by-side video of two clips of the same length (labels on top), for A/B review.
usage: .venv/bin/python -I scripts/sbs_video.py <a.mp4> <b.mp4> <out.mp4> "<label a>" "<label b>"
Uses bin/ffmpeg (Remotion's build has no hstack filter, so frames are composed with Pillow)."""
import os, subprocess, sys, tempfile, glob
from PIL import Image, ImageDraw, ImageFont
a, b, out, la, lb = sys.argv[1:6]
ff = os.path.join(os.path.dirname(__file__), "..", "bin", "ffmpeg")
with tempfile.TemporaryDirectory(dir=os.path.expanduser("~/.cache")) as t:
    for n, src in (("a", a), ("b", b)):
        os.makedirs(f"{t}/{n}"); subprocess.run([ff, "-hide_banner", "-loglevel", "error", "-i", src, f"{t}/{n}/%05d.png"], check=True)
    fa, fb = sorted(glob.glob(f"{t}/a/*.png")), sorted(glob.glob(f"{t}/b/*.png"))
    os.makedirs(f"{t}/o")
    try: font = ImageFont.truetype("DejaVuSans-Bold.ttf", 26)
    except OSError: font = ImageFont.load_default()
    for i, (p, q) in enumerate(zip(fa, fb)):
        A, B = Image.open(p).convert("RGB"), Image.open(q).convert("RGB")
        W, H = A.width, A.height; o = Image.new("RGB", (2 * W + 12, H + 44), (16, 16, 20))
        o.paste(A, (0, 44)); o.paste(B, (W + 12, 44)); d = ImageDraw.Draw(o)
        d.text((10, 8), la, fill=(235, 235, 235), font=font); d.text((W + 22, 8), lb, fill=(120, 240, 255), font=font)
        o.save(f"{t}/o/{i:05d}.png")
    subprocess.run([ff, "-hide_banner", "-loglevel", "error", "-y", "-framerate", "30", "-i", f"{t}/o/%05d.png",
                    "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", out], check=True)
print(out, len(fa), "frames")
