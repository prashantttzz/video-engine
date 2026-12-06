"""Generate narration units with the cloned voice (Chatterbox, CPU). Worker for voice_build.py; runs in the Chatterbox venv.
   models/chatterbox/venv/bin/python pipeline/local/voice_units.py <units.json> <clip dir> --ref <ref clip>
units.json: [{id, text, ex, cfg, seed}]. Writes <clip dir>/<id>.wav (24 kHz). A clip whose text, delivery, seed and ref are
unchanged is reused (the hash is stored next to it), so re-running after a retry only generates the units that changed."""
import argparse, hashlib, json, os, time
import numpy as np, soundfile as sf, torch

ap = argparse.ArgumentParser()
ap.add_argument("units"); ap.add_argument("dir"); ap.add_argument("--ref", required=True)
a = ap.parse_args()
os.environ.setdefault("HF_HOME", os.path.join(os.getcwd(), "models", "hf"))
os.makedirs(a.dir, exist_ok=True)
units = json.load(open(a.units))
key = lambda u: hashlib.md5(json.dumps([u["text"], u["ex"], u["cfg"], u["seed"], a.ref]).encode()).hexdigest()
todo = [u for u in units if not (os.path.exists(f"{a.dir}/{u['id']}.wav") and open(f"{a.dir}/{u['id']}.key").read() == key(u) if os.path.exists(f"{a.dir}/{u['id']}.key") else False)]
print(f"{len(units)} units, {len(todo)} to generate", flush=True)
if todo:
    from chatterbox.tts import ChatterboxTTS
    torch.set_num_threads(max(1, (os.cpu_count() or 4) - 2))
    m = ChatterboxTTS.from_pretrained(device="cpu")
    t0 = time.time()
    for n, u in enumerate(todo):
        torch.manual_seed(u["seed"])
        w = m.generate(u["text"], audio_prompt_path=a.ref, exaggeration=u["ex"], cfg_weight=u["cfg"]).squeeze().cpu().numpy()
        if m.sr != 24000:
            import scipy.signal as sg
            w = sg.resample_poly(w, 24000, m.sr).astype(np.float32)
        sf.write(f"{a.dir}/{u['id']}.wav", w, 24000)
        open(f"{a.dir}/{u['id']}.key", "w").write(key(u))
        print(f"  {n + 1}/{len(todo)} unit {u['id']} ({time.time() - t0:.0f}s): {u['text'][:60]}", flush=True)
