#!/usr/bin/env bash
# INV-VERIFY-038-SHRINK-ONLY: diagnostic identity swaps, growth, strict shrink,
# and equality are proved by scripts/portal-typecheck-baseline.test.mjs.
# Portal typecheck RATCHET (2026-07-23).
#
# The portal's `typecheck` script used to run `tsc -p tsconfig.json --noEmit`
# against a solution-style config with "files": [] — it checked ZERO files
# (vacuous green). The package script now delegates here. This real check
# (`tsc -p tsconfig.app.json`) reveals a large legacy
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
#        bash scripts/portal-typecheck-ratchet.sh --selftest # prove detector
set -uo pipefail

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd) || { echo "FAIL: repo root not found"; exit 1; }

# INV-VERIFY-001 mutation proof: run THIS script, copied into a temp fixture
# repo, against a stub tsc — hostile transcripts (count above the ratchet, a
# swapped-in diagnostic identity, a 0-file vacuous run, ...) must be rejected
# for the expected reason and clean ones accepted. Never touches the real
# apps/portal baselines.
if [ "${1:-}" = "--selftest" ]; then
  exec node "$REPO_ROOT/scripts/portal-typecheck-ratchet-selftest.mjs"
fi

cd "$REPO_ROOT/apps/portal" || { echo "FAIL: apps/portal not found"; exit 1; }
BASELINE_FILE=".typecheck-baseline"
DIAGNOSTIC_BASELINE_FILE=".typecheck-diagnostics-baseline"

# INV-VERIFY-001: the baseline is the ONLY thing that can make this gate fail,
# so an unreadable baseline must fail the gate, never soften it.
#
# `baseline=$(cat "$BASELINE_FILE" 2>/dev/null || echo 999999)` failed both
# ways at once. A MISSING file degraded to a 999999 ceiling — an unlimited
# allowance reported as PASS. And a file carrying a provenance comment (the
# convention already used by .semgrep-baseline and .vacuous-test-baseline) made
# `baseline` a multi-line string, so BOTH comparison branches below aborted with
# "integer expression expected"; there is no `set -e` here, so control simply
# fell through to `echo PASS` and exit 0 over any number of new type errors.
#
# scripts/semgrep-baseline.py is the repo's one scalar-baseline parser: it skips
# `#` comments and requires EXACTLY ONE numeric record. Reusing it (rather than
# re-implementing the rule here) is deliberate — a second copy is how the live
# parser regresses while its self-test stays green.
if ! baseline=$(python3 "$REPO_ROOT/scripts/semgrep-baseline.py" "$BASELINE_FILE"); then
  echo "FAIL: $BASELINE_FILE is missing or is not exactly one numeric record."
  echo "      A ratchet whose baseline cannot be read gates nothing — it must"
  echo "      not degrade to an unlimited allowance."
  exit 1
fi
case "$baseline" in
  ''|*[!0-9]*)
    echo "FAIL: $BASELINE_FILE did not yield a non-negative integer (got '$baseline')."
    exit 1
    ;;
esac

run_tsc() {
  # The full portal program exceeds Node 24's default 2 GiB heap in hosted CI.
  # Keep the larger heap scoped to tsc so every caller runs the same real gate.
  NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--max-old-space-size=8192" \
    pnpm exec tsc --pretty false "$@" 2>&1
}

# tsconfig.app.json is composite and its tsBuildInfoFile lives under
# apps/portal/node_modules. node_modules is shared across symlinked clones, so
# reusing that file lets another clone's stale build-info leak absolute paths
# into this run's diagnostic identities. Give each run its own build-info file
# in a fresh temp dir, removed on exit.
tsbuildinfo_dir=$(mktemp -d) || { echo "FAIL: could not create temp dir for tsc build-info"; exit 1; }
trap 'rm -f "$tsbuildinfo_dir/app.tsbuildinfo"; rmdir "$tsbuildinfo_dir" 2>/dev/null' EXIT

# One compiler invocation owns BOTH the exact diagnostic transcript and the
# exact source-membership proof. A separate successful --listFilesOnly process
# could previously lend a complete surface to an app compile that emitted one
# allowed legacy diagnostic and then crashed/OOMed part-way through.
out=$(run_tsc -p tsconfig.app.json --noEmit --listFiles --tsBuildInfoFile "$tsbuildinfo_dir/app.tsbuildinfo")
rc=$?
count=$(printf '%s\n' "$out" | grep -c "error TS" || true)
syntax=$(printf '%s\n' "$out" | grep -cE "error TS1[0-9]{3}:" || true)

# TypeScript 5.9.3's public ExitStatus contract is exact: 0 is success, 1 is
# DiagnosticsPresent_OutputsSkipped, and 2 is DiagnosticsPresent_OutputsGenerated.
# This is a composite project: a cold --noEmit compile may still write only its
# tsBuildInfoFile and therefore return 2; a warm compile with the same ordinary
# diagnostics returns 1. Both diagnostic statuses are valid only with a parsed,
# config-valid, exact-membership transcript. Invalid projects (3), reference
# cycles (4), crashes, and partial termination may never borrow an allowance.
if [ "$rc" -ne 0 ] && [ "$rc" -ne 1 ] && [ "$rc" -ne 2 ]; then
  echo "FAIL: portal app tsc terminated abnormally (exit $rc). Output:"
  printf '%s\n' "$out" | head -20
  exit 1
fi
if { [ "$rc" -eq 0 ] && [ "$count" -ne 0 ]; } ||
   { { [ "$rc" -eq 1 ] || [ "$rc" -eq 2 ]; } && [ "$count" -eq 0 ]; }; then
  echo "FAIL: portal app tsc exit/diagnostic transcript is inconsistent (exit $rc, $count parsed errors)."
  printf '%s\n' "$out" | head -20
  exit 1
fi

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

# …and exact membership of the compilation SURFACE. A coarse floor allowed
# hundreds of tracked src files to disappear while remaining above 5,000,
# making both the scalar and identity ratchets look legitimately smaller.
membership_out=$(printf '%s\n' "$out" \
  | node "$REPO_ROOT/scripts/portal-typecheck-source-membership.mjs" check 2>&1)
membership_rc=$?
if [ "$membership_rc" -ne 0 ]; then
  echo "FAIL: portal application compilation surface changed:"
  printf '%s\n' "$membership_out"
  exit 1
fi
printf '%s\n' "$membership_out"

# Playwright and the fail-closed API/offline probes are production verification
# programs too. They have their own config because the app config intentionally
# scopes itself to src/, but they must compile with zero errors.
e2e_out=$(run_tsc -p tsconfig.e2e.json --noEmit --listFiles)
e2e_rc=$?
if [ "$e2e_rc" -ne 0 ]; then
  echo "FAIL: portal E2E/config typecheck failed (exit $e2e_rc):"
  printf '%s\n' "$e2e_out" | head -20
  exit 1
fi
e2e_membership_out=$(printf '%s\n' "$e2e_out" \
  | node "$REPO_ROOT/scripts/portal-typecheck-source-membership.mjs" check-e2e 2>&1)
e2e_membership_rc=$?
if [ "$e2e_membership_rc" -ne 0 ]; then
  echo "FAIL: portal E2E/config compilation surface changed:"
  printf '%s\n' "$e2e_membership_out"
  exit 1
fi
printf '%s\n' "$e2e_membership_out"

# The Stripe webhook behavioral proof imports production Edge helpers that sit
# outside the portal composite root. Compile that cross-surface contract as its
# own zero-error program: dynamic import casts would let an Edge export or
# signature drift while the portal continued to report green.
stripe_out=$(run_tsc -p tsconfig.stripe-webhook.json --noEmit)
stripe_rc=$?
if [ "$stripe_rc" -ne 0 ]; then
  echo "FAIL: portal/Stripe cross-surface typecheck failed (exit $stripe_rc):"
  printf '%s\n' "$stripe_out" | head -20
  exit 1
fi
stripe_compiled=$(run_tsc -p tsconfig.stripe-webhook.json --noEmit --listFilesOnly \
  | grep -Ec '(/apps/portal/src/tests/webhooks/stripe-webhook\.test\.ts|/supabase/functions/stripe-webhook/(tenant-signing-secret|subscription-refund-coverage)\.ts|/supabase/functions/_shared/(stripe-amount|exact-money)\.ts)$' \
  || true)
STRIPE_CONTRACT_MIN_COMPILED=5
if [ "$stripe_compiled" -lt "$STRIPE_CONTRACT_MIN_COMPILED" ]; then
  echo "FAIL: tsc compiled only $stripe_compiled portal/Stripe contract files (floor $STRIPE_CONTRACT_MIN_COMPILED)."
  exit 1
fi
echo "portal/Stripe typecheck surface: $stripe_compiled files compiled, 0 errors"

# The generated Supabase client is a reviewed membership exception: the
# composite app project cannot serialize its inferred declaration type
# (TS7056) and the file may not be hand-edited, so it is type-checked in its
# own zero-error noEmit program instead (INV-STRUCT-004 reviewed-exception route).
supabase_client_out=$(run_tsc -p tsconfig.supabase-client.json --noEmit)
supabase_client_rc=$?
if [ "$supabase_client_rc" -ne 0 ]; then
  echo "FAIL: generated Supabase client typecheck failed (exit $supabase_client_rc):"
  printf '%s\n' "$supabase_client_out" | head -20
  exit 1
fi
supabase_client_compiled=$(run_tsc -p tsconfig.supabase-client.json --noEmit --listFilesOnly \
  | grep -Ec '/apps/portal/src/integrations/supabase/client\.ts$' || true)
if [ "$supabase_client_compiled" -ne 1 ]; then
  echo "FAIL: dedicated program did not compile apps/portal/src/integrations/supabase/client.ts."
  exit 1
fi
echo "generated Supabase client typecheck: compiled, 0 errors"

echo "portal typecheck: $count errors (baseline $baseline, syntax-class $syntax)"

# Syntax errors (TS1xxx) are NEVER acceptable — they break the vite build
# regardless of the semantic baseline.
if [ "$syntax" -gt 0 ]; then
  echo "FAIL: $syntax SYNTAX error(s) — these break 'vite build' outright:"
  printf '%s\n' "$out" | grep -E "error TS1[0-9]{3}:" | head -10
  exit 1
fi

# Refuse a regression before considering --update. Otherwise the maintenance
# command can turn a newly broken tree into the next accepted ceiling.
if [ "$count" -gt "$baseline" ]; then
  echo "FAIL: error count rose $baseline -> $count. New errors (vs baseline):"
  printf '%s\n' "$out" | grep "error TS" | head -15
  echo "Fix the new errors. This ratchet only permits downward baseline updates."
  exit 1
fi

# A scalar alone permits swaps: remove one legacy diagnostic, introduce one
# novel production error, and the count stays flat. Bind the allowance to a
# multiset of repo-relative file + TS code + normalized full message instead.
# Line/column are excluded so harmless movement does not rewrite the baseline;
# multiplicity is retained so duplicating an existing error is still fatal.
identity_out=$(printf '%s\n' "$out" \
  | node "$REPO_ROOT/scripts/portal-typecheck-diagnostics.mjs" check \
    "$DIAGNOSTIC_BASELINE_FILE" "$baseline" "$count" 2>&1)
identity_rc=$?
if [ "$identity_rc" -ne 0 ]; then
  echo "FAIL: portal diagnostic-identity ratchet rejected this compile:"
  printf '%s\n' "$identity_out"
  exit 1
fi
printf '%s\n' "$identity_out"

if [ "${1:-}" = "--update" ]; then
  if [ "$count" -eq "$baseline" ]; then
    echo "baseline unchanged -> $count"
    exit 0
  fi
  identity_update=$(printf '%s\n' "$out" \
    | node "$REPO_ROOT/scripts/portal-typecheck-diagnostics.mjs" update-pair \
      "$DIAGNOSTIC_BASELINE_FILE" "$BASELINE_FILE" "$baseline" "$count" 2>&1)
  identity_update_rc=$?
  if [ "$identity_update_rc" -ne 0 ]; then
    echo "FAIL: paired scalar/diagnostic baseline update failed:"
    printf '%s\n' "$identity_update"
    exit 1
  fi
  printf '%s\n' "$identity_update"
  exit 0
fi

if [ "$count" -lt "$baseline" ]; then
  echo "Ratchet can tighten: $baseline -> $count. Run with --update to lock it in."
fi
echo "PASS"
