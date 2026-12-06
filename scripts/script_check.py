#!/usr/bin/env python3
"""Story engine v2 gate (pipeline/ENGINE.md section 13): checks a voice script before it goes to the owner.

  .venv/bin/python scripts/script_check.py shorts/e07/script.txt [--json]

Exit code 1 if any check fails. The by-hand checks (turn times, question answered in 30 s, ...) stay in SCRIPT_NOTES.md.
"""
import json
import re
import sys

TURN = re.compile(r"^(?:\W*)(so|then|but|until|that night|that's why|now|and then|by morning|by the end|that morning|the next)\b", re.I)
TAG = re.compile(r"\b(said|says|asked|asks|whispered|whispers|shouted|shouts|screamed|screams|told|tells|called|calls|answered|answers|cried|cries|replied|replies|begged|begs|muttered|mutters|read|reads|added|adds|yelled|yells|breathed|hissed|hisses|growled|growls|ordered|orders|snapped|snaps|laughed|laughs|sobbed|sobs|warned|warns|promised|promises|begged|went on|wrote|writes)\b", re.I)
_UNUSED = {"I", "Vestra", "Nameless", "Veyra", "Wardens", "Warden", "Council", "Daddy", "Mommy", "Sir", "God", "Corvin", "Corvins", "Deadlands", "V-09", "OK"}
CAST = ["Elias", "Mira", "Lyra", "Tomas", "Harrow", "Kael", "Maren", "Seraphine", "Stella", "Anna", "Aurelia", "Orin"]
for a in sys.argv:  # --cast=Ren,Bran,Elara for other stories
    if a.startswith("--cast="):
        CAST += [n for n in a[7:].split(",") if n]


def sentences(text: str) -> list[str]:
    flat = re.sub(r"\s+", " ", text).strip()
    return [s for s in re.split(r'(?<=[.!?…])["”]?\s+(?=["“]?[A-Z])', flat) if s.strip()]


def check(text: str) -> dict:
    words = text.split()
    quotes = re.findall(r'"([^"]*)"|“([^”]*)”', text)
    qtexts = [a or b for a, b in quotes]
    qwords = sum(len(q.split()) for q in qtexts)
    narration = re.sub(r'"[^"]*"|“[^”]*”', " ", text)
    nwords = max(1, len(narration.split()))
    first = len(re.findall(r"\b(I|me|my|mine|I'm|I'd|I'll|I've|myself)\b", narration))
    sents = sentences(text)
    turns = sum(1 for s in sents if TURN.match(s))
    # quoted lines in a row: consecutive non-empty script lines that contain a quote
    lines = [l for l in text.splitlines() if l.strip()]
    run = best = 0
    for l in lines:
        run = run + 1 if re.search(r'["“]', l) else 0
        best = max(best, run)
    # a quote is tagged when its line has a speech verb or a cast name outside the quote marks
    untagged = []
    for l in lines:
        if not re.search(r'["“]', l):
            continue
        outside = re.sub(r'"[^"]*"|“[^”]*”', " ", l)
        if not (TAG.search(outside) or any(n in outside for n in CAST)):
            untagged.append(l.strip())
    names = set(n for n in CAST if re.search(rf"\b{n}\b", text))
    first_line = lines[0] if lines else ""
    r = {
        "words": len(words),
        "dialoguePct": round(100 * qwords / max(1, len(words)), 1),
        "firstPersonPer100": round(100 * first / nwords, 1),
        "turnPct": round(100 * turns / max(1, len(sents)), 1),
        "sentences": len(sents),
        "quotedLinesInARow": best,
        "untaggedQuotes": untagged,
        "line1Words": len(first_line.split()),
        "namedCharacters": sorted(names),
    }
    checks = [
        ("first person narrator (>= 4 per 100 narration words)", r["firstPersonPer100"] >= 4),
        ("dialogue <= 15% of words", r["dialoguePct"] <= 15),
        ("<= 3 quoted lines in a row", best <= 3),
        ("every quote tagged", not untagged),
        ("turn words start >= 12% of sentences", r["turnPct"] >= 12),
        ("300-580 words", 300 <= r["words"] <= 580),
        ("line 1 <= 18 words", r["line1Words"] <= 18),
        ("<= 5 named characters", len(names) <= 5),
    ]
    r["checks"] = [{"rule": k, "pass": bool(v)} for k, v in checks]
    r["pass"] = all(v for _, v in checks)
    return r


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    res = check(open(sys.argv[1], encoding="utf-8").read())
    if "--json" in sys.argv:
        print(json.dumps(res, indent=1))
    else:
        print(f"{sys.argv[1]}: {res['words']} words, dialogue {res['dialoguePct']}%, first person {res['firstPersonPer100']}/100, "
              f"turn words {res['turnPct']}%, max quoted run {res['quotedLinesInARow']}, names {', '.join(res['namedCharacters']) or '-'}")
        for c in res["checks"]:
            print(("  PASS  " if c["pass"] else "  FAIL  ") + c["rule"])
        for u in res["untaggedQuotes"]:
            print("        untagged: " + u)
    sys.exit(0 if res["pass"] else 1)
