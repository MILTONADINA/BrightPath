# PF-G2-1 R3: exception replay identity and truthful draft projection

## Authority and bounded change

The worker task's CTO ruling (2026-12-07 15:30 CST) requires keeping
`timetable.version.exception_record` registered while binding every request
field to its durable intent. This implements the actor/scope and effect identity
contract in `docs/architecture/specs/API_DESIGN_SPEC.md:35`–44 and the existing
FR-018 exception-intent contract. The catalogue requirement remains
`BP-BLUEPRINT-0515-001` / `BP-BLUEPRINT-0515-AC-001`.

`exceptionByIntent` now compares the requested draft, verified actor, expiry
instant, accommodation version and exact offering-version array, in addition to
the existing slot pair, cohort and reason. The lookup retains tenant and
resolved school predicates. Both the initial lookup and P2002 winner recovery
use the same comparison and canonical 409
`IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST` refusal. The stored fields
already exist; no schema, migration, controller, DTO or generated-client change
is needed.

The draft-read catalogue projection now says “draft header and its last
validation report only.” The read still has a slot count, not slot records. The
save-entries and validate bindings remain deferred.

## Evidence boundary

These are NestJS service/controller behavioural tests with Prisma-delegate
doubles, not PostgreSQL integration evidence. The replay double honours the
requested select and tenant/school/intent predicates. Race tests inject P2002;
they exercise winner recovery but do not prove real database contention,
transaction rollback, constraints or deployment behaviour. Real-database proof
belongs to the separate real-database tasks. This record claims neither
canonical backend verification nor code convergence, release readiness or live
activation.

## Test-first reproduction and restoration

Commands below were run from `backend/`, with
`NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"` available. All
Jest invocations used `--runTestsByPath` and `--maxWorkers=3`.

Before production edits:

    npx jest --runTestsByPath src/timetable/timetable-version-exception-replay.spec.ts src/release-catalogue/release-catalogue-timetable-draft-projection.spec.ts --maxWorkers=3
    Tests:       15 failed, 13 passed, 28 total
    R3 RED exit_code=1

The failures included draft, expiry, accommodation, offering values/count/order
and actor mismatches on both replay paths, plus the inaccurate catalogue
projection. Existing slot/cohort/reason refusal controls remained green.

After the fix and existing-spec fixture completion:

    npx jest --runTestsByPath src/timetable/timetable-version-exception-replay.spec.ts src/timetable/timetable-version-exception.service.spec.ts src/release-catalogue/release-catalogue-timetable-draft-projection.spec.ts --maxWorkers=3
    Tests:       41 passed, 41 total
    R3 GREEN exit_code=0

The existing spec change only supplies `offering_versions` in its stored-row
fixture; no existing assertion was replaced, weakened or deleted.

## Mutation evidence

Each mutation temporarily removed only the named comparison from the production
helper, then ran the complete replay spec with:

    npx jest --runTestsByPath src/timetable/timetable-version-exception-replay.spec.ts --maxWorkers=3

Expected failures, all with exit code 1:

| Removed binding | Exact result line                            | Command marker                                         |
| --------------- | -------------------------------------------- | ------------------------------------------------------ |
| Draft           | `Tests:       2 failed, 25 passed, 27 total` | `R3 MUTATION draft full-file exit_code=1 (expected 1)` |
| Expiry          | `Tests:       2 failed, 25 passed, 27 total` | `R3 MUTATION expiry exit_code=1 (expected 1)`          |
| Accommodation   | `Tests:       2 failed, 25 passed, 27 total` | `R3 MUTATION accommodation exit_code=1 (expected 1)`   |
| Offerings       | `Tests:       6 failed, 21 passed, 27 total` | `R3 MUTATION offerings exit_code=1 (expected 1)`       |
| Actor           | `Tests:       2 failed, 25 passed, 27 total` | `R3 MUTATION actor exit_code=1 (expected 1)`           |

An initial draft-mutation invocation selected the changed-draft names; it was
repeated over the complete spec as recorded above. No test source was skipped.

Restoring the inaccurate projection and running the complete projection spec:

    npx jest --runTestsByPath src/release-catalogue/release-catalogue-timetable-draft-projection.spec.ts --maxWorkers=3
    Tests:       1 failed, 1 total
    R3 MUTATION draft-projection exit_code=1 (expected 1)

Every mutation was restored before the following regression run:

    npx jest --runTestsByPath src/timetable/timetable-version-exception-replay.spec.ts src/timetable/timetable-version-exception.service.spec.ts src/timetable/timetable-version-exception.controller.response-shape.spec.ts src/timetable/BP-0515.exception-proof.spec.ts src/timetable/timetable-version-draft.service.spec.ts src/timetable/timetable-version.controllers.spec.ts src/timetable/timetable-request-identity.controllers.spec.ts src/release-catalogue/release-catalogue-timetable-draft-projection.spec.ts src/release-catalogue/release-catalogue-timetable-versions.spec.ts src/release-catalogue/release-catalogue-timetable-replay.spec.ts src/release-catalogue/release-catalogue-fr-007.spec.ts --maxWorkers=3 --verbose
    Test Suites: 11 passed, 11 total
    Tests:       145 passed, 145 total
    R3 RESTORED_REGRESSION exit_code=0

## Other checks run in this session

| Command                                                                                                                      | Exact outcome marker               |
| ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit` (background; `backend/coverage/r3-tsc.log`) | `R3 TYPECHECK exit_code=0`         |
| `npx prettier --write` then `npx eslint ... --max-warnings=0` on the six changed TypeScript files                            | `R3 FORMAT_LINT exit_code=0`       |
| `node scripts/check-spec-traceability.mjs`                                                                                   | `R3 SPEC_TRACEABILITY exit_code=0` |
| `node scripts/check-tenancy-invariants.mjs`                                                                                  | `R3 TENANCY exit_code=0`           |
| `node scripts/check-openapi-breaking.mjs`                                                                                    | `R3 OPENAPI_BREAKING exit_code=0`  |
| `TMPDIR="$PWD/backend/coverage" node scripts/check-openapi-freshness.mjs`                                                    | `R3 OPENAPI_FRESHNESS exit_code=0` |
| `node scripts/check-openapi-response-schemas.mjs`                                                                            | `R3 RESPONSE_SCHEMAS exit_code=0`  |
| `python3 scripts/code-quality-subgates.py god-files`                                                                         | `R3 GOD_FILES exit_code=0`         |

The freshness gate compiled and exported in isolation and reported:

    PASS: backend/openapi.json exactly matches a fresh deterministic export

Tenancy and response-schema checks pass their existing ratchets, not a claim of
zero repository debt. The whole backend suite was not run, as required by this
bounded task. No production or provider operation was performed.
