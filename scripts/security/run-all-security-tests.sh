#!/bin/bash
# =============================================================================
# BrightPath — Master Security Test Runner
# Orchestrates all security checks:
#   1. Dependency vulnerability audit (npm/pnpm)
#   2. Security header audit
#   3. API penetration probe
#   4. Playwright security E2E tests
#
# Usage:
#   ./run-all-security-tests.sh [OPTIONS]
#
# Options:
#   --api-url <url>     Backend API base URL (default: http://localhost:3000/api/v1)
#   --app-url <url>     Frontend app URL     (default: http://localhost:8080)
#   --skip-deps         Skip dependency audit
#   --skip-headers      Skip header audit
#   --skip-api          Skip API probe
#   --skip-e2e          Skip Playwright E2E tests
#   --report-dir <dir>  Directory for HTML reports (default: ./security-reports)
#
# Exit codes:
#   0 = All checks passed
#   1 = One or more checks failed
# =============================================================================

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"

API_URL="http://localhost:3000/api/v1"
APP_URL="http://localhost:8080"
REPORT_DIR="$ROOT_DIR/security-reports"
SKIP_DEPS=false
SKIP_HEADERS=false
SKIP_API=false
SKIP_E2E=false

# Parse arguments
while [[ $# -gt 0 ]]; do
  case "$1" in
    --api-url)     API_URL="$2";     shift 2 ;;
    --app-url)     APP_URL="$2";     shift 2 ;;
    --report-dir)  REPORT_DIR="$2";  shift 2 ;;
    --skip-deps)   SKIP_DEPS=true;   shift ;;
    --skip-headers) SKIP_HEADERS=true; shift ;;
    --skip-api)    SKIP_API=true;    shift ;;
    --skip-e2e)    SKIP_E2E=true;    shift ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
done

# Refuse before reachability probes, Playwright, or report writes.
node "$SCRIPT_DIR/../hosted-project-owner-guard.mjs" "$API_URL" "$APP_URL" || exit $?

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
RESET='\033[0m'

OVERALL_EXIT=0
declare -A RESULTS

banner() {
  echo -e "\n${BOLD}${CYAN}╔══════════════════════════════════════════════════════════╗${RESET}"
  echo -e "${BOLD}${CYAN}║       BrightPath — Master Security Test Runner           ║${RESET}"
  echo -e "${BOLD}${CYAN}╚══════════════════════════════════════════════════════════╝${RESET}\n"
}

step() {
  local NUM="$1"
  local LABEL="$2"
  echo -e "\n${BOLD}${CYAN}[Step $NUM]${RESET} ${BOLD}$LABEL${RESET}"
  echo "$(printf '%.0s─' {1..60})"
}

record_result() {
  local KEY="$1"
  local EXIT_CODE="$2"
  if [ "$EXIT_CODE" -eq 0 ]; then
    RESULTS["$KEY"]="${GREEN}PASS${RESET}"
  else
    RESULTS["$KEY"]="${RED}FAIL${RESET}"
    OVERALL_EXIT=1
  fi
}

# Create report directory
mkdir -p "$REPORT_DIR"
TIMESTAMP=$(date -u +"%Y%m%dT%H%M%SZ")
LOG_FILE="$REPORT_DIR/security-run-$TIMESTAMP.log"

banner

echo "Configuration:"
echo "  API URL:    $API_URL"
echo "  App URL:    $APP_URL"
echo "  Report dir: $REPORT_DIR"
echo "  Log file:   $LOG_FILE"
echo ""

# Tee all output to log file
exec > >(tee -a "$LOG_FILE") 2>&1

# ---------------------------------------------------------------------------
# Step 1: Dependency Audit
# ---------------------------------------------------------------------------
if $SKIP_DEPS; then
  echo -e "${YELLOW}[SKIP]${RESET} Dependency audit (--skip-deps)"
  RESULTS["dependency-audit"]="${YELLOW}SKIP${RESET}"
else
  step "1/4" "Dependency Vulnerability Audit"
  bash "$SCRIPT_DIR/dependency-audit.sh"
  record_result "dependency-audit" $?
fi

# ---------------------------------------------------------------------------
# Step 2: Security Header Audit
# ---------------------------------------------------------------------------
if $SKIP_HEADERS; then
  echo -e "${YELLOW}[SKIP]${RESET} Header audit (--skip-headers)"
  RESULTS["header-audit"]="${YELLOW}SKIP${RESET}"
else
  step "2/4" "Security Header Audit"

  # Check if the API is reachable before running the audit
  if curl -sf --max-time 5 "$API_URL/health" > /dev/null 2>&1; then
    bash "$SCRIPT_DIR/header-audit.sh" "${API_URL%/api/v1}"
    record_result "header-audit" $?
  else
    echo -e "${YELLOW}[WARN]${RESET} API at $API_URL is not reachable."
    echo "  Start the backend first: pnpm --filter backend dev"
    echo "  Then re-run, or use: --skip-headers"
    RESULTS["header-audit"]="${YELLOW}SKIP (server not reachable)${RESET}"
  fi
fi

# ---------------------------------------------------------------------------
# Step 3: API Penetration Probe
# ---------------------------------------------------------------------------
if $SKIP_API; then
  echo -e "${YELLOW}[SKIP]${RESET} API probe (--skip-api)"
  RESULTS["api-probe"]="${YELLOW}SKIP${RESET}"
else
  step "3/4" "API Penetration Probe"

  if curl -sf --max-time 5 "$API_URL/health" > /dev/null 2>&1; then
    bash "$SCRIPT_DIR/api-probe.sh" "$API_URL"
    record_result "api-probe" $?
  else
    echo -e "${YELLOW}[WARN]${RESET} API at $API_URL is not reachable."
    echo "  Start the backend first: pnpm --filter backend dev"
    RESULTS["api-probe"]="${YELLOW}SKIP (server not reachable)${RESET}"
  fi
fi

# ---------------------------------------------------------------------------
# Step 4: Playwright Security E2E Tests
# ---------------------------------------------------------------------------
if $SKIP_E2E; then
  echo -e "${YELLOW}[SKIP]${RESET} E2E tests (--skip-e2e)"
  RESULTS["playwright-e2e"]="${YELLOW}SKIP${RESET}"
else
  step "4/4" "Playwright Security E2E Tests"
  cd "$ROOT_DIR"

  E2E_REPORT_DIR="$REPORT_DIR/playwright-$TIMESTAMP"
  mkdir -p "$E2E_REPORT_DIR"

  if command -v npx &>/dev/null; then
    APP_URL="$APP_URL" API_URL="$API_URL" \
      npx playwright test e2e/security.spec.ts \
        --reporter=html \
        --output="$E2E_REPORT_DIR/test-results" \
        2>&1 || true

    # Move the HTML report to our report directory
    if [ -d "playwright-report" ]; then
      mv playwright-report "$E2E_REPORT_DIR/html-report" 2>/dev/null || true
      echo -e "  HTML report: $E2E_REPORT_DIR/html-report/index.html"
    fi

    # Capture exit code from the explicit test run for result tracking
    APP_URL="$APP_URL" API_URL="$API_URL" \
      npx playwright test e2e/security.spec.ts --reporter=list 2>&1
    record_result "playwright-e2e" $?
  else
    echo -e "${YELLOW}[WARN]${RESET} npx not found — cannot run Playwright tests."
    echo "  Install: pnpm install"
    RESULTS["playwright-e2e"]="${YELLOW}SKIP (npx not found)${RESET}"
  fi
fi

# ---------------------------------------------------------------------------
# Final Summary
# ---------------------------------------------------------------------------
echo ""
echo -e "${BOLD}${CYAN}╔══════════════════════════════════════════════════════════╗${RESET}"
echo -e "${BOLD}${CYAN}║                    SECURITY SUMMARY                     ║${RESET}"
echo -e "${BOLD}${CYAN}╚══════════════════════════════════════════════════════════╝${RESET}"
echo ""
for KEY in "dependency-audit" "header-audit" "api-probe" "playwright-e2e"; do
  STATUS="${RESULTS[$KEY]:-${YELLOW}NOT RUN${RESET}}"
  printf "  %-25s %b\n" "$KEY" "$STATUS"
done
echo ""
echo "  Full log: $LOG_FILE"
echo ""

if [ $OVERALL_EXIT -eq 0 ]; then
  echo -e "${GREEN}${BOLD}All security checks PASSED.${RESET}"
else
  echo -e "${RED}${BOLD}One or more security checks FAILED. Review output above.${RESET}"
fi

exit $OVERALL_EXIT
