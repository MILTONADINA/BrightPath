# R-H — Existing-roster HTTP/controller-boundary proof

Status: VERIFIED for the bounded local HTTP proof, not closure of item 3c or a
canonical/backend-wide verification or release claim.

## Scope and authority

Roadmap item 11: advances owed item 3c and BP-ENROLMENT-CREATE-AC-001's
existing-roster HTTP leg only; item 3c remains PARTIAL.

This is engineering evidence for profile operation row 21
(`BP-ENROLMENT-CREATE-001`,
`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:108`). It does not
settle any register/global-AC/preflight cell, reclassify the rejected parent, or
satisfy row 55 (`BP-ENROLMENT-BATCH-001`). Rows 50/51 (learner onboarding), the
accepted-offer admissions journey, independent review, owner qualification of AC
0470-R04, and release/signature authority are unchanged.

Source baseline: `5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1` on
`feature/p11-existing-roster-http-proof-20261206`. `git status --short` was
empty before editing; `git rev-parse HEAD` returned that baseline. This evidence
and the new spec are intended to be committed together; no production source or
generated contract changes are needed.

The task premises were checked against:

- `docs/product/PRODUCT_SPEC.md:1035`: the parent acceptance criterion requires
  one membership or a typed refusal without orphan records.
- `docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:174-198`:
  delegated Q14 keeps the existing-roster OR accepted-offer routes; Q15
  specifies policy-v1 statuses `active`, `admitted`, `enrolled`, excluding
  ended/archived target periods.
- `docs/evidence/profile-r2-owed-before-signature-20261202.md:47-66`: item 3c
  requires HTTP and concurrency evidence plus independent review and governed
  qualification. Its historical period-gap description is not current
  implementation evidence: the baseline already has `enrolment-period.helper.ts`
  and `BP-ENROLMENT-CREATE-001.period-state.spec.ts`.
- `backend/src/enrolment-create/BP-ENROLMENT-CREATE-001.existing-roster.spec.ts`:
  the previous proof calls real services, not HTTP routing or DTO validation.
- `backend/src/app-setup.ts:152-157`: production uses `BrightPathValidationPipe`
  and prefix `api/v1`. The fixture uses that same pipe class and prefix, not an
  independently configured generic validation pipe.

The unqualified admissions-only wording at `PRODUCT_SPEC.md:10316` is not
repaired or treated as authorization to delete either route. This bounded test
addition makes no product decision.

## Boundary exercised and doubles

New file:
`backend/src/enrolment-create/BP-ENROLMENT-CREATE-001.existing-roster.http.spec.ts`.

Real components: Nest testing-module dependency injection, Express JSON/HTTP
routing, both `POST /api/v1/enrolment-prerequisites` and
`POST /api/v1/enrolment-memberships`, the production controllers and DTO
metadata, `BrightPathValidationPipe`, `SchoolCapabilityGuard`,
grant-resolution/catalogue helpers, `EnrolmentPrerequisiteService`,
`EnrolmentCreateService`, and their transaction/policy/prerequisite/period/view
helpers. Requests use Supertest against the local test application's HTTP
server, not direct controller calls. No external network service is used.

Doubles (not integration claims):

- `SupabaseGuard` is replaced with a fixed test-only bearer-header/principal
  fixture. Its 401 controls prove only this fixture boundary;
  JWT/provider/BFF/session authentication is not proved.
- Prisma is a plain injected delegate object, never a constructed/connected
  Prisma client. Grant/revocation reads are canned storage responses;
  organization reads filter a small fixture set. The real grant resolver and
  school guard still decide capability/school scope.
- `enrolmentShapeTx` supplies equality-predicate in-memory tables.
  `$transaction` invokes its callback; `$executeRaw` does not run SQL. There is
  no rollback implementation, PostgreSQL advisory/row lock, trigger, constraint,
  RLS, capacity arbiter, or cross-connection concurrency. Sequential table
  changes between requests are not database races.
- `AuditService.logAwait` is a call-count/argument spy, not durable audit
  storage. Positive tests verify the server-derived tenant, actor, school, and
  prerequisite ID are passed with the transaction; replay/refusal tests verify
  no additional audit call.
- This is not AppModule/global-interceptor/release-guard activation, a
  browser/native journey, a canonical backend receipt, or a release-readiness
  claim. Responses are the controllers' raw views/default Nest exception bodies
  in the isolated fixture, not the complete production response envelope.

## Executed assertions

The focused file contains 31 cases:

- Three positive prerequisite-to-membership journeys, independently pinning each
  Q15 allowed status. Each yields one prerequisite and exactly one membership,
  consumes that prerequisite for the returned membership, derives tenant/actor
  from the fixture principal, and leaves the existing learner unchanged.
- Sequential same-intent prerequisite and membership replay returns the same
  response and preserves the entire table snapshot and audit count. Changed
  content under either intent is refused with existing
  `ENROLMENT_INTENT_REUSED`.
- A consumed prerequisite under a second membership intent and a well-formed but
  absent prerequisite are refused with existing
  `ENROLMENT_PREREQUISITE_NOT_AUTHORIZED` without an effect.
- Ten after-authorization controls change one fixture predicate before
  membership creation: withdrawn learner, other-school learner, other-tenant
  learner, soft-deleted learner, unpublished policy, policy excluding
  `EXISTING_ROSTER`, other-school cohort, superseded cohort, ended period,
  archived period. Every refusal preserves the entire post-change table snapshot
  and audit count, creates zero memberships, and leaves the authorized
  prerequisite unconsumed.
- Unpublished policy also refuses prerequisite authorization itself with zero
  record/audit effects.
- Five DTO controls reject malformed UUIDs on both routes, a timestamp in the
  date-only field, a body-supplied `created_by`, and an unknown field. They
  assert the exact existing validation code and field path, zero transaction
  calls, and no storage/audit effect.
- Two fixture-authentication 401 controls, two missing-grant 403 controls, two
  sibling-school-target 403 controls, and one supplied-foreign-tenant 403
  control all stop before any transaction or effect.

Other-school learner/cohort misses remain ordinary 404 `NotFoundException`
responses. This proof does not invent a machine refusal code for them or close
the outstanding refusal-contract question. Existing conflict/period/validation
codes are asserted as implemented; no public contract is changed.

## Session execution evidence

Working directory for backend commands: `backend/`. Installed commands returned
`v26.14.0` (`node --version`) and `9.15.4` (`pnpm --version`). Test workers are
capped at three. Logs are local diagnostic artifacts under ignored
`backend/dist/r-h-proof.zMV21s/`; the stable result lines are retained below.
`NODE_PATH` was set to the prepared
`node_modules/.pnpm/tslib@2.8.1/node_modules` path.

Focused command (run before mutation and again after restoration):

```sh
pnpm exec jest --maxWorkers=3 --runTestsByPath src/enrolment-create/BP-ENROLMENT-CREATE-001.existing-roster.http.spec.ts
```

Restored output (`http-restored.log`), command exit 0:

```text
HTTP_RESTORED_EXIT_CODE=0
Test Suites: 1 passed, 1 total
Tests:       31 passed, 31 total
Snapshots:   0 total
```

Mutation proof: temporarily imported `enrolment-prerequisite-policy.helper` as
`membershipPolicy` in the new spec and replaced
`assertLearnerStatusPermitsMembership` with a resolving Jest spy in
`beforeEach`. No production file or assertion was edited. Ran the same full
focused command, without test-name filtering or skips. The withdrawn-learner
HTTP case then failed at its 409 assertion:

```text
HTTP_STATUS_MUTATION_EXIT_CODE=1
    expected 409 "Conflict", got 201 "Created"
Test Suites: 1 failed, 1 total
Tests:       1 failed, 30 passed, 31 total
```

The temporary import/spy was removed. The restored run above is separate
positive evidence. This is a runtime guard-ablation mutation at the imported
helper seam, not a PostgreSQL mutation or mutation-score receipt.

Repeated the same ablation and restoration once more with unredirected command
output for the audited command log. The full focused command again produced
`Tests:       1 failed, 30 passed, 31 total`, the same 409/201 mismatch, and
`HTTP_STATUS_MUTATION_REPEAT_EXIT_CODE=1`. After removing the spy/import, the
same command returned `Tests:       31 passed, 31 total` and
`HTTP_RESTORED_REPEAT_EXIT_CODE=0`, with no worker-exit warning in that run.

Sibling preservation command:

```sh
pnpm exec jest --maxWorkers=3 --runTestsByPath src/enrolment-create/BP-ENROLMENT-CREATE-001.existing-roster.spec.ts src/enrolment-create/BP-ENROLMENT-CREATE-001.controller.spec.ts src/enrolment-create/BP-ENROLMENT-CREATE-001.prerequisite.spec.ts src/enrolment-create/BP-ENROLMENT-CREATE-001.period-state.spec.ts src/enrolment-create/FR-022.spec.ts src/enrolment-create/FR-022.application-refusal.spec.ts src/enrolment-create/enrolment-create.controller.response-shape.spec.ts src/enrolment-create/enrolment-prerequisite.controller.response-shape.spec.ts
```

Output (`sibling-regression.log`), exit 0: `Test Suites: 8 passed, 8 total` and
`Tests:       44 passed, 44 total`. That run also emitted:

```text
A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.
```

Repeated the exact eight paths with `--detectOpenHandles --maxWorkers=3`
(`sibling-handles.log`):

```text
SIBLING_HANDLES_EXIT_CODE=0
Test Suites: 8 passed, 8 total
Tests:       44 passed, 44 total
```

The diagnostic rerun emitted no open-handle report. The cause of the first
warning is not established; it is not silently discarded or claimed fixed. No
existing spec needed an edit and no assertion was replaced.

A later focused run with `--verbose --maxWorkers=3 --runTestsByPath` on the new
file also returned exit 0 and `Tests:       31 passed, 31 total`, but emitted
the same worker-exit warning (`http-final.log`, `HTTP_FINAL_EXIT_CODE=0`).
Repeated that file with `--detectOpenHandles --maxWorkers=3 --runTestsByPath`:

```text
HTTP_HANDLES_EXIT_CODE=0
Test Suites: 1 passed, 1 total
Tests:       31 passed, 31 total
```

This focused diagnostic run (`http-handles.log`) emitted no open-handle report.
The warning's cause remains unestablished; a clean diagnostic run is not proof
of its cause or permanent resolution.

Formatting/lint:

- `pnpm exec prettier --write src/enrolment-create/BP-ENROLMENT-CREATE-001.existing-roster.http.spec.ts`
  ran before
  `pnpm exec eslint src/enrolment-create/BP-ENROLMENT-CREATE-001.existing-roster.http.spec.ts --max-warnings=0`.
- Lint output: `FOCUSED_ESLINT_EXIT_CODE=0`.

Repository-root checks (each command ran in this session):

| Command                                           | Exit code | Actual output line                                                                                                                                                                                             |
| ------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node scripts/check-spec-traceability.mjs`        | 0         | `spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified` followed by `PASS`                                                               |
| `node scripts/check-tenancy-invariants.mjs`       | 0         | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned` |
| `node scripts/check-openapi-breaking.mjs`         | 0         | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          |
| `node scripts/check-openapi-response-schemas.mjs` | 0         | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`                                                                                                                |

The tenancy and schema checks accept their existing recorded debt; these are not
zero-finding/zero-omission claims. No baseline, floor, exception, or ratchet was
changed.

### Production typecheck and OpenAPI freshness

The commands use retained logs and explicit absolute log paths after an initial
shell-environment issue.

- `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc -p tsconfig.build.json --noEmit`
  ran in the background with a 900-second tool timeout and completed with
  `BACKEND_TSC_EXIT_CODE=0`. `tsc.log` contains no diagnostics. The production
  tsconfig excludes specs: this check does not independently typecheck the new
  Jest file.
- `node scripts/check-openapi-freshness.mjs` ran with an empty inherited
  application environment (`env -i`, retaining only PATH/HOME/TMPDIR/NODE_PATH).
  The checker supplies its own public placeholder export environment and
  builds/exports in a fresh directory under the ignored diagnostic directory.
  This avoids reading repository `.env` files; no schema regeneration is needed
  for a test-only change.

OpenAPI freshness completed with exit 0 (`OPENAPI_FRESHNESS_EXIT_CODE=0`). The
retained log contains:

```text
PASS: backend/openapi.json exactly matches a fresh deterministic export
```

### Retained setup failures

These are not successful proof runs:

- The first new-spec run exited 1 with
  `TypeError: Cannot read properties of undefined (reading 'start')`: inheriting
  the PrismaService prototype also inherited lifecycle hooks. The fixture was
  corrected to a plain injected delegate object, so no Prisma lifecycle/database
  connection runs.
- The next run exited 1 (`Tests:       3 failed, 24 passed, 27 total`) because
  three new expected validation-code literals were misspelled. Checked
  `common/errors/error-codes.ts:425` and corrected them to existing
  `VALIDATION.FIELD_INVALID`; no production code or assertion was removed.
- The initial background typecheck wrapper could not expand the foreground-only
  log-directory variable: `zsh:2: read-only file system: /tsc.log`,
  `BACKEND_TSC_EXIT_CODE=1`. It did not run TypeScript. The replacement command
  uses the explicit absolute log path.

## Remaining evidence and completion limits

Real PostgreSQL locking/concurrency, transaction rollback under partial
conversion failure, last-seat/capacity races, independent review of both
enrolment routes, governed qualification of AC 0470-R04, and competent parent
reclassification remain outside this HTTP-only proof. Row 55 batch evidence does
not follow automatically from the parent tests. No
preflight/register/requirement cell is marked met, no canonical verification
receipt is asserted, and no release/profile signing or production action is
performed.

The source-bound test artifact has SHA-256
`c64d4314edfd8173d8d052e9620be1dc9235389043615a1d36cb0cf1a4d44663`
(`shasum -a 256 backend/src/enrolment-create/BP-ENROLMENT-CREATE-001.existing-roster.http.spec.ts`).
Recovery is removal/reversion of this test/evidence-only change; no data
migration or runtime rollback is needed.
