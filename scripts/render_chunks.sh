#!/usr/bin/env bash
# Resumable full render: renders <comp> in chunks of CHUNK frames to out/<name>/parts/, skipping chunks already done,
# then concatenates them (stream copy) into out/<name>/picture.mp4.
# usage: scripts/render_chunks.sh <CompId> <total frames> <out dir> [chunk=240] [concurrency=4]
# Low memory: BUNDLE=<dir from `npx remotion bundle`> renders from one prebuilt bundle (no re-bundle per chunk), and
# TMPDIR=<disk dir> keeps Remotion's temp files off the /tmp RAM disk. EXTRA="<flags>" passes more render flags (e.g. the
# OffthreadVideo cache limit for caption passes).
set -euo pipefail
cd "$(dirname "$0")/.."
COMP=$1; TOTAL=$2; OUT=$3; CHUNK=${4:-240}; CONC=${5:-4}
export PATH="$PWD/bin:$PATH"
mkdir -p "$OUT/parts"
LIST="$OUT/parts/list.txt"; : > "$LIST"
for ((a = 0; a < TOTAL; a += CHUNK)); do
  b=$((a + CHUNK - 1)); ((b >= TOTAL)) && b=$((TOTAL - 1))
  part=$(printf "%s/parts/p%05d.mp4" "$OUT" "$a")
  echo "file '$(basename "$part")'" >> "$LIST"
  if [[ -s "$part" && ! -e "$part.tmp" ]]; then echo "[skip] $part"; continue; fi
  echo "[$(date +%T)] render frames $a-$b"
  touch "$part.tmp"
  npx remotion render ${BUNDLE:+"$BUNDLE"} "$COMP" "$part" --frames="$a-$b" --codec h264 --crf 16 --concurrency "$CONC" --timeout 240000 ${EXTRA:-} --log=info 2>&1 \
    | grep --line-buffered -E "Rendered|Encoded|error|Error" | tail -n 3
  rm -f "$part.tmp"
done
ffmpeg -y -hide_banner -loglevel error -f concat -safe 0 -i "$LIST" -c copy "$OUT/picture.mp4"
echo "[$(date +%T)] DONE $OUT/picture.mp4"
