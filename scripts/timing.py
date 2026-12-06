"""Align a voiceover to its script, word by word (Step 7 of the Animation Master Engine).

usage: .venv/bin/python scripts/timing.py voice.mp3 script.txt --out work [--model small] [--fps 30]

Writes:
  work/words.json    [{w, start, end}] one entry per SCRIPT word (script spelling wins; times from Whisper)
  work/phrases.json  [{i, text, start, end, f0, f1}] one entry per sentence, with frame numbers at --fps
  work/timing.txt    human-readable sentence table + total frames
"""
import argparse, difflib, json, os, re, sys

ap = argparse.ArgumentParser()
ap.add_argument("voice"); ap.add_argument("script")
ap.add_argument("--out", default="work"); ap.add_argument("--model", default="small"); ap.add_argument("--fps", type=int, default=30)
a = ap.parse_args()

from faster_whisper import WhisperModel

norm = lambda w: re.sub(r"[^a-z0-9']", "", w.lower())
text = open(a.script, encoding="utf-8").read().strip()
sentences = [s.strip() for s in re.split(r"(?<=[.!?…])\s+|(?<=[.!?…][\"”’'])\s+", text) if s.strip()]
script_words, sent_of = [], []
for i, s in enumerate(sentences):
    for w in s.split():
        script_words.append(w); sent_of.append(i)

# decode with ffmpeg (bin/ffmpeg shim or PATH) to 16 kHz mono float: avoids PyAV/faster-whisper version mismatches
import shutil, subprocess, numpy as np
ff = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "bin", "ffmpeg")
ff = ff if os.path.exists(ff) else shutil.which("ffmpeg")
import io, wave
wav = subprocess.run([ff, "-v", "error", "-i", a.voice, "-f", "wav", "-acodec", "pcm_s16le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
with wave.open(io.BytesIO(wav)) as w:  # Remotion's minimal ffmpeg has no raw f32le muxer, so go through 16-bit WAV
    audio = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
model = WhisperModel(a.model, device="cpu", compute_type="int8")
def hear(prompt):
    segs, info = model.transcribe(audio, language="en", word_timestamps=True, initial_prompt=prompt)
    return [(w.word.strip(), w.start, w.end) for s in segs for w in (s.words or [])], info.duration


def match(heard):
    sm = difflib.SequenceMatcher(a=[norm(w) for w in script_words], b=[norm(h[0]) for h in heard], autojunk=False)
    return sm, sum(b.size for b in sm.get_matching_blocks())


# the script as a prompt usually helps, but on some reads it makes Whisper skip whole sentences: retry without it
heard, duration = hear(text[:800])
sm, n = match(heard)
if n < 0.9 * len(script_words):
    heard2, duration = hear(None)
    sm2, n2 = match(heard2)
    print(f"prompted pass matched {n}/{len(script_words)}, unprompted {n2}/{len(script_words)}")
    if n2 > n:
        heard, sm = heard2, sm2

# align heard words to script words; unmatched script words get interpolated times
times = [None] * len(script_words)
for blk in sm.get_matching_blocks():
    for k in range(blk.size):
        times[blk.a + k] = (heard[blk.b + k][1], heard[blk.b + k][2])
matched = sum(t is not None for t in times)
known = [i for i, t in enumerate(times) if t]
for i, t in enumerate(times):
    if t: continue
    prev = max([k for k in known if k < i], default=None); nxt = min([k for k in known if k > i], default=None)
    t0 = times[prev][1] if prev is not None else 0.0
    t1 = times[nxt][0] if nxt is not None else duration
    span = (nxt if nxt is not None else len(times)) - (prev if prev is not None else -1)
    pos = i - (prev if prev is not None else -1)
    s0 = t0 + (t1 - t0) * (pos - 1) / span; s1 = t0 + (t1 - t0) * pos / span
    times[i] = (s0, s1)

os.makedirs(a.out, exist_ok=True)
words = [{"w": w, "start": round(t[0], 3), "end": round(t[1], 3), "s": sent_of[i]} for i, (w, t) in enumerate(zip(script_words, times))]
json.dump(words, open(os.path.join(a.out, "words.json"), "w"), indent=1)
phrases = []
for i, s in enumerate(sentences):
    ws = [w for w in words if w["s"] == i]
    st, en = ws[0]["start"], ws[-1]["end"]
    phrases.append({"i": i, "text": s, "start": st, "end": en, "f0": round(st * a.fps), "f1": round(en * a.fps)})
json.dump(phrases, open(os.path.join(a.out, "phrases.json"), "w"), indent=1)
total = round(duration * a.fps)
with open(os.path.join(a.out, "timing.txt"), "w") as f:
    f.write(f"duration {duration:.2f}s  total frames {total} @ {a.fps}fps  matched {matched}/{len(script_words)} words ({100*matched/max(1,len(script_words)):.0f}%)\n")
    for p in phrases:
        gap = p["start"] - (phrases[p["i"] - 1]["end"] if p["i"] else 0)
        f.write(f"{p['f0']:5d}-{p['f1']:5d}  pause_before {gap:4.2f}s  {p['text']}\n")
print(open(os.path.join(a.out, "timing.txt")).read())
if matched / max(1, len(script_words)) < 0.9:
    print("WARNING: under 90% of script words matched the audio; the voiceover and script may differ.", file=sys.stderr)
