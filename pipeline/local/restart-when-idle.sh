#!/usr/bin/env bash
# Restart the build agent as soon as it is idle (no job running), so code changes load without killing a job.
cd "$(dirname "$0")/../.."
for i in $(seq 1 720); do   # up to 2 hours
  if [ ! -f pipeline/data/job.json ]; then sleep 3; [ ! -f pipeline/data/job.json ] && systemctl --user restart tlf-agent && echo "[$(date +%T)] agent restarted while idle" >> pipeline/logs/agent.log && exit 0; fi
  sleep 10
done
