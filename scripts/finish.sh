#!/usr/bin/env bash
# Step 14 finish: picture + final mix -> delivery MP4 (H.264 CRF 17 + AAC 320k, faststart), loudness check, frame QA.
# The mix is already mastered by the short's audio.py (-14 LUFS integrated, true peak <= -1 dBTP).
# usage: scripts/finish.sh <picture.mp4> <mix.wav> <out.mp4> [shots.json] ["Title"]
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$PWD/bin:$PATH"
PIC=$1; MIX=$2; OUTV=$3; SHOTS=${4:-}; TITLE=${5:-}
ffmpeg -y -hide_banner -loglevel error -i "$PIC" -i "$MIX" -map 0:v:0 -map 1:a:0 \
  -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -profile:v high -c:a aac -b:a 320k -ar 48000 \
  -metadata title="$TITLE" -movflags +faststart -shortest "$OUTV"
echo "== loudness (delivery file)"
ffmpeg -hide_banner -i "$OUTV" -map 0:a:0 -af loudnorm=print_format=summary -f null - 2>&1 | grep -E "Input (Integrated|True Peak|LRA)"
echo "== QA"
.venv/bin/python scripts/short_qa.py "$OUTV" "$(dirname "$OUTV")/qa" ${SHOTS:+"$SHOTS"}
