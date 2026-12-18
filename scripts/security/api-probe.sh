#!/bin/bash
# =============================================================================
# BrightPath API Security Probe
# Tests backend API security controls: CORS, rate limiting, security headers,
# auth bypass, SQL injection, and XSS injection attempts.
#
# Usage:
#   ./api-probe.sh [BASE_URL]
#   ./api-probe.sh https://brightpath-backend-delta.vercel.app/api/v1
#
# Default: http://localhost:3000/api/v1
# =============================================================================

set -euo pipefail

# Owner-only for non-loopback targets; refuse before network or output writes.
node "$(dirname "${BASH_SOURCE[0]}")/../hosted-project-owner-guard.mjs" "${1:-http://localhost:3000/api/v1}" || exit $?

BASE_URL=${1:-http://localhost:3000/api/v1}
PASS=0
FAIL=0
WARN=0

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
RESET='\033[0m'

pass()  { echo -e "  ${GREEN}[PASS]${RESET} $1"; PASS=$((PASS+1));  }
fail()  { echo -e "  ${RED}[FAIL]${RESET} $1"; FAIL=$((FAIL+1));  }
warn()  { echo -e "  ${YELLOW}[WARN]${RESET} $1"; WARN=$((WARN+1));  }
info()  { echo -e "  ${CYAN}[INFO]${RESET} $1"; }
section() { echo -e "\n${BOLD}=== $1 ===${RESET}"; }

echo -e "${BOLD}BrightPath API Security Probe${RESET}"
echo "Target: $BASE_URL"
echo "Date:   $(date -u +"%Y-%m-%dT%H:%M:%SZ")"

# ---------------------------------------------------------------------------
# 1. CORS — Evil origin must NOT be reflected
# ---------------------------------------------------------------------------
section "CORS Enforcement"
CORS_HEADER=$(curl -s -H "Origin: https://evil.com" -I "$BASE_URL/health" 2>/dev/null \
  | grep -i "access-control-allow-origin" || true)

if [ -z "$CORS_HEADER" ]; then
  pass "No Access-Control-Allow-Origin returned for evil.com origin"
elif echo "$CORS_HEADER" | grep -q "evil.com"; then
  fail "Evil origin reflected: $CORS_HEADER"
elif echo "$CORS_HEADER" | grep -q "\*"; then
  fail "Wildcard CORS origin in use: $CORS_HEADER"
else
  info "CORS header present but not reflecting evil origin: $CORS_HEADER"
  pass "Evil origin not granted cross-origin access"
fi

# ---------------------------------------------------------------------------
# 2. Rate Limiting — 10 rapid login attempts should yield at least one 429
# ---------------------------------------------------------------------------
section "Rate Limiting"
info "Sending 10 rapid POST requests to /auth/login ..."
GOT_429=false
for i in $(seq 1 10); do
  CODE=$(curl -s -o /dev/null -w "%{http_code}" \
    -X POST "$BASE_URL/auth/login" \
    -H "Content-Type: application/json" \
    -d '{"email":"probe@test.invalid","password":"wrongpassword"}' 2>/dev/null || echo "000")
  printf "  [%2d] HTTP %s\n" "$i" "$CODE"
  if [ "$CODE" = "429" ]; then
    GOT_429=true
  fi
done

if $GOT_429; then
  pass "Rate limiting triggered (HTTP 429 received)"
else
  fail "No HTTP 429 received after 10 rapid login attempts — rate limiting may be absent"
fi

# ---------------------------------------------------------------------------
# 3. Security Headers
# ---------------------------------------------------------------------------
section "Security Headers"
HEADERS=$(curl -s -I "$BASE_URL/health" 2>/dev/null)

check_header() {
  local NAME="$1"
  local PATTERN="$2"
  if echo "$HEADERS" | grep -qi "$PATTERN"; then
    pass "$NAME present"
  else
    fail "$NAME MISSING"
  fi
}

check_header "X-Frame-Options"               "x-frame-options"
check_header "X-Content-Type-Options"        "x-content-type-options"
check_header "Strict-Transport-Security"     "strict-transport-security"
check_header "Referrer-Policy"               "referrer-policy"
check_header "X-DNS-Prefetch-Control"        "x-dns-prefetch-control"
check_header "Cross-Origin-Opener-Policy"    "cross-origin-opener-policy"

if echo "$HEADERS" | grep -qi "x-powered-by"; then
  fail "X-Powered-By header exposed (disclose technology stack)"
else
  pass "X-Powered-By suppressed"
fi

# ---------------------------------------------------------------------------
# 4. Unauthenticated Access to Protected Endpoints
# ---------------------------------------------------------------------------
section "Authentication Enforcement"
check_protected() {
  local LABEL="$1"
  local PATH="$2"
  local CODE
  CODE=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL$PATH" 2>/dev/null || echo "000")
  if [ "$CODE" = "401" ] || [ "$CODE" = "403" ]; then
    pass "$LABEL — correctly returns HTTP $CODE (unauthenticated)"
  elif [ "$CODE" = "000" ]; then
    warn "$LABEL — connection failed (is the server running?)"
  else
    fail "$LABEL — returned HTTP $CODE without auth (expected 401/403)"
  fi
}

check_protected "GET /students"              "/students"
check_protected "GET /users"                 "/users"
check_protected "GET /staff"                 "/staff"
check_protected "GET /finance"               "/finance"
check_protected "GET /grades"                "/grades"

# ---------------------------------------------------------------------------
# 5. SQL Injection via Query Parameters
# ---------------------------------------------------------------------------
section "SQL Injection Probe"
SQLI_PAYLOADS=(
  "1' OR '1'='1"
  "1; DROP TABLE students;--"
  "' UNION SELECT * FROM users--"
  "1' AND SLEEP(5)--"
)
for PAYLOAD in "${SQLI_PAYLOADS[@]}"; do
  ENCODED=$(python3 -c "import urllib.parse; print(urllib.parse.quote('$PAYLOAD'))" 2>/dev/null || echo "$PAYLOAD")
  CODE=$(curl -s -o /dev/null -w "%{http_code}" \
    "$BASE_URL/students?search=$ENCODED" 2>/dev/null || echo "000")
  if [ "$CODE" = "400" ] || [ "$CODE" = "401" ] || [ "$CODE" = "403" ]; then
    pass "SQLi payload rejected (HTTP $CODE): ${PAYLOAD:0:30}..."
  elif [ "$CODE" = "200" ]; then
    warn "SQLi payload returned 200 — verify response body is not exposing data: ${PAYLOAD:0:30}..."
  else
    info "SQLi probe HTTP $CODE for: ${PAYLOAD:0:30}..."
  fi
done

# ---------------------------------------------------------------------------
# 6. XSS via Query Parameters
# ---------------------------------------------------------------------------
section "XSS Injection Probe"
XSS_PAYLOADS=(
  "<script>alert(1)</script>"
  "javascript:alert(1)"
  '"><img src=x onerror=alert(1)>'
  "';alert(String.fromCharCode(88,83,83))//"
)
for PAYLOAD in "${XSS_PAYLOADS[@]}"; do
  ENCODED=$(python3 -c "import urllib.parse; print(urllib.parse.quote('$PAYLOAD'))" 2>/dev/null || echo "$PAYLOAD")
  CODE=$(curl -s -o /dev/null -w "%{http_code}" \
    "$BASE_URL/students?search=$ENCODED" 2>/dev/null || echo "000")
  if [ "$CODE" = "400" ] || [ "$CODE" = "401" ] || [ "$CODE" = "403" ]; then
    pass "XSS payload rejected (HTTP $CODE): ${PAYLOAD:0:30}..."
  else
    info "XSS probe HTTP $CODE for: ${PAYLOAD:0:30}... (check Content-Type is application/json)"
  fi
done

# ---------------------------------------------------------------------------
# 7. Path Traversal
# ---------------------------------------------------------------------------
section "Path Traversal Probe"
PATH_TRAVERSAL_PATHS=(
  "/../../../etc/passwd"
  "/../../windows/win.ini"
  "/%2e%2e%2f%2e%2e%2fetc%2fpasswd"
)
for PT_PATH in "${PATH_TRAVERSAL_PATHS[@]}"; do
  CODE=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL$PT_PATH" 2>/dev/null || echo "000")
  if [ "$CODE" = "400" ] || [ "$CODE" = "404" ] || [ "$CODE" = "403" ]; then
    pass "Path traversal blocked (HTTP $CODE): $PT_PATH"
  else
    warn "Path traversal returned HTTP $CODE for: $PT_PATH"
  fi
done

# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------
echo -e "\n${BOLD}=== Summary ===${RESET}"
echo -e "  ${GREEN}PASS${RESET}: $PASS"
echo -e "  ${YELLOW}WARN${RESET}: $WARN"
echo -e "  ${RED}FAIL${RESET}: $FAIL"
echo ""

if [ $FAIL -gt 0 ]; then
  echo -e "${RED}${BOLD}Security issues found. Review FAIL items above.${RESET}"
  exit 1
elif [ $WARN -gt 0 ]; then
  echo -e "${YELLOW}${BOLD}Probe complete with warnings. Review WARN items.${RESET}"
  exit 0
else
  echo -e "${GREEN}${BOLD}All checks passed.${RESET}"
  exit 0
fi
