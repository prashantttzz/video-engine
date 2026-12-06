"""Camera + cut analysis of a reference video from pre-extracted gray frames.
usage: .venv/bin/python -I scripts/ref_motion.py <gray frames dir> <out.json>
Per frame pair: mean abs diff (cut detector) and a global affine fit (pan tx, ty, zoom s) from a 3x3 grid of
phase-correlation block shifts. Units: tx/ty as % of frame width/height per frame, s as % scale per frame."""
import glob, json, sys
import numpy as np
from PIL import Image

def load(p): return np.asarray(Image.open(p), dtype=np.float32) / 255

def pc(a, b):
    """phase correlation shift (dy, dx) of b relative to a, sub-pixel, + peak strength"""
    wy = np.hanning(a.shape[0])[:, None] * np.hanning(a.shape[1])[None, :]
    A, B = np.fft.fft2(a * wy), np.fft.fft2(b * wy)
    R = A * np.conj(B); R /= np.abs(R) + 1e-9
    r = np.fft.fftshift(np.real(np.fft.ifft2(R)))
    iy, ix = np.unravel_index(np.argmax(r), r.shape)
    def sub(m, i):
        if 0 < i < len(m) - 1:
            d = m[i - 1] - 2 * m[i] + m[i + 1]
            return (m[i - 1] - m[i + 1]) / (2 * d) if abs(d) > 1e-9 else 0
        return 0
    dy = iy - r.shape[0] // 2 + sub(r[:, ix], iy); dx = ix - r.shape[1] // 2 + sub(r[iy, :], ix)
    return -dy, -dx, float(r[iy, ix])

files = sorted(glob.glob(sys.argv[1] + "/*.png"))
fr = [load(p) for p in files]
H, W = fr[0].shape
gy, gx = 3, 3
bh, bw = H // gy, W // gx
cy = np.array([(i + .5) * bh - H / 2 for i in range(gy) for _ in range(gx)])
cx = np.array([(j + .5) * bw - W / 2 for _ in range(gy) for j in range(gx)])
out = []
for i in range(1, len(fr)):
    a, b = fr[i - 1], fr[i]
    diff = float(np.abs(a - b).mean())
    dys, dxs, ps = [], [], []
    for r in range(gy):
        for c in range(gx):
            sl = (slice(r * bh, (r + 1) * bh), slice(c * bw, (c + 1) * bw))
            dy, dx, p = pc(a[sl], b[sl]); dys.append(dy); dxs.append(dx); ps.append(p)
    dys, dxs, ps = map(np.array, (dys, dxs, ps))
    ok = ps > 0.08
    if ok.sum() >= 4 and diff < 0.12:
        # robust affine: dx = tx + s*cx, dy = ty + s*cy
        M = np.concatenate([np.stack([np.ones(ok.sum()), cx[ok]], 1), np.stack([np.ones(ok.sum()), cy[ok]], 1)])
        v = np.concatenate([dxs[ok], dys[ok]])
        # tx,ty separate, shared s
        X = np.zeros((2 * ok.sum(), 3)); X[:ok.sum(), 0] = 1; X[ok.sum():, 1] = 1; X[:ok.sum(), 2] = cx[ok]; X[ok.sum():, 2] = cy[ok]
        sol, *_ = np.linalg.lstsq(X, v, rcond=None)
        tx, ty, s = sol
    else:
        tx = ty = s = float("nan")
    out.append(dict(f=i, diff=diff, tx=float(tx / W * 100), ty=float(ty / H * 100), s=float(s * 100), conf=float(ps.mean())))
json.dump(out, open(sys.argv[2], "w"))
print(len(out), "pairs")
