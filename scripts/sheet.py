"""Contact sheet of still frames (Step 11). usage: .venv/bin/python scripts/sheet.py <stills dir or prefix> <out.jpg> [cols]
Labels each tile with the frame number parsed from the file name."""
import glob, os, re, sys
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 6
files = sorted(glob.glob(os.path.join(src, "*.jpg")) + glob.glob(os.path.join(src, "*.png")) if os.path.isdir(src) else glob.glob(src + "*"),
               key=lambda p: int((re.findall(r"(\d+)\.\w+$", p) or ["0"])[0]))
if not files: sys.exit("no stills found")
tw = 270; im0 = Image.open(files[0]); th = round(tw * im0.height / im0.width)
rows = (len(files) + cols - 1) // cols
sheet = Image.new("RGB", (cols * tw, rows * (th + 28)), (18, 18, 24))
d = ImageDraw.Draw(sheet)
for i, p in enumerate(files):
    x, y = (i % cols) * tw, (i // cols) * (th + 28)
    sheet.paste(Image.open(p).convert("RGB").resize((tw, th)), (x, y))
    d.text((x + 6, y + th + 6), f"f{(re.findall(r'(\d+)\.\w+$', p) or ['?'])[0]}", fill=(230, 230, 230))
sheet.save(out, quality=88); print(out, len(files), "frames")
