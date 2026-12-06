# Auto cover for an episode: a clean full-res frame + colour punch + the series logo with the episode number.
#   .venv/bin/python pipeline/local/thumbs.py <frame.png> <episode number> <out dir> [--focus 0.6]
# -> cover_1080x1920.jpg (Instagram reel cover + YouTube Shorts thumbnail, < 2 MB)
#    grid_1080x1440.jpg  (Instagram profile-grid crop, logo kept inside)
# The logo is cut from the owner's Ep 2 cover; the "EPISODE 2" plaque text is repainted with the new number.
# --focus: vertical centre of interest in the frame (0 top .. 1 bottom) for the slight zoom.
import argparse
import os

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LOGO_SRC = os.path.join(ROOT, "shorts/e01p2b/thumbs/final/reel_cover_9x16_gridsafe.jpg")
LOGO_BOX = (260, 240, 860, 660)  # logo + plaque in the Ep 2 cover
PLAQUE_TEXT = (178, 336, 424, 392)  # "EPISODE 2" inside the crop
FONT = "/usr/share/fonts/opentype/urw-base35/C059-Bold.otf"
W, H = 1080, 1920


def inpaint(img, mask, sig=5):
    a = np.asarray(img).astype(np.float64)
    keep = (~mask).astype(np.float64)
    out = a.copy()
    for s in (sig * 4, sig * 2, sig):
        num = np.stack([ndimage.gaussian_filter(out[..., c] * keep, s) for c in range(3)], -1)
        den = ndimage.gaussian_filter(keep, s)[..., None]
        out[mask] = (num / np.maximum(den, 1e-6))[mask]
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def logo(ep):
    crop = Image.open(LOGO_SRC).convert("RGB").crop(LOGO_BOX)
    a = np.asarray(crop).astype(int)
    x0, y0, x1, y1 = PLAQUE_TEXT
    box = np.zeros(a.shape[:2], bool)
    box[y0:y1, x0:x1] = True
    ink = box & (a.sum(-1) < 330)  # dark lettering on the gold plaque
    crop = inpaint(crop, ndimage.binary_dilation(ink, iterations=3))
    d = ImageDraw.Draw(crop)
    text = f"EPISODE {ep}"
    size = 44
    while True:
        f = ImageFont.truetype(FONT, size)
        l, t, r, b = d.textbbox((0, 0), text, font=f)
        if r - l <= (x1 - x0) - 10 or size < 20:
            break
        size -= 2
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    d.text((cx - (r - l) / 2 - l, cy - (b - t) / 2 - t + 1), text, font=f, fill=(46, 26, 12))
    # mask: bright lettering + gold plaque, holes (dark cracks inside letters) filled, navy backdrop dropped
    c = np.asarray(crop).astype(float)
    lum = c.mean(-1)
    gold = np.clip((c[..., 0] - c[..., 2] - 25) / 30, 0, 1) * (lum > 70)
    m = np.maximum(np.clip((lum - 62) / 40, 0, 1), gold)
    solid = ndimage.binary_fill_holes(ndimage.binary_closing(m > 0.5, iterations=4))
    m = np.maximum(m, solid.astype(float))
    m = ndimage.gaussian_filter(m, 1.2)
    yy, xx = np.mgrid[0 : m.shape[0], 0 : m.shape[1]]
    edge = np.clip(np.minimum.reduce([xx, yy, m.shape[1] - 1 - xx, m.shape[0] - 1 - yy]) / 12, 0, 1)
    return crop, Image.fromarray((m * edge * 255).astype(np.uint8))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("frame")
    ap.add_argument("ep", type=int)
    ap.add_argument("out")
    ap.add_argument("--focus", type=float, default=0.6)
    ap.add_argument("--drop", type=float, default=0.2, help="push the frame down by this fraction of the height (blurred fill above)")
    o = ap.parse_args()
    os.makedirs(o.out, exist_ok=True)

    src = Image.open(o.frame).convert("RGB")
    s = max(W / src.width, H / src.height) * 1.06  # slight push-in
    src = src.resize((round(src.width * s), round(src.height * s)), Image.LANCZOS)
    left = (src.width - W) // 2
    top = int(np.clip(o.focus * src.height - H * 0.62, 0, src.height - H))
    src = src.crop((left, top, left + W, top + H))
    # push the picture down so faces sit under the logo; fill the top with a blurred, stretched copy
    drop = int(H * o.drop)
    blur_top = src.filter(ImageFilter.GaussianBlur(28))
    sharp = blur_top.copy()
    sharp.paste(src.crop((0, 0, W, H - drop)), (0, drop))
    fade = np.clip((np.arange(H) - drop) / 160, 0, 1)[:, None].repeat(W, 1)
    im = Image.composite(sharp, blur_top, Image.fromarray((fade * 255).astype(np.uint8)))
    im = ImageEnhance.Contrast(im).enhance(1.12)
    im = ImageEnhance.Color(im).enhance(1.22)

    a = np.asarray(im).astype(float) / 255
    yy, xx = np.mgrid[0:H, 0:W]
    r = np.hypot((xx - W / 2) / (W * 0.75), (yy - H * 0.55) / (H * 0.62))
    a *= (1 - 0.42 * np.clip(r - 0.35, 0, 1) ** 1.4)[..., None]  # vignette
    top_shade = np.clip(1 - yy / (H * 0.42), 0, 1) ** 1.3  # darken behind the logo
    a *= (1 - 0.72 * top_shade)[..., None]
    a = a * (1 - 0.35 * top_shade[..., None]) + np.array([0.05, 0.06, 0.16]) * 0.35 * top_shade[..., None]
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))

    lg, mask = logo(o.ep)
    sc = 1.2
    lg = lg.resize((round(lg.width * sc), round(lg.height * sc)), Image.LANCZOS)
    mask = mask.resize(lg.size, Image.LANCZOS)
    glow = Image.new("RGB", lg.size, (60, 200, 255))
    gmask = mask.filter(ImageFilter.GaussianBlur(26)).point(lambda v: int(v * 0.35))
    pos = ((W - lg.width) // 2, 262)
    im.paste(glow, pos, gmask)
    im.paste(lg, pos, mask)

    cover = os.path.join(o.out, "cover_1080x1920.jpg")
    q = 93
    while True:
        im.save(cover, quality=q, optimize=True, progressive=True)
        if os.path.getsize(cover) < 1_900_000 or q < 70:
            break
        q -= 4
    im.crop((0, 240, W, 240 + 1440)).save(os.path.join(o.out, "grid_1080x1440.jpg"), quality=92, optimize=True)
    print(cover)


if __name__ == "__main__":
    main()
