#!/usr/bin/env bash
# One masterpiece round, end to end. Idempotent and resumable: skips any phase
# whose artifacts already exist, so a crash/network drop mid-round is recovered
# by simply re-running it.
set -uo pipefail
ROOT=/Users/milto/Projects/BrightPath
HOME_DIR=/Users/milto/.claude/projects/-Users-milto-Projects-BrightPath
cd "$ROOT"

ROUND=$(python3 -c "import json;print(json.load(open('scripts/masterpiece/state.json'))['round'])")
RD="$HOME_DIR/r$ROUND"
mkdir -p "$RD"
log(){ echo "[$(date '+%H:%M:%S')] $*"; }

# ---- phase 1: detect -------------------------------------------------------
if ! ls "$RD"/c*.json >/dev/null 2>&1; then
  TESTS=$(cat /tmp/z_cv.log 2>/dev/null | grep -oE 'Tests: +[0-9]+' | head -1)
  COMMITS=$(git log --oneline origin/main..HEAD | wc -l | tr -d ' ')
  python3 scripts/masterpiece/loop.py brief "${TESTS:-tests green} @ $COMMITS commits" > "$RD/_common.txt"
  RETIRED=$(python3 -c "import json;print(' '.join(json.load(open('scripts/masterpiece/state.json')).get('retired_angles',[])))")
  for n in 1 2 3 4 5 6 7 8 9 10; do
    case " $RETIRED " in *" c$n "*) log "angle c$n retired (two zero rounds) — skipped"; continue;; esac
    [ -f "$HOME_DIR/r102/c$n.txt" ] || continue
    codex exec --sandbox read-only -o "$RD/c$n.json" \
      "$(cat "$RD/_common.txt"; echo; cat "$HOME_DIR/r102/c$n.txt")" \
      < /dev/null > "$RD/c$n.log" 2>&1 &
    sleep 1
  done
  log "round $ROUND: detection launched"
else
  log "round $ROUND: detection artifacts present — skipping launch"
fi
