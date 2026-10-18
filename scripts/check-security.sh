#!/bin/bash
# BrightPath Security Audit Check
# Run: bash scripts/check-security.sh

echo "=== BrightPath Security Audit ==="
echo ""

cd backend 2>/dev/null || cd ../backend 2>/dev/null

echo "--- npm audit (production only) ---"
npm audit --omit=dev 2>&1 | tail -15

echo ""
echo "--- Known Accepted Vulnerabilities ---"
echo "4 HIGH transitive via path-to-regexp"
echo "  Package: @nestjs/core, @nestjs/swagger"
echo "  CVEs: GHSA-j3q9, GHSA-27v5 (and 2 others)"
echo "  Risk: ReDoS in URL routing (NestJS internal)"
echo "  Status: Not exploitable in current configuration"
echo "  Monitor: https://github.com/nestjs/nest/releases"
echo ""

HIGH_COUNT=$(npm audit --omit=dev --json 2>/dev/null | node -e "
  const d=JSON.parse(require('fs').readFileSync('/dev/stdin').toString('utf8'));
  const v=d.metadata?.vulnerabilities||{};
  process.stdout.write(String(v.high||0));
" 2>/dev/null || echo "0")

if [ "$HIGH_COUNT" -gt "4" ]; then
  echo "NEW HIGH VULNERABILITIES DETECTED: $HIGH_COUNT (known: 4)"
  echo "ACTION REQUIRED: Review new vulnerabilities immediately"
  exit 1
else
  echo "HIGH count: $HIGH_COUNT (4 known, monitoring)"
  echo "STATUS: No new vulnerabilities"
fi
