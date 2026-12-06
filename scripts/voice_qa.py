"""Voice QA: transcribe a narration and list every script word the voice dropped, swapped or added.
usage: .venv/bin/python -I scripts/voice_qa.py <voice.wav|mp4> <script.txt> [--names "Leo, Ava, Rex"]
Exit code 1 when any non-number word differs (numbers like "six"/"6" are treated as equal).
Uses faster-whisper medium.en, primed with the cast names, because small.en mishears short names."""
import argparse, re, subprocess, sys, tempfile, difflib, os
import numpy as np
from scipy.io import wavfile
from faster_whisper import WhisperModel

ap = argparse.ArgumentParser()
ap.add_argument("voice"); ap.add_argument("script")
ap.add_argument("--names", default="")
a = ap.parse_args()
FF = os.path.join(os.path.dirname(__file__), "..", "bin", "ffmpeg")
with tempfile.TemporaryDirectory() as t:
    subprocess.run([FF, "-v", "error", "-y", "-i", a.voice, "-ac", "1", "-ar", "16000", t + "/a.wav"], check=True)
    sr, aud = wavfile.read(t + "/a.wav")
aud = aud.astype(np.float32) / 32768
m = WhisperModel("medium.en", device="cpu", compute_type="int8")
segs, _ = m.transcribe(aud, word_timestamps=True, initial_prompt=(a.names + ".") if a.names else None)
words = [w for s in segs for w in s.words]

NUM = {"one": "1", "two": "2", "three": "3", "four": "4", "five": "5", "six": "6", "seven": "7", "eight": "8", "nine": "9",
       "ten": "10", "eleven": "11", "twelve": "12", "twenty": "20", "forty": "40", "hundred": "100"}
norm = lambda w: NUM.get(w, w)
tok = lambda s: [norm(x) for x in re.sub(r"[^a-z0-9' ]", " ", s.lower().replace("’", "'")).split()]
ref = tok(open(a.script).read())
hyp_w = [(norm(x), w.start) for w in words for x in tok(w.word)]
hyp = [x for x, _ in hyp_w]
bad = 0
for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, ref, hyp, autojunk=False).get_opcodes():
    if op == "equal":
        continue
    bad += 1
    at = hyp_w[j1][1] if j1 < len(hyp_w) else (hyp_w[-1][1] if hyp_w else 0)
    print(f"{at:6.1f}s  {op:7}  script: {' '.join(ref[i1:i2]) or '-':40}  heard: {' '.join(hyp[j1:j2]) or '-'}   (after: ...{' '.join(ref[max(0, i1 - 4):i1])})")
print(f"{bad} differences in {len(ref)} script words")
sys.exit(1 if bad else 0)
