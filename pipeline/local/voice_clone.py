"""Narration with a cloned voice (Chatterbox, MIT, local; no paid service).
   models/chatterbox/venv/bin/python pipeline/local/voice_clone.py <script.txt> <out.wav> [--ref pipeline/series/tlf/voice_ref.wav] [--ex 0.5] [--cfg 0.5]
Reads the script sentence by sentence (the model drifts on long inputs), joins them with short gaps and writes a mono wav.
Owner (2026-11-28): voice runs on the GPU by default. Run it with the ROCm venv under the render group:
  sg render -c "HSA_OVERRIDE_GFX_VERSION=10.3.0 models/chatterbox/venv-rocm/bin/python pipeline/local/voice_clone.py ..."
Falls back to the CPU when no GPU is visible (or with --cpu). Measured: GPU ~10x real time, CPU ~8x (token-by-token sampling,
fp16 gives nothing), but the GPU run leaves the CPU free. Never run two clone jobs at once (shared 12 GB RAM).
"""
import argparse, os, re, sys, time
import numpy as np, soundfile as sf, torch

ap = argparse.ArgumentParser()
ap.add_argument("script"); ap.add_argument("out")
ap.add_argument("--ref", default="pipeline/series/tlf/voice_ref.wav")
ap.add_argument("--ex", type=float, default=0.5); ap.add_argument("--cfg", type=float, default=0.5)
ap.add_argument("--gap", type=float, default=0.25)
ap.add_argument("--cpu", action="store_true")
a = ap.parse_args()
os.environ.setdefault("HF_HOME", os.path.join(os.getcwd(), "models", "hf"))
from chatterbox.tts import ChatterboxTTS

dev = "cuda" if not a.cpu and torch.cuda.is_available() else "cpu"  # ROCm builds report the GPU as "cuda"
if dev == "cpu": torch.set_num_threads(max(1, (os.cpu_count() or 4) - 2))
m = ChatterboxTTS.from_pretrained(device=dev)
lines = [l.strip() for l in open(a.script, encoding="utf8") if l.strip()]
sents = [s for l in lines for s in re.split(r'(?<=[.!?])\s+(?=[A-Z"])', l) if s.strip()]
t = time.time(); out = []
for i, s in enumerate(sents):
    torch.manual_seed(1000 + i)  # same script -> same read
    w = m.generate(s, audio_prompt_path=a.ref, exaggeration=a.ex, cfg_weight=a.cfg).squeeze().cpu().numpy()
    out += [w, np.zeros(int(m.sr * a.gap), dtype=np.float32)]
    print(f"{i+1}/{len(sents)}", flush=True, file=sys.stderr)
audio = np.concatenate(out)
sf.write(a.out, audio, m.sr)
print(f"{dev}: {len(audio)/m.sr:.1f}s of audio in {time.time()-t:.0f}s -> {a.out}")
