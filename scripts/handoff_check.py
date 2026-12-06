# Dialogue-handoff check (owner 2026-11-26: "one moment I am watching one character talk, and the next frame another
# character comes in... just a direct jump"). One narrator voice reads every character, so the ear gets no cue when the
# speaker changes: the words, the silence and the picture have to carry it. Rules: pipeline/LESSONS.md "Dialogue handoffs".
# Reads timing.py's words.json (+ shots.json) and, for every quoted line, says who a listener would THINK is talking
# (tag, or the previous tagged speaker continuing), the silence before it, how far the picture leads it, and turns per
# 10 s. Exit code 1 if any FAIL.
# usage: handoff_check.py shorts/eNN/work/words.json [--shots shorts/eNN/shots.json] [--speakers "Maren,Elias,..."]
#                         [--indices] [--address "sir,Daddy"]
#   --speakers  who really says each quoted line, in order (from scenes.md); without it the listener's guess is trusted
#   --indices   print only the word indices after which a handoff silence goes (for tighten_voice.py --handoff-after)
import argparse, json, re, sys

ap = argparse.ArgumentParser()
ap.add_argument("words"); ap.add_argument("--shots"); ap.add_argument("--speakers", default="")
ap.add_argument("--indices", action="store_true")
ap.add_argument("--address", default="sir,Daddy,Mommy,Mom,Dad,chemist,little star,Varn,Director")
ap.add_argument("--fps", type=int, default=30)
ap.add_argument("--gap", type=float, default=0.5)  # silence wanted before a handoff
a = ap.parse_args()
W = json.load(open(a.words))
VERB = r"(says|said|whispers|shouts|screams|asks|tells|answers|replies|cuts in|snaps|calls|murmurs|cries|begs|adds|breathes)"
NAME = r"([A-Z][a-z]+(?: [A-Z][a-z]+)?)"
NOT_NAMES = {"He", "She", "They", "It", "Then", "The", "At", "By", "On", "Tonight", "No", "Not", "With", "Toward", "Three"}
ADDR = [x.strip() for x in a.address.split(",") if x.strip()]
TRUTH = [x.strip() for x in a.speakers.split(",") if x.strip()]
clean = lambda t: re.sub(r"[^\w' -]", "", t)

# 1. quote units: runs of words inside quotation marks (a closing quote ends a unit even if the next word reopens one)
units, cur, inq = [], None, False
for i, w in enumerate(W):
    t = w["w"]
    opens = t.startswith(('"', "“"))
    closes = len(t) > 1 and t.rstrip(".,!?;:").endswith(('"', "”"))
    if opens and not inq:
        inq, cur = True, [i]
    elif inq:
        cur.append(i)
    if inq and closes:
        units.append(cur); inq, cur = False, None
if cur: units.append(cur)
inside = {i for u in units for i in u}
text = lambda i0, i1: " ".join(W[k]["w"] for k in range(max(0, i0), min(len(W), i1 + 1)))

def narr_before(u):  # narration in the same phrase right before the unit ('Harrow tells the crowd: "...')
    k, out = u[0] - 1, []
    while k >= 0 and k not in inside and W[k]["s"] == W[u[0]]["s"]: out.insert(0, k); k -= 1
    return out
def narr_after(u):  # narration right after the unit: same phrase, or a short next phrase ('"Take them!" | Elias shouts.')
    k, out = u[-1] + 1, []
    ph = W[u[-1]]["s"]
    while k < len(W) and k not in inside and (W[k]["s"] == ph or (not out and W[k]["s"] == ph + 1) or (out and W[k]["s"] == W[out[0]]["s"])):
        out.append(k); k += 1
    return out if len(out) <= 4 else []

rows = []
for n, u in enumerate(units):
    pre, post = narr_before(u), narr_after(u)
    r = dict(n=n, u=u, tag="none", who=None, tag_t=None, post=[], line=text(u[0], u[-1]), t=W[u[0]]["start"])
    m = re.search(NAME + r" (?:\w+ )?" + VERB + r"\b[^.]*[:,]$", text(pre[0], pre[-1])) if pre else None
    if m and m.group(1) not in NOT_NAMES:
        r.update(who=m.group(1).split()[0], tag="pre", tag_t=W[pre[0]]["start"])
    if r["tag"] == "none" and post:
        pt = text(post[0], post[-1])
        m = re.match(r"\W*" + NAME + r" " + VERB + r"\s*[.,!?:]", pt)
        if m and m.group(1) not in NOT_NAMES:
            r.update(who=m.group(1).split()[0], tag="post", tag_t=W[post[0]]["start"], post=post)
        elif re.match(r"\W*(he|she) " + VERB + r"\s*[.,!?:]", pt, re.I):
            r.update(tag="pronoun", tag_t=W[post[0]]["start"], post=post)
    first4 = " ".join(clean(W[k]["w"]) for k in u[:4])
    r["addr"] = next((x for x in ADDR if re.search(r"\b" + re.escape(x) + r"\b", first4)), None)
    r["start"] = pre[0] if r["tag"] == "pre" else u[0]
    rows.append(r)

# 2. the listener's guess for untagged lines: right after a tagged line with only its tag between, a listener hears the
# same speaker going on (prose convention: '"Don't go," Mira whispers. "Why not?"' reads as Mira asking).
for k, r in enumerate(rows):
    p = rows[k - 1] if k else None
    r["between"] = [i for i in range(p["u"][-1] + 1, r["start"]) if i not in inside] if p else []
    r["guess"] = r["who"]
    if not r["guess"] and p and set(r["between"]) <= set(p["post"]) and r["t"] - W[p["u"][-1]]["end"] < 1.2:
        r["guess"] = p["guess"]
    r["true"] = TRUTH[k] if k < len(TRUTH) else r["guess"]
if TRUTH and len(TRUTH) != len(rows):
    print(f"note: {len(TRUTH)} speakers given for {len(rows)} quoted lines", file=sys.stderr)

# 3. turns: the speaker differs from the last quoted line, or the same speaker resumes after other narration
shots = json.load(open(a.shots))["shots"] if a.shots else None
fails = warns = 0; turns = []; idx = []
for k, r in enumerate(rows):
    p = rows[k - 1] if k else None
    same = p and r["true"] and r["true"] == p["true"]
    only_tag = p is not None and set(r["between"]) <= set(p["post"])
    if same and only_tag: continue  # one speaker going on
    r["kind"] = "handoff" if (p and only_tag) else ("resume" if same else "narr>")
    turns.append(r)
if not a.indices:
    print(f"{len(rows)} quoted lines, {len(turns)} turn starts, {sum(r['kind'] == 'handoff' for r in turns)} handoffs (one character straight after another)\n")
    print(f"{'t':>6} {'speaker':<8} {'heard as':<8} {'kind':<7} {'tag':<8} {'gap':>5} {'lead':>5}  flags  | line")
for n, r in enumerate(turns):
    flags, i0 = [], r["start"]
    gap = W[i0]["start"] - W[i0 - 1]["end"] if i0 > 0 else 9.9
    named = {m for m in re.findall(NAME, text(r["between"][0], r["between"][-1])) if m not in NOT_NAMES} if r["between"] else set()
    if r["true"] and r["guess"] and r["guess"] != r["true"]:
        flags.append(f"FAIL heard as {r['guess']} going on")
    elif r["tag"] in ("pre", "post"):
        if r["tag"] == "post" and r["tag_t"] - r["t"] > 1.2: flags.append(f"WARN tag lands {r['tag_t'] - r['t']:.1f}s in")
    elif r["kind"] == "resume" and re.match(r"\W*(then |now )?(he|she) ", text(r["between"][0], r["between"][-1]), re.I):
        flags.append("WARN resumes on a pronoun ('Then he turns...')")
    elif r["kind"] == "resume" and named and r["true"] not in {x.split()[0] for x in named}:
        flags.append(f"FAIL untagged: last name heard was {', '.join(sorted(named))}")
    elif r["addr"]:
        flags.append(f"WARN id only by address '{r['addr']}'")
    else:
        flags.append("FAIL untagged turn")
    if r["kind"] == "handoff":
        if gap < a.gap - 0.1: flags.append(f"FAIL gap {gap:.2f}s")
        elif gap < a.gap: flags.append(f"WARN gap {gap:.2f}s")
        idx.append(i0 - 1)
    win = [x for x in turns if 0 <= r["t"] - x["t"] < 10]
    if len(win) > 3: flags.append(f"FAIL {len(win)} turns in 10 s")
    if n and r["t"] - turns[n - 1]["t"] < 1.5: flags.append("WARN turn < 1.5 s after the last")
    lead = ""
    if shots:
        f0 = round(W[r["u"][0]]["start"] * a.fps)
        near = [s for s in shots if abs(s["a"] - f0) <= 30 and s["a"] > 0]
        if near:
            c = min(near, key=lambda s: abs(s["a"] - f0)); lead = f0 - c["a"]
            pv = next((s for s in shots if s["b"] == c["a"]), None)
            if abs(lead) <= 3: flags.append("WARN picture switches on the first word")
            if pv and (pv.get("set"), pv.get("light")) != (c.get("set"), c.get("light")):
                flags.append("FAIL new place and new speaker on one cut")
    fails += any(f.startswith("FAIL") for f in flags); warns += any(f.startswith("WARN") for f in flags)
    if not a.indices:
        print(f"{r['t']:6.2f} {r['true'] or '?':<8} {r['guess'] or '?':<8} {r['kind']:<7} {r['tag']:<8} {gap:5.2f} {str(lead):>5}  {'; '.join(flags) or 'ok'}  | {r['line'][:52]}")
if a.indices:
    print(",".join(map(str, idx)))
else:
    print(f"\n{fails} turn(s) with FAIL, {warns} with WARN (rules: pipeline/LESSONS.md, Dialogue handoffs)")
sys.exit(1 if fails and not a.indices else 0)
