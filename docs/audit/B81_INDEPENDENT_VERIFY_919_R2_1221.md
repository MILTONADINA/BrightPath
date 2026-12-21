# Independent B81 verification R2

Verdict: FIX. Verification is blocked at the remaining gate prerequisites. Reviewed head is
a637d87f4722908a81fa543ce95fe280baa0abbd, against origin/dev at
e2e717ddeba53a419af68d88a2d973728ce6c23a. No release/convergence claim.

## Findings and evidence boundaries

F1 (content/evidence, still open): the platform-grant refusal journey observes
the teacher's capabilities, not the exact principal_id of the tenant-less
platform grantee. The existing local model reproduced the gap in this session:

    pnpm --filter @brightpath/portal exec tsx ../../docs/evidence/b81-independent-observer-probe.mjs
    exit 0
    HARNESS_MODEL_BLINDSPOT helper=returned-success target_grants_before=0 target_grants_after=1 observer_reads=2 target_reads=0

This models evidence sensitivity, not an application privilege-escalation bug.
The role-boundary check suite also passed; that does not repair the mismatch.

Catalogue discovery found GET /api/v1/me/capabilities, owned by
backend/src/ux-journeys/ux-journeys-capabilities.controller.ts. Its projection
uses the session subject, not an arbitrary target id. A session belonging to
the exact grantee is therefore necessary for that self-read. The current
synthetic platform-grantee seed explicitly says its password is random,
never exported, and the principal never signs in
(deploy/selfhost/seed/platform-grantee.sql:1-5). The existing AuthPrincipal
union has no platform-grantee principal. No grantee session was created or
borrowed, no password reset or identity/authority write was performed, and
no live before/after bodies are claimed or fabricated.

Alternative catalogue entries were traced rather than guessed:
GET /access/role-grants selects SCHOOL grants inside the actor tenant
(role-grant-list-helper.ts:46-52); GET /access/grants requires a school
organization_id and uses the actor tenant; GET /platform/check-admin/:userId
ignores the parameter and reports only req.user.sub. None of those inspected
implementations is an authorized third-party platform-authority readback.
The missing supported exact-grantee observation remains a prerequisite for
closing F1, not evidence that the refused write actually issued a grant.

F2 (content/evidence reproducibility, not a demonstrated dropped assertion):
the advertised current comparison checker fails:

    node scripts/b81-verdict-assertion-inventory.mjs --check
    exit 1
    Error: batch-81 assertion classification is incomplete or stale

The record pins base 38bdc9d133ac6efe25d7b2575d3db076ce6c8edc, while the
current merge base is e2e717ddeba53a419af68d88a2d973728ce6c23a. A read-only
comparison found 61 actual spans and 61 classified spans, zero unclassified
and zero stale span entries. The red must not be described as 61 missing
assertions or a broken product. The historical record was not rewritten to
pretend its earlier review ran against this base.

## Last-report claims and current coverage

The head's last report is itself an earlier independent audit, not a builder
acceptance. It claims F1, an expected failing pacing mutation followed by a
restored pass, diagnostic module checks, and explicitly partial verification.
F1 and the mutation were independently reproduced here. Its earlier execution
counts are historical; only the runs listed below are this session's evidence.

The preceding implementation report B81_CAPACITY_PACING_R2_1220.md claims:

- Invitation/MFA policies and retained rows remain unchanged. Current local
  PGlite/helper checks exercise policy values, SQL headroom boundaries and row
  preservation; production retained-row totals were not reread here.
- Session fixtures wait a full read window before navigation. The working-tree
  mutation below proves the named test rejects removing that wait.
- Explicit BFF status reads honor Retry-After on the same session, never retry
  a mutation, and refuse non-429 denials. Current Chromium local transport
  checks exercise these paths; they are not live stack-B observations.
- Three final stack-B batteries pass 21/21. Those historical three runs were
  not rerun here; this session does not certify that claim independently.
- PostgreSQL and PGlite G3.4 proofs pass. The three PGlite domains were rerun;
  the real PostgreSQL domain runner was not rerun here.

The preceding integration report claims dev's gate-floor/catalogue merge is
resolved and workflow/security inventory checks pass. This session ran the
exact selected sections below and reproduced a fresh backend build/catalogue
match. It does not certify every affected gate or every baseline in the
259-file comparison. Source changes and inventories outside the selected
battery remain outside a full acceptance claim.

## Mutation spot check

Only apps/portal/e2e/throttle-pacing.ts:69 was temporarily changed from
`return MAX_PAUSE_MS` to `return 0`, without altering any test/assertion.

    pnpm --filter @brightpath/portal exec tsx --test --test-concurrency=1 e2e/throttle-pacing.check.ts
    expected failing exit 1
    ℹ pass 12
    ℹ fail 1
      0 !== 60000

The guard was restored through a targeted patch. The restored expanded run:

    pnpm --filter @brightpath/portal exec tsx --test --test-concurrency=1 e2e/throttle-pacing.check.ts e2e/list-a-budget-pacing.check.ts e2e/bff-status-pacing.check.ts e2e/operator-grant-fixture.check.ts e2e/withdrawal-fixture.check.ts e2e/role-boundary-evidence.check.ts e2e/shell-read-evidence.check.ts e2e/sign-in-diagnostics.check.ts e2e/sign-in-evidence.check.ts
    exit 0
    ℹ tests 57
    ℹ pass 57
    ℹ fail 0

`git diff --exit-code -- apps/portal/e2e/throttle-pacing.ts` returned exit 0.

## Affected selected local-gate sections

The accompanying bounded evidence runner extracts each selected block and its
actual node_test_floor/require_files helpers from scripts/ci-local-gates.sh.
It changes no floor, assertion, gate source or failure accumulator. It cannot
invoke the whole script or sections outside its explicit allowlist. Each
section prints its actual exit status; no local-gates PASS receipt is minted.

    python3 -B docs/evidence/b81-r2-selected-gates.py 7 7b 7c 24 30 99
    exit 0
    B81_R2_GATE section=7 exit=0
    B81_R2_GATE section=7b exit=0
    B81_R2_GATE section=7c exit=0
    B81_R2_GATE section=24 exit=0
    B81_R2_GATE section=30 exit=0
    B81_R2_GATE section=99 exit=0

    python3 -B docs/evidence/b81-r2-selected-gates.py 1 2 3 5a 9 11 33 34 34b 36 37 39 42
    exit 0
    B81_R2_GATE section=1 exit=0
    B81_R2_GATE section=2 exit=0
    B81_R2_GATE section=3 exit=0
    B81_R2_GATE section=5a exit=0
    B81_R2_GATE section=9 exit=0
    B81_R2_GATE section=11 exit=0
    B81_R2_GATE section=33 exit=0
    B81_R2_GATE section=34 exit=0
    B81_R2_GATE section=34b exit=0
    B81_R2_GATE section=36 exit=0
    B81_R2_GATE section=37 exit=0
    B81_R2_GATE section=39 exit=0
    B81_R2_GATE section=42 exit=0

The source-bound graph-only section also passed with exact origin/dev and HEAD
SHAs, via GRAPH_PROOF_BASE_SHA / GRAPH_PROOF_HEAD_SHA and --graph-proof-only.
No whole ci-local-gates.sh invocation or whole backend test suite ran.

Other affected sections, including full [6], [8], [17], [21], [27], [28],
[32], [40], [41], [71], [76] and [77], are not certified as passing here.
Component tests/builds below are not substitutions for their complete gates.
That is an explicit verification limit. The subsequent preflight found the
environment/evidence prerequisites below; no complete affected-gate pass is
claimed beyond the selected blocks actually executed.

## Other current-session execution

- Required install, exit 0:
  `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`
  `Done in 49.4s`
- All changed backend spec files, diagnostic only, exit 0:
  `Test Suites: 69 passed, 69 total`
  `Tests:       2155 passed, 2155 total`
- Changed portal unit files, exit 0: `      Tests  18 passed (18)`.
- Existing invitation-accept and disclosure-warning suites, eight explicit
  files, exit 0: `      Tests  93 passed (93)`.
- Root-invoked ESLint used the explicit backend, portal and E2E configurations
  on every changed TypeScript/TSX file, in bounded batches; all exited 0.
  Root default exclusions were not treated as lint evidence.
- Root `pnpm exec eslint scripts deploy --max-warnings=0`, exit 0:
  `B81_R2_ROOT_LINT exit=0`.
- `pnpm --filter @brightpath/portal exec tsc --noEmit -p tsconfig.e2e.json && pnpm --filter @brightpath/portal typecheck`,
  exit 0: `portal typecheck: 0 errors (baseline 0, syntax-class 0)`.
- `pnpm --filter backend build`, exit 0:
  `PASS: backend build artifact is complete (7983 source modules, 7983 emitted modules, 29497 local edges)`.
- Tenancy selftest/live check, exit 0, then catalogue selftest/live check,
  exit 0, before F2 made the combined command exit 1:
  `release-catalogue: entries=169 failures=0 catalogue_unmapped_binding_total=3071 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)`.
- Named script/deploy battery (profile counts/traceability, governance source,
  stale examples, Lighthouse, test registration, workspace audit step, capacity,
  platform-grantee, first-school smoke and setup-grant contract), exit 0:
  `ℹ pass 121`, `ℹ fail 0`.
- Built HTTP census, Flutter call inventory, backend build-artifact guard,
  R122 wiring and PostgreSQL runner admission/result guards, exit 0:
  `ℹ pass 84`, `ℹ fail 0`;
  `G5.5 HTTP census: non-catalogued=2756 refused-404-disabled=2756`.
- Three explicit G3.4 PGlite domain suites, exit 0: `ℹ pass 310`, `ℹ fail 0`.
  Their replay uses an in-process database, not the shared Supabase stack.

All direct Jest/Vitest invocations used maxWorkers=3; multi-file Node/tsx tests
used test-concurrency=1. No owner-bound packet, existing migration, policy,
threshold, baseline or product source was left edited by this verification.

## Reds: content versus environment

Content/evidence: F1 remains demonstrably insensitive to the target state;
F2 --check exits 1 because its comparison binding is historical. Neither is
attributed to this Mac, a missing runner tool, billing, or hosted CI.

Environment/evidence prerequisite stop (actual preflight exit 1):

    FLUTTER_SUPPRESS_ANALYTICS=true bash scripts/ci-local-gates-preflight.sh --selftest && FLUTTER_SUPPRESS_ANALYTICS=true bash scripts/ci-local-gates-preflight.sh
    PASS: preflight selftest (an empty tool PATH is refused and every required tool is named)
    FAIL: preflight found 3 missing precondition(s); each one makes a later gate fail:
      - deno 2.9.8 found, .deno-version pins 2.9.0 — [12] compares exactly
      - working tree is not clean (first entries: docs/audit/B81_INDEPENDENT_VERIFY_919_R2_1221.md docs/evidence/b81-r2-selected-gates.py ) — [6] --require-clean, the PASS receipt wrapper
      - canonical backend receipt is missing or stale for this commit and tree — [28]; run: node scripts/canonical-backend-verification.mjs run
          FAIL: canonical backend receipt is stale: backend dependencies changed (8cf4fc453cf2 -> bc102e62fa45)

The Deno pin mismatch is an environment red relevant to the changed deno.lock,
not evidence of a branch content regression. The dirty state is this verifier's
two pending evidence files, not unexplained builder work. The receipt red is
source/dependency-bound evidence freshness, not a failing backend suite. No
receipt or pin was rewritten, no threshold lowered, and no global tool install
was attempted outside the authorized checkout. Verification stops here; the
required evidence commit does not itself establish a fresh canonical receipt.

Invocation-only (resolved): an attempted JSON parse of the catalogue's first
read_file page failed at the page boundary. Reading all pages parsed the
catalogue successfully; this was not malformed repository JSON. Initial guessed
filenames were corrected using actual imports/search results. These are not
branch regressions or passing tests.

No hosted job/billing probe, live Supabase/Vercel/Stripe action, GitHub write,
real-target grant attempt, or complete local-gates receipt is claimed.
The exact-target live observation and the remaining complete affected-gate
sections are still owed before ACCEPT.

## Exact changed-backend and portal commands

    pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/academic-publication/grade-projection.helper.tenancy.spec.ts src/academic-versions/FR-038.no-silent-booking-change.spec.ts src/academic/academic-calendar-dates.spec.ts src/academic/academic-calendar-prisma-validation.spec.ts src/academic/research-projects.service.spec.ts src/admissions/fr-006-admission-offer.spec.ts src/alumni/alumni-event-version.helper.cov.spec.ts src/alumni/alumni-registration.helper.tenancy.spec.ts src/alumni/alumni.service.spec.ts src/assets/asset-stock-count.helper.cov.spec.ts src/assets/journeys/asj-fr-005.spec.ts src/assets/journeys/asj-maintenance-activation.spec.ts src/assets/journeys/asj-maintenance.controller.response-shape.spec.ts src/assets/journeys/asj-proof-rows.spec.ts src/assets/journeys/dto/asj-disposal.dto.spec.ts src/audit/bp-audit-export-001-proof-b.spec.ts src/audit/feature-78-audit-export-lifecycle.spec.ts src/audit/security-audit-fr-005.row-proof.spec.ts src/auth/account-access-status.INV-AUTHZ-195.spec.ts src/auth/fr-014-snapshot-across-guards.spec.ts src/auth/passkey-authentication.helper.spec.ts src/auth/role-grants/role-grant-rebinding.spec.ts src/boarding/boarding-dashboard.spec.ts src/boarding/boarding-stats.service.spec.ts src/classes/class-scoped-read.helper.spec.ts src/common/guards/release-operation-disabled.census.G5.5.spec.ts src/common/interceptors/idempotency.interceptor.spec.ts src/common/separation-of-duty.census.spec.ts src/common/tenancy/G3.3.catalogue-scope-census.spec.ts src/common/tenancy/G3.3.first-half-operations.spec.ts src/common/validation/G3.6.release-route-validation-census.spec.ts src/communication/communication.service.spec.ts src/counseling/welfare-records.service.spec.ts src/enrolment-create/BP-ENROLMENT-CREATE-001.policy.spec.ts src/enrolment-create/enrolment-grant-scope.helper.spec.ts src/enrolment-create/enrolment-policy.controller.response-shape.spec.ts src/files/usage/fr-008-file-cleanup.spec.ts src/finance/finance-idempotency.service.spec.ts src/finance/stripe-refund-reservation.helper.spec.ts src/grades/grades-enrollments.service.spec.ts src/guardians/guardian-import.service.spec.ts src/hod/hod.service.spec.ts src/institution/institution.service.spec.ts src/institution/services/jss-assessments.service.spec.ts src/institution/services/pre-primary-milestones.service.spec.ts src/institution/services/secondary-prefect.service.spec.ts src/institution/services/secondary.service.spec.ts src/integrations/integrations-credentials.service.spec.ts src/integrations/integrations.service.spec.ts src/learner-onboard/learner-onboard-no-membership.independent.spec.ts src/library/library-title-edit.spec.ts src/messages/messages-block-suppression.spec.ts src/misc/misc-templates.service.spec.ts src/notifications/notification.service.spec.ts src/notifications/notifications.service.spec.ts src/release-authority/native-bearer.http.spec.ts src/release-authority/production-mode-admission-census.spec.ts src/release-authority/tcb-import-closure.spec.ts src/release-catalogue/release-catalogue-fr-007.spec.ts src/release-catalogue/release-catalogue-rows-grade-writes.spec.ts src/release-catalogue/release-catalogue-rows15-22.spec.ts src/release-catalogue/release-catalogue-rows23-28.spec.ts src/security/security-apikeys.service.spec.ts src/settings/settings-comms-whatsapp-claim.helper.spec.ts src/sync/sync-upsert.service.spec.ts src/tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts src/tvet/tvet-equipment.service.spec.ts src/tvet/tvet-industry.facade.spec.ts src/users/users-identity-email-binding.spec.ts

    pnpm --filter @brightpath/portal exec vitest run --no-coverage --maxWorkers=3 src/pages/boarding/BoardingCustodyRows.test.tsx src/pages/security/audit-evidence/AuditExportResult.test.tsx src/pages/security/audit-evidence/AuditExportWizard.test.tsx src/tests/roster-batch.strings.test.tsx
