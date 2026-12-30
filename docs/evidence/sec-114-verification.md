# SEC-114 — learner-batch commit number opacity

Verdict: DONE for the bounded learner-batch lane, by fail-closed containment of
non-standalone commits. This does not implement multi-school learner creation,
close the wider single-entry/import surfaces, certify a release or claim live status.
Base: `1e0d2dc6957d6e3f135b6f129f9caef3ca42e541`.

## Confirmed defect and scope

On the base checkout:

- `backend/prisma/schema.prisma:6841` defines the student key as
  `(tenant_id, admission_number)`, wider than the school authorization boundary.
- `backend/src/enrollments/learner-batch/learner-batch-item-commit.helper.ts:118-130,181-198`
  scopes the membership-mode read to the school, then inserts the raw learner number.
- `backend/src/enrollments/learner-batch/learner-only-item-helper.ts:20-27,47-59`
  does the same in learner-only mode.
- `backend/src/enrollments/learner-batch/learner-batch-chunk.helper.ts:73-99`
  maps P2002 to `conflicted / ENROLMENT.BATCH.CONTENTION`. An unused number instead
  commits. The new regression reproduced this with the production chunk and item
  helpers and a predicate-evaluating store that enforces the existing tenant-wide key.

Existing INV-TENANCY-097 protects reads but explicitly does not promise equal
write outcomes (`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:3625-3635`).
The containment follows the already approved standalone scope, not an invented
identifier encoding or relaxed constraint: LB-06-F07, in
`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:147-157`, specifies one
root organization that is itself the leaf; group topology is for a later network
profile. ADR-006 decision 4 defines that root/leaf distinction.

## Change and acceptance

`learner-batch-item-commit.helper.ts:77-109` now checks the tenant's topology in
each pending item's Serializable transaction, before any number-dependent read,
section lookup or student insertion. A bounded two-row organization query admits
only exactly one organization, equal to the batch school, of type `school` and
with no parent. Missing, foreign, group, non-root, wrong-school and multi-org
shapes all produce the existing `rejected / ENROLMENT.BATCH.TARGET_INVALID` with
null effect/student/enrollment ids. The shared recorder retains the outcome,
rejected counter and redacted audit in the same transaction.

Both learner-only and legacy membership-mode helpers share this check. Approved
standalone creation, same-school duplicate/status rules, terminal-item replay,
read scoping, unique constraints and genuine write-contention handling are
unchanged. Validation remains advisory and no-write. All pending group items
are refused independently of the candidate number; this deliberately contains
rather than enables group imports.

The regression is
`backend/src/enrollments/learner-batch/learner-number-commit-opacity.SEC-114.spec.ts`.
Its 13 cases include both modes, sibling/absent/foreign parity with a unique-key
write double, invalid topology, standalone creation and duplicates, foreign-tenant
metadata exclusion, topology rechecks and terminal replay. Student storage in
Jest is a double, not real PostgreSQL concurrency evidence.

## Failing / restored proof

The guard and its call were removed with a targeted patch. Before the failing
run, `git diff --exit-code -- backend/src/enrollments/learner-batch/learner-batch-item-commit.helper.ts`
exited zero, proving the production helper was exactly the base version.
The helper was then restored by patch; no git reset/restore/checkout was used.

Both runs executed, after the memory guard:

    nice -n 10 pnpm --filter backend exec jest src/enrollments/learner-batch/learner-number-commit-opacity.SEC-114.spec.ts --maxWorkers=2

Expected failure:

    Test Suites: 1 failed, 1 total
    Tests:       9 failed, 4 passed, 13 total

The diff reported `ENROLMENT.BATCH.CONTENTION` and `conflicted` for the sibling
number rather than the expected uniform refusal. Last command output line:

     ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL  Command failed with exit code 1: jest src/enrollments/learner-batch/learner-number-commit-opacity.SEC-114.spec.ts --maxWorkers=2

Restored pass:

    Test Suites: 1 passed, 1 total
    Tests:       13 passed, 13 total

Last line:

    Ran all test suites matching src/enrollments/learner-batch/learner-number-commit-opacity.SEC-114.spec.ts.

## Module comparison and changed-line coverage

Before any tests, dependency synchronization ran from the root:

    CI=true timeout 300 nice -n 10 pnpm install --frozen-lockfile --prefer-offline

Output: `Already up to date`; last line: `Done in 30.1s`.

The identical selector below includes both `*.spec.ts` and
`*.repo-contract.test.ts`. It selected no integration/database/browser suite.
`<coverage>` was the base or fixed directory under the recorded scratch root.
No threshold, exclusion, configuration or ratchet was edited.

    nice -n 10 pnpm --filter backend exec jest src/enrollments --maxWorkers=2 --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --coverage --coverageDirectory=<coverage> --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='enrollments/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Base (before any source/test edit):

    Statements   : 96.48% ( 2304/2388 )
    Branches     : 82.2% ( 961/1169 )
    Functions    : 98.34% ( 415/422 )
    Lines        : 96.9% ( 2127/2195 )
    Test Suites: 73 passed, 73 total
    Tests:       880 passed, 880 total

Fixed:

    Statements   : 96.48% ( 2306/2390 )
    Branches     : 82.29% ( 967/1175 )
    Functions    : 98.34% ( 416/423 )
    Lines        : 96.9% ( 2129/2197 )
    Test Suites: 74 passed, 74 total
    Tests:       893 passed, 893 total

Both last lines: `Ran all test suites matching src/enrollments.`

Scratch root: `/Users/milton/.hermes/cache/scratch/sec-114.VeppbR`.
A scratch coverage audit reads both real `coverage-final.json` files and the
zero-context diff. Command:

    python3 "$SEC114_TMP/coverage-audit.py" "$PWD" "$SEC114_TMP"

Output:

    SEC114 module statements: base=2304/2388 (96.482412%), fixed=2306/2390 (96.485356%), nondecreasing=PASS
    SEC114 changed-source coverage: PASS; 3 statements and 2 functions exercised; uncovered changed lines=none
    SEC114 changed-source statement lines: 77,99,104

The other changed production file contains only a comment adjustment. No changed
production statement is dependent on an unrun integration spec. Module diagnostic
coverage is not the authoritative whole-backend 99/99/99/81 receipt.

## Persistence proof

Executed the committed in-lane probe, not Docker or a remote database:

    node --check docs/evidence/sec-114-persistence-probe.mjs
    nice -n 10 node docs/evidence/sec-114-persistence-probe.mjs

The probe replays the complete committed chain using the repository's PGlite
replay helper, keeps all CHECK/FK/trigger enforcement, writes the new refusal's
item fields/counter/audit as `service_role`, then reads them back. It verifies
storage compatibility; it does not run the NestJS transport or Prisma query engine.

    SEC114 PGlite replay PASS: 734 migrations, 0 failures
    SEC114 PGlite refusal PASS: learnerOnly=false, item + counter + audit persisted as service_role
    SEC114 PGlite refusal PASS: learnerOnly=true, item + counter + audit persisted as service_role

The final line above is the probe's last output line.

## Other checks executed

Every heavy check was preceded by:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600

All memory guard runs returned `OK`, not HIGH. Host test parallelism was two.

- From `backend/`: `nice -n 10 npm run lint:ci && printf 'SEC114 backend lint:ci PASS\n'`
  Last line: `SEC114 backend lint:ci PASS`.
- From `backend/`, once:
  `NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 npx tsc --noEmit -p tsconfig.json --incremental false && printf 'SEC114 backend typecheck PASS (incremental=false)\n'`
  Last line: `SEC114 backend typecheck PASS (incremental=false)`.
- `nice -n 10 node scripts/check-tenancy-invariants.mjs --selftest && nice -n 10 node scripts/check-tenancy-invariants.mjs`
  Output: `selftest OK: 38 probe and ratchet cases hold`.
  Last line: `tenancy invariants: 529 findings (TENANCY-001=522, TENANCY-002=7); 207 current / 207 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9272 tenant-scoped calls scanned`.
- `nice -n 10 node scripts/security-inventories.mjs --check`
  Last line: `security inventories: current`.
- `nice -n 10 node scripts/check-backend-jest-mount-scope.mjs`
  Last line: `PASS: 7003 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
- `nice -n 10 node --test scripts/script-tests-registered.test.mjs`
  Output: `ℹ pass 15`, `ℹ fail 0`; last line: `ℹ duration_ms 218.18075`.
- `git diff --check`: exited zero, no output.

## regen_needed

None: no route, DTO, response shape, operation catalogue or generated file changed.
The existing refusal vocabulary is reused, and callers need no new request fields.

## Follow-ups outside the lane

1. `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`: integrate the proposed
   clause below with an orchestrator-assigned id; do not weaken INV-TENANCY-097.
2. `backend/prisma/schema.prisma:6841` and a new reviewed file under
   `supabase/migrations/`: before enabling a network profile, decide and implement
   school-scoped learner-number uniqueness, update every natural-key consumer,
   then replace this containment with an independently verified group import.
   Do not just remap P2002, fabricate a successful effect, encode the stored
   admission number or drop uniqueness.
3. `backend/src/learner-onboard/learner-onboard.helper.ts:195-214`,
   `learner-onboard.service.ts:116-125` and
   `learner-onboard-write.helper.ts:119-125`: single-entry validation explicitly
   probes other schools and commit maps uniqueness to a conflict. This parallel
   surface is not changed or claimed fixed here.
4. `backend/src/students/students-import-row.service.ts:73-80`: legacy import
   maps P2002 to a conflict. Review its admission/release reachability and the
   wider `backend/src/students/**` student-creation paths before network enablement;
   this is a source-level follow-up, not a dynamically confirmed new finding.

In-lane sibling sweep: learner-only and legacy composite creation share the new
check. The separate `enrolment-batch/enrolment-batch-item.helper.ts:88-101` reads
an existing learner by id + tenant + school + number and creates membership,
not a student, so it does not reach this admission-number unique write.
`enrollments-mutations.service.ts:81-94` handles an enrollment unique race, not
student creation. Neither path was changed.

### Proposed invariant clause (no id allocated in this lane)

Learner-number commit outcomes MUST NOT disclose out-of-scope number existence.
A learner-creation/import operation whose database identifier uniqueness spans a
wider scope than the actor's school MUST NOT expose number-dependent success,
conflict or indeterminate distinctions about another school. Until a reviewed
school-scoped identifier contract exists, a standalone-only operation MUST verify
its supported tenant/root/leaf topology inside every pending item's transaction
and uniformly refuse unsupported topology before any learner-number lookup or
insert. Missing or ambiguous topology fails closed. Existing uniqueness, local
duplicate/status checks, per-item atomic outcomes, counters, audit and terminal
replay remain enforced. Falsified by sibling, absent or foreign numbers producing
different outcome/code/effect projections for the same unsupported school, by
creation outside the supported topology, or by a changed committed item on replay.
Enforced by the SEC-114 Jest regression above; the in-lane PGlite probe verifies
the refusal's persistence shape. Neither is evidence of live deployment.

## unrun

- `node scripts/canonical-backend-verification.mjs run`: requires Docker and the
  whole backend suite, prohibited in this worker; the orchestrator owns it.
- `node scripts/canonical-backend-verification.mjs check`: no canonical receipt
  was created by this worker, so no canonical closure claim is made.
- `bash scripts/ci-local-gates.sh`: whole-gate execution belongs to the concurrent
  merge-train preflight and is prohibited in this job.

## LESSONS

Anomaly | Instance fix | Tool cause | Class check | Proof
--- | --- | --- | --- | ---
Tenant-wide uniqueness defeated school-scoped reads | Refuse unsupported topology before number access | learner-batch-chunk.helper.ts:73-99 classified a scoped-read collision as ordinary contention; prior INV-TENANCY-097 tests explicitly doubled creation without uniqueness | Predicate-evaluating store plus tenant-key collision double through real chunk | guard removed: 9 failures; restored: 13 passes
Hand-formatted additions differed from repository formatting | Applied the reported formatting patches, no suppressions | backend/eslint.config.mjs:13,45 requires Prettier formatting | Full per-package lint:ci | initial changed-file lint: 11 errors, 0 warnings; full lint after correction: SEC114 backend lint:ci PASS
Live TMPDIR differed from the advertised Hermes scratch root | Moved the owned coverage directory to Hermes scratch and exported TMPDIR explicitly before further artifacts | job prompt.md:146 used the live TMPDIR while runtime context named a different scratch location | Explicit scratch-root validation in the final evidence audit | initial SEC114_TMP was under /var/folders; final artifact root is /Users/milton/.hermes/cache/scratch/sec-114.VeppbR
