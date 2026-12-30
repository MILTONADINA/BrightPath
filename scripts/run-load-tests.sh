#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# BrightPath — k6 Load Test Runner
#
# Runs all k6 scenarios in order and saves results to k6/results/.
#
# Usage:
#   ./scripts/run-load-tests.sh
#   BASE_URL=https://brightpath-backend-delta.vercel.app/api/v1 ./scripts/run-load-tests.sh
#   SKIP_FULL=1 ./scripts/run-load-tests.sh   # skip the long full-load test
# ---------------------------------------------------------------------------

set -euo pipefail

# Owner-only for non-loopback targets; refuse before network or output writes.
node "$(dirname "${BASH_SOURCE[0]}")/hosted-project-owner-guard.mjs" "${BASE_URL:-http://localhost:3000/api/v1}" "${SUPABASE_URL:-http://localhost:54321}" || exit $?

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
K6_DIR="$PROJECT_ROOT/k6"
RESULTS_DIR="$K6_DIR/results"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
RUN_DIR="$RESULTS_DIR/$TIMESTAMP"

BASE_URL="${BASE_URL:-http://localhost:3000/api/v1}"

# ---------------------------------------------------------------------------
# Preflight checks
# ---------------------------------------------------------------------------
if ! command -v k6 &>/dev/null; then
  echo "ERROR: k6 is not installed."
  echo ""
  echo "Install k6:"
  echo "  macOS:   brew install k6"
  echo "  Windows: choco install k6"
  echo "  Linux:   https://k6.io/docs/get-started/installation/"
  exit 1
fi

echo "=============================================="
echo " BrightPath k6 Load Test Suite"
echo "=============================================="
echo " Timestamp : $TIMESTAMP"
echo " Base URL  : $BASE_URL"
echo " Results   : $RUN_DIR"
echo "=============================================="
echo ""

mkdir -p "$RUN_DIR"

# ---------------------------------------------------------------------------
# Scenarios to run (in order)
# ---------------------------------------------------------------------------
SCENARIOS=(
  "health:k6/scenarios/health.js"
  "auth-flow:k6/scenarios/auth-flow.js"
  "attendance-marking:k6/scenarios/attendance-marking.js"
  "grade-entry:k6/scenarios/grade-entry.js"
  "finance-dashboard:k6/scenarios/finance-dashboard.js"
)

# Add full-load unless SKIP_FULL is set
if [ "${SKIP_FULL:-0}" != "1" ]; then
  SCENARIOS+=("full-load:k6/scenarios/full-load.js")
fi

PASSED=0
FAILED=0
SUMMARY=""

# ---------------------------------------------------------------------------
# Run each scenario
# ---------------------------------------------------------------------------
for entry in "${SCENARIOS[@]}"; do
  NAME="${entry%%:*}"
  SCRIPT="${entry##*:}"
  RESULT_FILE="$RUN_DIR/${NAME}.json"

  echo "----------------------------------------------"
  echo " Running: $NAME"
  echo " Script:  $SCRIPT"
  echo "----------------------------------------------"

  if k6 run \
    -e "BASE_URL=$BASE_URL" \
    ${SUPABASE_URL:+-e "SUPABASE_URL=$SUPABASE_URL"} \
    ${SUPABASE_ANON_KEY:+-e "SUPABASE_ANON_KEY=$SUPABASE_ANON_KEY"} \
    ${TEACHER_EMAIL:+-e "TEACHER_EMAIL=$TEACHER_EMAIL"} \
    ${TEACHER_PASSWORD:+-e "TEACHER_PASSWORD=$TEACHER_PASSWORD"} \
    ${ADMIN_EMAIL:+-e "ADMIN_EMAIL=$ADMIN_EMAIL"} \
    ${ADMIN_PASSWORD:+-e "ADMIN_PASSWORD=$ADMIN_PASSWORD"} \
    --out "json=$RESULT_FILE" \
    "$PROJECT_ROOT/$SCRIPT" 2>&1 | tee "$RUN_DIR/${NAME}.log"; then
    echo "  => PASSED"
    PASSED=$((PASSED + 1))
    SUMMARY+="  PASS  $NAME\n"
  else
    echo "  => FAILED (thresholds breached or errors)"
    FAILED=$((FAILED + 1))
    SUMMARY+="  FAIL  $NAME\n"
  fi

  echo ""
done

# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------
TOTAL=$((PASSED + FAILED))

echo "=============================================="
echo " Summary"
echo "=============================================="
echo -e "$SUMMARY"
echo "----------------------------------------------"
echo " Total: $TOTAL | Passed: $PASSED | Failed: $FAILED"
echo " Results saved to: $RUN_DIR"
echo "=============================================="

# Exit with failure if any scenario failed
if [ "$FAILED" -gt 0 ]; then
  exit 1
fi

exit 0
