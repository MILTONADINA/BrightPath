#!/bin/bash
set -euo pipefail

REPORT_DIR="reports"
mkdir -p "$REPORT_DIR"
PASS=0
FAIL=0
# A check that could not run is neither a pass nor a failure; counting it keeps a
# skipped probe visible in the summary instead of reading as a clean audit.
NOT_VERIFIED=0

echo "==========================================="
echo "  BrightPath Security Audit"
echo "  $(date -u '+%Y-%m-%d %H:%M:%S UTC')"
echo "==========================================="

# 1. Dependency Audit
echo ""
echo "=== 1. Dependency Audit ==="
echo "--- Monorepo (pnpm) ---"
pnpm audit --audit-level=moderate 2>&1 | tee "$REPORT_DIR/pnpm-audit.txt" || true
echo "--- Backend (npm) ---"
(cd backend && npm audit --audit-level=moderate 2>&1 | tee "../$REPORT_DIR/npm-audit.txt") || true
echo "✓ Dependency audit complete"

# 2. Secret Scanning
echo ""
echo "=== 2. Secret Scanning ==="
if command -v gitleaks &> /dev/null; then
  gitleaks detect --source . --log-level warn --report-path "$REPORT_DIR/gitleaks.json" 2>&1 || {
    echo "⚠ Gitleaks found issues — check $REPORT_DIR/gitleaks.json"
    FAIL=$((FAIL + 1))
  }
  PASS=$((PASS + 1))
else
  echo "⚠ gitleaks not installed — skipping (install: brew install gitleaks)"
  NOT_VERIFIED=$((NOT_VERIFIED + 1))
fi

# 3. SAST (Semgrep)
echo ""
echo "=== 3. Static Analysis (Semgrep) ==="
if command -v semgrep &> /dev/null; then
  semgrep scan --config=p/typescript --config=p/nodejs --config=p/jwt \
    --config=p/secrets --config=p/owasp-top-ten \
    --json backend/src/ apps/portal/src/ > "$REPORT_DIR/semgrep.json" 2>&1 || true
  FINDINGS=$(python3 -c "import json; d=json.load(open('$REPORT_DIR/semgrep.json')); print(len(d.get('results',[])))" 2>/dev/null || echo "?")
  echo "✓ Semgrep complete: $FINDINGS findings"
  PASS=$((PASS + 1))
else
  echo "⚠ semgrep not installed — skipping (install: pip install semgrep)"
  NOT_VERIFIED=$((NOT_VERIFIED + 1))
fi

# 4. TypeScript Strict Check
echo ""
echo "=== 4. TypeScript Strict Mode ==="
echo "--- Backend ---"
(cd backend && npx tsc --noEmit 2>&1 | grep "error" | wc -l | xargs -I{} echo "Backend TS errors: {}")
echo "--- Portal ---"
if bash scripts/portal-typecheck-ratchet.sh; then
  PASS=$((PASS + 1))
else
  echo "✗ Portal TypeScript ratchet failed"
  FAIL=$((FAIL + 1))
fi

# 5. RLS Cross-Tenant Probe
echo ""
echo "=== 5. RLS Cross-Tenant Probe ==="
# The target is explicit: there is no default API, so this cannot probe the live
# system by omission (INV-SEC-045). Set API_URL to a local or staging API.
if [ -z "${API_URL:-}" ]; then
  echo "⚠ API_URL not set — probe NOT VERIFIED (name a local or staging API; no default target)"
  NOT_VERIFIED=$((NOT_VERIFIED + 1))
else
  FAKE_STUDENT_ID="00000000-0000-0000-0000-000000000000"
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$API_URL/students/$FAKE_STUDENT_ID" 2>/dev/null || echo "000")
  if echo "$STATUS" | grep -qE "^(401|403|404)$"; then
    echo "✓ Unauthenticated cross-tenant probe blocked (HTTP $STATUS)"
    PASS=$((PASS + 1))
  else
    echo "✗ CRITICAL: Unauthenticated student access returned HTTP $STATUS"
    FAIL=$((FAIL + 1))
  fi
fi

# 6. Inline Style Count
echo ""
echo "=== 6. Code Quality Checks ==="
INLINE_STYLES=$(grep -rn "style={{" apps/portal/src/ --include="*.tsx" 2>/dev/null | grep -v node_modules | grep -v test | wc -l)
AS_ANY=$(grep -rn "as any" backend/src/ --include="*.ts" 2>/dev/null | grep -v spec | grep -v node_modules | wc -l)
echo "Inline styles remaining: $INLINE_STYLES"
echo "as any casts remaining: $AS_ANY"

# Summary
echo ""
echo "==========================================="
echo "  AUDIT SUMMARY"
echo "  Passed: $PASS | Failed: $FAIL | Not verified: $NOT_VERIFIED"
echo "  Reports saved to: $REPORT_DIR/"
echo "==========================================="

exit $FAIL
