# Per-frame voice features for lip animation: level (0..1) and a viseme per frame:
# M = closed, E = wide/thin (bright sounds: ee, s, t), O = round (dark sounds: oo, oh, w), A = open (vowels).
# Visemes are held at least 2 frames so the mouth does not flicker. usage: voice_fx.py voice.wav out.json [fps]
import io, json, subprocess, sys, wave
import numpy as np
from scipy import signal
voice, out = sys.argv[1], sys.argv[2]
FPS = int(sys.argv[3]) if len(sys.argv) > 3 else 30
SR = 16000
raw = subprocess.run(["bin/ffmpeg", "-v", "error", "-i", voice, "-f", "wav", "-acodec", "pcm_s16le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
with wave.open(io.BytesIO(raw)) as w:
    x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
hop = SR // FPS
n = len(x) // hop
lev, cen = np.zeros(n), np.zeros(n)
win = np.hanning(hop * 2)
for i in range(n):
    seg = x[max(0, i * hop - hop // 2): i * hop + hop + hop // 2]
    if len(seg) < hop * 2: seg = np.pad(seg, (0, hop * 2 - len(seg)))
    seg = seg[: hop * 2]
    lev[i] = np.sqrt(np.mean(seg ** 2))
    S = np.abs(np.fft.rfft(seg * win)); f = np.fft.rfftfreq(len(seg), 1 / SR)
    cen[i] = (S * f).sum() / (S.sum() + 1e-9)
ref = np.percentile(lev[lev > 1e-4], 95) if (lev > 1e-4).any() else 1
lv = np.clip(lev / ref, 0, 1) ** 0.8
lv = signal.savgol_filter(lv, 5, 2).clip(0, 1)
vis = []
for i in range(n):
    if lv[i] < 0.14: v = "M"
    elif cen[i] > 2500: v = "E"
    elif cen[i] < 1150: v = "O"
    else: v = "A"
    vis.append(v)
for i in range(1, n - 1):                     # hold: no single-frame shapes
    if vis[i] != vis[i - 1] and vis[i] != vis[i + 1]: vis[i] = vis[i - 1]
json.dump({"fps": FPS, "lev": [round(float(v), 3) for v in lv], "vis": "".join(vis)}, open(out, "w"))
from collections import Counter
print(n, "frames", dict(Counter(vis)))
