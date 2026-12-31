# Admissions continuation R3 — J118/J119/J120

verdict: PARTIAL
base: cf329c6c92b6cc3c81003bf0ef14073fcdbdec2e
contradictions: []
commits: one continuation commit, recorded by the final command receipt; no push.

## Scope and predecessor

Read the complete assigned prompt, decision page and predecessor evidence
(module-admissions-20261222.md) before implementation. The prior commit owns the
four internal publishers and reserved migration; this continuation does not
reimplement them, edit an existing migration, add an endpoint or enable release.
The immutable signed-policy pattern remains
backend/src/lms/lms-content-policy.service.ts:99–129. The existing named-principal
issuance pattern is PrincipalCapabilitiesService.issue at
backend/src/auth/principal-capabilities.service.ts:101–127, with explicit
no-self issue at backend/src/auth/principal-grant-issue.helper.ts:40–44 and the
server-derived grantor ceiling at :46–59. No alternate grant platform was added.

Specification integrity: the current prompt's decisions and A1–A6 govern this
continuation, not the controlled draft BLUEPRINT.md. Feature 04 FR-005 and
BP-ADMISSION-CAPACITY-RESERVE-AC-001 require atomic authoritative reservations.
The accepted Q4 design binds publication and reservation to one concurrency
boundary. A reservation using a version read before waiting for that boundary
would falsify the implementation. The new deterministic interleavings detect it.

## built

- J120: the reservation caller now acquires the same tenant/school organization
  row lock as the publication service and the two INSERT guards, then selects
  the latest programme/period capacity inside a ReadCommitted transaction.
  Reference: backend/src/admissions/admissions-capacity.service.ts:90–114,169–171.
  Previously it selected the version before entering its transaction; the SQL
  guard prevented a stale write but the caller could reach that guard with a
  stale version rather than evaluate the current policy.
- J120 scope sibling: reservation replay now includes school as well as tenant
  and intent (:174–181). A foreign school's intent cannot select a foreign row;
  the existing tenant-wide intent uniqueness still refuses a collision without
  returning it or changing it.
- Four new regression cases: publication before transaction entry, publication
  while the school lock waits (including the zero-capacity refusal), absent or
  inactive school refusal, and a cross-school intent collision. The lock case
  asserts exact tenant/school wire arguments, FOR UPDATE and ReadCommitted.
- The existing whole-chain PGlite proof now also drives the real reservation
  service, reads back its persisted version/slot, and asserts exactly one scoped
  audit and one scoped outbox fact after replay. Its scope and audit adapters
  are synthetic, not proof of real grant provisioning or the audit subsystem.
- J118/J119: existing publishers and expiry-version preservation were retained
  and re-exercised, not rewritten. Their remaining shared bindings are below.

A1: no policy values or defaults were provisioned; existing no-capacity refusal
was retained. A2: existing grant consumption/no-self checks were retained; the
actual issuance registry still refuses all four unknown operations. A3/A4:
immutable history and prior version links were preserved; the broader structured
reason/effective-window part of A3 is not claimed complete (see rows_not_built).
A5: no existing records were moved/imported; no public-lead changes. A6: no
catalogue entry or release activation.

## tests

Prerequisite (root):
    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
Output: Already up to date
Output: backend postinstall: Done

Memory guard preceded heavy commands:
    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600
Example output: OK level=1 swap_rate=0p/s available=70.6GB swap_used=0.0GB

Initial failing-first diagnostic (not a committed failing-test step):
    nice -n 10 pnpm --filter backend exec jest src/admissions/admissions-capacity-publication-boundary.spec.ts --maxWorkers=2
Output: Tests:       2 failed, 2 total
Exact stale selection: Received: "capacity-v2"
Expected: "capacity-v3"
The other failure selected a foreign-school intent and answered its replay
content mismatch instead of keeping the query within the requested school.

Restored final focused coverage command (root):
    nice -n 10 pnpm --filter backend exec jest src/admissions/admissions-policy-publication.spec.ts src/admissions/fr-010-application-expiry.spec.ts src/admissions/fr-005-capacity-reservation.spec.ts src/admissions/admissions-capacity-publication-boundary.spec.ts src/admissions/admissions-capacity.service.cov.spec.ts src/admissions/admissions-capacity.controller.response-shape.spec.ts src/admissions/fr-021-admission-outbox.spec.ts --maxWorkers=2 --coverage --coverageDirectory=/Users/milton/.hermes/cache/scratch/admissions-r3.EVWCvA/current-coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='admissions/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'
Output: Test Suites: 7 passed, 7 total
Output: Tests:       109 passed, 109 total
Summary:
    Statements   : 40.52% ( 1091/2692 )
    Branches     : 27.91% ( 436/1562 )
    Functions    : 22.82% ( 84/368 )
    Lines        : 41.44% ( 1007/2430 )
Last line:
    Ran all test suites matching src/admissions/admissions-policy-publication.spec.ts|src/admissions/fr-010-application-expiry.spec.ts|src/admissions/fr-005-capacity-reservation.spec.ts|src/admissions/admissions-capacity-publication-boundary.spec.ts|src/admissions/admissions-capacity.service.cov.spec.ts|src/admissions/admissions-capacity.controller.response-shape.spec.ts|src/admissions/fr-021-admission-outbox.spec.ts.

Base comparison: archived cf329c6c92 backend under the scratch path above,
with unchanged dependencies symlinked in. Identical selector and coverage
options, using ./node_modules/.bin/jest from its backend/ directory, with
--coverageDirectory=/Users/milton/.hermes/cache/scratch/admissions-r3.EVWCvA/base-coverage.
Output: Tests:       105 passed, 105 total
    Statements   : 40.43% ( 1087/2688 )
    Branches     : 27.82% ( 434/1560 )
    Functions    : 22.82% ( 84/368 )
    Lines        : 41.36% ( 1004/2427 )
The new spec does not exist on base; the same selector collects six base specs
and seven current specs. No admissions *.repo-contract.test.ts exists. This is
selected-spec diagnostic module coverage, not full module or canonical coverage.

    TS_NODE_PROJECT=backend/tsconfig.json node docs/evidence/module-admissions-r3-checks.mjs /Users/milton/.hermes/cache/scratch/admissions-r3.EVWCvA
Output: PASS selected-spec module coverage: base=1087/2688; current=1091/2692; no decrease (not whole-module/canonical coverage)
Output: PASS capacity coverage: uncovered statements=[]; uncovered functions=[] (includes all changed production lines)
Output: PASS capacity service size: 190 lines (cap 200)

### Break and restore

Temporarily changed only the capacity caller's missing-school refusal condition
from school.length !== 1 to school.length < 0, then ran:
    nice -n 10 pnpm --filter backend exec jest src/admissions/admissions-capacity-publication-boundary.spec.ts --maxWorkers=2 --testNamePattern='refuses an inactive or absent school'
Expected failing output: Received promise resolved instead of rejected
Output: Tests:       1 failed, 3 skipped, 4 total
The filter selected one test; no .skip/.only or assertion was added/deleted.
Restored the condition before the final 109-test passing run above.

Each publisher's existing SQL refusal was independently mutated in disposable
PGlite (not on disk), by running this command once for each named kind:
    TS_NODE_PROJECT=backend/tsconfig.json nice -n 10 node docs/evidence/module-admissions-publication-persistence.mjs --mutate-sql-authority=EVIDENCE_CRITERIA
    TS_NODE_PROJECT=backend/tsconfig.json nice -n 10 node docs/evidence/module-admissions-publication-persistence.mjs --mutate-sql-authority=OFFER_TERMS
    TS_NODE_PROJECT=backend/tsconfig.json nice -n 10 node docs/evidence/module-admissions-publication-persistence.mjs --mutate-sql-authority=EXPIRY
    TS_NODE_PROJECT=backend/tsconfig.json nice -n 10 node docs/evidence/module-admissions-publication-persistence.mjs --mutate-sql-authority=CAPACITY
Every deliberately broken run emitted:
    AssertionError [ERR_ASSERTION]: Missing expected rejection.
The loop checked exit 1 for each and emitted:
    MUTATION_EXIT EVIDENCE_CRITERIA 1
    MUTATION_EXIT OFFER_TERMS 1
    MUTATION_EXIT EXPIRY 1
    MUTATION_EXIT CAPACITY 1

Restored normal run after all mutations and final persistence assertions:
    TS_NODE_PROJECT=backend/tsconfig.json nice -n 10 node docs/evidence/module-admissions-publication-persistence.mjs
Output: REPLAY failures: []
Output: PASS persistence EVIDENCE_CRITERIA: published, replayed, stale refused, immutable history, audit rollback
Output: PASS persistence OFFER_TERMS: published, replayed, stale refused, immutable history, audit rollback
Output: PASS persistence EXPIRY: published, replayed, stale refused, immutable history, audit rollback
Output: PASS persistence CAPACITY: published, replayed, stale refused, immutable history, audit rollback
Output: PASS persistence atomic facts: 8 publications, 8 audit rows, 8 outbox rows
Output: PASS persistence capacity: lower limit refused with one active reservation in slot 3; nothing cancelled or renumbered
Output: PASS PGlite serial interleaving only: publication versus reservation remains within latest capacity; stale reference refused
Output: PASS persistence reservation caller: school lock, current version, insert, audit/outbox and identical replay
Last line: PASS persistence protection: all three stores retain RLS and refuse truncate
The publication census precedes subsequent reservation/race scenarios. PGlite
serializes execution; no independent PostgreSQL contention result is claimed.

### Static receipts

From backend/:
    pnpm exec eslint src/admissions/admissions-capacity.service.ts src/admissions/admissions-capacity-publication-boundary.spec.ts src/admissions/admissions-capacity.service.cov.spec.ts src/admissions/admissions-capacity.controller.response-shape.spec.ts src/admissions/testing/admissions-capacity.spec-helper.ts src/admissions/testing/admissions-shape.spec-helper.ts --max-warnings=0
Output: PASS: touched TypeScript eslint
Initial formatter-only run: 3 problems (3 errors, 0 warnings); fixed and rerun.

    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit --incremental false -p tsconfig.json
Output: PASS: backend tsc --noEmit --incremental false -p tsconfig.json

From root:
    node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs
Output: selftest OK: 38 probe and ratchet cases hold
Output: tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9294 tenant-scoped calls scanned

    node scripts/check-backend-jest-mount-scope.mjs
Output: PASS: 7058 backend jest specs read only inside backend/ (INV-VERIFY-097)
    node --test scripts/script-tests-registered.test.mjs
Output: ℹ pass 15
Output: ℹ fail 0
Last line: ℹ duration_ms 489.3805

node --check was run on both evidence .mjs files, and git diff --check was run;
all exited zero. No canonical runner, deployment or live provider call was run.

## INHERITED RED / incomplete check

    node scripts/security-inventories.mjs --check
Both current and archived cf329c6c92 emit:
    docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write
The inventory is absent from this continuation's git diff. No inventory or
crypto source was edited. This is an inherited red, not a passing inventory gate.
The initial minimal archive lacked supabase/functions; adding the exact base's
scanner roots fixed that fixture before repeating the comparison.

    nice -n 10 npm run lint:ci
The package-wide check did not complete within the foreground tool limit:
    [Command timed out after 600s]
Exit 124. No package-wide lint pass is claimed. The changed-file eslint command
completed separately. A completed package-wide lint run remains a follow-up.

## catalogue_entries_needed / follow_ups / rows_not_built

OUT-OF-LANE: backend/src/common/capabilities/principal-capabilities.capabilities.ts
At :114–117 the metadata registry contains only its own principal operations.
assertCataloguedOperations at backend/src/auth/principal-capabilities.helper.ts:237–244
therefore refuses every publisher before PrincipalCapabilitiesService.issue can
create a grant. The local checks script invokes that real checker and outputs:
    ISSUANCE_METADATA admissions.evidence_criteria_publish: ACCESS.OPERATION.UNKNOWN Unknown operation
    ISSUANCE_METADATA admissions.offer_terms_publish: ACCESS.OPERATION.UNKNOWN Unknown operation
    ISSUANCE_METADATA admissions.expiry_policy_publish: ACCESS.OPERATION.UNKNOWN Unknown operation
    ISSUANCE_METADATA admissions.capacity_publish: ACCESS.OPERATION.UNKNOWN Unknown operation
The shared-file owner must register these four separate SCHOOL operations with
complete existing metadata conditions, without role-derived authority, and
verify issue/ceiling/no-self through the existing issuer. This file is explicitly
outside the job lane; no runtime monkey-patching/alternate issuer was introduced.

OUT-OF-LANE: backend/src/release-catalogue/** and generated contracts.
J118/J119/J120 school publishing routes/screens remain unbuilt. The task
prohibits catalogue entries and activation; adding an unmapped route would not
complete the governed path. Each operation needs a reviewed requirement and
release binding, exact named-principal authority, signed source provenance,
validated request/replay response, school CAS, audit/idempotency contract, and
explicit disabled-profile behavior before API/client integration. Capacity also
needs programme/period and the shared-lock limit refusal; expiry must retain
issued dates and evaluated-version facts. No external caller was added here.

A3 remaining schema row: the existing version schemas retain signer, grant,
signoff reference, intent and created_at, but have no separately structured
reason/effective-window/evidence-provenance fields (schema.prisma:11664–11684,
11780–11796,11844–11861). Full A3 support is not claimed. It requires an approved
additional additive migration and corresponding scoped command/replay handling.
The only reserved migration already exists and this brief forbids editing it;
no second migration path is authorized. Historical records must not be rewritten.

J121 public lead capture is deliberately not built (A5/counsel). No question
about who approves, policy values or retroactive deadlines is reopened.

regen_needed: none for this delta (no route/DTO/schema changed). Future
API work must run canonical OpenAPI/TypeScript/Dart generation in its own lanes.

migrations: [] for this delta; every existing migration remains unchanged.

## proposed_clauses

In addition to the predecessor's proposals, reservation callers MUST acquire
the shared publication/reservation school lock before selecting their capacity
version in a ReadCommitted transaction. Replay lookup MUST include tenant and
school; an intent collision must never select a different school's record.
The invariant owner assigns the canonical id and enforcement citation outside
this lane; PLATFORM_INVARIANTS_SPEC.md was not edited.

## unrun

- Real PostgreSQL contention, explicitly delegated to a later job:
    TS_NODE_PROJECT=backend/tsconfig.json nice -n 10 node docs/evidence/module-admissions-publication-persistence.mjs --postgres
  Only an isolated, loopback, already migrated bp_job_admissions_publication_*
  database via ADMISSIONS_PUBLICATION_DATABASE_URL is accepted. No URL is read
  from an .env file. This job runs neither this mode nor a migration apply.
- bash scripts/run-r124-finance-postgres-regression.sh — no schema change in
  this delta; Docker/real persistence work remains prohibited/delegated.
- node scripts/canonical-backend-verification.mjs run — orchestrator-owned
  whole-backend/Docker gate. No full-module or canonical coverage claim.
- Completed package-wide npm run lint:ci (timed out as recorded above).

## LESSONS

- Capacity version read before arbitration | moved it behind the shared lock |
  caller selected outside transaction | deterministic pause before transaction
  and at school lock | initial capacity-v2 mismatch; restored 109 tests pass.
- Replay scope omitted school | added organization_id | tenant-only intent
  lookup at old admissions-capacity.service.ts:167–170 | foreign-school intent
  test plus tenancy gate | initial content-mismatch response; restored tests pass.
- Formatter mismatches | patched three exact regions | local handwritten layout |
  changed-file eslint | initial 3 errors; restored touched TypeScript eslint PASS.
- Base inventory probe lacked scanner roots | archived exact base roots |
  minimal archive fixture | existing fail-closed scandir | initial ENOENT;
  corrected base/current both emit the same stale inventory line.
- File-tool coverage JSON truncation | parse whole JSON in local receipt script |
  minified coverage exceeds file-tool inline budget | JSON parse plus explicit
  no-uncovered assertions | receipt emits uncovered statements/functions [].
- Package lint exceeded tool limit | used completed changed-file eslint, did not
  invent a package pass | package-wide lint scans the entire backend | timeout
  remains visible as exit 124 | completion is delegated, not claimed green.
