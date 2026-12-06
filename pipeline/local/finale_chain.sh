#!/usr/bin/env bash
# 2026-11-29: build + push the rewritten Ep 14-18 (bible v6, the series ends at 18), one at a time, not scheduled.
# systemd-run --user --unit=tlf-finale pipeline/local/finale_chain.sh   (survives a Claude session restart)
cd "$(dirname "$(readlink -f "$0")")/../.."
exec >> pipeline/logs/finale-chain.log 2>&1
export PATH="$HOME/.local/bin:$PWD/bin:/usr/local/bin:/usr/bin:/bin"
log() { echo "[$(TZ=Asia/Kolkata date +%H:%M)] $*"; }
limits_ok() { node -e 'import("./pipeline/local/limits.mjs").then(async m=>{const l=await m.readLimits();const s=l.session?.pct??0,w=l.weekly?.pct??0;console.log(s,w,l.session?.resetsAt);process.exit(w>=95?2:s>=85?1:0)}).catch(()=>process.exit(0))'; }
for n in ${EPS:-14 15 16 17 18}; do
  ep=e$n
  if [ -f "shorts/$ep/publish/pushed.json" ] && [ "shorts/$ep/publish/pushed.json" -nt "shorts/$ep/script.txt" ]; then log "$ep already pushed, skip"; continue; fi
  while true; do out=$(limits_ok); c=$?; [ $c -eq 0 ] && break; [ $c -eq 2 ] && { log "weekly limit near ($out), stopping before $ep"; node pipeline/local/notify.mjs "Builds paused" "Claude weekly limit is nearly used" "remaining episodes from $ep wait for the reset"; exit 0; }; log "session limit high ($out), waiting"; sleep 600; done
  mark=pipeline/data/night/$ep.start; touch "$mark"
  .venv/bin/python - "$ep" "pipeline/data/night/${ep}notes.md" > "pipeline/data/night/$ep.prompt" <<'PY'
import re, sys
ep, notes = sys.argv[1], open(sys.argv[2]).read()
t = open("pipeline/prompts/build.md").read()
print(re.sub(r"\{\{(\w+)\}\}", lambda m: {"ep": ep, "voice": f"shorts/{ep}/voice.wav", "notes": notes}.get(m.group(1), ""), t))
PY
  for try in 1 2; do
    log "build $ep start (try $try)"
    TMPDIR=$HOME/.cache/remotion-tmp claude -p "$(cat pipeline/data/night/$ep.prompt)" --model sonnet --effort high --fallback-model haiku \
      --permission-mode bypassPermissions --output-format text > "pipeline/logs/$ep-build-$(date +%s).log" 2>&1 < /dev/null
    if [ -f "shorts/$ep/publish/pushed.json" ] && [ "shorts/$ep/publish/pushed.json" -nt "$mark" ]; then log "$ep pushed (ready for review, not scheduled)"; break; fi
    log "$ep build ended without a push"
    [ $try -eq 2 ] && { node pipeline/local/notify.mjs "Ep $n not ready" "the build ended twice without pushing" "check pipeline/logs/$ep-build-*.log"; log "stopping chain at $ep"; exit 1; }
  done
done
log "finale chain done"
systemctl --user start tlf-agent && log "tlf-agent restarted"
