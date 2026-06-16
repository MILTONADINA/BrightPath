# Security Audit Findings — audit/launch-final

Scope: backend/src, apps/portal/src, apps/flutter/lib, supabase/functions.
Lens: re-verification of VERIFICATION L2 (full-route crawl) claim.

## Summary

| id | severity | owasp_or_asvs | file:line | status |
|----|----------|---------------|-----------|--------|
| S2-CRAWL-INFRA | LOW (REFUTED — not a security finding) | n/a (tooling/infra, not a vuln) | docs/audit/VERIFICATION.md:147 | NOT A REAL FINDING |

## S2-CRAWL-INFRA — Route-crawl re-verification could not be executed (REFUTED)

- **Claim:** The L2 full-route crawl could not be re-run because backend:3000 and portal:8080 are not running; therefore the "0 crash/404/JS/API across 370 routes" checkbox must stay OPEN.
- **owasp_or_asvs:** none. The crawler is a UI regression-detection harness, not a security control.
- **evidence_command:** `curl -s -m3 localhost:3000/api/v1/health; echo; curl -s -o /dev/null -w '%{http_code}\n' -m3 localhost:8080; echo; wc -l apps/portal/.crawl-routes.txt`
- **evidence_output:**
  ```
  (empty)
  000
  370 apps/portal/.crawl-routes.txt
  ```
- **root_cause:** The two literal facts are true (no servers up; 370-route table intact). BUT this is an environmental/tooling limitation of THIS audit run, not a defect in the code under audit. crawl-v2.mjs (L97/L105) buckets results as CRASH/PAGE404/JS_ERR/CLICK_CRASH/API_FAIL/WARN — it detects blank pages and frontend crashes, NOT authN/authZ/IDOR/injection. The only security-adjacent signal (owner/platform routes → 403 under a school-admin login) is DOCUMENTED in VERIFICATION L2 as the *expected* fail-closed RBAC behavior, and the crawler explicitly ignores it. No code path, endpoint, secret, or guard is implicated. The finding's own EVIDENCE concedes it would "likely MISS finding #1 anyway."
- **proposed_fix:** None against code. To clear the L2 checkbox, the orchestrator must start backend (`backend/node_modules/.bin/nest start`) + portal (`apps/portal/node_modules/.bin/vite`) with the QA login wired to the PROD Supabase DB, then run `cd apps/portal && node scripts/crawl-v2.mjs --load-only`. This is an operational step, not a remediation.
