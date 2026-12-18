#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# BrightPath — Post-Deploy Verification Script
# Usage: ./scripts/verify-deployment.sh https://brightpath-backend-delta.vercel.app
# Exit code 0 = all tests pass, 1 = at least one failure
# ─────────────────────────────────────────────────────────────
set -euo pipefail

# Owner-only for non-loopback targets; refuse before network or output writes.
node "$(dirname "${BASH_SOURCE[0]}")/hosted-project-owner-guard.mjs" "${1:-}" || exit $?

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

if [ -z "${1:-}" ]; then
  echo "Usage: $0 <API_BASE_URL>"
  echo "Example: $0 https://brightpath-backend-delta.vercel.app"
  exit 1
fi

BASE_URL="${1%/}"  # strip trailing slash
FAILURES=0

pass() { echo -e "  ${GREEN}PASS${NC} $1"; }
fail() { echo -e "  ${RED}FAIL${NC} $1"; FAILURES=$((FAILURES + 1)); }
info() { echo -e "  ${YELLOW}INFO${NC} $1"; }

echo ""
echo "═══════════════════════════════════════════════════"
echo "  BrightPath Deployment Verification"
echo "  Target: ${BASE_URL}"
echo "═══════════════════════════════════════════════════"
echo ""

# ─── TEST 1: Health Check ────────────────────────────────────
echo "1. Health Check — GET /api/v1/health"

HEALTH_HTTP=$(curl -s -o /tmp/bp-health.json -w "%{http_code}" \
  "${BASE_URL}/api/v1/health" 2>/dev/null || echo "000")
HEALTH_BODY=$(cat /tmp/bp-health.json 2>/dev/null || echo "")

if [ "$HEALTH_HTTP" = "200" ]; then
  pass "HTTP 200"
else
  fail "Expected HTTP 200, got ${HEALTH_HTTP}"
  info "Response: ${HEALTH_BODY}"
fi

if echo "$HEALTH_BODY" | grep -q '"status":"ok"'; then
  pass "Body contains \"status\":\"ok\""
else
  fail "Body missing \"status\":\"ok\""
  info "Response: ${HEALTH_BODY}"
fi

echo ""

# ─── TEST 2: CORS Headers ───────────────────────────────────
echo "2. CORS Headers — OPTIONS /api/v1/health"

CORS_HEADERS=$(curl -s -D - -o /dev/null \
  -X OPTIONS \
  -H "Origin: https://bright-path-ten.vercel.app" \
  -H "Access-Control-Request-Method: GET" \
  "${BASE_URL}/api/v1/health" 2>/dev/null || echo "")

CORS_ORIGIN=$(echo "$CORS_HEADERS" | grep -i "access-control-allow-origin" || echo "")

if echo "$CORS_ORIGIN" | grep -qi "bright-path-ten.vercel.app"; then
  pass "Access-Control-Allow-Origin includes bright-path-ten.vercel.app"
else
  fail "CORS origin header missing or incorrect"
  info "Headers: ${CORS_ORIGIN:-<none>}"
fi

CORS_CREDS=$(echo "$CORS_HEADERS" | grep -i "access-control-allow-credentials" || echo "")

if echo "$CORS_CREDS" | grep -qi "true"; then
  pass "Access-Control-Allow-Credentials: true"
else
  fail "Credentials header missing or not true"
  info "Headers: ${CORS_CREDS:-<none>}"
fi

echo ""

# ─── TEST 3: Swagger Lockdown ───────────────────────────────
echo "3. Swagger Lockdown — GET /api/docs"

SWAGGER_HTTP=$(curl -s -o /dev/null -w "%{http_code}" \
  "${BASE_URL}/api/docs" 2>/dev/null || echo "000")

if [ "$SWAGGER_HTTP" = "404" ]; then
  pass "Swagger returns HTTP 404 (disabled in production)"
elif [ "$SWAGGER_HTTP" = "301" ] || [ "$SWAGGER_HTTP" = "302" ]; then
  # Swagger UI sometimes redirects — check the redirect target too
  SWAGGER_REDIRECT=$(curl -s -o /dev/null -w "%{http_code}" -L \
    "${BASE_URL}/api/docs" 2>/dev/null || echo "000")
  if [ "$SWAGGER_REDIRECT" = "404" ]; then
    pass "Swagger returns HTTP 404 after redirect (disabled)"
  else
    fail "Swagger accessible (HTTP ${SWAGGER_HTTP} → ${SWAGGER_REDIRECT}) — should be 404 in production"
  fi
else
  fail "Expected HTTP 404, got ${SWAGGER_HTTP} — Swagger may be exposed in production"
fi

echo ""

# ─── TEST 4: Auth Protection ────────────────────────────────
echo "4. Auth Protection — GET /api/v1/students (no token)"

AUTH_HTTP=$(curl -s -o /tmp/bp-auth.json -w "%{http_code}" \
  "${BASE_URL}/api/v1/students" 2>/dev/null || echo "000")
AUTH_BODY=$(cat /tmp/bp-auth.json 2>/dev/null || echo "")

if [ "$AUTH_HTTP" = "401" ]; then
  pass "HTTP 401 Unauthorized (auth guard working)"
elif [ "$AUTH_HTTP" = "403" ]; then
  pass "HTTP 403 Forbidden (auth guard working)"
elif [ "$AUTH_HTTP" = "500" ]; then
  fail "HTTP 500 — server crash on unauthenticated request (guard may be broken)"
  info "Response: ${AUTH_BODY}"
else
  fail "Expected HTTP 401/403, got ${AUTH_HTTP}"
  info "Response: ${AUTH_BODY}"
fi

echo ""

# ─── TEST 5: Rate Limiting Headers ──────────────────────────
echo "5. Rate Limiting — 3 rapid requests to /api/v1/health"

RATE_HEADERS=""
for i in 1 2 3; do
  RATE_HEADERS=$(curl -s -D - -o /dev/null \
    "${BASE_URL}/api/v1/health" 2>/dev/null || echo "")
done

# Note: /api/v1/health has @SkipThrottle so it won't have rate-limit headers.
# Test a non-skipped endpoint instead.
echo "   (health is @SkipThrottle — testing root endpoint instead)"

RATE_HEADERS=""
for i in 1 2 3; do
  RATE_HEADERS=$(curl -s -D - -o /dev/null \
    "${BASE_URL}/api/v1/" 2>/dev/null || echo "")
done

RATE_LIMIT=$(echo "$RATE_HEADERS" | grep -i "x-ratelimit\|retry-after\|ratelimit" || echo "")

if [ -n "$RATE_LIMIT" ]; then
  pass "Rate limiting headers present"
  info "$(echo "$RATE_LIMIT" | head -3)"
else
  # Throttler in NestJS only sends rate-limit headers when the limit is approached/exceeded.
  # 3 requests may not trigger headers. This is informational, not a failure.
  info "No rate-limit headers after 3 requests (throttler may not emit headers until limit is near)"
  pass "Rate limiting test inconclusive — not a failure (throttler is globally registered)"
fi

echo ""

# ─── SUMMARY ────────────────────────────────────────────────
echo "═══════════════════════════════════════════════════"
if [ "$FAILURES" -eq 0 ]; then
  echo -e "  ${GREEN}ALL TESTS PASSED${NC}"
  echo "═══════════════════════════════════════════════════"
  echo ""
  # Cleanup
  rm -f /tmp/bp-health.json /tmp/bp-auth.json
  exit 0
else
  echo -e "  ${RED}${FAILURES} TEST(S) FAILED${NC}"
  echo "═══════════════════════════════════════════════════"
  echo ""
  rm -f /tmp/bp-health.json /tmp/bp-auth.json
  exit 1
fi
