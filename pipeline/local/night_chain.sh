#!/usr/bin/env bash
# Overnight 2026-11-28/29: build + schedule e14 (07:30 IST), then e15 (09:00 IST). One render at a time.
# Run as a user service so a Claude session restart cannot kill it: systemd-run --user --unit=tlf-night pipeline/local/night_chain.sh
cd "$(dirname "$(readlink -f "$0")")/../.."
exec >> pipeline/logs/night-chain.log 2>&1
export PATH="$HOME/.local/bin:$PWD/bin:/usr/local/bin:/usr/bin:/bin"
log() { echo "[$(TZ=Asia/Kolkata date +%H:%M)] $*"; }
pushed_after() { [ -f "shorts/$1/publish/pushed.json" ] && [ "shorts/$1/publish/pushed.json" -nt "$2" ]; }
build() { # ep notes-file
  local ep=$1 notes=$2 mark=pipeline/data/night/$1.start
  touch "$mark"
  .venv/bin/python - "$ep" "$notes" > "pipeline/data/night/$ep.prompt" <<'PY'
import re, sys
ep, notes = sys.argv[1], open(sys.argv[2]).read()
t = open("pipeline/prompts/build.md").read()
print(re.sub(r"\{\{(\w+)\}\}", lambda m: {"ep": ep, "voice": f"shorts/{ep}/voice.wav", "notes": notes}.get(m.group(1), ""), t))
PY
  log "build $ep start"
  TMPDIR=$HOME/.cache/remotion-tmp claude -p "$(cat pipeline/data/night/$ep.prompt)" --model sonnet --effort high --fallback-model haiku \
    --permission-mode bypassPermissions --output-format text > "pipeline/logs/$ep-build-$(date +%s).log" 2>&1 < /dev/null
  log "build $ep ended ($?)"
  pushed_after "$ep" "$mark"
}
sched() { node pipeline/local/schedule.mjs "$1" "$2" && log "scheduled $1 $2" || log "SCHEDULE FAILED $1"; }
build e14 pipeline/data/night/e14notes.md && sched e14 2026-11-29T02:00:00Z || node pipeline/local/notify.mjs "Ep 14 not ready" "the night build ended without pushing" "check pipeline/logs/e14-build-*.log"
build e15 pipeline/data/night/e15notes.md && sched e15 2026-11-29T03:30:00Z || node pipeline/local/notify.mjs "Ep 15 not ready" "the night build ended without pushing" "check pipeline/logs/e15-build-*.log"
log "night chain done"
