# Tighten a voiceover without touching the words: shorten the silences between words (cut from the quietest middle of
# each gap, 12 ms crossfades), keep chosen dramatic pauses, then an optional pitch-preserving tempo nudge (atempo).
# usage: tighten_voice.py voice.mp3 work/words.json out.wav [--pause 0.25] [--keep "answers.,home.,promise.\"" ] [--keep-len 0.55] [--tempo 1.03]
#        [--handoff-after "4,13,20" --handoff-len 0.55]   (speaker changes, from scripts/handoff_check.py --indices: the gap
#        after each listed word index is set to exactly handoff-len, padded with silence when the read was shorter)
import argparse, io, json, subprocess, wave
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument("voice"); ap.add_argument("words"); ap.add_argument("out")
ap.add_argument("--pause", type=float, default=0.25)
ap.add_argument("--keep", default="")            # comma list: words AFTER which the original (longer) pause is kept
ap.add_argument("--keep-len", type=float, default=0.55)
ap.add_argument("--tempo", type=float, default=1.0)
ap.add_argument("--handoff-after", default="")   # comma list of word indices: a new speaker starts after this word
ap.add_argument("--handoff-len", type=float, default=0.55)
a = ap.parse_args()
FF = "bin/ffmpeg"
SR = 48000
raw = subprocess.run([FF, "-v", "error", "-i", a.voice, "-f", "wav", "-acodec", "pcm_s16le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
with wave.open(io.BytesIO(raw)) as w:
    x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
words = json.load(open(a.words))
keep = {k.strip().lower() for k in a.keep.split(",") if k.strip()}
hand = {int(k) for k in a.handoff_after.split(",") if k.strip()}
env = np.sqrt(np.convolve(x ** 2, np.ones(480) / 480, mode="same"))          # 10 ms RMS
cuts, pads = [], []
for i in range(len(words) - 1):
    e, s = words[i]["end"], words[i + 1]["start"]
    tgt = a.handoff_len if i in hand else a.keep_len if words[i]["w"].lower() in keep else a.pause
    gap = s - e
    if i in hand and gap < tgt - 0.02:                                       # pad: silence in the middle of the gap
        pads.append((int((e + gap / 2) * SR), int((tgt - gap) * SR)))
        continue
    if gap <= tgt + 0.02:
        continue
    n_cut = int((gap - tgt) * SR)
    lo, hi = int(e * SR), int(s * SR)
    # slide the cut window inside the gap to where it is quietest
    best, best_e = None, 1e9
    for st in range(lo, max(lo + 1, hi - n_cut), 240):
        en = env[st:st + n_cut].max()
        if en < best_e:
            best, best_e = st, en
    if best is not None and best_e < 0.02:                                   # only cut true silence (< -34 dBFS)
        cuts.append((best, best + n_cut))
xf = int(0.012 * SR)
# edits in time order: a cut joins its two sides with a crossfade; a pad fades out, inserts silence, fades back in
ops = sorted([(st, en, 0) for st, en in cuts] + [(at, at, n) for at, n in pads])
out, pos, join = [], 0, None
def add(seg):
    global join
    if out and join == "cut":
        prev, r = out[-1], np.linspace(0, 1, xf)
        seg[:xf] = seg[:xf] * r + prev[-xf:] * (1 - r); out[-1] = prev[:-xf]
    elif out and join == "pad":
        seg[:xf] *= np.linspace(0, 1, xf)
    out.append(seg)
for st, en, n in ops:
    add(x[pos:st].copy())
    if n:
        out[-1][-xf:] *= np.linspace(1, 0, xf); out.append(np.zeros(n)); join = "pad"
    else:
        join = "cut"
    pos = en
add(x[pos:].copy())
y = np.concatenate(out)
pcm = (np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes()
buf = io.BytesIO()
with wave.open(buf, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm)
args = [FF, "-v", "error", "-y", "-f", "wav", "-i", "-"]
if abs(a.tempo - 1) > 1e-3:
    args += ["-af", f"atempo={a.tempo}"]
subprocess.run(args + ["-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le", a.out], input=buf.getvalue(), check=True)
print(f"{len(cuts)} pauses shortened, {len(pads)} handoff gaps padded: {len(x)/SR:.2f}s -> {len(y)/SR:.2f}s, after tempo x{a.tempo}: {len(y)/SR/a.tempo:.2f}s")
