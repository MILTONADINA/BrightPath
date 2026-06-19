# Evidence format — launch-final audit (2026-06-11)

Every finding in `FINDINGS_REGISTER.md` uses this format. A claim without a
command + raw output does not count. The `Verify-by` line is the contract the
Phase C verification (verification-gatekeeper) checks against.

```
### F-NNN  <short title>
- Area:        tenant-isolation | secrets-supplychain | sast-quality | web-dynamic |
               payments-integrity | backend-correctness | frontend-wiring |
               flutter-native | docs-drift
- Severity:    CRITICAL | HIGH | MEDIUM | LOW
- Confidence:  confirmed | likely | needs-human-check
- Ref:         CWE-xxx / OWASP A0x (when applicable)
- Location:    <file:line>
- Target:      static | local-backend (REMOTE prod DB — read-only probes only)
- Command:     <exact command run>
- Output:      <raw excerpt — the lines that prove it>
- Repro:       <numbered steps>
- Blast radius: <files/endpoints affected if fixed>
- Protected path? yes/no  (auth/RLS/payment/webhook/migration)
- Proposed fix: <one paragraph; NOT applied in Phase A>
- Verify-by:   <the single command that will prove the fix in Phase C>
- Triage:      OPEN | APPROVED | DEFER(<trigger>) | REJECT(<why>)   ← Gate 1, human-set
```

## Severity rubric (domain-tuned: minors' PII + real money)
- CRITICAL — cross-tenant PII access, auth/RBAC bypass, payment integrity loss,
  secret exposure, RLS bypass.
- HIGH — IDOR with auth but wrong scope, missing webhook signature/idempotency,
  injection, broken transaction rollback, sensitive data not flushed on logout.
- MEDIUM — N+1/unbounded query at scale, missing index, error leakage,
  a11y blockers, offline-sync edge case.
- LOW — code-quality drift, dead code, doc mismatch, style.

## Target-safety constraints for this audit
- The ONLY running stack is local backend (:3000) → REMOTE PROD Supabase
  (488 tenants incl. minors' PII). No staging exists.
- Allowed dynamically: read-only GET probes, demo-tenant logins, header/CORS/
  error-shape inspection, JWT inspection.
- FORBIDDEN: mutation probes, sqlmap, ZAP active, intrusive nuclei templates,
  payment-rail/webhook replay against this target. Such checks are recorded
  under "NOT verified" with the reason, per the honesty clause.
- RLS proof at the DB layer: transaction-wrapped role-impersonation SQL
  (SET LOCAL role authenticated + request.jwt.claims), rolled back — pgTAP
  equivalent without a disposable DB.
