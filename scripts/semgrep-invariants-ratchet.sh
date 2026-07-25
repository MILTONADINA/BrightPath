#!/bin/sh
# Semgrep custom-invariant RATCHET (2026-07-25).
#
# `.claude/semgrep/brightpath-invariants.yml` holds 6 hand-written architecture
# invariants and is named in CLAUDE.md and as check S4 in
# docs/audit/VERIFICATION.md — but NOTHING ran it. The CI semgrep job
# (.github/workflows/security.yml) passes only registry rulesets
# (p/typescript, p/nodejs, …) and ends in `|| true`, so the repo's own rules
# were dead weight: a rule could be broken, or a new violation introduced, and
# no gate would ever notice.
#
# It cannot be a hard 0-gate today because of a known pre-existing baseline
# (see .semgrep-baseline and docs/audit/FINDINGS_REGISTER.md): the
# `no-float-money` regex matches TypeScript `amount: number` signatures that
# hold already-converted values, and there is one real
# `no-supabase-from-in-clients` violation in the portal's signup consent path.
# So this is a RATCHET, matching the established pattern in
# scripts/portal-typecheck-ratchet.sh: fail when the count INCREASES, and
# tighten the baseline whenever it drops.
#
# Usage: bash scripts/semgrep-invariants-ratchet.sh          # gate
#        bash scripts/semgrep-invariants-ratchet.sh --update # tighten baseline
# POSIX sh, not bash: this also runs inside the Alpine-based
# returntocorp/semgrep CI container, which has no bash. No pipefail (no pipes
# whose exit status matters), no arrays, no [[ ]].
set -u

cd "$(dirname "$0")/.." || { echo "FAIL: repo root not found"; exit 1; }
BASELINE_FILE=".semgrep-baseline"
CONFIG=".claude/semgrep/brightpath-invariants.yml"

if ! command -v semgrep >/dev/null 2>&1; then
  echo "SKIP: semgrep not installed (pip install semgrep) — invariant ratchet not evaluated"
  exit 0
fi

OUT=$(mktemp)
trap 'rm -f "$OUT"' EXIT

# Capture semgrep's exit status. Exit 0 = clean, 1 = findings; anything else
# (config error, crash, OOM) means the scan did NOT happen. Previously the
# status was discarded, so a broken rule file produced an empty/absent result
# set that read as "0 findings" — BELOW the baseline, which this script would
# then report as an improvement and invite you to tighten. A scan that did not
# run must never look like a clean scan.
semgrep --config "$CONFIG" \
  backend/src apps/portal/src apps/flutter/lib \
  --metrics=off --quiet --json >"$OUT" 2>/dev/null
SEMGREP_STATUS=$?
if [ "$SEMGREP_STATUS" -ne 0 ] && [ "$SEMGREP_STATUS" -ne 1 ]; then
  echo "FAIL: semgrep exited $SEMGREP_STATUS — the scan did not run, so its"
  echo "      result cannot be compared against the baseline."
  echo "      Reproduce: semgrep --config $CONFIG backend/src --metrics=off"
  exit 1
fi

COUNT=$(python3 -c "
import json,sys
try:
    d=json.load(open('$OUT'))
except Exception:
    sys.exit('PARSE_ERROR')
print(len(d.get('results',[])))
" 2>/dev/null)

if [ -z "$COUNT" ] || [ "$COUNT" = "PARSE_ERROR" ]; then
  echo "FAIL: semgrep produced no parseable JSON — the rule file may be invalid."
  echo "      Reproduce: semgrep --config $CONFIG backend/src --metrics=off"
  exit 1
fi

if [ "${1:-}" = "--update" ]; then
  echo "$COUNT" >"$BASELINE_FILE"
  echo "baseline updated to $COUNT"
  exit 0
fi

BASELINE=$(cat "$BASELINE_FILE" 2>/dev/null || echo "")
if [ -z "$BASELINE" ]; then
  echo "FAIL: $BASELINE_FILE missing. Seed it: bash $0 --update"
  exit 1
fi

echo "semgrep invariants: $COUNT findings (baseline $BASELINE)"

if [ "$COUNT" -gt "$BASELINE" ]; then
  echo "FAIL: custom invariant violations INCREASED ($BASELINE -> $COUNT)."
  echo "      New findings:"
  python3 -c "
import json
d=json.load(open('$OUT'))
for x in d.get('results', [])[:40]:
    print('       ', x['check_id'].split('.')[-1], x['path'] + ':' + str(x['start']['line']))
"
  exit 1
fi

if [ "$COUNT" -lt "$BASELINE" ]; then
  echo "PASS (improved — tighten with: bash $0 --update)"
else
  echo "PASS"
fi
