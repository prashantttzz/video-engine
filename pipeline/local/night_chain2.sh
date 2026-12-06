#!/usr/bin/env bash
# After tlf-night (e14, e15): build + push e16-e20 (not scheduled; the owner picks times). Waits when the Claude plan is near its limits.
cd "$(dirname "$(readlink -f "$0")")/../.."
exec >> pipeline/logs/night-chain.log 2>&1
export PATH="$HOME/.local/bin:$PWD/bin:/usr/local/bin:/usr/bin:/bin"
log() { echo "[$(TZ=Asia/Kolkata date +%H:%M)] $*"; }
while systemctl --user is-active --quiet tlf-night; do sleep 60; done
limits_ok() { node -e 'import("./pipeline/local/limits.mjs").then(async m=>{const l=await m.readLimits();const s=l.session?.pct??0,w=l.weekly?.pct??0;console.log(s,w,l.session?.resetsAt);process.exit(w>=92?2:s>=75?1:0)}).catch(()=>process.exit(0))'; }
for n in 16 17 18 19 20; do
  ep=e$n
  while true; do out=$(limits_ok); c=$?; [ $c -eq 0 ] && break; [ $c -eq 2 ] && { log "weekly limit near ($out), stopping before $ep"; node pipeline/local/notify.mjs "Builds paused" "Claude weekly limit is nearly used" "remaining episodes from $ep wait for the reset"; exit 0; }; log "session limit high ($out), waiting"; sleep 600; done
  mark=pipeline/data/night/$ep.start; touch "$mark"
  .venv/bin/python - "$ep" "pipeline/data/night/${ep}notes.md" > "pipeline/data/night/$ep.prompt" <<'PY'
import re, sys
ep, notes = sys.argv[1], open(sys.argv[2]).read()
t = open("pipeline/prompts/build.md").read()
print(re.sub(r"\{\{(\w+)\}\}", lambda m: {"ep": ep, "voice": f"shorts/{ep}/voice.wav", "notes": notes}.get(m.group(1), ""), t))
PY
  log "build $ep start"
  TMPDIR=$HOME/.cache/remotion-tmp claude -p "$(cat pipeline/data/night/$ep.prompt)" --model sonnet --effort high --fallback-model haiku \
    --permission-mode bypassPermissions --output-format text > "pipeline/logs/$ep-build-$(date +%s).log" 2>&1 < /dev/null
  if [ -f "shorts/$ep/publish/pushed.json" ] && [ "shorts/$ep/publish/pushed.json" -nt "$mark" ]; then log "$ep pushed (ready, not scheduled)"; else log "$ep build ended without a push"; node pipeline/local/notify.mjs "Ep $n not ready" "the build ended without pushing" "check pipeline/logs/$ep-build-*.log"; fi
done
log "chain2 done"
