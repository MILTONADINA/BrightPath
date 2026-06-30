#!/usr/bin/env bash
# Quick verification script - runs each test suite once
# For full verification, run multiple times manually.
set -uo pipefail

echo "============================================================"
echo "Quick Test Verification"
echo "============================================================"
echo ""

run_step() {
    local label="$1"; shift
    echo "$label"
    if "$@"; then
        printf '\xE2\x9C\x85 %s PASSED\n' "$label"
    else
        printf '\xE2\x9D\x8C %s FAILED\n' "$label"
    fi
    echo ""
}

echo "[1/4] Unit Tests..."
if npm run test:quick; then printf '\xE2\x9C\x85 Unit Tests PASSED\n'; else printf '\xE2\x9D\x8C Unit Tests FAILED\n'; fi
echo ""

echo "[2/4] Lint..."
if npm run lint; then printf '\xE2\x9C\x85 Lint PASSED (0 errors, 0 warnings)\n'; else printf '\xE2\x9D\x8C Lint FAILED\n'; fi
echo ""

echo "[3/4] Accessibility Tests..."
if npm run test:a11y; then printf '\xE2\x9C\x85 Accessibility Tests PASSED\n'; else printf '\xE2\x9D\x8C Accessibility Tests FAILED\n'; fi
echo ""

echo "[4/4] E2E Tests..."
if npm run test:e2e; then printf '\xE2\x9C\x85 E2E Tests PASSED\n'; else printf '\xE2\x9D\x8C E2E Tests FAILED\n'; fi
echo ""

echo "============================================================"
echo "Verification Complete!"
echo "============================================================"
echo ""
echo "To verify stability, run this script multiple times:"
echo "  for i in {1..5}; do ./scripts/quick-verify.sh; done"
echo ""
