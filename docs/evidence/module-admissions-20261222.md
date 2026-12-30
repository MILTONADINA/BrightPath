# Admissions governed publication — J118/J119/J120

verdict: PARTIAL (internal implementation verified; not release admission or code convergence).
base: 757ad38b3d0472358f9f81e1d5fdabf37eae5473
contradictions: []

## Specification integrity and scope

The assigned prompt's 2026-12-22 decisions accept Q1–Q4 of the decision page
admissions-20261222.md supplied outside the repository. Those decisions, not a
role label or an existing consumer, authorize this bounded implementation.
The source pattern is lms-content-policy.service.ts:52–56,99–129. Feature 04
LB-07 and its school/principal signoff requirement remain the value authority.
No school policy values, approver identities or bootstrap appointments are
invented. Synthetic fixture values below have no application provisioning role.
Lead policy J121 and public capture are untouched.

Specification falsifiers: implicit administrator approval, self-grant, mutable
history, intent reuse for changed content, stale-base success, an occupied slot
above the new limit, a new reservation against a superseded capacity version,
or changed issued dates. These are tested at the boundaries described below.
Implementation falsifiers include failed audit/outbox rollback and actual SQL
constraint/trigger failures on the complete migration chain.

## built

- J118: one internal publication command for EVIDENCE_CRITERIA and OFFER_TERMS.
- J119: the same command publishes EXPIRY. The existing expiry worker remains
  unchanged; a new regression verifies later evaluations use the newer policy
  while older expiry facts and issued dates/terms retain their original values.
- J120: the same command publishes programme/period CAPACITY, refusing a limit
  below either active reservation count or the highest active slot.

The implementation is AdmissionsPolicyPublicationService.publish, registered as
an internal AdmissionsModule provider. It has no publishing controller, DTO,
route, scheduled caller or client contract. This deliberately does not claim a
usable public school configuration journey.

The command validates complete bounded inputs, locks the selected active leaf
school inside an explicit ReadCommitted Prisma transaction, rechecks the exact
operation grant, checks identical-intent replay, checks the latest version and
inserts a new version. recordAdmissionFact commits its existing audit writer and
outbox fact in that same transaction. Audit/outbox errors abort the write.
The version retains signer, grant id, signoff reference and intent. Base version
is the immutable new version minus one. Every query names tenant and school;
capacity additionally names programme and period.

Publication authority consumes access_grants plus its ISSUED event and current
revocation/window facts, not roles or tenant/platform scope. A role-bearing
row, self-issued row, missing event, revocation, absent grant, foreign school,
foreign tenant, purpose-restricted grant, or missing required MFA refuses with
one non-disclosing not-found response. Denial logs contain only fixed text.
No new grant writer or authority platform was created. The existing
PrincipalCapabilitiesService.issue / issueGrantIn path owns grantor ceiling and
no-self issue; school-named authority still has to be provisioned there.

IMPORTANT remaining binding: its operation metadata registry has not registered
these publication operations. A real issuance call is still refused before a
grant can be created. The persistence fixture inserts synthetic grant/event
rows; it does NOT establish real named-approver provisioning or release access.
Executed metadata check outputs:

    admissions.evidence_criteria_publish: ACCESS.OPERATION.UNKNOWN Unknown operation
    admissions.offer_terms_publish: ACCESS.OPERATION.UNKNOWN Unknown operation
    admissions.expiry_policy_publish: ACCESS.OPERATION.UNKNOWN Unknown operation
    admissions.capacity_publish: ACCESS.OPERATION.UNKNOWN Unknown operation

The check called assertCataloguedOperations for every PUBLICATION_CAPABILITIES
value using ts-node from backend/. It did not change the registry.

## migrations

supabase/migrations/20261222104000_admission_policy_publication.sql

- Adds matching nullable provenance fields and scoped intent unique keys to
  the three existing version stores. Nullability preserves old historical rows;
  the new INSERT trigger requires full provenance for every new publication.
- Preserves their existing RLS and browser-denial policies; creates no new table.
- Adds missing immutable history protection to admission_policy_versions and
  truncate protection to all three stores, retaining existing expiry/capacity
  update/delete guards.
- Publication and reservation INSERT guards lock the same tenant/school row.
  Publication checks count and highest slot after the lock. Reservation checks
  the exact latest programme/period capacity id after the lock, refusing a stale
  higher version. Prior reservation identity/version/slot guards remain intact.
- Never updates an issued offer or cancels/renumbers a reservation.
- Forward recovery only: disable future callers first and retain historical
  version/provenance/audit facts. Removing columns or rewriting old facts is not
  a rollback. No live or persistent-database migration apply was run.

Command: git diff --exit-code 757ad38b3d -- supabase/migrations
Evidence: PASS: every previously tracked migration remains unchanged

## tests and receipts

Prerequisite command:

    CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline

Output: Already up to date
Prisma was regenerated locally with:

    nice -n 10 pnpm --filter backend exec prisma generate

No generated tracked file is part of this change.
Memory guard preceded heavy runs:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600

For example: OK level=1 swap_rate=0p/s available=82.9GB swap_used=0.0GB

### Focused unit/regression verification and coverage

Run from repository root (coverage directories are disposable scratch outputs):

    nice -n 10 pnpm --filter backend exec jest src/admissions/admissions-policy-publication.spec.ts src/admissions/fr-010-application-expiry.spec.ts src/admissions/fr-005-capacity-reservation.spec.ts --maxWorkers=2 --coverage --coverageDirectory="$ADMISSIONS_PROOF_ROOT/current-coverage" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='admissions/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Output: Test Suites: 3 passed, 3 total
Output: Tests:       95 passed, 95 total
Last line: Ran all test suites matching src/admissions/admissions-policy-publication.spec.ts|src/admissions/fr-010-application-expiry.spec.ts|src/admissions/fr-005-capacity-reservation.spec.ts.

    nice -n 10 pnpm --filter backend exec jest src/admissions/fr-017-admissions-release-gate.spec.ts src/admissions/fr-018-admissions-capability-grants.spec.ts --maxWorkers=2

Output: Test Suites: 2 passed, 2 total
Output: Tests:       16 passed, 16 total
Last line: Ran all test suites matching src/admissions/fr-017-admissions-release-gate.spec.ts|src/admissions/fr-018-admissions-capability-grants.spec.ts.

Base coverage used the identical first selector and collectCoverageFrom options,
from an archived 757ad38b3d backend, with unchanged dependencies symlinked in:

    cd "$ADMISSIONS_BASE_PROOF/backend" && nice -n 10 ./node_modules/.bin/jest src/admissions/admissions-policy-publication.spec.ts src/admissions/fr-010-application-expiry.spec.ts src/admissions/fr-005-capacity-reservation.spec.ts --maxWorkers=2 --coverage --coverageDirectory="$ADMISSIONS_PROOF_ROOT/base-coverage" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='admissions/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Base summary:

    Statements   : 22.75% ( 588/2584 )
    Branches     : 12.11% ( 175/1445 )
    Functions    : 18.69% ( 66/353 )
    Lines        : 23.75% ( 553/2328 )

Changed-tree summary:

    Statements   : 40.36% ( 1085/2688 )
    Branches     : 27.75% ( 433/1560 )
    Functions    : 22.55% ( 83/368 )
    Lines        : 41.32% ( 1003/2427 )

This is a diagnostic comparison under selected single-spec files, NOT full
module coverage or the canonical whole-backend 99/99/99/81 gate. The newly
imported module also executes registration statements in dependent modules;
that is not evidence that those dependent journeys were exercised.
coverage-final.json was parsed for each new production file and the modified
module registration. Output:

    COVERAGE admissions-policy-publication-input.helper.ts: uncovered statements=[]; uncovered functions=[]
    COVERAGE admissions-policy-publication-store.helper.ts: uncovered statements=[]; uncovered functions=[]
    COVERAGE admissions-policy-publication.service.ts: uncovered statements=[]; uncovered functions=[]
    COVERAGE admissions-publication-grant.helper.ts: uncovered statements=[]; uncovered functions=[]
    COVERAGE admissions.module.ts: uncovered statements=[]; uncovered functions=[]
    PASS: every new publisher statement/function and module registration covered

### Real SQL persistence and break/restore proofs

    TS_NODE_PROJECT=backend/tsconfig.json nice -n 10 node docs/evidence/module-admissions-publication-persistence.mjs

This replays the whole chain in disposable PGlite, checks the existing replay
failure baseline, and drives the real publication service/store through a
Prisma-shaped SQL adapter. AuditService is a transaction-writing adapter, not
a claim of independently re-verifying the audit integrity subsystem.
Outputs from the restored final run:

    REPLAY failures: []
    PASS persistence shim: invalid identifiers refused; OR predicate accepted
    PASS persistence EVIDENCE_CRITERIA: published, replayed, stale refused, immutable history, audit rollback
    PASS persistence OFFER_TERMS: published, replayed, stale refused, immutable history, audit rollback
    PASS persistence EXPIRY: published, replayed, stale refused, immutable history, audit rollback
    PASS persistence CAPACITY: published, replayed, stale refused, immutable history, audit rollback
    PASS persistence atomic facts: 8 publications, 8 audit rows, 8 outbox rows
    PASS persistence capacity: lower limit refused with one active reservation in slot 3; nothing cancelled or renumbered
    PASS PGlite serial interleaving only: publication versus reservation remains within latest capacity; stale reference refused
    PASS persistence protection: all three stores retain RLS and refuse truncate

The atomic-fact census is taken before additional capacity/race scenarios, not
a claimed final database total. The capacity race contends a decrease to one
place against a reservation of slot 2 and accepts exactly one outcome. PGlite
serializes execution; independent PostgreSQL connections remain UNRUN.

SQL mutation commands (one disposable replay per kind):

    TS_NODE_PROJECT=backend/tsconfig.json nice -n 10 node docs/evidence/module-admissions-publication-persistence.mjs --mutate-sql-authority=EVIDENCE_CRITERIA
    TS_NODE_PROJECT=backend/tsconfig.json nice -n 10 node docs/evidence/module-admissions-publication-persistence.mjs --mutate-sql-authority=OFFER_TERMS
    TS_NODE_PROJECT=backend/tsconfig.json nice -n 10 node docs/evidence/module-admissions-publication-persistence.mjs --mutate-sql-authority=EXPIRY
    TS_NODE_PROJECT=backend/tsconfig.json nice -n 10 node docs/evidence/module-admissions-publication-persistence.mjs --mutate-sql-authority=CAPACITY

Each deliberately removes only that kind's SQL missing-grant refusal inside
its disposable PGlite. Each fails at the negative write assertion with:

    AssertionError [ERR_ASSERTION]: Missing expected rejection.

Recorded exits:

    MUTATION_EXIT EVIDENCE_CRITERIA 1
    MUTATION_EXIT OFFER_TERMS 1
    MUTATION_EXIT EXPIRY 1
    MUTATION_EXIT CAPACITY 1

The restored normal run above succeeds with all original migration guards.
There was also a source mutation: temporarily removed assertPublicationGrant
from the service and ran:

    nice -n 10 pnpm --filter backend exec jest src/admissions/admissions-policy-publication.spec.ts --maxWorkers=2 --testNamePattern='refuses invalid authority: grant'

Expected output: Tests:       4 failed, 60 skipped, 64 total
All four named publisher cases failed with:

    Received promise resolved instead of rejected

The test-name filter selected those four cases only; no .skip/.only or assertion
was added/deleted. The original service check was restored, and the unfiltered
95-test focused run above passed afterward.

### Static checks

From backend/, eslint was run on every changed TypeScript file, including the
existing expiry spec, AdmissionsModule and the capability file:

    pnpm exec eslint src/admissions/admissions-policy-publication-input.helper.ts src/admissions/admissions-policy-publication-store.helper.ts src/admissions/admissions-publication-grant.helper.ts src/admissions/admissions-policy-publication.service.ts src/admissions/admissions-policy-publication.spec-helper.ts src/admissions/admissions-policy-publication.spec.ts src/admissions/fr-010-application-expiry.spec.ts src/admissions/admissions.module.ts src/common/capabilities/admissions.capabilities.ts --max-warnings=0

Output: PASS: touched backend TypeScript eslint

From backend/:

    NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit --incremental false -p tsconfig.json

Output: PASS: backend tsc --noEmit --incremental false -p tsconfig.json

    node scripts/check-tenancy-invariants.mjs --selftest

Output: selftest OK: 38 probe and ratchet cases hold

    node scripts/check-tenancy-invariants.mjs

Output: tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9294 tenant-scoped calls scanned

    node scripts/check-backend-jest-mount-scope.mjs

Output: PASS: 7057 backend jest specs read only inside backend/ (INV-VERIFY-097)

    node --test scripts/script-tests-registered.test.mjs

Output: ℹ pass 15
Output: ℹ fail 0
Last line: ℹ duration_ms 116.109375

    node --check docs/evidence/module-admissions-publication-persistence.mjs
    git diff --check

Output: PASS: persistence probe syntax and git diff whitespace

## INHERITED RED

    node scripts/security-inventories.mjs --check

Both the changed tree and the archived 757ad38b3d base emit:

    docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write

A programmatic inventory comparison identified only the existing
backend/src/assets/journeys/asj-alerts-page.helper.ts entry. The recorded source
file count is 681 versus computed 682; finding counts remain unchanged. Both
that source and the inventory are absent from this change's diff. Comparing
base and working source with shasum -a 256 produced the same digest:

    a149c3fbdeb6e1843f6430402a195162aee8cdc06d4925ec3404ca9864b85a55

This is not a passing security-inventory gate and was not regenerated out of
lane. Its owner must reconcile the already stale inventory separately.

## catalogue_entries_needed

No catalogue entry or enabled operation was added. Each of the following needs
approved operation metadata in the existing principal grant registry AND a
separately reviewed release-catalogue binding before an external API is added:

1. admissions.evidence_criteria_publish — school-named approver-issued exact
   SCHOOL grant; signed criteria/source reference; complete allowed purposes;
   school/kind CAS; durable identical-intent replay; immutable version and audit.
2. admissions.offer_terms_publish — separate exact SCHOOL grant; signed terms
   and deadline source; school/kind CAS; immutable historical issued terms.
3. admissions.expiry_policy_publish — separate exact SCHOOL grant; signed
   deadline/accommodation/recovery/appeal source; later evaluations only;
   evaluated version retained in expiry facts; issued dates unchanged.
4. admissions.capacity_publish — separate exact SCHOOL grant; signed programme/
   period limit; count/highest-slot refusal and shared reservation concurrency
   boundary; no cancellation/renumbering; stale reservation-version refusal.

Each public binding must name its approved requirement/acceptance id, server
actor derivation, purpose/MFA/duty/delegability conditions, school-grant source,
request/replay schema, idempotency contract, audit class, surface ownership and
profile denial. Approver appointment must go through the existing grantor
ceiling/no-self path; administrator/platform roles acquire none automatically.
Do not activate any profile or public lead path as part of this handoff.

regen_needed: [] for current HTTP/client contracts (none changed).
Prisma client regeneration was executed locally. Future routes/DTOs require
canonical OpenAPI, TypeScript and Dart regeneration in their authorized lanes.

## proposed_clauses (not canonical invariant edits)

- Admissions publication versions MUST be school-signed, append-only,
  compare-and-set and identical-intent replayable, with retained grant and
  signoff provenance and atomic version/audit/outbox facts. The publishing
  capability MUST be explicit and school-scoped, independently issued to
  another principal by the school-authorized grant path, never role-derived.
- Capacity publication and reservation creation MUST share a database
  concurrency boundary. Publication MUST refuse below active count or highest
  active slot; creation MUST refuse a superseded capacity reference. Neither
  publication nor refusal may cancel or renumber a prior reservation.
- Deadline-policy publication MUST affect subsequent evaluations without
  rewriting issued dates or earlier evaluated-version facts.

The invariant owner must assign free canonical ids and approve enforcement
citations; this job is forbidden from editing PLATFORM_INVARIANTS_SPEC.md.

## follow_ups / unrun

- Governed API integration and named-approver issuance metadata remain
  outstanding. There is no production-reachable publishing endpoint in this
  change. Keep all Admissions release profiles refused pending catalogue and
  separate admission review.
- Real contention proof is WRITTEN but UNRUN. On a fresh, job-owned, loopback,
  already-migrated database named bp_job_admissions_publication_*, with its URL
  provided as ADMISSIONS_PUBLICATION_DATABASE_URL (never print/read .env), run:

      TS_NODE_PROJECT=backend/tsconfig.json nice -n 10 node docs/evidence/module-admissions-publication-persistence.mjs --postgres

  This mode refuses non-loopback or non-job-named targets and applies no
  migrations. It uses a pool capped at three independent connections. It must
  not be pointed at a shared stack, staging or hosted service.
- UNRUN: bash scripts/run-r124-finance-postgres-regression.sh
  The task forbids Docker and persistent migration apply. The generic real
  PostgreSQL regression is therefore delegated, not reported as passing.
- UNRUN: node scripts/canonical-backend-verification.mjs run
  Orchestrator-owned Docker/whole-backend gate, excluded by this task.
- Full module/whole-backend coverage and deployment readiness are unclaimed.
- The inherited crypto inventory reconciliation belongs to its existing owner.

## LESSONS

- Whole-chain fixture lacked the required school/profile pair | inserted
  organization and schools row in one CTE | persistence fixture originally
  inserted only organizations | existing assert_organization_school_pair()
  is the earliest class check | original: error: non-group organization must
  have exactly one school profile; restored: all four persistence PASS lines.
- Audit fixture lacked public.users | inserted the synthetic publisher there |
  auth.users alone does not satisfy audit_logs_user_id_fkey | the existing FK
  catches the class | original: error: insert or update on table "audit_logs"
  violates foreign key constraint "audit_logs_user_id_fkey"; restored: PASS
  persistence atomic facts: 8 publications, 8 audit rows, 8 outbox rows.
- SQL adapter treated OR as a column | handle OR before the identifier refusal |
  whereSql ordering | explicit invalid-column and valid-OR assertions | PASS
  persistence shim: invalid identifiers refused; OR predicate accepted.
- Mock accepted another principal's grant | predicate mock on grant id and
  principal id, expect reauthorization refusal before replay | test-double
  fidelity, not production grant logic | exact grant predicate assertions and
  foreign-principal replay refusal | focused 95-test run passes.
- require-await lint failures in test doubles | removed misleading async from
  synchronous doubles | fixture methods contained no await | existing ESLint
  require-await check | initial: 9 problems (9 errors, 0 warnings); restored:
  PASS: touched backend TypeScript eslint.
- Tool cwd persisted after backend commands | used absolute file paths and
  explicit command workdir | terminal/file tool cwd is shared | missing-file
  refusal caught backend/backend path before any write | all committed paths
  are checked against the lane before commit. Runtime TMPDIR also differed
  from the advertised scratch root; the temporary archive was moved to the
  explicit /Users/milton/.hermes/cache/scratch/admissions-proof.Fj7ZBP root.
