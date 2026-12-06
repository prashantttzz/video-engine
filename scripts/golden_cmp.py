"""Compare two golden-frame folders pixel by pixel. usage: .venv/bin/python -I scripts/golden_cmp.py <dirA> <dirB>
Exit 1 if any frame differs. Also flags blank frames (mean luma < 0.02)."""
import glob, os, sys
import numpy as np
from PIL import Image
A, B = sys.argv[1], sys.argv[2]; bad = 0
for p in sorted(glob.glob(A + "/*.png")):
    q = os.path.join(B, os.path.basename(p))
    if not os.path.exists(q): print("MISSING", q); bad += 1; continue
    a = np.asarray(Image.open(p).convert("RGB"), np.int16); b = np.asarray(Image.open(q).convert("RGB"), np.int16)
    d = np.abs(a - b); mean = (a / 255 @ [.2126, .7152, .0722]).mean()
    flag = "BLANK" if mean < 0.02 else ""
    print(f"{os.path.basename(p):28s} max diff {d.max():3d}  pixels changed {100 * (d.max(2) > 0).mean():6.3f}%  {flag}")
    bad += int(d.max() > 0)
sys.exit(1 if bad else 0)
