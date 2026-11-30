# V1 preflight group G6: closure record (2026-11-29)

Base `eedea50da1` (rows source: `preflight-v1-rows-20261129.json`). Inventory: `docs/release/V1_PREFLIGHT_EVIDENCE.md`. One commit per row, all on this branch, none pushed.

Reading taken (CTO clarification d/e): where an instruction left a detail open I kept every existing response field and status, added no wire field, and scoped by tenant plus the caller's granted schools. No `backend/openapi.json` or Dart SDK change; no wire-shape change (only tests, scripts and a gate runner changed).

Clause: INV-VERIFY-001 (a gate must be proven able to fail) for G6.2; INV-VERIFY-002 (floors, nothing scanned reads as clean) for G6.1 and G6.4; INV-TENANCY-001/002/013 for G6.3. No NEW-CLAUSE.

## G6.1 Canonical exact-tree battery (was NOT_MET, now PARTIAL)

Gap named by the row: three gate-[36] orphan suites and the r122 wiring floor (171 !== 166); then a canonical receipt on a Docker host.

- Orphans: fixed under G6.4 (same cause).
- Wiring floor: `supabase/migrations/tests` holds 171 suites; `scripts/run-migration-regression-gate.sh` pinned 166 and five suites were in no `REQUIRED_MIGRATION_FILES` entry (`clinic_visit_erasure_restriction`, `clinic_visit_erasure_restriction_verification`, `clinic_visit_restriction_full_freeze`, `native_session_custody_actor_classes`, `report_projection_attendance_daily_version`). Pinned them and raised `MINIMUM_MIGRATION_FILES` 166 -> 171 (raise only); `scripts/r122-verification-wiring.test.mjs` pins 171. The test-count floors (831/882) were not touched (not lowered).
- Check: `node --test scripts/r122-verification-wiring.test.mjs` now `ℹ pass 48 / ℹ fail 0` (was `171 !== 166`). The five suites run 26/26. Mutation: removing the `native_session_custody_actor_classes` pin fails `native_session_custody_actor_classes.test.mjs is not pinned by the migration runner`; restored, pass 48.
- Still open (needs a Docker host, not allowed here): `node scripts/canonical-backend-verification.mjs check` still answers `FAIL: canonical backend receipt is stale`. CTO command: `docker info && node scripts/canonical-backend-verification.mjs run && node scripts/canonical-backend-verification.mjs check`, retain the receipt.

## G6.2 Every controlling check proven (PARTIAL, stays PARTIAL)

Gap: 28 checker invocations (26 scripts) had no in-gate `--selftest` (`check-gate-mutation-proofs.mjs --list-unproven`).

- Built: hostile-case `--selftest` in `check-public-secret-prefix.mjs` (gate [75], 7 cases) and `check-override-consistency.mjs` (gate [78], 6 cases), each run first in `scripts/ci-local-gates.sh`.
- Check now: `PASS: INV-VERIFY-001 — 98 gates, 135 checker invocations, 55 mutation proofs run before the checkers they certify, no masked status` (was 133 / 53). Unproven: `26 of 135 checker invocations (24 scripts)`.
- Mutation: detector disabled gives `override-consistency: SELFTEST FAIL differing pins for one package are a mismatch` and `public-secret-prefix: SELFTEST FAIL a public-prefixed service-role key is a violation` (exit 1); restored both `SELFTEST PASS`.
- Left (24 scripts, one commit each would follow the same shape): code-quality-subgates.py, check-react-router-rsc-exposure.mjs, portal-typecheck-ratchet.sh, validate-mpesa-allowlist.sh, test-portal-vitest-discovery.mjs, test-flutter-workflow-guards.sh, check-portal-csp.mjs, five test-*.py guards in gate [30], check-masterpiece-lifecycle.mjs, build_blueprint_task_catalog.py, blueprint_reconciliation.py, scan-edge-unchecked-writes.mjs, reachability.py, loop.py, check-migration-order.mjs, check-declared-paths-exist.py, secret-canary-scan.mjs, check-supply-chain-exceptions.mjs, sbom.mjs, check-container-iac-scan.mjs.

## G6.3 Two tenants / sibling schools (PARTIAL, stays PARTIAL)

Gap: invoice/payment service reads, attendance bulk and grade upsert writes, grant issue/accept, concurrency/retry/migration/old-client/recovery axes.

- Already on this tree before the job: grade upsert target resolution and grant issue (`G6.3.two-tenant-sibling-school.spec.ts`, 27 tests).
- Built: `backend/src/common/tenancy/G6.3.two-tenant-service-paths.spec.ts` (15 tests) over the real `findRecentInvoices`, `findRecentPayments`, `AttendanceBulkService.assertEntryRefsInTenant/bulkUpsertEntries` and `roleGrantInvitationPorts.grantOnAcceptance` (grant accept, incl. a retried acceptance writing one grant), applying the real `where` to seeded tenant-A/A1, sibling A2 and tenant-B rows. The fake moved to `g6-3-fake-prisma.spec-helper.ts` (adds `$queryRaw`); the old spec only imports it.
- Check: `Tests: 42 passed, 42 total` (both G6.3 suites). Mutations (revert-fail): drop `tenant_id` in `checkEntryRefsInTenant` 2 failed; drop `invoiceOrganizationWhere` in `findRecentInvoices` 2 failed; drop the grantor check in `grantOnAcceptance` 3 failed; restored `Tests: 15 passed, 15 total`.
- Observation (not changed): `grantOnAcceptance` does not itself compare the invitee's tenant with the invitation tenant; if one principal administers schools in two tenants and the subject belongs to the other, the port writes the grant. The identity accept layer binds the subject; I did not verify that layer here.
- Not covered, needs a real database or staging: the grade-draft write itself (`runAcademicIntentOnce` transaction), concurrency (two writers racing), migration, old-client and recovery axes. Existing real-PostgreSQL proofs named in `run-r124-finance-postgres-regression.sh` cover finance/school scope only. CTO: `node --test supabase/migrations/tests/r124_school_authorization_scope.postgres.test.mjs` on the runner's PostgreSQL.

## G6.4 No hidden weak tests, suppressions, baseline growth (was NOT_MET, now MET for its mapped gates)

Gap: gate [36] listed three backend suites reaching no product.

- Cause: `adr012-f18-custody-audit.repo-contract.test.ts` (child runner), `department-family-release.http.spec.ts` and `FR-003.release-module-graph.repo-contract.test.ts` (type-only imports plus `jest.requireActual`) have no runtime import the classifier sees. Each now imports and asserts on the shipped product (`NativeSessionService` methods, `ReleaseAdmissionGuard` isolation, `RELEASE_ARTIFACT_MEMBER`). The classifier was not changed.
- Checks: `node scripts/check-portal-orphan-tests.mjs` -> `PASS: 6537 backend suites — 0 orphans`; `sh scripts/assertion-free-spec-ratchet.sh` -> `assertion-free spec blocks: 2384 (baseline 2384)`; gate [34b] command -> `PASS`. The three suites pass under jest (F18 and FR-003 with `jest.repo-contract.config.js`). Mutation: reverting the F18 import gives `FAIL: 1 backend suite(s) reach no product:`; restored `PASS: 6536 backend suites — 0 orphans`.
- Residual inventory from the earlier record (non-test `eslint-disable`, `@ts-ignore` in tests, 3 `it.todo`) is unchanged and not re-measured here.

## G6.5 SBOM / provenance / artifact digests (PARTIAL, unchanged)

Not touched: the remaining gap is retained provenance and promoted-artifact digests for a candidate on an undecided host. CTO: once a candidate and host exist, `node scripts/sbom.mjs all <dir>` and the gate [80] provenance step, retaining the output beside the candidate digest.

## G6.6 Independent review receipt (NOT_MET, unchanged)

Needs a candidate commit and a reviewer who is not the author; no receipt format or reviewer exists in `docs/product/receipts`. I did not fabricate one and did not sign any receipt. Question for the CTO: reviewer identity and where the receipt lives (candidates: `docs/product/receipts/` beside PROFILE-R1/R2, cost: one file per candidate; or `docs/evidence/`, cost: the same but outside the receipt index).

## Checks printed

- vacuous ratchet (backend): `PASS`
- spec traceability: `PASS`
- `tsc -p tsconfig.build.json`: not run to completion (host load, heap exhaustion at the default limit); every changed backend file is excluded from that tsconfig (`**/*spec.ts`, `**/*.repo-contract.test.ts`, `**/*.spec-helper.ts`), no production source changed.
- eslint `--max-warnings=0` and prettier: clean on the changed backend files.
