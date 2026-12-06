#!/bin/bash
# usage: e12qa.sh <name> <frame,frame,...>
cd /home/developer/.t3/projects/claude-videos
export TMPDIR=$HOME/.cache/remotion-tmp
npx remotion bundle src/index.ts --out-dir out/e12/bundle --overwrite >/dev/null 2>&1
rm -rf out/e12/$1; mkdir -p out/e12/$1
SERVE=out/e12/bundle COMP=LastFormulaE12 PATH="$PWD/bin:$PATH" node scripts/bridge-stills.mjs out/e12/$1/x_ $2 0.4 2>&1 | grep -v "THREE\|warning\|^\[Tab" | tail -5
.venv/bin/python scripts/sheet.py out/e12/$1/x_ out/e12/$1/sheet.jpg
