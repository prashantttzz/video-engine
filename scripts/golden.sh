#!/usr/bin/env bash
# Golden frames: render a fixed set of stills from a prebuilt bundle, for before/after pixel comparison.
# usage: scripts/golden.sh <bundle dir> <out dir> [scale=0.5]
# Low memory (see CLAUDE.md): one bundle, Remotion temp files on disk, stills one at a time.
set -euo pipefail
cd "$(dirname "$0")/.."
BUNDLE=$1; OUT=$2; SCALE=${3:-0.5}
export PATH="$PWD/bin:$PATH" TMPDIR="$HOME/.cache/remotion-tmp"; mkdir -p "$OUT" "$TMPDIR"
SET="LastFormulaE05:100 LastFormulaE05:600 LastFormulaE05:1500 LastFormulaE04:300 LastFormulaE04f:300 LastFormulaE03b:300 LastFormulaE02:300 LastFormulaE01P2:300 BridgeShort:300 LastFormulaE01P1:300"
for item in $SET; do
  comp=${item%%:*}; fr=${item##*:}
  npx remotion still "$BUNDLE" "$comp" "$OUT/${comp}_$fr.png" --frame="$fr" --scale="$SCALE" --log=error 2>&1 | grep -iE "error" || true
done
ls "$OUT" | wc -l
