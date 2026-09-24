#!/usr/bin/env bash
# Portal typecheck RATCHET (2026-07-23).
#
# The portal's `typecheck` script ran `tsc -p tsconfig.json --noEmit` against a
# solution-style config with "files": [] — it checked ZERO files (vacuous
# green). The real check (`tsc -p tsconfig.app.json`) reveals a large legacy
# error baseline (mostly shim/JSX noise, tracked for gradual burn-down) — a
# hard gate would fail forever, so this is a RATCHET: fail only when the count
# INCREASES over the checked-in baseline; tighten the baseline when it drops.
#
# Proof it matters: the vacuous gate hid a file with SYNTAX errors (an import
# statement inside an interface, shipped in R49) that would have failed the
# next `vite build`/deploy.
#
# Usage: bash scripts/portal-typecheck-ratchet.sh          # gate
#        bash scripts/portal-typecheck-ratchet.sh --update # tighten baseline
set -uo pipefail

cd "$(dirname "$0")/../apps/portal" || { echo "FAIL: apps/portal not found"; exit 1; }
BASELINE_FILE=".typecheck-baseline"
baseline=$(cat "$BASELINE_FILE" 2>/dev/null || echo 999999)

out=$(NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--max-old-space-size=4096" npx tsc -p tsconfig.app.json --noEmit 2>&1)
rc=$?
count=$(printf '%s\n' "$out" | grep -c "error TS" || true)
syntax=$(printf '%s\n' "$out" | grep -cE "error TS1[0-9]{3}:" || true)

# Guard against a vacuous pass: tsc exiting nonzero WITHOUT any "error TS"
# lines means the check itself failed to run (npx/tsc missing, bad tsconfig
# path, OOM) — the exact silent-green failure mode this ratchet exists to
# kill. Never PASS (and never --update) on a run that didn't actually check.
if [ "$rc" -ne 0 ] && [ "$count" -eq 0 ]; then
  echo "FAIL: tsc did not run (exit $rc, no TS errors parsed). Output:"
  printf '%s\n' "$out" | head -10
  exit 1
fi

echo "portal typecheck: $count errors (baseline $baseline, syntax-class $syntax)"

# Syntax errors (TS1xxx) are NEVER acceptable — they break the vite build
# regardless of the semantic baseline.
if [ "$syntax" -gt 0 ]; then
  echo "FAIL: $syntax SYNTAX error(s) — these break 'vite build' outright:"
  printf '%s\n' "$out" | grep -E "error TS1[0-9]{3}:" | head -10
  exit 1
fi

if [ "${1:-}" = "--update" ]; then
  echo "$count" > "$BASELINE_FILE"
  echo "baseline updated -> $count"
  exit 0
fi

if [ "$count" -gt "$baseline" ]; then
  echo "FAIL: error count rose $baseline -> $count. New errors (vs baseline):"
  printf '%s\n' "$out" | grep "error TS" | head -15
  echo "Fix the new errors, or if a legitimate mass-refactor raised the count,"
  echo "re-baseline deliberately: bash scripts/portal-typecheck-ratchet.sh --update"
  exit 1
fi

if [ "$count" -lt "$baseline" ]; then
  echo "Ratchet can tighten: $baseline -> $count. Run with --update to lock it in."
fi
echo "PASS"
