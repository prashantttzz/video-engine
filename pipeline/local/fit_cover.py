# Fit a ChatGPT cover (any size, usually 1024x1536 = 2:3) to our cover sizes, same as the Ep 1 / Ep 2 covers.
#   .venv/bin/python pipeline/local/fit_cover.py <chatgpt.png> <out dir> [--mode gridsafe|crop] [--x 0.5]
# -> cover_1080x1920.jpg (9:16 reel cover + YouTube Shorts thumbnail, < 2 MB)
#    grid_1080x1440.jpg  (3:4 Instagram profile grid)
#    check.jpg           (both side by side, to look at before posting)
# Grid-safe like the Ep 2 / Ep 5 covers: Instagram's profile grid shows only the middle 1080x1440 of the reel cover,
# so the picture keeps its full width (no zoom), its top (logo) sits at the top of that band, and the strips above
# and below are filled with a soft, darkened mirror of its own edges. A 2:3 image loses only the bottom ~10% on the grid.
# --mode crop: the old behaviour (fill 9:16 by trimming the sides; the grid then looks zoomed in).
# --x: horizontal centre of the crop-mode 9:16 crop (0 left .. 1 right).
import argparse
import io
import os

from PIL import Image, ImageDraw, ImageFilter

W, H = 1080, 1920


def crop_to(im, aspect, fx, fy):
    """largest crop of `im` with width/height == aspect; fx/fy place it inside the slack (0..1)"""
    w, h = im.size
    if w / h > aspect:
        cw, ch = round(h * aspect), h
    else:
        cw, ch = w, round(w / aspect)
    x, y = round((w - cw) * fx), round((h - ch) * fy)
    return im.crop((x, y, x + cw, y + ch))


def fit(im, size):
    out = im.resize(size, Image.LANCZOS)
    if size[0] > im.size[0]:  # upscaled: give the edges back a little bite
        out = out.filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
    return out


def gridsafe(src):
    """the picture at full width, its top at the top of the middle 1080x1440 band (where the logo is), and the
    strips above and below filled with a mirrored, blurred, darkened copy of its own edge"""
    k = W / src.width
    pw, ph = W, round(src.height * k)
    if ph > H:  # taller than 9:16: fall back to fitting the height
        k = H / src.height
        pw, ph = round(src.width * k), H
    pic = fit(src, (pw, ph))
    y0 = 240 - round(0.01 * ph) if ph > 1440 else 240 + (1440 - ph) // 2
    y0 = max(0, min(y0, H - ph))
    bg = Image.new("RGB", (W, H), (4, 6, 14))
    flip = pic.transpose(Image.FLIP_TOP_BOTTOM)
    if y0 > 0:  # mirror of the top edge, growing darker upwards
        bg.paste(flip.crop((0, ph - y0, pw, ph)), ((W - pw) // 2, 0))
    if y0 + ph < H:
        bg.paste(flip.crop((0, 0, pw, H - y0 - ph)), ((W - pw) // 2, y0 + ph))
    bg = bg.filter(ImageFilter.GaussianBlur(28))
    shade = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(shade)
    for y in range(H):
        dist = y0 - y if y < y0 else y - (y0 + ph) if y >= y0 + ph else 0
        d.line([(0, y), (W, y)], fill=min(255, round(90 + 165 * dist / 240)) if dist else 0)
    bg = Image.composite(Image.new("RGB", (W, H), (4, 6, 14)), bg, shade)
    f = 28  # soft seam
    mask = Image.new("L", (pw, ph), 0)
    ImageDraw.Draw(mask).rectangle((0, f if y0 > 0 else 0, pw, ph - (f if y0 + ph < H else 0)), fill=255)
    bg.paste(pic, ((W - pw) // 2, y0), mask.filter(ImageFilter.GaussianBlur(f / 2)))
    return bg


def save_under(im, path, limit=2_000_000):
    for q in (95, 92, 90, 88, 85, 82, 80):
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=q, optimize=True, progressive=True)
        if buf.tell() <= limit:
            break
    with open(path, "wb") as f:
        f.write(buf.getvalue())
    return q, buf.tell()


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("src")
    p.add_argument("out")
    p.add_argument("--x", type=float, default=0.5)
    p.add_argument("--mode", choices=["gridsafe", "crop"], default="gridsafe")
    o = p.parse_args()
    os.makedirs(o.out, exist_ok=True)
    src = Image.open(o.src).convert("RGB")
    cover = gridsafe(src) if o.mode == "gridsafe" else fit(crop_to(src, W / H, o.x, 0.5), (W, H))
    grid = cover.crop((0, 240, W, 240 + 1440))  # exactly what the Instagram grid shows of the reel cover
    q, n = save_under(cover, os.path.join(o.out, "cover_1080x1920.jpg"))
    grid.save(os.path.join(o.out, "grid_1080x1440.jpg"), quality=92, optimize=True)
    check = Image.new("RGB", (W + 40 + 1080, H), (24, 24, 24))
    check.paste(cover, (0, 0))
    check.paste(grid, (W + 40, (H - 1440) // 2))
    check.resize((check.width // 2, check.height // 2), Image.LANCZOS).save(os.path.join(o.out, "check.jpg"), quality=85)
    print(f"{o.src} {src.size[0]}x{src.size[1]} -> cover 1080x1920 (q{q}, {n / 1e6:.2f} MB), grid 1080x1440, check.jpg in {o.out}")
