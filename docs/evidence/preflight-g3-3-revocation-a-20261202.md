# PREFLIGHT G3.3 revocation, first half (worker A), 2026-12-02

Row: docs/architecture/PREFLIGHT_CHECKLIST.md G3.3. Record:
docs/evidence/preflight-v1-rows-20261130.json (id G3.3, verdict PARTIAL).
Branch feature/pf-g3-3-revocation-a-20261202, base dev 3807509eab.

Scope: the FIRST HALF of RELEASE_CATALOGUE_ENTRIES, indices 0 .. 54 (N = 110
on this tree, floor(N/2) = 55). The second half (55 .. 109) belongs to the
other worker.

Spec: backend/src/common/tenancy/G3.3.first-half-operations.spec.ts (57 tests:
2 enumeration, 15 NOT_PROVEN, 40 guard-decided; every operation id is a test
title).

## What was proven, and where

Entries 15 .. 54 (40 operations) are decided by two finance guards:
FinanceAdjustmentsAdmissionGuard (15 .. 43, 29 operations) and
FinanceCollectionCapabilityGuard (44 .. 54, 11 operations). They run as the
real classes over a grant-store double that applies the Prisma where the
backend sends. Per operation: (1) positive at A1, (2) named sibling A2 (query,
body, header), (3) same principal grant in tenant B, (4) committed revocation
between two requests on the same guard and store. Impersonation is also
refused. The grant is read per request; nothing is cached.

Entries 0 .. 14 (15 operations) are NOT_PROVEN at this layer. No finance or
school capability guard decides them. Each test pins the real guard list:
anonymous probes (0 .. 3), BFF session and credential login (4 .. 7), provider
callback (8), role-label control plane via RolesGuard (9 .. 13), and
OfflineRecoveryAdmissionGuard for conflict read (14). Their authority is not
exercised by this spec.

## Findings that bound the claims

1. FinanceAdjustmentsAdmissionGuard answers 404 RELEASE.OPERATION.DISABLED for
   all 29 of its operations in the compiled runtime. isFinanceAdjustmentsOperationAdmitted
   is false today (release DISABLED, PENDING cells, legacy writers). So the
   compiled positive case is 404, not ADMIT. The ADMIT results for the 7 held
   adjustments operations come only from holding that predicate open in the
   test (as G3.3.finance-guard-scope-matrix.spec.ts does).
2. The guards do not refuse a named sibling school. They ignore it and scope
   the request to A1. Refusal of a named sibling is a handler-level check,
   proven per handler in finance-collection-named-school.row-91a.spec.ts and
   finance-adjustments-named-school.row-91a.spec.ts. This spec does not claim it.
3. 22 of the 29 adjustments operations and 3 of the 11 collection operations
   (credit.request, credit.decide, waiver.request) are held by no school role.
   Their positive case (1) is NOT_PROVEN: there is no principal with the
   capability to admit. Every school role at A1 is refused.
4. Only the authority-deciding guard runs. The other guards on those routes
   (SupabaseGuard, FinanceCollectionApplicabilityGuard,
   FinanceCollectionOperationContractGuard) are not run here. The whole
   chain is not claimed.
5. The existing G3.3.catalogue-scope-census.spec.ts is unchanged. It covers the
   SchoolCapabilityGuard operations, and no first-half operation uses that
   guard. The census and the finance matrix spec are not edited.

## Per-operation table (operation id | guard | spec | four results)

Columns: (1) positive at A1; (2) sibling A2 named; (3) foreign tenant B; (4)
after committed revocation. "open" means FinanceAdjustmentsAdmissionGuard's
admission predicate held open in the test. Impersonation is refused in every
row (403 FINANCE.CAPABILITY.DENIED for adjustments, 403 for collection).

| # | operation id | guard | spec | (1) positive | (2) sibling | (3) foreign tenant | (4) revocation |
|---|---|---|---|---|---|---|---|
| 0 | meta.health.liveness | none | G3.3.first-half-operations.spec.ts | NOT_PROVEN (anonymous probe, no principal) | NOT_PROVEN | NOT_PROVEN | NOT_PROVEN |
| 1 | meta.health.readiness | none | same | NOT_PROVEN (anonymous probe) | NOT_PROVEN | NOT_PROVEN | NOT_PROVEN |
| 2 | meta.version_policy.check | none | same | NOT_PROVEN (public) | NOT_PROVEN | NOT_PROVEN | NOT_PROVEN |
| 3 | public.lead.contact_submit | none | same | NOT_PROVEN (public intake) | NOT_PROVEN | NOT_PROVEN | NOT_PROVEN |
| 4 | auth.bff.web_session_login | AbuseBudgetGuard, PasswordLoginBudgetGuard | same | NOT_PROVEN (creates session) | NOT_PROVEN | NOT_PROVEN | NOT_PROVEN |
| 5 | auth.bff.web_session_status | SupabaseGuard | same | NOT_PROVEN (not capability-scoped) | NOT_PROVEN | NOT_PROVEN | NOT_PROVEN |
| 6 | auth.bff.web_session_refresh | none | same | NOT_PROVEN (BFF cookie) | NOT_PROVEN | NOT_PROVEN | NOT_PROVEN |
| 7 | auth.bff.web_session_logout | none | same | NOT_PROVEN (BFF cookie) | NOT_PROVEN | NOT_PROVEN | NOT_PROVEN |
| 8 | auth.oauth.provider_callback | CeremonyReleaseGuard | same | NOT_PROVEN (no user session) | NOT_PROVEN | NOT_PROVEN | NOT_PROVEN |
| 9 | release.control.admit_manifest | SupabaseGuard, RolesGuard | same | NOT_PROVEN (role label) | NOT_PROVEN | NOT_PROVEN | NOT_PROVEN |
| 10 | release.control.activate_manifest | SupabaseGuard, RolesGuard | same | NOT_PROVEN (role label) | NOT_PROVEN | NOT_PROVEN | NOT_PROVEN |
| 11 | release.control.rollback_manifest | SupabaseGuard, RolesGuard | same | NOT_PROVEN (role label) | NOT_PROVEN | NOT_PROVEN | NOT_PROVEN |
| 12 | release.control.emergency_disable | SupabaseGuard, RolesGuard | same | NOT_PROVEN (role label) | NOT_PROVEN | NOT_PROVEN | NOT_PROVEN |
| 13 | release.control.list_receipts | SupabaseGuard, RolesGuard | same | NOT_PROVEN (role label) | NOT_PROVEN | NOT_PROVEN | NOT_PROVEN |
| 14 | sync.reconciliation.conflict_read | SupabaseGuard, RolesGuard, OfflineRecoveryAdmissionGuard | same | NOT_PROVEN (not exercised here) | NOT_PROVEN | NOT_PROVEN | NOT_PROVEN |
| 15 | finance.settlement.record_manual | FinanceAdjustmentsAdmissionGuard (held) | same | 404 DISABLED compiled; ADMIT:A1 open | ADMIT:A1 open (A2 not in scope) | 403 open | 403 after revocation open |
| 16 | finance.settlement.get | FinanceAdjustmentsAdmissionGuard (held) | same | 404 DISABLED compiled; ADMIT:A1 open | ADMIT:A1 open | 403 open | 403 after revocation open |
| 17 | finance.correction.prepare | FinanceAdjustmentsAdmissionGuard (held) | same | 404 DISABLED compiled; ADMIT:A1 open | ADMIT:A1 open | 403 open | 403 after revocation open |
| 18 | finance.correction.approve | FinanceAdjustmentsAdmissionGuard (held) | same | 404 DISABLED compiled; ADMIT:A1 open | ADMIT:A1 open | 403 open | 403 after revocation open |
| 19 | finance.correction.list | FinanceAdjustmentsAdmissionGuard (held) | same | 404 DISABLED compiled; ADMIT:A1 open | ADMIT:A1 open | 403 open | 403 after revocation open |
| 20 | finance.correction.get | FinanceAdjustmentsAdmissionGuard (held) | same | 404 DISABLED compiled; ADMIT:A1 open | ADMIT:A1 open | 403 open | 403 after revocation open |
| 21 | finance.report.view | FinanceAdjustmentsAdmissionGuard (held) | same | 404 DISABLED compiled; ADMIT:A1 open | ADMIT:A1 open | 403 open | 403 after revocation open |
| 22 | finance.export.generate | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN (no school role holds it); 404 compiled | 403 open | 403 open | 403 open |
| 23 | finance.export.retrieve | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 24 | finance.export.revoke | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 25 | finance.approval_policy.prepare | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 26 | finance.approval_policy.approve | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 27 | finance.collection_policy.prepare | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 28 | finance.plan_agreement.propose | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 29 | finance.plan_agreement.accept | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 30 | finance.plan_agreement.renegotiate | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 31 | finance.plan_agreement.missed | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 32 | finance.plan_referral.create | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 33 | finance.plan_referral.revoke | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 34 | finance.plan_referral.read | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 35 | aid.policy.publish | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 36 | aid.application.submit | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 37 | aid.decision.record | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 38 | aid.credit.apply | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 39 | aid.award.sponsor_link | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 40 | aid.award.sponsor_link_revoke | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 41 | aid.credit.sponsor_read | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 42 | aid.appeal.submit | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 43 | aid.appeal.decide | FinanceAdjustmentsAdmissionGuard (unheld) | same | NOT_PROVEN; 404 compiled | 403 open | 403 open | 403 open |
| 44 | finance.fee_item.create | FinanceCollectionCapabilityGuard (held) | same | ADMIT:A1 | ADMIT:A1 (A2 not in scope) | 403 | 403 after revocation |
| 45 | finance.fee_item.supersede | FinanceCollectionCapabilityGuard (held) | same | ADMIT:A1 | ADMIT:A1 | 403 | 403 after revocation |
| 46 | finance.fee_policy_draft.create | FinanceCollectionCapabilityGuard (held) | same | ADMIT:A1 | ADMIT:A1 | 403 | 403 after revocation |
| 47 | finance.fee_policy_draft.revise | FinanceCollectionCapabilityGuard (held) | same | ADMIT:A1 | ADMIT:A1 | 403 | 403 after revocation |
| 48 | finance.fee_policy.publish | FinanceCollectionCapabilityGuard (held) | same | ADMIT:A1 | ADMIT:A1 | 403 | 403 after revocation |
| 49 | finance.obligation.batch.create | FinanceCollectionCapabilityGuard (held) | same | ADMIT:A1 | ADMIT:A1 | 403 | 403 after revocation |
| 50 | finance.obligation.batch.resume | FinanceCollectionCapabilityGuard (held) | same | ADMIT:A1 | ADMIT:A1 | 403 | 403 after revocation |
| 51 | finance.settlement.allocate | FinanceCollectionCapabilityGuard (held) | same | ADMIT:A1 | ADMIT:A1 | 403 | 403 after revocation |
| 52 | finance.credit.request | FinanceCollectionCapabilityGuard (unheld) | same | NOT_PROVEN (no school role holds it); 403 | 403 | 403 | 403 |
| 53 | finance.credit.decide | FinanceCollectionCapabilityGuard (unheld) | same | NOT_PROVEN; 403 | 403 | 403 | 403 |
| 54 | finance.waiver.request | FinanceCollectionCapabilityGuard (unheld) | same | NOT_PROVEN; 403 | 403 | 403 | 403 |

Impersonation (not one of the four): 403 for every guard-decided row.

## Commands and result lines (this session)

Baseline before any change (census spec, unchanged):
  cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'G3.3.catalogue-scope-census'
  Tests:       10 passed, 10 total

Final spec run (57 tests, exit 0):
  cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'G3.3.first-half-operations' --json --outputFile=<scratch>/final.json
  Tests:       57 passed, 57 total

Mutation 1 (revocation removed from the grant read; school-capability-grants.helper.ts keepLive no longer filters revoked grants). Restored from HEAD afterwards.
  Tests:       15 failed, 42 passed, 57 total
  failing: the 7 held adjustments operations (open) and the 8 held collection operations (positive and afterRevocation).

Mutation 2 (tenant_id predicate removed from the access_grants read in liveSchoolGrantRows). Restored from HEAD afterwards.
  Tests:       15 failed, 42 passed, 57 total
  failing: the same 15 held operations (foreign-tenant case).

Type checks:
  cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit  -> build_exit=0
  spec-only check (scratch tsconfig including the spec, typeRoots set to backend node_modules/@types) -> spec_tsc_exit=0

Lint and format (the new spec only):
  npx eslint --max-warnings=0 src/common/tenancy/G3.3.first-half-operations.spec.ts -> exit 0
  npx prettier --check src/common/tenancy/G3.3.first-half-operations.spec.ts -> All matched files use Prettier code style!

Root checks:
  node scripts/check-backend-jest-mount-scope.mjs | tail -1 -> PASS: 6634 backend jest specs read only inside backend/ (INV-VERIFY-097)
  node scripts/check-portal-orphan-tests.mjs apps/portal/src | tail -3 -> PASS: 6710 backend suites — 0 orphans
  node --test scripts/r122-verification-wiring.test.mjs | grep -E "^ℹ (pass|fail)" -> ℹ pass 48 / ℹ fail 0

## Not proven, and why

- The guard chain beyond the deciding guard (SupabaseGuard, applicability and
  contract guards): not run here.
- The compiled positive case (ADMIT) for any adjustments operation: not
  reachable while isFinanceAdjustmentsOperationAdmitted is false. It is proven
  only with that predicate held open.
- Named-sibling refusal: handler-level, not guard-level (see finding 2).
- Entries 0 .. 14: NOT_PROVEN at this layer (see table).
- The canonical backend receipt (node scripts/canonical-backend-verification.mjs run/check)
  was not run; it is the CTO's gate, and it is not claimed here.
- gitleaks: run after the commit (see the final report).
