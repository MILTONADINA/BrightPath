#!/bin/bash
# =============================================================================
# BrightPath Security Header Audit
# Performs a comprehensive audit of HTTP security headers against the
# OWASP recommended header set for an API server.
#
# Usage:
#   ./header-audit.sh [URL]
#   ./header-audit.sh https://brightpath-backend-delta.vercel.app/api/v1
#
# Default: http://localhost:3000
# =============================================================================

set -euo pipefail

# Owner-only for non-loopback targets; refuse before network or output writes.
node "$(dirname "${BASH_SOURCE[0]}")/../hosted-project-owner-guard.mjs" "${1:-http://localhost:3000}" || exit $?

URL=${1:-http://localhost:3000}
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

echo -e "${BOLD}BrightPath Security Header Audit${RESET}"
echo "Target: $URL"
echo "Date:   $(date -u +"%Y-%m-%dT%H:%M:%SZ")"
echo ""

# Fetch headers
HEADERS=$(curl -s -I "$URL" 2>/dev/null)
if [ -z "$HEADERS" ]; then
  echo -e "${RED}ERROR: Could not connect to $URL${RESET}"
  exit 1
fi

echo -e "${BOLD}Raw Headers:${RESET}"
echo "$HEADERS" | grep -iE "^(x-|content-security|strict-transport|permissions-policy|referrer-policy|cross-origin|cache-control|content-type|server|x-powered-by)" \
  | sed 's/^/  /'
echo ""

# ---------------------------------------------------------------------------
# 1. Anti-Clickjacking
# ---------------------------------------------------------------------------
echo -e "${BOLD}=== Anti-Clickjacking ===${RESET}"
if echo "$HEADERS" | grep -qi "x-frame-options"; then
  VALUE=$(echo "$HEADERS" | grep -i "x-frame-options" | tr -d '\r')
  pass "X-Frame-Options: $VALUE"
  if echo "$VALUE" | grep -qi "DENY"; then
    pass "  Value is DENY (strongest protection)"
  elif echo "$VALUE" | grep -qi "SAMEORIGIN"; then
    warn "  Value is SAMEORIGIN — DENY is preferred for an API"
  fi
else
  fail "X-Frame-Options MISSING — clickjacking possible"
fi

# ---------------------------------------------------------------------------
# 2. MIME Sniffing
# ---------------------------------------------------------------------------
echo -e "\n${BOLD}=== MIME Sniffing Prevention ===${RESET}"
if echo "$HEADERS" | grep -qi "x-content-type-options"; then
  VALUE=$(echo "$HEADERS" | grep -i "x-content-type-options" | tr -d '\r')
  pass "X-Content-Type-Options: $VALUE"
  if echo "$VALUE" | grep -qi "nosniff"; then
    pass "  Value is nosniff (correct)"
  else
    fail "  Expected 'nosniff', got: $VALUE"
  fi
else
  fail "X-Content-Type-Options MISSING — MIME sniffing attacks possible"
fi

# ---------------------------------------------------------------------------
# 3. HSTS
# ---------------------------------------------------------------------------
echo -e "\n${BOLD}=== HTTP Strict Transport Security (HSTS) ===${RESET}"
if echo "$HEADERS" | grep -qi "strict-transport-security"; then
  VALUE=$(echo "$HEADERS" | grep -i "strict-transport-security" | tr -d '\r')
  pass "Strict-Transport-Security: $VALUE"
  if echo "$VALUE" | grep -qi "includeSubDomains"; then
    pass "  includeSubDomains present"
  else
    warn "  includeSubDomains missing — subdomains may be vulnerable"
  fi
  if echo "$VALUE" | grep -qi "preload"; then
    pass "  preload present"
  else
    warn "  preload missing — consider adding for HSTS preload list"
  fi
  MAX_AGE=$(echo "$VALUE" | grep -oE "max-age=[0-9]+" | cut -d= -f2 || echo "0")
  if [ "$MAX_AGE" -ge 31536000 ] 2>/dev/null; then
    pass "  max-age >= 1 year ($MAX_AGE seconds)"
  else
    warn "  max-age is $MAX_AGE seconds — recommend >= 31536000 (1 year)"
  fi
else
  warn "Strict-Transport-Security MISSING — only required on HTTPS. OK for local HTTP testing."
fi

# ---------------------------------------------------------------------------
# 4. Content Security Policy
# ---------------------------------------------------------------------------
echo -e "\n${BOLD}=== Content Security Policy ===${RESET}"
if echo "$HEADERS" | grep -qi "content-security-policy"; then
  VALUE=$(echo "$HEADERS" | grep -i "content-security-policy" | tr -d '\r')
  pass "Content-Security-Policy: ${VALUE:0:80}..."
  if echo "$VALUE" | grep -qi "default-src"; then
    pass "  default-src directive present"
  else
    warn "  default-src directive missing — consider adding as a fallback"
  fi
  if echo "$VALUE" | grep -qi "unsafe-inline"; then
    warn "  'unsafe-inline' present — reduces XSS protection"
  fi
  if echo "$VALUE" | grep -qi "unsafe-eval"; then
    warn "  'unsafe-eval' present — increases XSS risk"
  fi
else
  info "Content-Security-Policy not set — this is documented as intentional for a JSON API (see backend/src/main.ts)"
fi

# ---------------------------------------------------------------------------
# 5. Referrer Policy
# ---------------------------------------------------------------------------
echo -e "\n${BOLD}=== Referrer Policy ===${RESET}"
if echo "$HEADERS" | grep -qi "referrer-policy"; then
  VALUE=$(echo "$HEADERS" | grep -i "referrer-policy" | tr -d '\r')
  pass "Referrer-Policy: $VALUE"
else
  fail "Referrer-Policy MISSING"
fi

# ---------------------------------------------------------------------------
# 6. Permissions Policy
# ---------------------------------------------------------------------------
echo -e "\n${BOLD}=== Permissions Policy ===${RESET}"
if echo "$HEADERS" | grep -qi "permissions-policy"; then
  VALUE=$(echo "$HEADERS" | grep -i "permissions-policy" | tr -d '\r')
  pass "Permissions-Policy: ${VALUE:0:80}"
else
  warn "Permissions-Policy MISSING — consider restricting camera, microphone, geolocation"
fi

# ---------------------------------------------------------------------------
# 7. Cross-Origin Policies
# ---------------------------------------------------------------------------
echo -e "\n${BOLD}=== Cross-Origin Policies ===${RESET}"
if echo "$HEADERS" | grep -qi "cross-origin-opener-policy"; then
  VALUE=$(echo "$HEADERS" | grep -i "cross-origin-opener-policy" | tr -d '\r')
  pass "Cross-Origin-Opener-Policy: $VALUE"
else
  warn "Cross-Origin-Opener-Policy MISSING"
fi

if echo "$HEADERS" | grep -qi "cross-origin-resource-policy"; then
  VALUE=$(echo "$HEADERS" | grep -i "cross-origin-resource-policy" | tr -d '\r')
  pass "Cross-Origin-Resource-Policy: $VALUE"
else
  warn "Cross-Origin-Resource-Policy MISSING"
fi

# ---------------------------------------------------------------------------
# 8. Server Information Disclosure
# ---------------------------------------------------------------------------
echo -e "\n${BOLD}=== Information Disclosure ===${RESET}"
if echo "$HEADERS" | grep -qi "x-powered-by"; then
  VALUE=$(echo "$HEADERS" | grep -i "x-powered-by" | tr -d '\r')
  fail "X-Powered-By exposed: $VALUE (reveals technology stack)"
else
  pass "X-Powered-By suppressed"
fi

if echo "$HEADERS" | grep -qi "^server:"; then
  VALUE=$(echo "$HEADERS" | grep -i "^server:" | tr -d '\r')
  if echo "$VALUE" | grep -qiE "(express|nginx/[0-9]|apache/[0-9]|iis)"; then
    warn "Server header exposes version info: $VALUE"
  else
    pass "Server header does not expose version: $VALUE"
  fi
else
  pass "Server header absent (no technology disclosure)"
fi

# ---------------------------------------------------------------------------
# 9. DNS Prefetch Control
# ---------------------------------------------------------------------------
echo -e "\n${BOLD}=== DNS Prefetch Control ===${RESET}"
if echo "$HEADERS" | grep -qi "x-dns-prefetch-control"; then
  VALUE=$(echo "$HEADERS" | grep -i "x-dns-prefetch-control" | tr -d '\r')
  pass "X-DNS-Prefetch-Control: $VALUE"
else
  warn "X-DNS-Prefetch-Control MISSING"
fi

# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------
echo -e "\n${BOLD}=== Summary ===${RESET}"
echo -e "  ${GREEN}PASS${RESET}: $PASS"
echo -e "  ${YELLOW}WARN${RESET}: $WARN"
echo -e "  ${RED}FAIL${RESET}: $FAIL"
echo ""

SCORE=$(( (PASS * 100) / (PASS + FAIL + WARN + 1) ))
echo -e "  Approximate security header score: ${BOLD}${SCORE}%${RESET}"

if [ $FAIL -gt 0 ]; then
  echo -e "${RED}${BOLD}Critical header issues found. Fix FAIL items above.${RESET}"
  exit 1
elif [ $WARN -gt 0 ]; then
  echo -e "${YELLOW}${BOLD}Audit complete with warnings. Review WARN items.${RESET}"
  exit 0
else
  echo -e "${GREEN}${BOLD}All header checks passed.${RESET}"
  exit 0
fi
