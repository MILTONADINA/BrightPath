# Batch 37 integration fixes (2026-11-28)

Clone: `w-b37-integration-fixes-1128`, branch
`feature/batch37-grade-sync-attendance-departments-20261128`, starting at
`338e08667c`. Integration defects only; no package was redesigned. Result lines
below are quoted from runs in this session.

## 1. Operation catalogue (gate [6]) — commit `5b4f79eec5`

Cause. Two separate defects.

- `backend/operation-catalogue.json` was stale. The learner grade-visibility
  package (`d3af5601a1`) added `LearnerGradeChannelClosedGuard` to 12 grade and
  report-card read routes. `operation-catalogue.test.mjs` reported
  `changed: [ 'backend:GET /api/v1/grades', ... 'backend:GET /api/v1/report-cards/student/:studentId' ]`.
  The catalogue was regenerated only through
  `node scripts/generate-operation-catalogue.mjs`. Only guard metadata changed;
  the count stayed at 3302.
- After regeneration, `backend-build-catalogue.test.mjs` still failed for a real
  reason. Six catalogued legacy family doors reported "has no handler in the
  built artifact": GET `/security/gate-passes`, `/security/incidents` and
  `/security/stats`, POST `/security/gate-passes/:passId/process`, and GET/POST
  `/students/counseling/sessions`. The cause is where two packages meet.
  Department-family absence (`9779c10a4b`) has `FamilyRouteInBuild` delete
  those handlers' PATH/METHOD metadata in a release-restricted runtime. The G2.2
  build check (`160d5a6125`) finds compiled handlers by reading exactly that
  metadata. So a door that is compiled in but withheld looked like a handler
  that does not exist.

Fix.

- `FamilyRouteInBuild` keeps the binding it strips under
  `FAMILY_WITHHELD_ROUTE_METADATA` (`brightpath:family-withheld-route`). No
  router or OpenAPI explorer reads this key.
- `backend/scripts/verify-build-catalogue.js` reads that key only for the
  compiled set. The door is recorded in `withheld_by_runtime` and is never
  counted as served.
- Two new fixture tests: a stripped door with its kept binding is withheld; a
  stripped handler without it is still an orphan.

Result lines:

- `npm run build`: `PASS: operation catalogue matches the built artifact (sha256:1efdcea98c3bab27acfe69ce637aa133dcf2d006a0f5ae69724cbbe78380f2ac count=3302 built_routes=2894 withheld=324); receipt dist/operation-catalogue.build.json`
- `node --test scripts/operation-catalogue.test.mjs`: `ℹ pass 23`, `ℹ fail 0`
- `node --test scripts/backend-build-catalogue.test.mjs`: `ℹ pass 11`, `ℹ fail 0`

Still failing: gate [6] "release artifact build emission". This is real and
NOT fixed here. `node --test scripts/release-artifact-build.test.mjs` gives
`ℹ pass 5` / `ℹ fail 1`, with
`AssertionError [ERR_ASSERTION]: expected the module graph to register the whole backend, saw 972 controllers`.

- The floor `registered.length > 1000` dates from `6047edfcc7`.
- Feature 13 FR-003 (`9779c10a4b`) correctly withholds the family controllers
  from a release-restricted runtime. A probe of the compiled AppModule gives
  `NODE_ENV=(unset) registered_controllers=972 declared_family_controllers=99`
  and `NODE_ENV=test registered_controllers=1072 declared_family_controllers=99`.
- Making this pass means lowering the floor, which a worker may not do, or
  redefining what it counts. Both are owner decisions.

## 2. Three backend specs — commit `ba10ccc54b`

Before the fix, jest on the three specs plus the helper spec gave
`Tests:       4 failed, 20 passed, 24 total`.

`src/common/controller-contract-invariants.spec.ts`

- Cause: department-family absence (`9779c10a4b`) registers each family's
  controllers through `familyControllersInBuild(family, [...])`. The
  route-registration scanner already existed on dev (gate 44 era). It resolves
  only array literals, spreads, conditionals and identifiers, so it failed
  closed on 19 modules ("registered controller cannot be resolved").
- Fix: the scanner reads the literal list argument of
  `familyControllersInBuild`, which is the list the dev/test graph registers.
  No assertion changed. Those modules' routes are now inspected by every route
  invariant.
- Note: the module and spec bytes are identical at `9779c10a4b` and HEAD, so
  this failure is not specific to the integration.

`src/sync/sync-operation.controller.response-shape.spec.ts`

- Cause: this is the gate 56 spec (`974f4377c6`). It submitted batch items with
  no `operation_id` and an attendance upsert with no capture grant. The squashed
  grade/sync/attendance package (`dac8036f68`) refuses an uncatalogued operation
  before submit, so all three items came back `UNSUPPORTED_VERSION`. It also
  reads `access_grants` for every attendance write, which failed with
  `Cannot read properties of undefined (reading 'findMany')`.
- Fix: the same fixture changes the package made to its own specs. Batch items
  carry `attendance_records.upsert`, and the upsert fixture spreads
  `capturingTeacher([{ organizationId: SCHOOL }])`. Assertions unchanged.

`src/attendance/FR-018.feature-01-truth.spec.ts`

- Cause: `4bfb1de714` pinned the old learner predicate
  `OR [verified_at not null, assessment released]`. The learner grade-visibility
  package (`d3af5601a1`, F-1 containment, CTO decision FR-014 / O-01-2) closed
  the learner channel.
- Fix: assert the exact closed predicate
  `{ assessments: { deleted_at: null }, id: { in: [] } }` and that it has no
  `OR`. The row's claim is held more strictly, not less.

No baseline, ceiling or floor was edited.

Result line: `Test Suites: 4 passed, 4 total` / `Tests:       24 passed, 24 total`.

## 3. Gate [66] ledger integrity — commit `5aa6e08719`

Cause. `ledger_integrity.py` reported "changed since CLOSE" for ledger[27],
[28], [31], [42], [43], [44] and [110]. The squashed package (`dac8036f68`)
really changed their six pinned specs. The changes are fixture setup only (a
mock of `hod/grade-review-target.helper` or the capture-grant store). No
assertion was added, removed or changed.

Replay on this tree, following the procedure in
`docs/evidence/gate66/proofs-replay-format-20261128.json`: for each entry, apply
the recorded mutation, run the pinned spec, then restore the exact bytes
(`git diff --quiet` true for every file).

| ledger | finding | mutation | reverted |
|---|---|---|---|
| 27 | assessments-0 | pre-CAS status `updateMany` | `Tests:       1 failed, 1 passed, 2 total` |
| 28 | assessments-1 | `released: ['verified', 'published', 'submitted']` | `Tests:       1 failed, 7 passed, 8 total` |
| 31 | assessments-4 | F80 no stamp (`if (false)`) | `Tests:       1 failed, 2 passed, 3 total` |
| 42 | attendance-0 | approval audit deleted | `Tests:       2 failed, 1 passed, 3 total` |
| 43 | attendance-1 | date re-check deleted | `Tests:       1 failed, 2 passed, 3 total` |
| 44 | attendance-2 | `assertCanMarkEntries` before the transaction | `Tests:       1 failed, 2 passed, 3 total` |
| 110 | grades-1 | publish audit before the transaction | `Tests:       1 failed, 1 passed, 2 total` |

After restore, the six specs ran three times in fresh processes:
`Tests:       21 passed, 21 total` each time.

Every spec still proves its finding (REPIN_OK). Only `body_sha256` and an
appended `revert_proof` clause changed for those 7 entries in
`scripts/masterpiece/state.json`. The full record is
`docs/evidence/gate66/proofs-replay-b37-20261128.json`.

Result lines: `PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)`;
the gate [66] unittest block prints `Ran 80 tests in 80.657s` and `OK`.

## 4. Gate [83] payroll separation — commit `aa6e354c5e`

Cause. The portal lint batch `b212801f93` moved two lines:

- `PAYROLL_RECOVERY: "Payslip access and payroll recovery"` (3 mentions) went
  from `ExitChecklist.tsx` (8 → 5) to `exit-checklist-labels.ts`.
- `payslip_access: 'Payslip access kept available'` (2 mentions) went from
  `ExitItemRow.tsx` (2 → 0) to `exit-item-labels.ts`.

Counts per file at `b212801f93^` / `b212801f93` / HEAD: ExitChecklist.tsx 8/5/5,
exit-checklist-labels.ts 0/3/3, ExitItemRow.tsx 2/0/0, exit-item-labels.ts
0/2/2.

Fix. The pins moved with the lines. The totals are unchanged (8 and 2). Only
the two moved-label files are newly pinned, and no other payroll mention
appeared.

Result line: `ℹ pass 3` / `ℹ fail 0`.

## 5. Verification battery (this tree)

| check | result line |
|---|---|
| `npx tsc --noEmit -p tsconfig.build.json` (with `NODE_OPTIONS=--max-old-space-size=6656`; without it tsc ran out of heap) | `EXIT 0`, no diagnostics |
| `npx jest src/common src/sync src/attendance src/grades src/communication/emergency src/release-catalogue --maxWorkers=3` | `Tests:       12233 passed, 12233 total` |
| `npx jest -c jest.repo-contract.config.js --maxWorkers=3` | `Tests:       225 passed, 225 total` |
| `node --test scripts/operation-catalogue.test.mjs` | `ℹ pass 23` |
| `node --test scripts/backend-build-catalogue.test.mjs` | `ℹ pass 11` |
| `node --test scripts/cross-repo-contracts/staff--us-17-1-payroll-separation.test.mjs` | `ℹ pass 3` |
| `node --test scripts/cross-repo-contracts/*.test.mjs` | `ℹ pass 162` / `ℹ fail 1` (see below) |
| gate [66] unittest | `Ran 80 tests in 80.657s` / `OK` |
| `node scripts/check-spec-traceability.mjs \| tail -1` | `PASS` |
| `node scripts/check-openapi-freshness.mjs \| tail -1` | `PASS: backend/openapi.json exactly matches a fresh deterministic export` |
| backend vacuous-test ratchet | `PASS` |
| prettier / `eslint --max-warnings=0` on changed backend TS files | `All matched files use Prettier code style!` / eslint exit 0 |
| `gitleaks git --redact --log-opts "origin/dev..HEAD"` | `no leaks found` |

`backend/scripts/verify-build-catalogue.js` is outside the backend ESLint
project service (this predates the change). It passes `node --check` and
prettier.

The one cross-repo failure is NOT from this batch and is NOT fixed here:
`auth--inv-sec-080-template.test.mjs` reports "the backend fixture equals every
KEY=VALUE of deploy/selfhost/.env.example".

- The operator template gained the BFF ceremony keys (`BFF_CEREMONY_CLAIM_ATTEMPTS`,
  ...) in `9ba2308b01` (batch 36, brought in by the dev merge `ea75b97b69`).
- `backend/src/auth/selfhost-template-login-budget.fixture.json` was not updated
  to match.
- It is not one of the listed preparation failures. Fixing it means reading the
  template file, so it is left to its owner.
