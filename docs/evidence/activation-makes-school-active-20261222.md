# Activation makes a pending school active — bounded build evidence

OUT-OF-LANE: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md — formalize the pending-only activation rule and attach its collected test to the clause. The worker's explicit write lane excludes this file; no invariant, gate, baseline or lifecycle approval state was hand-edited.

## Verdict and scope

verdict: DONE for the bounded local implementation; not database verification,
canonical backend verification, code convergence, release admission or live status.

Base: 63fd42fbbc838dca07fa69c922eed210e3ab95d2.
Branch: fix/activation-makes-school-active-20261222, retained as explicitly
instructed despite the newer general feature/* branch convention.

commits: one local commit. Obtain its exact identity with:

    git log -1 --format='%H %s' -- docs/evidence/activation-makes-school-active-20261222.md

No push or owner signature is part of this build.

## spec_lines — authority before implementation

- features/feature-36-tenancy-lifecycle.md:83-84 (FR-006/007): approved terms
  plus required conclusive collection evidence are the activation boundary;
  replay and late callbacks reconcile to one subscription.
- features/feature-36-tenancy-lifecycle.md:230 assigns this to operator
  saas.activate at POST /platform/tenants/:id/subscriptions.
- features/feature-36-tenancy-lifecycle.md:99,228-229 reserves restriction and
  lift for distinct operator operations. Activation is not a restriction lift.
- features/feature-36-tenancy-lifecycle.md:315 requires audit transactional
  with the transition; PLATFORM_INVARIANTS_SPEC.md:1083-1092
  (INV-TRUTH-036) independently requires audit failure to roll back a status write.
- docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:42,88-90 assigns
  provision then activation of the agreed entitlement to the platform operator.
  Lines 169-172 disable reactivation, renewal, trial and other later lifecycle
  operations in this profile; none is a separate initial pending-to-active act.
- Neither document explicitly spells out the tenants.status pending-to-active
  column update. No separately authorized operation was found assigning that
  initial move elsewhere. The current task's supervising decision (2026-12-22
  00:53 CST; prompt lines 34-45) supplies that clarification: activation first,
  school sign-in afterward, pending access remains closed.
- Provisioning actually writes status=pending and subscription_status=pending:
  backend/src/domain-persistence/tenant-provisioning-aggregate.helper.ts:56-63.
  Snapshot admission independently requires status active/trial:
  backend/src/auth-ceremonies/authorization-snapshot.service.ts:28-43. Neither
  of these out-of-lane boundaries was changed.

contradictions:

- Previous first-school test fixture started status=active, masking the missing
  lifecycle transition. The fixture now matches provisioned pending/pending.
- The profile/spec leave the physical tenant-status transition implicit. This
  build follows the supplied current decision, not an invented reactivation or
  restriction-lift permission. Formal clause wording is an out-of-lane follow-up.
- The bounded brief's single-spec/no-database instructions control over generic
  module-wide coverage, canonical Docker and persistence-replay recipes. Those
  broader proofs are not claimed and appear under unrun.

## files and implementation

- backend/src/tenancy-lifecycle/subscription-entitlement.helper.ts:
  reads both prior tenant fields, writes status=active only when status was
  pending under the tenant row lock, and includes tenant_status from/to in the
  existing activation audit fact. All other lifecycle values and is_active are
  preserved. Existing subscription activation behavior is retained.
- backend/src/tenancy-lifecycle/subscription-activation.service.ts:
  late callbacks acquire the same tenant lock before the winning terms CAS and
  subscription/lifecycle write. The file remains 199 lines (cap 200).
- backend/src/tenancy-lifecycle/testing/offer-db.fixture.ts:
  tenant fixtures now begin pending/pending.
- backend/src/tenancy-lifecycle/first-school-entitlement.spec.ts:
  closed-before/open-after snapshot; same-transaction audit; sibling isolation;
  concurrent duplicate and replay stability; active/trial/restricted/suspended/
  cancelled/archived/deleted preservation; intervening restriction on replay or
  callback; conclusive charged activation; indeterminate evidence remains closed;
  rollback after status write or audit failure.
- backend/src/tenancy-lifecycle/activation-school-status.postgres.integration.spec.ts:
  written, UNRUN database proof using the real service/Prisma against an explicitly
  supplied disposable loopback database. Covers pending activation, restriction
  preservation, pending evidence and replay-stable database readback. It does
  not apply migrations. Without its explicit database input it registers only
  an admission test, which is NOT persistence evidence.
- docs/evidence/activation-makes-school-active-20261222.md: this report.

catalogue_entries_needed: none. No controller, route, DTO or public response
projection changed.
regen_needed: none for this change. No generated files, money/Decimal logic,
schema, migrations, release catalogue, baselines or pins changed.

## tests — commands and their actual output lines

All Jest invocations were single files with maxWorkers=2. Each sibling spec was
run once. The first-school file has baseline, expected mutation and restored
runs only. The required memory guard preceded heavy commands. Dependency sync:

    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline

Output: `Lockfile is up to date, resolution step is skipped`
Last line: `Done in 57.5s`

Coverage command used identically on base and final (only output directory differs):

    nice -n 10 pnpm --filter backend exec jest src/tenancy-lifecycle/first-school-entitlement.spec.ts --maxWorkers=2 --coverage --coverageDirectory="$ACTIVATION_COVERAGE/base" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='tenancy-lifecycle/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Base output:

    Statements   : 10.21% ( 261/2556 )
    Branches     : 8.03% ( 113/1406 )
    Functions    : 13.67% ( 51/373 )
    Lines        : 10.23% ( 240/2345 )
    Tests:       8 passed, 8 total

Restored command: the same command above with
`--coverageDirectory="$ACTIVATION_COVERAGE/final"`.

Restored output:

    Statements   : 10.28% ( 263/2557 )
    Branches     : 8.43% ( 119/1410 )
    Functions    : 13.67% ( 51/373 )
    Lines        : 10.27% ( 241/2346 )
    Tests:       20 passed, 20 total

Both last lines:
`Ran all test suites matching src/tenancy-lifecycle/first-school-entitlement.spec.ts.`

This is module-instrumented coverage under an identical SINGLE-SPEC selector,
not the whole-module battery. Its statement fraction increased. Raw final JSON
inspection found no uncovered changed executable lines: helper 4/4 intersecting
statements; service 4/4; fixture 2/2. Modified helper functions
setTenantSubscriptionFromTerms and subscriptionFact were called 18 and 24 times;
pending-only write branches were hit [8,10], audited target-state branches [7,10].
Scratch artifacts (not committed):
/Users/milton/.hermes/cache/scratch/activation-active-coverage.ZeWOFy/{base,final}/coverage-final.json.

### break-and-restore proof

Temporarily removed the pending-only guard, replacing the conditional status
spread with unconditional status='active'; no test assertion was removed.

    nice -n 10 pnpm --filter backend exec jest src/tenancy-lifecycle/first-school-entitlement.spec.ts --maxWorkers=2

EXPECTED failure:

    Tests:       10 failed, 10 passed, 20 total

The restricted lifecycle case reported status restricted expected versus active
received; conclusive callbacks after restriction/suspension/cancellation also
failed. The original conditional was restored immediately. The restored coverage
run above returned `Tests:       20 passed, 20 total`.

### sibling specs (each command once)

Every row uses `nice -n 10 pnpm --filter backend exec jest <path> --maxWorkers=2`.
The last line for each is `Ran all test suites matching <path>.` with that row's
literal path substituted. Actual result lines:

| path | output |
| --- | --- |
| src/tenancy-lifecycle/subscription-activation.FR-006.spec.ts | Tests:       7 passed, 7 total |
| src/tenancy-lifecycle/subscription-activation.FR-007.spec.ts | Tests:       8 passed, 8 total |
| src/tenancy-lifecycle/subscription-activation-entitlement.FR-006.spec.ts | Tests:       13 passed, 13 total |
| src/tenancy-lifecycle/activation-offers.BP-SAAS-ACTIVATE-001.spec.ts | Tests:       12 passed, 12 total |
| src/tenancy-lifecycle/commercial-offer.FR-008.spec.ts | Tests:       15 passed, 15 total |
| src/tenancy-lifecycle/commercial-offer.FR-009.spec.ts | Tests:       7 passed, 7 total |
| src/tenancy-lifecycle/tenant-trial.FR-011.spec.ts | Tests:       5 passed, 5 total |
| src/tenancy-lifecycle/tenant-trial.FR-012.spec.ts | Tests:       4 passed, 4 total |
| src/tenancy-lifecycle/testing/offer-db.fixture.cov.spec.ts | Tests:       1 passed, 1 total |
| src/tenancy-lifecycle/tenant-subscription-terms.controller.response-shape.spec.ts | Tests:       2 passed, 2 total |

### type check, lint and source gates

    cd backend && NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit -p tsconfig.json --incremental false

Run once, exit 0. Command wrapper last line:
`ACTIVATION_TSC PASS: non-incremental backend type check`

    cd backend && nice -n 10 pnpm exec eslint src/tenancy-lifecycle/first-school-entitlement.spec.ts src/tenancy-lifecycle/activation-school-status.postgres.integration.spec.ts src/tenancy-lifecycle/subscription-entitlement.helper.ts src/tenancy-lifecycle/subscription-activation.service.ts src/tenancy-lifecycle/testing/offer-db.fixture.ts --max-warnings=0

Exit 0; wrapper last line: `ACTIVATION_ESLINT PASS: all changed backend files`.
The later explicit JSON-input typing improvement in the unrun PostgreSQL spec
was linted separately, exit 0: `ACTIVATION_PG_SPEC_ESLINT PASS`.

    nice -n 10 node scripts/check-tenancy-invariants.mjs --selftest

Last line: `selftest OK: 38 probe and ratchet cases hold`

    nice -n 10 node scripts/check-tenancy-invariants.mjs

Last line:
`tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9281 tenant-scoped calls scanned`

    nice -n 10 node scripts/check-backend-jest-mount-scope.mjs

Last line: `PASS: 7057 backend jest specs read only inside backend/ (INV-VERIFY-097)`

    nice -n 10 node --test scripts/script-tests-registered.test.mjs

Result: `ℹ pass 15`, `ℹ fail 0`; last line: `ℹ duration_ms 154.728375`.

## Inherited red (not a pass)

    nice -n 10 node scripts/security-inventories.mjs --check

Exit 1 on this tree AND the exact archived base. Matching output line:
`docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write`

Base reproduction:

    git archive 63fd42fbbc838dca07fa69c922eed210e3ab95d2 backend/src supabase/functions apps/portal/src apps/portal/functions apps/portal/public apps/marketing packages/shared/src apps/flutter/lib scripts docs/security/inventories | tar -x -C "$ACTIVATION_BASE"
    (cd "$ACTIVATION_BASE" && nice -n 10 node scripts/security-inventories.mjs --check)

Read-only inventory comparison identified only the pre-existing missing
backend/src/assets/journeys/asj-alerts-page.helper.ts hash entry (681 -> 682
inventory files; weak-shape findings unchanged). Neither that source nor the
inventory is changed here. No generator or out-of-lane inventory rewrite was
needed for this activation change. Assembly owns the inherited inventory repair.

## unrun

1. Real PostgreSQL persistence test, after its owner prepares a disposable
   loopback database named bp_job_activation_<suffix> with the committed
   migration chain. No Docker, database connection or migration replay was run
   by this worker. Exact command from the repository root:

       : "${BP_OWNED_ACTIVATION_URL:?Set the disposable loopback URL after committed-chain replay}" && BP_ACTIVATION_PROOF_URL="$BP_OWNED_ACTIVATION_URL" DATABASE_URL="$BP_OWNED_ACTIVATION_URL" nice -n 10 pnpm --filter backend exec jest src/tenancy-lifecycle/activation-school-status.postgres.integration.spec.ts --maxWorkers=2

   An absent proof URL is not SQL success; use the explicit command above, not
   the file's admission-only fallback. Replaying the committed chain in PGlite
   and performing the changed database write remain UNRUN as well, per the
   task-specific database deferral. This test is real Prisma/PostgreSQL proof,
   not a claim that PGlite and Prisma were integrated here.

2. Full module coverage/comparison including repo-contract tests, for the owner
   of the broader lane (same selector required on both source trees):

       nice -n 10 pnpm --filter backend exec jest src/tenancy-lifecycle --maxWorkers=2 --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --coverage --coverageDirectory="$TMPDIR/cov-tenancy-lifecycle" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='tenancy-lifecycle/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

3. Canonical whole-backend Docker run, production build, complete CI mirror,
   HTTP/browser activation-first school journey, operator ceremonies and live
   release work: outside this task's authorization; not attempted.

## follow_ups

- Spec lane: add the pending-only activation clarification and collected test to
  PLATFORM_INVARIANTS_SPEC.md without claiming release approval.
- Verification lane: execute the database proof and full-module comparison above.
- Assembly lane: repair the independently inherited crypto inventory staleness.
- Journey lane: run provision -> legitimate offer/activation -> first sign-in,
  without widening pending-school release admission. Earlier offer/step-up/
  profile/shell blockers are not fixed by this bounded change.

## LESSONS

| anomaly | instance fix | source/tool cause | class check | proof |
| --- | --- | --- | --- | --- |
| Snapshot test hid lifecycle gap | pending/pending fixture and explicit before/after assertions | testing/offer-db.fixture.ts formerly initialized active | first-school-entitlement.spec.ts; non-pending lifecycle matrix and audit rollback | expected guard-removal run 10 failures; restored run 20 passes |
| Late callback mutates lifecycle under a different lock path | acquire tenant row lock before terms CAS | subscription-activation.service.ts callback previously had no tenant lock | callback restriction/suspension/cancellation and duplicate assertions | restored first-school spec passes |
| Crypto inventory stale independently | no unrelated repair in this lane; assigned assembly follow-up | missing asj-alerts-page.helper.ts inventory entry at the exact base | canonical read-only inventory checker on both trees and unchanged-path proof | same exit-1 stale line on both |
| Terminal TMPDIR differed from runtime description | moved this job's coverage/base copies into /Users/milton/.hermes/cache/scratch and set TMPDIR explicitly | shell inherited macOS temporary directory | inspect and report actual coverage/base roots | command output gives both roots under the designated scratch directory |
| Prettier and ambiguous edit contexts | applied unique surrounding contexts and formatting; no assertion removed | long test declarations; repeated activation call text | changed-file ESLint | exit 0 on every changed backend file |
