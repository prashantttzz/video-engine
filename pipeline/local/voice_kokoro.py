"""Narration with Kokoro (Apache-2.0, local, ~3x faster than real time on the CPU). Owner 2026-11-28: TLF uses this from Ep 13.
   .venv/bin/python pipeline/local/voice_kokoro.py <script.txt> <out.wav> [--voice adam_michael] [--speed 1.12] [--pace pace.txt] [--pitch 3.5] [--wobble 2.5] [--gapk 0.4]
Voices: a Kokoro voice id, a blend like "am_adam:0.5,am_eric:0.5", or "adam_michael" = 0.6 am_adam + 0.4 am_michael (closest to the old ElevenLabs Adam: pitch 117 Hz).

--pace (owner 2026-11-29: "somewhere fast, somewhere slow so it won't sound flat"): one line per script line that is not
normal, "<line no> <tokens>". Tokens: a pace f / n / s / vs (fast, normal, slow, very slow), "+0.8" = the pause after that
line in seconds, "q=<fx>" = how the quoted words in that line are acted by the same narrator voice:
  high (a woman: a little higher), lyra (a child: higher, softer), low (a man: a little deeper), king (the Hollow King:
  deep and slow), old (the old man speaking through Elias: deeper, slower, softer), soft (quieter, slower).
The output keeps those choices, so do not run tighten_voice.py over it (only timing.py).
"""
import argparse, io, re, subprocess
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

ap = argparse.ArgumentParser()
ap.add_argument("script"); ap.add_argument("out")
ap.add_argument("--voice", default="adam_michael"); ap.add_argument("--speed", type=float, default=1.12)
ap.add_argument("--gap", type=float, default=0.24)
ap.add_argument("--pace", default="")
ap.add_argument("--wobble", type=float, default=0)  # semitones of lively pitch swing per sentence (reference-style narrator: ~2.5)
ap.add_argument("--gapk", type=float, default=1.0)  # scales every pause between sentences (0.4 = breathless)
ap.add_argument("--pitch", type=float, default=0)   # semitones, whole narration (speed kept): 3.5 = ~144 Hz, 4.8 = ~155 Hz from adam_michael
ap.add_argument("--target", type=float, default=0)   # words/s: one final pitch-preserving tempo nudge (≤ 1.12) to reach it
a = ap.parse_args()
k = Kokoro("models/kokoro/kokoro-v1.0.onnx", "models/kokoro/voices-v1.0.bin")
def pick(name):
    if name == "adam_michael":
        return k.get_voice_style("am_adam") * 0.6 + k.get_voice_style("am_michael") * 0.4
    if ":" in name:
        return sum(k.get_voice_style(p.split(":")[0]) * float(p.split(":")[1]) for p in name.split(","))
    return name
v = pick(a.voice)
SR = 24000
PACE = {"f": 1.14, "n": 1.0, "s": 0.86, "vs": 0.76}            # x --speed
GAP = {"f": 0.16, "n": 0.24, "s": 0.42, "vs": 0.6}             # seconds after each sentence
FX = {  # pitch (semitones), speed factor, gain (dB)
    "high": (1.5, 1.0, -1.0), "lyra": (2.5, 0.94, -3.0), "low": (-1.5, 0.97, 0.0),
    "king": (-4.0, 0.84, 1.0), "old": (-3.0, 0.86, -2.0), "soft": (0.0, 0.92, -3.5),
}

lines = [l.strip() for l in open(a.script, encoding="utf8") if l.strip()]
marks = {}
if a.pace:
    for row in open(a.pace, encoding="utf8"):
        row = row.split("#")[0].split()
        if row:
            marks[int(row[0])] = row[1:]

def shift(w, st):
    if abs(st) < 1e-3:
        return w
    r = 2 ** (st / 12)
    buf = io.BytesIO(); sf.write(buf, w, SR, format="WAV", subtype="PCM_16")
    raw = subprocess.run(["bin/ffmpeg", "-v", "error", "-f", "wav", "-i", "-",
                          "-af", f"asetrate={SR * r:.0f},aresample={SR},atempo={1 / r:.5f}", "-c:a", "pcm_s16le", "-f", "wav", "-"],
                         input=buf.getvalue(), capture_output=True, check=True).stdout
    return sf.read(io.BytesIO(raw), dtype="float32")[0]

def shift_tempo(w, t):
    buf = io.BytesIO(); sf.write(buf, w / max(1e-6, np.abs(w).max()) * 0.89, SR, format="WAV", subtype="PCM_16")
    raw = subprocess.run(["bin/ffmpeg", "-v", "error", "-f", "wav", "-i", "-", "-af", f"atempo={t:.4f}", "-c:a", "pcm_s16le", "-f", "wav", "-"],
                         input=buf.getvalue(), capture_output=True, check=True).stdout
    return sf.read(io.BytesIO(raw), dtype="float32")[0]

def say(text, speed):
    w, _ = k.create(text, voice=v, speed=speed, lang="en-us")
    return w.astype(np.float32)

out, nwords = [], 0
for i, line in enumerate(lines, 1):
    tok = marks.get(i, [])
    pace = next((t for t in tok if t in PACE), "n")
    fx = next((t[2:] for t in tok if t.startswith("q=")), "")
    gap_after = next((float(t[1:]) for t in tok if t.startswith("+")), None)
    sents = [s for s in re.split(r'(?<=[.!?])\s+(?=[A-Z"])', line) if s.strip()]
    for j, s in enumerate(sents):
        nwords += len(s.split())
        sp = a.speed * PACE[pace]
        # quoted words get the character fx; narration and tags stay in Elias's own voice
        parts = [p for p in re.split(r'("[^"]*")', s) if p.strip(' ,')]
        for p in parts:
            if p.startswith('"') and fx:
                st, sf_, g = FX[fx]
                w = shift(say(p.strip('"'), sp * sf_), st) * 10 ** (g / 20)
            else:
                txt = p.strip('"').strip(" ,") or p
                if a.wobble:
                    # lively, bouncy delivery: the sentence is spoken as short clauses (split at commas and before
                    # and / but / then / so), and every clause gets its own pitch step, like a human storyteller who
                    # never reads on one note. Questions and exclamations lift, fast lines run higher, slow ones lower.
                    clauses = [c for c in re.split(r"(?<=,)\s+|\s+(?=(?:and|but|then|so|until|because)\s)", txt) if c.strip(" ,")]
                    pat = [1.0, -0.6, 1.6, -0.2, 0.8, -1.0, 1.3]
                    segs = []
                    for ci, cl in enumerate(clauses):
                        hsh = sum(ord(ch) * (i + 3) for i, ch in enumerate(cl)) % 7
                        off = a.wobble * pat[(hsh + ci) % len(pat)] * 0.8
                        if ci == len(clauses) - 1 and txt.rstrip().endswith(("?", "!")): off += a.wobble * 0.8
                        if ci == len(clauses) - 1: off -= a.wobble * 0.25   # sentences land
                        if pace == "f": off += a.wobble * 0.3
                        if pace in ("s", "vs"): off -= a.wobble * 0.3
                        segs += [shift(say(cl.strip(" ,"), sp), off), np.zeros(int(SR * 0.04), np.float32)]
                    w = np.concatenate(segs)
                else:
                    w = say(txt, sp)
            out += [w, np.zeros(int(SR * 0.07), np.float32)]
        last = j == len(sents) - 1
        g = gap_after if (last and gap_after is not None) else GAP[pace] if last else max(0.12, GAP[pace] * 0.8)
        out.append(np.zeros(int(SR * g * a.gapk), np.float32))
audio = np.concatenate(out)
if a.target and nwords / (len(audio) / SR) < a.target:
    t = min(1.12, a.target / (nwords / (len(audio) / SR)))
    audio = shift_tempo(audio, t)
if abs(a.pitch) > 1e-3:
    audio = shift(audio / max(1e-6, np.abs(audio).max()) * 0.85, a.pitch)
audio = audio / max(1e-6, np.abs(audio).max()) * 0.89
sf.write(a.out, audio, SR)
print(f"{len(audio)/SR:.1f}s, {nwords/(len(audio)/SR):.2f} w/s -> {a.out}")
