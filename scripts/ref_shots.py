import json, sys, numpy as np
m = json.load(open(sys.argv[1])); n = len(m) + 1
d = np.array([x["diff"] for x in m])
med = np.median(d); thr = max(0.07, med + 6 * np.median(np.abs(d - med)) * 1.4826)
cuts = [0] + [m[i]["f"] for i in range(len(m)) if d[i] > thr and (i == 0 or d[i] >= d[i-1]) and (i + 1 >= len(d) or d[i] >= d[i+1])] + [n]
print(f"frames {n}  cut threshold {thr:.3f}  shots {len(cuts)-1}  avg shot {n/(len(cuts)-1)/30:.2f}s")
rows = []
for a, b in zip(cuts, cuts[1:]):
    seg = [x for x in m if a < x["f"] < b and not np.isnan(x["tx"])]
    L = b - a
    if len(seg) < 3: rows.append((a, L, 0, 0, 0, 0, 0, "static?")); continue
    tx = np.array([x["tx"] for x in seg]); ty = np.array([x["ty"] for x in seg]); s = np.array([x["s"] for x in seg])
    cx_, cy_, cs = tx.sum(), ty.sum(), s.sum()
    # smooth, then residual = shake
    k = 5; sm = lambda v: np.convolve(v, np.ones(k)/k, "same")
    shake = float(np.sqrt((np.array([np.std(v - sm(v)) for v in (tx, ty)])**2).sum()))
    sp = np.hypot(sm(tx), sm(ty)) + np.abs(sm(s)) * 40
    half = len(sp) // 3
    prof = "ease-in" if sp[:half].mean() < sp[-half:].mean() * 0.7 else "ease-out" if sp[-half:].mean() < sp[:half].mean() * 0.7 else "linear/steady"
    kind = []
    if abs(cs) > 1.5: kind.append("push-in" if cs > 0 else "pull-out")
    if abs(cx_) > 2.5: kind.append("pan " + ("left" if cx_ < 0 else "right"))
    if abs(cy_) > 2.5: kind.append("tilt " + ("up" if cy_ < 0 else "down"))
    rows.append((a, L, cx_, cy_, cs, shake, float(sp.mean()), "+".join(kind) or "locked", prof))
print(f"{'start':>5} {'len(s)':>6} {'pan%':>6} {'tilt%':>6} {'zoom%':>6} {'shake':>5}  move")
for r in rows:
    if len(r) == 8: print(f"{r[0]:5d} {r[1]/30:6.2f}   static"); continue
    print(f"{r[0]:5d} {r[1]/30:6.2f} {r[2]:6.1f} {r[3]:6.1f} {r[4]:6.1f} {r[5]:5.2f}  {r[7]} ({r[8]})")
L = np.array([r[1] for r in rows]) / 30
print(f"\nshot length: min {L.min():.2f}s  median {np.median(L):.2f}s  max {L.max():.2f}s")
mv = [r for r in rows if len(r) == 9]
print("moving shots:", sum(1 for r in mv if r[7] != "locked"), "/", len(mv), " zoom shots:", sum(1 for r in mv if "push" in r[7] or "pull" in r[7]))
print("median |zoom| per shot %.1f%%, median |pan| %.1f%%, median shake %.2f px-ish %%" % (np.median([abs(r[4]) for r in mv]), np.median([abs(r[2]) for r in mv]), np.median([r[5] for r in mv])))
json.dump([int(c) for c in cuts], open(sys.argv[1].replace("motion", "cuts"), "w"))
