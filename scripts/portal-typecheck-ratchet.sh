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

TSC_BIN=${TSC_BIN:-}
run_tsc() {
  if [ -n "$TSC_BIN" ]; then
    $TSC_BIN "$@" 2>&1
  else
    pnpm exec tsc "$@" 2>&1
  fi
}

out=$(run_tsc -p tsconfig.app.json --noEmit)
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

# A CONFIG-level diagnostic means tsc read no inputs — and it is itself an
# "error TS" line, so `count` becomes 1 and the guard above is satisfied. The
# worst case is exact: point `include` at a directory that does not exist and
# tsc emits `error TS18003: No inputs were found in config file`, rc=2,
# count=1, syntax=0 (the syntax regex wants four digits, so five-digit TS18003
# can never match it), and 1 < baseline printed "Ratchet can tighten: 6709 ->
# 1" and exited 0. This gate would have reported PASS while checking NOTHING.
if printf '%s\n' "$out" | grep -qE "error TS(18003|5[0-9]{3}):"; then
  echo "FAIL: tsc read no inputs / rejected the config — nothing was checked:"
  printf '%s\n' "$out" | grep -E "error TS(18003|5[0-9]{3}):" | head -5
  exit 1
fi

# …and a floor on the compilation SURFACE, because a config can also compile a
# handful of real files without any diagnostic at all. `--listFilesOnly` prints
# every file in the program; count the portal's own sources among them.
compiled=$(run_tsc -p tsconfig.app.json --noEmit --listFilesOnly \
  | grep -c "/apps/portal/src/" || true)
MIN_COMPILED=${MIN_COMPILED:-800}
if [ "$compiled" -lt "$MIN_COMPILED" ]; then
  echo "FAIL: tsc compiled only $compiled portal source files (floor $MIN_COMPILED)."
  echo "      A shrunken program makes a low error count meaningless — the"
  echo "      surface, not the code, changed."
  exit 1
fi
echo "portal typecheck surface: $compiled source files compiled"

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
