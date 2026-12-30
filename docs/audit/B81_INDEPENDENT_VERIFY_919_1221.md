# Independent B81 verification of 02e3fd047b

Verdict: FIX. The school-administrator platform-grant journey checks the teacher's
/me/capabilities before and after an attempt targeting a different tenant-less
grantee. That proves the observer did not change, not that the target acquired
no authority. The local harness model below demonstrates this evidence gap;
it is not a finding that the application actually issues a grant on a refusal.
This review does not establish code convergence, release approval or live status.

## Comparison and builder claims

Comparison command: `git diff --name-only origin/dev...HEAD`, followed by
`git diff origin/dev...HEAD` and focused source diffs. The full diff command
returned 257 changed files, 14688 insertions and 1739 deletions in its stat.
`git merge-base --is-ancestor origin/dev HEAD` exited 0.

The last commit report (`git show -1 --format=fuller --no-patch`) claims:

1. Dev's gate-floor and catalogue conflicts are resolved, including inventory
   floor 21 and dev's runner-readiness proof.
2. Security-inventory, runner-readiness and dependency-scope proofs pass 27/27.
3. Verification-workflow contracts pass seven scenarios.
4. Session-custody scan passes 111/111 including real Semgrep controls.

Independent runs reproduced 27 passing tests and the seven-scenario contract
result. A broader run including custody store, claims and channel suites passed
131 tests and exercised the real Semgrep controls. Release catalogue selftest
and live scan reported 169 entries, zero failures and zero new unmapped bindings;
the build verified the merged catalogue against the emitted artifact.

Earlier pacing report claims include unchanged policy values, full-window
session pacing, same-session CSRF retries, retained invitation/MFA rows and three
21/21 stack-B journey runs. Local helper tests and the mutation reproduced the
pacing contract; this session did NOT rerun the three stack-B journey batteries
and does not independently certify those historical execution claims.

## F1: target-state evidence gap (content, not environment)

Sources: apps/portal/e2e/list-a-role-backend.ts:54-86 and
apps/portal/e2e/list-a-learners.spec.ts:170-177.

The changed call uses teacherPage as the observer but PLATFORM_GRANTEE as the
POST principal_id. recipientCapabilities always reads /me/capabilities in the
observer's session. requireBackendRefusalWithoutChange compares only those two
observer projections. No target-grant read occurs. The exact 403 code is useful
boundary evidence but cannot replace the independently asserted target-state
invariant. This is a loss of evidence sensitivity, not demonstrated product
privilege escalation.

Reproducer (local model; no browser/backend/network/database calls):

    pnpm --filter @brightpath/portal exec tsx ../../docs/evidence/b81-independent-observer-probe.mjs

Exit 0, verbatim:

    HARNESS_MODEL_BLINDSPOT helper=returned-success target_grants_before=0 target_grants_after=1 observer_reads=2 target_reads=0

The model invokes the actual expectPlatformGrantBackendDenied helper and injects
an inconsistent refusal/target-state pair. It confirms that the helper returns
success despite that changed target because both observed teacher snapshots are
identical. Existing role-boundary checks also pass; they do not cover this
mismatch. Repair requires a read authorized to observe the exact grantee's live
platform authority before and after, preserving the exact refusal assertion.
No production guard, authority record, packet or assertion was changed here.

## Working-tree mutation spot check

Source: apps/portal/e2e/throttle-pacing.ts:69. Temporarily replaced only the
listASessionReadPause full-window return with zero; then restored it immediately.
Command:

    pnpm --filter @brightpath/portal exec tsx --test --test-concurrency=1 e2e/throttle-pacing.check.ts

Expected failing run exit 1, verbatim:

    ℹ pass 12
    ℹ fail 1
      0 !== 60000

Restored expanded helper battery, exit 0:

    VITE_SUPABASE_PUBLISHABLE_KEY=test-key-1 pnpm --filter @brightpath/portal exec tsx --test --test-concurrency=1 e2e/throttle-pacing.check.ts e2e/list-a-budget-pacing.check.ts e2e/bff-status-pacing.check.ts e2e/harness.check.ts e2e/operator-grant-fixture.check.ts e2e/withdrawal-fixture.check.ts e2e/role-boundary-evidence.check.ts e2e/shell-read-evidence.check.ts e2e/sign-in-diagnostics.check.ts e2e/sign-in-evidence.check.ts

    ℹ tests 91
    ℹ pass 91
    ℹ fail 0

## Additional independent execution

All listed successful checks ran in this session. Jest maxWorkers=3, Vitest
maxWorkers=3 and multi-file Node tests test-concurrency=1. No whole backend suite
or whole ci-local-gates.sh run was used.

- Required install: `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`, exit 0; `Done in 1m 29.8s`.
- All 69 changed backend spec files: exact command below, exit 0; `Test Suites: 69 passed, 69 total`; `Tests:       2155 passed, 2155 total`.
- Changed portal unit tests: `pnpm --filter @brightpath/portal exec vitest run --no-coverage --maxWorkers=3 src/pages/boarding/BoardingCustodyRows.test.tsx src/pages/security/audit-evidence/AuditExportResult.test.tsx src/pages/security/audit-evidence/AuditExportWizard.test.tsx src/tests/roster-batch.strings.test.tsx`, exit 0; `      Tests  18 passed (18)`.
- Root Node scripts lint: `pnpm exec eslint scripts deploy --max-warnings=0`, exit 0 (empty stdout).
- Changed backend and portal files: root-invoked ESLint in batches with the owning explicit configs and max-warnings=0; every batch exit 0. Root default config intentionally excludes these surfaces; E2E uses its explicit roles config. No suppression added.
- E2E TypeScript: `pnpm --filter @brightpath/portal exec tsc --noEmit -p tsconfig.e2e.json`, exit 0 (empty stdout).
- Portal typecheck: `pnpm --filter @brightpath/portal typecheck`; `portal typecheck: 0 errors (baseline 0, syntax-class 0)` and `PASS`. The enclosing multi-check command subsequently timed out in the portal census; that enclosing timeout is NOT a green gate.
- Backend build: `pnpm --filter backend build`, exit 0; `PASS: backend build artifact is complete (7983 source modules, 7983 emitted modules, 29497 local edges)`.
- OpenAPI freshness: `node scripts/check-openapi-freshness.mjs`, exit 0; `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
- Graph-only section: `GRAPH_PROOF_BASE_SHA=$(git rev-parse origin/dev) GRAPH_PROOF_HEAD_SHA=$(git rev-parse HEAD) bash scripts/ci-local-gates.sh --graph-proof-only`, exit 0, exact source-bound receipt ends `result=PASS`.
- G3.4 PGlite: `node --test --test-concurrency=1 supabase/migrations/tests/preflight_g3_4_academic.test.mjs supabase/migrations/tests/preflight_g3_4_finance.test.mjs supabase/migrations/tests/preflight_g3_4_identity_platform.test.mjs`, exit 0; `ℹ pass 310`, `ℹ fail 0`.
- Built HTTP census after rebuild: `node --test --test-concurrency=1 scripts/release-artifact-http-census.test.mjs`, exit 0; `G5.5 HTTP census: non-catalogued=2756 refused-404-disabled=2756`; `G5.5 typed answers: 503 RELEASE_AUTHORITY_UNAVAILABLE x151`; `ℹ pass 5`.
- Source census: `node scripts/lib/preflight-g3-4-census.mjs --check`, exit 0; `PASS: G3.4 census pins operations=169 tables=307 files=2 mode=--check`.
- Override compatibility: `node scripts/check-override-runtime-compat.mjs`, exit 0; `PASS: exact override maps/locks, all active direct imports, and 9 representative consumer smokes`.
- Override consistency selftest/live check, release-age selftest, tenancy selftest/live check, release-catalogue selftest/live check, profile traceability freshness, security inventory freshness, Flutter call inventory freshness and blueprint catalogue check passed in the captured commands.
- Named script/deploy battery: profile-register-counts, profile-r2-per-id-traceability, governance-bootstrap-source, g1-5-stale-examples, lighthouse-ci, script-tests-registered, workspace-dev-audit-gate, list-a-capacity, seed-platform-grantee, first-school-smoke and setup-grant-contract: exit 0; `ℹ pass 121`, `ℹ fail 0`.
- Signature-tool tests used their own throwaway repositories and keys; no owner-bound packet or owner signature was changed. Their combined initial battery had a separate stale-build census failure, not a passing aggregate; see below.

Exact changed-backend-spec command:

    pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/academic-publication/grade-projection.helper.tenancy.spec.ts src/academic-versions/FR-038.no-silent-booking-change.spec.ts src/academic/academic-calendar-dates.spec.ts src/academic/academic-calendar-prisma-validation.spec.ts src/academic/research-projects.service.spec.ts src/admissions/fr-006-admission-offer.spec.ts src/alumni/alumni-event-version.helper.cov.spec.ts src/alumni/alumni-registration.helper.tenancy.spec.ts src/alumni/alumni.service.spec.ts src/assets/asset-stock-count.helper.cov.spec.ts src/assets/journeys/asj-fr-005.spec.ts src/assets/journeys/asj-maintenance-activation.spec.ts src/assets/journeys/asj-maintenance.controller.response-shape.spec.ts src/assets/journeys/asj-proof-rows.spec.ts src/assets/journeys/dto/asj-disposal.dto.spec.ts src/audit/bp-audit-export-001-proof-b.spec.ts src/audit/feature-78-audit-export-lifecycle.spec.ts src/audit/security-audit-fr-005.row-proof.spec.ts src/auth/account-access-status.INV-AUTHZ-195.spec.ts src/auth/fr-014-snapshot-across-guards.spec.ts src/auth/passkey-authentication.helper.spec.ts src/auth/role-grants/role-grant-rebinding.spec.ts src/boarding/boarding-dashboard.spec.ts src/boarding/boarding-stats.service.spec.ts src/classes/class-scoped-read.helper.spec.ts src/common/guards/release-operation-disabled.census.G5.5.spec.ts src/common/interceptors/idempotency.interceptor.spec.ts src/common/separation-of-duty.census.spec.ts src/common/tenancy/G3.3.catalogue-scope-census.spec.ts src/common/tenancy/G3.3.first-half-operations.spec.ts src/common/validation/G3.6.release-route-validation-census.spec.ts src/communication/communication.service.spec.ts src/counseling/welfare-records.service.spec.ts src/enrolment-create/BP-ENROLMENT-CREATE-001.policy.spec.ts src/enrolment-create/enrolment-grant-scope.helper.spec.ts src/enrolment-create/enrolment-policy.controller.response-shape.spec.ts src/files/usage/fr-008-file-cleanup.spec.ts src/finance/finance-idempotency.service.spec.ts src/finance/stripe-refund-reservation.helper.spec.ts src/grades/grades-enrollments.service.spec.ts src/guardians/guardian-import.service.spec.ts src/hod/hod.service.spec.ts src/institution/institution.service.spec.ts src/institution/services/jss-assessments.service.spec.ts src/institution/services/pre-primary-milestones.service.spec.ts src/institution/services/secondary-prefect.service.spec.ts src/institution/services/secondary.service.spec.ts src/integrations/integrations-credentials.service.spec.ts src/integrations/integrations.service.spec.ts src/learner-onboard/learner-onboard-no-membership.independent.spec.ts src/library/library-title-edit.spec.ts src/messages/messages-block-suppression.spec.ts src/misc/misc-templates.service.spec.ts src/notifications/notification.service.spec.ts src/notifications/notifications.service.spec.ts src/release-authority/native-bearer.http.spec.ts src/release-authority/production-mode-admission-census.spec.ts src/release-authority/tcb-import-closure.spec.ts src/release-catalogue/release-catalogue-fr-007.spec.ts src/release-catalogue/release-catalogue-rows-grade-writes.spec.ts src/release-catalogue/release-catalogue-rows15-22.spec.ts src/release-catalogue/release-catalogue-rows23-28.spec.ts src/security/security-apikeys.service.spec.ts src/settings/settings-comms-whatsapp-claim.helper.spec.ts src/sync/sync-upsert.service.spec.ts src/tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts src/tvet/tvet-equipment.service.spec.ts src/tvet/tvet-industry.facade.spec.ts src/users/users-identity-email-binding.spec.ts

## Reds and scope limits

Content/evidence:
- F1 above remains open.
- Portal call-census check exits 1: `portal_release_calls OK=83 UNCATALOGUED=4500 NOT-ENABLED=621 failures=5121`, while `portal_release_calls_inventory CURRENT; allowlist_entries=0`. This is retained content debt, NOT a missing Mac tool and not a new regression attribution. Reading the committed inventories with git show/JSON parsing gave origin/dev failures=5135 and HEAD failures=5121. A current inventory is not a compatibility pass.

Environment / invocation / stale local output (resolved):
- Initial harness run lacked the offline publishable fixture: `Error: REFUSED: VITE_SUPABASE_PUBLISHABLE_KEY is not set.` Explicit low-entropy test-key-1 made the same expanded battery pass 91/91; no secret lookup.
- Initial built-artifact census consumed stale dist: `2771 !== 2756` and `134 !== 151`. Fresh backend build followed by the census passed 5/5. No census pin changed.
- Direct Python test-file invocation lacked package import context: `ModuleNotFoundError: No module named 'scripts'`. `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest scripts.masterpiece.test_build_blueprint_task_catalog` passed two tests.
- Root ESLint without a surface config returned ignored-file warnings. Explicit owning configs passed; ignoring those warnings would not have linted the files.
- Oversized lint command was blocked by the command parser; smaller auditable batches used the same required files and explicit configs.
- Portal census first exceeded a 240-second combined-command timeout; a standalone 600-second invocation completed with the content-debt exit 1 above.

No hosted CI/billing status was queried. No independent stack-B journey runs,
canonical backend coverage receipt, whole local-gates battery or real-PostgreSQL
G3.4 run is claimed. The passing diagnostic checks do not close F1 or certify
every affected local-gate section. Review remains partial; FIX is not ACCEPT.
