#!/usr/bin/env bash
# premium-card test sheets: re-bundle into out/upgrade/b1 and render CastSheet frames given as args (default 0 1 2)
set -e; cd "$(dirname "$0")/.."; export TMPDIR=$HOME/.cache/remotion-tmp
npx remotion bundle src/index.ts --out-dir=out/upgrade/b1 --log=error >/dev/null 2>&1
for fr in ${@:-0 1 2}; do npx remotion still out/upgrade/b1 CastSheet out/upgrade/sheet_$fr.png --frame=$fr --log=error; done
