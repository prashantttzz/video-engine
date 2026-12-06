#!/usr/bin/env bash
# night look iteration: bundle into out/night/b, render LastFormulaE06V4 stills (half scale) into out/night/<tag>/, sheet
# usage: scripts/night_stills.sh <tag> <f1 f2 ...>
set -e; cd "$(dirname "$0")/.."; export TMPDIR=$HOME/.cache/remotion-tmp
TAG=$1; shift; mkdir -p out/night/$TAG
npx remotion bundle src/index.ts --out-dir=out/night/b --log=error >/dev/null 2>&1
for fr in "$@"; do npx remotion still out/night/b ${COMP:-LastFormulaE06V4} out/night/$TAG/n_$fr.png --frame=$fr --scale=0.5 --log=error; done
.venv/bin/python scripts/sheet.py out/night/$TAG/n_ out/night/$TAG/sheet.jpg $#
