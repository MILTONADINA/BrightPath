#!/bin/bash
# =============================================================================
# BrightPath Dependency Security Audit
# Runs npm/pnpm audit across all workspaces and reports high/critical issues.
#
# Usage:
#   ./dependency-audit.sh [--fix]
#
# Options:
#   --fix   Attempt to auto-fix vulnerabilities (npm/pnpm audit --fix)
#           WARNING: --fix may change package versions — review diffs carefully
# =============================================================================

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
FIX_FLAG=""
OVERALL_EXIT=0

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
RESET='\033[0m'

if [ "${1:-}" = "--fix" ]; then
  FIX_FLAG="--fix"
  echo -e "${YELLOW}Running in FIX mode — package versions may change.${RESET}"
fi

run_audit() {
  local LABEL="$1"
  local DIR="$2"
  local CMD="$3"

  echo -e "\n${BOLD}=== $LABEL ===${RESET}"
  echo "Directory: $DIR"
  echo "Command:   $CMD"
  echo ""

  cd "$DIR"
  if eval "$CMD" 2>&1; then
    echo -e "  ${GREEN}No high/critical vulnerabilities found.${RESET}"
  else
    local EXIT_CODE=$?
    if [ $EXIT_CODE -gt 0 ]; then
      echo -e "  ${RED}Vulnerabilities found (exit code: $EXIT_CODE)${RESET}"
      OVERALL_EXIT=1
    fi
  fi
  cd "$ROOT_DIR"
}

echo -e "${BOLD}BrightPath Dependency Security Audit${RESET}"
echo "Root: $ROOT_DIR"
echo "Date: $(date -u +"%Y-%m-%dT%H:%M:%SZ")"
echo "Mode: ${FIX_FLAG:-audit-only}"

# ---------------------------------------------------------------------------
# 1. Root workspace (pnpm)
# ---------------------------------------------------------------------------
run_audit \
  "Root Workspace (pnpm)" \
  "$ROOT_DIR" \
  "pnpm audit --audit-level=high ${FIX_FLAG}"

# ---------------------------------------------------------------------------
# 2. Backend (npm — standalone NestJS project)
# ---------------------------------------------------------------------------
if [ -f "$ROOT_DIR/backend/package.json" ]; then
  run_audit \
    "Backend (npm)" \
    "$ROOT_DIR/backend" \
    "npm audit --audit-level=high ${FIX_FLAG}"
else
  echo -e "\n${YELLOW}Backend package.json not found — skipping.${RESET}"
fi

# ---------------------------------------------------------------------------
# 3. Marketing site (if present)
# ---------------------------------------------------------------------------
if [ -f "$ROOT_DIR/apps/marketing/package.json" ]; then
  run_audit \
    "Marketing Site (pnpm)" \
    "$ROOT_DIR/apps/marketing" \
    "pnpm audit --audit-level=high ${FIX_FLAG}"
else
  echo -e "\n${CYAN}[INFO]${RESET} apps/marketing not present yet — skipping."
fi

# ---------------------------------------------------------------------------
# 4. Flutter pubspec (advisory — pub audit not available, check manually)
# ---------------------------------------------------------------------------
echo -e "\n${BOLD}=== Flutter Dependencies (Advisory) ===${RESET}"
if command -v flutter &>/dev/null && [ -f "$ROOT_DIR/apps/flutter/pubspec.yaml" ]; then
  echo "Running flutter pub deps to list dependencies..."
  cd "$ROOT_DIR/apps/flutter"
  flutter pub deps --json 2>/dev/null | python3 -c "
import sys, json
data = json.load(sys.stdin)
packages = data.get('packages', [])
print(f'  Total Flutter dependencies: {len(packages)}')
print('  Run: dart pub audit (Dart SDK >= 3.x) for vulnerability info')
" 2>/dev/null || echo "  Flutter dep listing failed — run manually: cd apps/flutter && flutter pub deps"
  cd "$ROOT_DIR"
else
  echo -e "  ${CYAN}[INFO]${RESET} Flutter not found or apps/flutter not present — skipping."
  echo "  Manual check: cd apps/flutter && dart pub audit"
fi

# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------
echo ""
echo -e "${BOLD}=== Audit Complete ===${RESET}"
if [ $OVERALL_EXIT -eq 0 ]; then
  echo -e "  ${GREEN}${BOLD}No high/critical vulnerabilities found across audited workspaces.${RESET}"
else
  echo -e "  ${RED}${BOLD}Vulnerabilities detected. Review output above and update affected packages.${RESET}"
  echo ""
  echo "  Remediation tips:"
  echo "    pnpm audit --fix          # auto-fix root workspace"
  echo "    cd backend && npm audit --fix  # auto-fix backend"
  echo "    pnpm update --interactive --latest  # interactive upgrade"
fi

exit $OVERALL_EXIT
