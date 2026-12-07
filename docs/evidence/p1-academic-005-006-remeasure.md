# T7 — Academic degraded/date acceptance remeasurement

## Scope and authority

This is fresh, local engineering evidence for roadmap item 8, limited to the
named AC-005/AC-006 selections for profile rows 16 and 17. It is not a signed
receipt, register-cell settlement, independent review, canonical backend
receipt, preflight-row closure, or release/admission authorization.

- Source commit: `f6c382cbaa858222b436611c415dac76c41bf364` (HEAD and
  `origin/dev` at the start).
- Branch: `feature/p8-academic-ac-remeasure-20261206`.
- Worktree:
  `/Users/milto/Projects/BrightPath-runtime/work/w-p8-academic-ac-remeasure-1206`.
- Session date: 2026-12-06 local; UTC measurement date: 2026-12-07.
- Environment observed here: Darwin arm64, Node `v26.14.0`, pnpm `9.15.4`, Jest
  `30.5.2`, Vitest `4.1.12`, TypeScript `5.9.3`.
- Initial tracked/untracked Git status was clean. Temporary mutations were
  restored before the final passing selections and final typecheck. No
  production or test-source change is retained.

Authority and premise checks:

- `docs/product/PRODUCT_SPEC.md:800-801` defines degraded/indeterminate states,
  durability boundaries, and authoritative school-date semantics.
- `features/feature-24-locale-policy.md:75-78` declares durable intent replay
  and the feature's online-only boundary; no generic offline queue is
  authorized.
- `docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:18-72`
  records APPLIES provenance for all four cells, expressly without a signature
  or canonical settlement.
- `docs/evidence/profile-r2-owed-before-signature-20261202.md:31-45` separates
  engineering evidence, independent review, competent durable receipts and owner
  settlement. This remeasurement supplies the engineering test results only; it
  does not supply the other acts.
- All three planner-named test paths exist and ran on this tree. The measured
  selections contain 10 backend replay tests, 8 backend school-date tests and 5
  portal component tests. No older result was used as a measurement.

The falsification checks are executable: removing the stored-intent semantic
binding, replacing the configured timezone with UTC, and reversing the portal's
lost-response classification each made existing assertions fail. See mutations
below. These checks challenge the selected implementation behaviors; they do not
validate a whole release specification or a real deployment.

## Commands, files and observed results

All paths below are repository-relative unless a working directory is stated.
Raw local diagnostics live in the ignored directory
`backend/coverage/p1-academic-005-006.S83nr9/`. They are not a canonical or
signed receipt and are not committed; this document retains the measured
summaries, case-to-operation mapping, limitations and report digests.

Every test command below used `--maxWorkers=3`. Test output was captured with
`set -o pipefail`, `2>&1 | tee <log>`, followed by capturing `$?`, printing the
named exit-code line and exiting with that code. Only exit code 0 is PASS.

### Backend selections: baseline and restored source

Working directory: `backend/`. The verified tslib directory was supplied as:

```bash
export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"
```

Baseline command:

```bash
pnpm exec jest --maxWorkers=3 --runTestsByPath src/locale-policy/locale-policy.AC-005.replay.spec.ts src/locale-policy/locale-policy.AC-006.school-date.spec.ts --verbose --json --outputFile=coverage/p1-academic-005-006.S83nr9/backend-baseline.json
```

Observed baseline output, exit code 0:

```text
Test Suites: 2 passed, 2 total
Tests:       18 passed, 18 total
Snapshots:   0 total
Time:        3.082 s
BACKEND_BASELINE_EXIT_CODE=0
```

After restoring both backend mutations, the same selection ran with
`--outputFile=coverage/p1-academic-005-006.S83nr9/backend-restored.json`.
Observed restored output, exit code 0:

```text
Test Suites: 2 passed, 2 total
Tests:       18 passed, 18 total
Snapshots:   0 total
Time:        2.682 s, estimated 3 s
BACKEND_RESTORED_EXIT_CODE=0
```

The runner JSON was parsed and its assertion counts checked against the reported
counts, rather than inferring per-file results from the aggregate:

```text
REPORT backend-restored.json: success=True passed=18 failed=0 pending=0 total=18
FILE locale-policy.AC-006.school-date.spec.ts: status=passed tests=8
FILE locale-policy.AC-005.replay.spec.ts: status=passed tests=10
```

### Portal selection: baseline and restored source

Working directory: `apps/portal/`.

```bash
pnpm exec vitest run --maxWorkers=3 src/tests/pages/settings/locale-policy/LocalePolicy.AC-005.test.tsx --reporter=verbose --reporter=json --outputFile.json=../../backend/coverage/p1-academic-005-006.S83nr9/portal-baseline.json
```

Observed baseline output, exit code 0:

```text
 Test Files  1 passed (1)
      Tests  5 passed (5)
PORTAL_BASELINE_EXIT_CODE=0
```

After restoring the portal mutation, the same selection ran with
`--outputFile.json=../../backend/coverage/p1-academic-005-006.S83nr9/portal-restored.json`.
Observed restored output, exit code 0:

```text
 Test Files  1 passed (1)
      Tests  5 passed (5)
PORTAL_RESTORED_EXIT_CODE=0
```

Parsed assertion results:

```text
REPORT portal-restored.json: success=True passed=5 failed=0 pending=0 total=5
FILE LocalePolicy.AC-005.test.tsx: status=passed tests=5
```

### Backend production-source typecheck

Working directory: `backend/`. Run in a tracked background process with a
1200-second command timeout, after source restoration:

```bash
NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc -p tsconfig.build.json --noEmit > coverage/p1-academic-005-006.S83nr9/typecheck-restored.log 2>&1; rc=$?; printf 'BACKEND_RESTORED_TYPECHECK_EXIT_CODE=%s\n' "$rc"; exit "$rc"
```

Observed completion, exit code 0:

```text
BACKEND_RESTORED_TYPECHECK_EXIT_CODE=0
```

The typecheck log is empty (0 bytes). The initial diagnostic typecheck also
returned 0, but overlapped temporary mutation work and is not used as exact-tree
proof; the restored-source rerun above is the scoped typecheck evidence. This is
not a production build, portal typecheck, or canonical backend-suite proof.

## Per-cell engineering results

Abbreviations in the tables:

- B5: `backend/src/locale-policy/locale-policy.AC-005.replay.spec.ts`.
- B6: `backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts`.
- P5:
  `apps/portal/src/tests/pages/settings/locale-policy/LocalePolicy.AC-005.test.tsx`.
- PASS means only the listed local selection passed; it does not mean the
  complete global criterion or its canonical applicability cell is settled.

| Profile row / requirement      | Global cell        | Fresh engineering selection              | Tested behavior and exact case locations                                                                                                                                                                                                                                                                                            | Boundary still open                                                                                                                                                                                          |
| ------------------------------ | ------------------ | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 16 / `BP-ACADEMIC-LEVEL-001`   | `BP-GLOBAL-AC-005` | PASS: B5 4/4; P5 3/3                     | Create and supersede replay the first outcome without another version effect; changed payload under the same key is refused (B5:90,103,119,151). Create UI shows indeterminate after a lost response, retries the same body/key, distinguishes an HTTP error response, and waits for acknowledgment before success (P5:74,112,127). | No portal supersede case; no actual persisted transaction, process/instance restart, transport interruption or durability measurement.                                                                       |
| 16 / `BP-ACADEMIC-LEVEL-001`   | `BP-GLOBAL-AC-006` | PASS: B6 2/2; no portal AC-006 selection | In-force read uses the next Nairobi day at 22:30 UTC and the previous Bogota day at 03:00 UTC; checks constructed query date bounds (B6:56,86).                                                                                                                                                                                     | No real PostgreSQL filtering, dedicated level create/supersede date cases, or portal date rendering proof in this selection.                                                                                 |
| 17 / `BP-ACADEMIC-SUBJECT-001` | `BP-GLOBAL-AC-005` | PASS: B5 6/6; P5 2/2                     | Create, supersede and archive replay the first outcome; each refuses changed payload under the same intent (B5:178,190,204,239,269,298). Create/archive UI shows indeterminate and retries the same key (P5:158,186).                                                                                                               | No portal supersede case or subject-specific deferred-acknowledgment test; no persisted concurrency/restart/durability or real dropped response.                                                             |
| 17 / `BP-ACADEMIC-SUBJECT-001` | `BP-GLOBAL-AC-006` | PASS: B6 6/6; no portal AC-006 selection | Two midnight in-force reads (B6:113,143); archived/open-window query exclusion (B6:168); supersede writes matching prior-end/new-start dates (B6:196); archive defaults to the request's school date (B6:237); an explicit archive end equal to its start is refused without a write (B6:265).                                      | Query predicates and write arguments are asserted against doubles, not executed by PostgreSQL. No distinct earlier-than-start archive fixture, real calendar/cohort/device proof, or portal AC-006 case ran. |

Counts were derived from the restored runner assertion results:

```text
CELL_TESTS BP-ACADEMIC-LEVEL-001 BP-GLOBAL-AC-005 backend=4 passed
CELL_TESTS BP-ACADEMIC-LEVEL-001 BP-GLOBAL-AC-005 portal=3 passed
CELL_TESTS BP-ACADEMIC-LEVEL-001 BP-GLOBAL-AC-006 backend=2 passed
CELL_TESTS BP-ACADEMIC-SUBJECT-001 BP-GLOBAL-AC-005 backend=6 passed
CELL_TESTS BP-ACADEMIC-SUBJECT-001 BP-GLOBAL-AC-005 portal=2 passed
CELL_TESTS BP-ACADEMIC-SUBJECT-001 BP-GLOBAL-AC-006 backend=6 passed
SELECTED_TESTS_TOTAL=23
```

## Per-operation coverage within those cells

Operation vocabulary was checked against
`backend/src/locale-policy/locale-policy-operations.catalogue.ts:29-84`. A dash
means no dedicated case in the named selection, not an N/A disposition.

| Catalogue operation                | B5 AC-005 | P5 AC-005 | B6 AC-006 | Result within this selection                                                               |
| ---------------------------------- | --------- | --------- | --------- | ------------------------------------------------------------------------------------------ |
| `LOCALE_LEVEL_STRUCTURE_CREATE`    | 2 passed  | 3 passed  | —         | PASS for replay/key reuse and the listed create UI states only                             |
| `LOCALE_LEVEL_STRUCTURE_SUPERSEDE` | 2 passed  | —         | —         | PASS for backend replay/key reuse only                                                     |
| `LOCALE_LEVEL_STRUCTURE_READ`      | —         | —         | 2 passed  | PASS for school-date in-force query construction only                                      |
| `LOCALE_SUBJECT_CREATE`            | 2 passed  | 1 passed  | —         | PASS for replay/key reuse and lost-response create UI only                                 |
| `LOCALE_SUBJECT_SUPERSEDE`         | 2 passed  | —         | 1 passed  | PASS for replay/key reuse and supersede date write arguments only                          |
| `LOCALE_SUBJECT_ARCHIVE`           | 2 passed  | 1 passed  | 2 passed  | PASS for replay/key reuse, lost-response UI, default end date and equal-start refusal only |
| `LOCALE_SUBJECT_READ`              | —         | —         | 3 passed  | PASS for two midnight queries and archived-window query shape only                         |

`LOCALE_POLICY_READ` supplies portal variant metadata through a double; no
separate authoritative read-acceptance case is claimed for it.

## Mutation proof: expected failures, then restored PASS

No assertion was changed, deleted or skipped. Each mutation changed production
behavior temporarily; all three changed source files were restored byte-for-byte
to HEAD before the final selections and final typecheck.

### M1 — Remove semantic-digest binding from replay refusal

Temporary change:
`backend/src/locale-policy/locale-policy-intent.helper.ts:77-81` retained only
the actor mismatch condition, removing the effect-digest mismatch condition. The
same-actor, changed-payload requests therefore incorrectly replayed an object
instead of refusing the key reuse.

Working directory: `backend/`, with the NODE_PATH export above:

```bash
pnpm exec jest --maxWorkers=3 --runTestsByPath src/locale-policy/locale-policy.AC-005.replay.spec.ts --verbose --json --outputFile=coverage/p1-academic-005-006.S83nr9/backend-digest-mutation.json
```

Observed expected RED, exit code 1:

```text
Expected constructor: LocalePolicyRefusalException
Received constructor: Object
Tests:       5 failed, 5 passed, 10 total
BACKEND_DIGEST_MUTATION_EXIT_CODE=1
```

All five changed-payload refusal cases failed: level create/supersede and
subject create/supersede/archive. The five same-payload replay cases still
passed. Restoration was verified by the final combined backend run: 18 passed,
exit 0.

### M2 — Replace the configured school-date timezone with UTC

Temporary change: `backend/src/common/tenant-timezone.util.ts:283` used
`timeZone: 'UTC'` instead of `timeZone: tz` inside `tenantCalendarDate`.

Working directory: `backend/`, with the NODE_PATH export above:

```bash
pnpm exec jest --maxWorkers=3 --runTestsByPath src/locale-policy/locale-policy.AC-006.school-date.spec.ts --verbose --json --outputFile=coverage/p1-academic-005-006.S83nr9/backend-date-mutation.json
```

Observed expected RED, exit code 1:

```text
Expected: "2027-01-02"
Received: "2027-01-01"
Tests:       6 failed, 2 passed, 8 total
BACKEND_DATE_MUTATION_EXIT_CODE=1
```

The two level midnight cases, two subject midnight cases, archived-window date
bound, and default archive end-date case failed. The explicit supersede-date and
equal-start refusal cases still passed. Restoration was verified by the final
combined backend run: 18 passed, exit 0.

### M3 — Reverse lost-response versus HTTP-response classification

Temporary change: `apps/portal/src/lib/api/locale-policy.ts:247` compared
`response !== undefined` instead of `response === undefined`.

Working directory: `apps/portal/`:

```bash
pnpm exec vitest run --maxWorkers=3 src/tests/pages/settings/locale-policy/LocalePolicy.AC-005.test.tsx --reporter=verbose --reporter=json --outputFile.json=../../backend/coverage/p1-academic-005-006.S83nr9/portal-state-mutation.json
```

Observed expected RED, exit code 1:

```text
 Test Files  1 failed (1)
      Tests  4 failed | 1 passed (5)
PORTAL_STATE_MUTATION_EXIT_CODE=1
```

The three lost-response cases and the level HTTP-error-response distinction
failed. The deferred-success case still passed. Restoration was verified by the
final portal selection: 5 passed, exit 0.

Restoration command, repository root:

```bash
git diff --exit-code -- backend apps/portal && printf 'SOURCE_RESTORED: backend and apps/portal match HEAD\n'
```

Observed, exit code 0:

```text
SOURCE_RESTORED: backend and apps/portal match HEAD
```

## Applicability, admission and preflight disposition

Fresh CSV inspection and execution of the existing backend catalogue helpers
returned:

```text
REGISTER BP-ACADEMIC-LEVEL-001 profile=PILOT_TEMPLATE_UNAPPROVED AC-005=PENDING AC-006=PENDING
REGISTER BP-ACADEMIC-SUBJECT-001 profile=PILOT_TEMPLATE_UNAPPROVED AC-005=PENDING AC-006=PENDING
CATALOGUE_CELL BP-ACADEMIC-LEVEL-001 AC-005=PENDING AC-006=PENDING
CATALOGUE_CELL BP-ACADEMIC-SUBJECT-001 AC-005=PENDING AC-006=PENDING
ADMISSION LOCALE_LEVEL_STRUCTURE_CREATE admitted=false operationAdmitted=false
ADMISSION LOCALE_LEVEL_STRUCTURE_SUPERSEDE admitted=false operationAdmitted=false
ADMISSION LOCALE_LEVEL_STRUCTURE_READ admitted=false operationAdmitted=false
ADMISSION LOCALE_SUBJECT_CREATE admitted=false operationAdmitted=false
ADMISSION LOCALE_SUBJECT_SUPERSEDE admitted=false operationAdmitted=false
ADMISSION LOCALE_SUBJECT_ARCHIVE admitted=false operationAdmitted=false
ADMISSION LOCALE_SUBJECT_READ admitted=false operationAdmitted=false
ADMISSION LOCALE_POLICY_READ admitted=false operationAdmitted=false
```

The engineering evidence for the four cells moves from an unremeasured
historical reference to the fresh, mutation-sensitive local results above. The
canonical cells stay PENDING; all listed admission bits stay false. No signed or
competent settlement receipt was created or edited.

| Preflight row                                                                  | Recorded state on this tree                                          | Effect of T7                                                                      | Exact remaining act                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1.3, applicability contract (`PREFLIGHT_CHECKLIST.md:39-40`)                  | `NOT_MET` in `docs/evidence/preflight-v1-rows-20261130.json:140-154` | Additional engineering evidence for the four academic cells only; no state change | Independently review the evidence and its gaps, obtain competent durable per-row/per-cell receipts and owner-governed disposition, then rerun the applicability reconciliation. T7 does not establish that the whole contract has zero PENDING cells. |
| G4.1, DTO/OpenAPI/generated-client accuracy (`PREFLIGHT_CHECKLIST.md:100-101`) | `PARTIAL` in `docs/evidence/preflight-v1-rows-20261130.json:478-491` | Behavioral service/component evidence only; no state change                       | Run current OpenAPI and TypeScript/Dart projection freshness checks and address the current DTO/Swagger debt. Neither fresh export/client generation nor debt closure ran here.                                                                       |

These are the recorded snapshot verdicts, not fresh runs of those preflight
gates. In particular, the historical PENDING/debt totals in that JSON are not
remeasured totals for this task. No checklist box or requirement row was marked
MET/PASS by this change.

## Limitations and NOT RUN work

- Backend tests use real Nest-injected services/helpers with a mocked
  PrismaService. The transaction double invokes the callback on itself; the
  replay fixture manually feeds the first stored outcome back into `findUnique`
  (`locale-policy-fixtures.spec-helper.ts:35-58`, B5:38-45). No SQL commit,
  isolation, unique-index concurrency, rollback, process restart, cross-instance
  replay or durable acknowledgment boundary is proven. Next act: use an approved
  disposable real-PostgreSQL fixture to run concurrent/restart/lost-response
  scenarios and verify one committed effect and its persisted replay outcome.
- Portal tests render real pages and the feature API wrapper but double
  backendApi and AuthContext (P5:18-26). No real BFF/cookie/CSRF/HTTP transport,
  provider, browser process restart, or end-to-end server receipt was exercised.
  The retained intent is component state, not proved durable browser storage.
  Next act: an approved disposable browser/backend journey with actual dropped
  responses and the declared online-only recovery behavior; do not infer a new
  offline capability.
- Date tests assert query/write arguments and DTO results, not database-selected
  rows. Prisma declares the academic `effective_from`/`effective_to` fields as
  `@db.Date` (`backend/prisma/schema.prisma:13636-13637,13680-13681`). Timezone
  fixtures come from `tenants.timezone`; the tests do not prove independent
  per-school timezone overrides, an admitted school's calendar policy, DST
  coverage, or portal school-date rendering. Next act: real database-bound
  date-window and enabled-calendar cases plus the missing portal-date cases.
- Money/currency arithmetic is not exercised by these selections. This is not an
  AC-006 money-subcase exclusion or N/A receipt.
- Docker, real PostgreSQL, shared Supabase stack startup/reset, migration apply,
  staging, physical devices and adverse-network measurements: NOT RUN. Device
  evidence requires the approved obtainable low-end Android device and
  profile-bound adverse network; no laboratory cohort claim is made here.
- Full backend suite/coverage/canonical receipt, full portal suite, portal
  typecheck/build, production builds, full CI mirror and independent review: NOT
  RUN. Their absence prevents a code-converged, release-ready or live claim;
  they are outside this bounded remeasurement.
- Owner signing, canonical cell settlement and profile admission: NOT RUN and
  not authorized by a local test result. The competent owner/reviewer must
  complete those separate acts; no signing/deployment/live-system command ran.

## Content binding and retained report identities

Test-source SHA-256, measured with `shasum -a 256`:

```text
7a2635b6145603580c6137f9a71c4a9984521deea0ce5db7dc33b36ab14bb35b  backend/src/locale-policy/locale-policy.AC-005.replay.spec.ts
a117e65f8672e9d4d1e88b0961f8739f6225a75a54f7f47cf5f2e52606ccaf3a  backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts
0b78abf322c99b6ba3871e900cb5b783e4a06274c748989769dd633d5bc7041a  apps/portal/src/tests/pages/settings/locale-policy/LocalePolicy.AC-005.test.tsx
```

Runner JSON SHA-256 (filenames under the ignored diagnostics directory above):

| Report                         | SHA-256                                                            |
| ------------------------------ | ------------------------------------------------------------------ |
| `backend-baseline.json`        | `80a5ec43db7ab0c5f9e36c9127c31a64cd21ed5f414c20de507b26cc34040511` |
| `backend-restored.json`        | `4390fe3edd6b43edb7d5f3310fc581948d33e9272b1caa90e450643f25a09bfc` |
| `portal-baseline.json`         | `917eaeec8da3892eb3f7b2d009f68e4195f897499ca4ae5f942f60cec0134fee` |
| `portal-restored.json`         | `2f35690b5204e7ee6ca6d42dfb87a3b6b7a871fbaab00906f437bcf7620d6979` |
| `backend-digest-mutation.json` | `3677e1f0da97b7ed03f95d0b11429b2eee5ed1d05bed0920a61599c7acbb79b2` |
| `backend-date-mutation.json`   | `3295618d534fca8692ae09218f2211680a19ccbb65b910bbeb166a672fba0716` |
| `portal-state-mutation.json`   | `3501c8e0b8093e5fefdfdf771bf27eb8c0fc6f2b987b901c95c60ee8bdf79c87` |

Restored typecheck log SHA-256:
`e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`. A digest
identifies an observed artifact; it does not sign, admit or certify it.
