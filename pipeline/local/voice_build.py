"""Narration builder (owner 2026-11-30: "understand where the speech stops and where it continues, , . and all, don't run
flat"). Clone voice, checked word by word, with punctuation-driven pauses and per-sentence delivery. Its timing feeds the
camera (src/engine/guide.ts) and the captions.
   .venv/bin/python pipeline/local/voice_build.py <script.txt> <out dir> [--ref out/voice_tests/ref_clip_14s.wav]
       [--direction direction.txt] [--names "Leo, Ava, Rex"] [--stake "midnight,erase"] [--wpm 205] [--tries 4]

Steps:
 1. Units: each script line is split into sentences (never inside quotes). Sentences under 6 words are merged with a
    neighbour on the same line. The clone model drops 1-2 word inputs: Ep 1 lost "Ava", "Remember" and "Fresh potions"
    because the old splitter fed it "Ava." / "Remember." / "Potions!" alone.
 2. Delivery per unit, so lines don't all sound the same: tell / brisk (lists, setup) / reveal (short stake lines: slower,
    more weight, a beat before) / ask (?) / act (quoted lines) / punch (!). Each picks exaggeration, cfg and tempo.
    direction.txt overrides by script line (pace.txt format): "<line> f|n|s|vs [+0.4] [ex=0.7] [cfg=0.3] [emph=word]".
 3. Every unit is transcribed (faster-whisper medium.en, primed with the names) and compared with its text. A unit with a
    missing, changed or extra word is generated again with a new seed (up to --tries times); the closest take is kept and
    flagged.
 4. Pauses come from punctuation (PAUSE below): inside a unit, a gap after a comma, colon, dash or full stop is stretched up
    to its minimum (never cut). Between units the gap is set exactly, plus a little extra at a line end.
 5. Writes voice.wav, words.json + phrases.json (same format as scripts/timing.py, 30 fps), beats.json (per sentence: kind,
    frames, the pause after it, the emphasis word's frame: the camera lands its moves on these) and qa.txt."""
import argparse, difflib, json, os, re, subprocess, sys, io
import numpy as np, soundfile as sf

ap = argparse.ArgumentParser()
ap.add_argument("script"); ap.add_argument("out")
ap.add_argument("--ref", default="out/voice_tests/ref_clip_14s.wav")
ap.add_argument("--direction", default="")
ap.add_argument("--names", default="")
ap.add_argument("--stake", default="")
ap.add_argument("--wpm", type=float, default=0, help="nudge the finished voice to this pace (0.9-1.15x, pitch kept)")
ap.add_argument("--maxpace", type=float, default=1.15, help="upper limit of the --wpm speed-up")
ap.add_argument("--pause-scale", type=float, default=1.0, help="scale every punctuation/line pause (0.6 = brisker)")
ap.add_argument("--tries", type=int, default=4)
ap.add_argument("--fps", type=int, default=30)
ap.add_argument("--plan", action="store_true", help="print the units and their delivery, then stop")
a = ap.parse_args()
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
FF = os.path.join(ROOT, "bin", "ffmpeg")
SR = 24000
os.makedirs(a.out, exist_ok=True)
CLIPS = os.path.join(a.out, "units")

# ------------------------------------------------------------------ pause table (seconds), the heart of "where to stop"
PAUSE = {",": 0.16, ";": 0.26, ":": 0.26, "-": 0.36, "...": 0.5, ".": 0.34, "?": 0.4, "!": 0.36}
LINE_END = 0.12        # extra after the last unit of a script line
BEFORE_REVEAL = 0.14   # a held breath before a reveal unit
MIN_WORDS = 6
PAUSE = {k: v * a.pause_scale for k, v in PAUSE.items()}
LINE_END *= a.pause_scale
BEFORE_REVEAL *= a.pause_scale
STAKE = set("midnight erase erased remember remembers yesterday anomaly removed gone die dies dead death never nobody fire fires burn burns twelve hours noon wrong red sky".split())
STAKE |= {s.strip().lower() for s in a.stake.split(",") if s.strip()}
NAMES = [n.strip() for n in a.names.split(",") if n.strip()]

DELIVERY = {  # kind: (exaggeration, cfg, tempo)
    "tell": (0.55, 0.45, 1.04), "brisk": (0.5, 0.5, 1.10), "reveal": (0.68, 0.32, 0.94),
    "ask": (0.6, 0.42, 1.0), "act": (0.72, 0.38, 1.0), "punch": (0.76, 0.36, 1.02)}
PACE = {"f": 1.12, "n": 1.04, "s": 0.95, "vs": 0.88}

NUM = {"one": "1", "two": "2", "three": "3", "four": "4", "five": "5", "six": "6", "seven": "7", "eight": "8", "nine": "9",
       "ten": "10", "eleven": "11", "twelve": "12", "twenty": "20", "forty": "40", "hundred": "100"}
def toks(s):
    return [NUM.get(x, x) for x in re.sub(r"[^a-z0-9' ]", " ", s.lower().replace("’", "'")).split()]

# ------------------------------------------------------------------ 1. lines -> sentences -> units
# a closing quote followed by its speech tag ("...my shop?" I asked.) stays one sentence with the tag
TAGGED = re.compile(r"(I|he|she|they|we|you|it|[A-Z][a-z]+|a voice|the \w+)\s+(said|asked|whispered|shouted|yelled|called|cried|replied|answered|muttered|screamed|told|snapped|warned)\b")
def sentences(line):
    out, cur, q = [], "", False
    i = 0
    while i < len(line):
        ch = line[i]; cur += ch
        if ch in "\"“”":
            q = not q if ch == '"' else (ch == "“")
        nxt = line[i + 1] if i + 1 < len(line) else " "
        if ch in ".!?" and not q and nxt == " ":
            out.append(cur.strip()); cur = ""
        elif ch in "\"”" and not q and i > 0 and line[i - 1] in ".!?" and nxt == " " and not TAGGED.match(line[i + 1:].strip()):
            out.append(cur.strip()); cur = ""
        i += 1
    if cur.strip():
        out.append(cur.strip())
    return out

direction = {}
if a.direction:
    for l in open(a.direction):
        l = l.split("#")[0].split()
        if l and l[0].isdigit():
            direction[int(l[0])] = l[1:]

lines = [l.strip() for l in open(a.script, encoding="utf8") if l.strip()]
units, sents = [], []          # unit: {id, line, text, sents:[idx], kind, ex, cfg, tempo, pre, post}
for li, line in enumerate(lines, 1):
    ss = sentences(line)
    groups, cur = [], []
    for s in ss:
        cur.append(s)
        if sum(len(x.split()) for x in cur) >= MIN_WORDS:
            groups.append(cur); cur = []
    if cur:
        if groups and sum(len(x.split()) for x in cur) < MIN_WORDS:
            groups[-1] += cur
        else:
            groups.append(cur)
    d = direction.get(li, [])
    for gi, g in enumerate(groups):
        text = " ".join(g)
        n = len(text.split()); low = set(toks(text))
        if "?" in text: kind = "ask"
        elif '"' in text or "“" in text: kind = "act"
        elif "!" in text: kind = "punch"
        elif n <= 9 and (low & STAKE or len(line.split()) <= 10): kind = "reveal"
        elif text.count(",") >= 2 or len(g) >= 3: kind = "brisk"
        else: kind = "tell"
        ex, cfg, tempo = DELIVERY[kind]
        if kind in ("tell", "brisk"):
            tempo += 0.02 if len(units) % 2 else -0.02   # small alternation so neighbouring plain units don't match
        post_extra = 0.0
        for t in d:
            if t in PACE: tempo = PACE[t]; kind = {"s": "reveal", "vs": "reveal", "f": "brisk"}.get(t, kind)
            elif t.startswith("ex="): ex = float(t[3:])
            elif t.startswith("cfg="): cfg = float(t[4:])
            elif t.startswith("+") and gi == len(groups) - 1: post_extra = float(t[1:])
        idx = []
        for s in g:
            idx.append(len(sents)); sents.append({"i": len(sents), "line": li, "text": s, "unit": len(units)})
        emph = next((t[5:] for t in d if t.startswith("emph=")), None)
        units.append({"id": len(units), "line": li, "text": text, "sents": idx, "kind": kind, "ex": round(ex, 3), "cfg": round(cfg, 3),
                      "tempo": round(tempo, 3), "seed": 7000 + 31 * len(units), "last_in_line": gi == len(groups) - 1,
                      "post_extra": post_extra, "emph": emph})
print(f"{len(lines)} lines -> {len(sents)} sentences -> {len(units)} units")
for u in units:
    print(f"  u{u['id']:02d} L{u['line']:02d} {u['kind']:6} ex {u['ex']} cfg {u['cfg']} x{u['tempo']}  {u['text'][:70]}")

if a.plan: sys.exit(0)

# ------------------------------------------------------------------ audio helpers
def tempo(w, t):
    if abs(t - 1) < 1e-3: return w
    b = io.BytesIO(); sf.write(b, w, SR, format="WAV", subtype="PCM_16")
    raw = subprocess.run([FF, "-v", "error", "-f", "wav", "-i", "-", "-af", f"atempo={t:.4f}", "-c:a", "pcm_s16le", "-f", "wav", "-"],
                         input=b.getvalue(), capture_output=True, check=True).stdout
    y, _ = sf.read(io.BytesIO(raw), dtype="float32"); return y

def trim(w):
    fr = int(SR * 0.01); n = len(w) // fr
    if n == 0: return w
    e = np.sqrt((w[: n * fr].reshape(n, fr) ** 2).mean(1)); thr = max(0.012 * float(np.abs(w).max()), 1e-4) * 0.9
    on = np.where(e > thr)[0]
    if not len(on): return w
    s, t = max(0, on[0] - 4) * fr, min(n, on[-1] + 5) * fr
    return w[s:t]

# ------------------------------------------------------------------ 2+3. generate, check, retry
from faster_whisper import WhisperModel
asr = WhisperModel(os.environ.get("WHISPER_MODEL", "medium.en"), device="cpu", compute_type="int8")
prompt = (", ".join(NAMES) + ".") if NAMES else None

def check(u, w):
    segs, _ = asr.transcribe(w if SR == 16000 else np.interp(np.arange(0, len(w), SR / 16000), np.arange(len(w)), w).astype(np.float32),
                             word_timestamps=True, initial_prompt=prompt, language="en")
    hw = [(x, ww.start, ww.end) for s in segs for ww in s.words for x in toks(ww.word)]
    ref = toks(u["text"]); hyp = [x for x, _, _ in hw]
    ops = [o for o in difflib.SequenceMatcher(None, ref, hyp, autojunk=False).get_opcodes() if o[0] != "equal"]
    return ops, hw, ref, hyp

def run_units(todo):
    json.dump([{k: u[k] for k in ("id", "text", "ex", "cfg", "seed")} for u in todo], open(os.path.join(a.out, "units.json"), "w"))
    r = subprocess.run([os.path.join(ROOT, "models/chatterbox/venv/bin/python"), os.path.join(ROOT, "pipeline/local/voice_units.py"),
                        os.path.join(a.out, "units.json"), CLIPS, "--ref", a.ref], cwd=ROOT, env={**os.environ, "HF_HOME": os.path.join(ROOT, "models/hf")})
    if r.returncode: sys.exit("voice_units failed")

best = {}  # id -> (n_ops, audio, words[(tok,start,end)], ops, ref, hyp)
pending = list(units)
for attempt in range(a.tries):
    run_units(pending)
    again = []
    for u in pending:
        w, sr = sf.read(os.path.join(CLIPS, f"{u['id']}.wav"), dtype="float32")
        w = tempo(trim(w), u["tempo"])
        ops, hw, ref, hyp = check(u, w)
        if u["id"] not in best or len(ops) < best[u["id"]][0]:
            best[u["id"]] = (len(ops), w, hw, ops, ref, hyp)
        if ops and attempt < a.tries - 1:
            u["seed"] += 97; again.append(u)
    print(f"pass {attempt + 1}: {len(pending) - len(again)}/{len(pending)} units clean" + (f", retrying {[u['id'] for u in again]}" if again else ""))
    pending = again
    if not pending: break

# ------------------------------------------------------------------ 4. assemble with punctuation pauses
def end_punct(word):
    w = word.rstrip("\"”'’)")
    if w.endswith("...") or w.endswith("…"): return "..."
    if w.endswith("—") or w.endswith("--"): return "-"
    return w[-1] if w and w[-1] in PAUSE else ""

audio, words, report = [], [], []
t = 0.0
for k, u in enumerate(units):
    n_ops, w, hw, ops, ref, hyp = best[u["id"]]
    if n_ops:
        report.append(f"u{u['id']:02d} L{u['line']:02d} STILL {n_ops} diff(s) after {a.tries} takes: " +
                      "; ".join(f"{o[0]} '{' '.join(ref[o[1]:o[2]])}' -> '{' '.join(hyp[o[3]:o[4]])}'" for o in ops))
    # script words of this unit with times from the transcript (script spelling wins; unmatched words interpolated)
    sw = [x for s in u["sents"] for x in sents[s]["text"].split()]
    sw_s = [sents[s]["i"] for s in u["sents"] for _ in sents[s]["text"].split()]
    ref_t = [toks(x) for x in sw]
    flat, owner = [], []
    for j, rt in enumerate(ref_t):
        for x in rt: flat.append(x); owner.append(j)
    hyp_t = [x for x, _, _ in hw]
    st = [None] * len(sw); en = [None] * len(sw)
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, flat, hyp_t, autojunk=False).get_opcodes():
        if tag == "equal":
            for d in range(i2 - i1):
                j = owner[i1 + d]; _, s0, s1 = hw[j1 + d]
                st[j] = s0 if st[j] is None else min(st[j], s0); en[j] = s1 if en[j] is None else max(en[j], s1)
    dur = len(w) / SR
    known = [j for j in range(len(sw)) if st[j] is not None]
    for j in range(len(sw)):
        if st[j] is None:
            prev = max([q for q in known if q < j], default=None); nxt = min([q for q in known if q > j], default=None)
            a0 = en[prev] if prev is not None else 0.0; b0 = st[nxt] if nxt is not None else dur
            span = [q for q in range(len(sw)) if (prev is None or q > prev) and (nxt is None or q < nxt)]
            step = (b0 - a0) / max(1, len(span)); r = span.index(j)
            st[j], en[j] = a0 + r * step, a0 + (r + 1) * step
    # stretch gaps after inner punctuation up to the table minimum (insert silence at the quietest point; never cut)
    cuts = []
    for j in range(len(sw) - 1):
        p = end_punct(sw[j])
        if not p: continue
        need = PAUSE[p] * 0.85 - (st[j + 1] - en[j])
        if need > 0.02:
            g0, g1 = int(en[j] * SR), max(int(en[j] * SR) + 1, int(st[j + 1] * SR))
            seg = np.abs(w[g0:g1]); at = g0 + (int(np.argmin(np.convolve(seg, np.ones(240), "same"))) if len(seg) > 240 else len(seg) // 2)
            cuts.append((at, need, j))
    pieces, last, shift, shifts = [], 0, 0.0, [0.0] * len(sw)
    for at, need, j in sorted(cuts):
        pieces += [w[last:at], np.zeros(int(need * SR), np.float32)]; last = at; shift += int(need * SR) / SR
        for q in range(j + 1, len(sw)): shifts[q] = shift
    pieces.append(w[last:]); w2 = np.concatenate(pieces)
    pre = BEFORE_REVEAL if u["kind"] == "reveal" and k > 0 else 0.0
    if pre:
        audio.append(np.zeros(int(pre * SR), np.float32)); t += pre
    for j in range(len(sw)):
        words.append({"w": sw[j], "start": round(t + st[j] + shifts[j], 3), "end": round(t + en[j] + shifts[j], 3), "s": sw_s[j]})
    audio.append(w2); t += len(w2) / SR
    p = end_punct(sw[-1]) or "."
    gap = PAUSE[p] + (LINE_END if u["last_in_line"] else 0.0) + u["post_extra"] * a.pause_scale
    if k == len(units) - 1: gap = 0.4
    audio.append(np.zeros(int(gap * SR), np.float32)); t += gap
voice = np.concatenate(audio)

factor = 1.0
if a.wpm:
    speech_wpm = len(words) / (len(voice) / SR / 60)
    factor = float(np.clip(a.wpm / speech_wpm, 0.9, a.maxpace))
    if abs(factor - 1) > 0.01:
        voice = tempo(voice, factor)
        for x in words: x["start"] = round(x["start"] / factor, 3); x["end"] = round(x["end"] / factor, 3)
peak = float(np.abs(voice).max()) or 1.0
voice = (voice / peak * 0.89).astype(np.float32)
sf.write(os.path.join(a.out, "voice.wav"), voice, SR)

# ------------------------------------------------------------------ 5. timing for captions, lip sync and the camera
F = lambda s: int(round(s * a.fps))
phrases, beats = [], []
for s in sents:
    ws = [x for x in words if x["s"] == s["i"]]
    u = units[s["unit"]]
    nxt = [x for x in words if x["s"] == s["i"] + 1]
    pause_after = (nxt[0]["start"] - ws[-1]["end"]) if nxt else 0.4
    em = u["emph"] if u["emph"] and u["emph"].lower() in s["text"].lower() else None
    def score(x):
        c = re.sub(r"[^A-Za-z']", "", x["w"]).lower()
        return (2 if (em and c == em.lower()) else 0) + (1 if c in STAKE else 0) + (0.5 if x["w"][:1].isupper() and x is not ws[0] else 0)
    cand = max(reversed(ws), key=score) if any(score(x) > 0 for x in ws) else max(ws[-3:], key=lambda x: len(x["w"]))
    phrases.append({"i": s["i"], "text": s["text"], "start": ws[0]["start"], "end": ws[-1]["end"], "f0": F(ws[0]["start"]), "f1": F(ws[-1]["end"])})
    beats.append({"i": s["i"], "line": s["line"], "unit": s["unit"], "kind": u["kind"], "text": s["text"], "f0": F(ws[0]["start"]),
                  "f1": F(ws[-1]["end"]), "pauseAfterF": F(pause_after), "punct": end_punct(ws[-1]["w"]) or ".",
                  "emph": {"w": re.sub(r"[^A-Za-z0-9']", "", cand["w"]), "f": F(cand["start"])}})
json.dump(words, open(os.path.join(a.out, "words.json"), "w"), indent=0)
json.dump(phrases, open(os.path.join(a.out, "phrases.json"), "w"), indent=1)
json.dump(beats, open(os.path.join(a.out, "beats.json"), "w"), indent=1)
total = len(voice) / SR
summary = f"{len(words)} words, {total:.1f}s, {len(words) / (total / 60):.0f} wpm (pace x{factor:.3f}), {len(units)} units, {len(report)} flagged"
open(os.path.join(a.out, "qa.txt"), "w").write(summary + "\n" + "\n".join(report) + "\n")
print(summary); [print("  " + r) for r in report]
