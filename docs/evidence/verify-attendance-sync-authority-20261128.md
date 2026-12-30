ACCEPT_WITH_CHANGES

# Independent verification: attendance capture authority, online-only student and class deletion, sync base-version oracle

Date: 2026-11-28. Verifier: independent (did not write `2a8a924bca`,
`07323dc4a3`, `a789d89bcf`). Lane: `backend/src/**`, `docs/**`. Clone
HEAD before this record: `a789d89bcf`; `origin/dev` = `bfa1012469`.

Verdict reasons: no attendance write path is reachable without
BP-ATTENDANCE-CAPTURE-001 (claim 1 holds). Claim 2 did not hold as
recorded: three legacy routes answered a no-grant caller differently for
existing and fresh ids. That is fixed here (test `8a35c80770`, fix
`1e2d47e589`). Three things are still open before merge:
`US-14.4.archive-effect-wiring.spec.ts` fails on this branch, and that
failure was introduced on this branch (F-3). A batch holding one old
queued delete is refused as a whole (F-2). No seeded staging role can
approve an attendance register on the legacy or sync paths any more (F-4,
CTO decision).

## Commits added by this verification

| Commit | What |
| --- | --- |
| `8a35c80770` | test (failing first): `backend/src/attendance/attendance-capture-no-oracle.FR-002.spec.ts` |
| `1e2d47e589` | fix: capture grant before the entry refs and the class section; two fixtures get a root-client grant |
| `65a796e367` | test: `backend/src/sync/sync-attendance-base-version-oracle.INV-AUTHZ-025.spec.ts` |
| `1b49970d87` | test: `backend/src/sync/sync-online-only-old-intent.FR-006.http.spec.ts` |

## Checks run here (backend/, NODE_PATH set as instructed)

- `npx jest src/sync src/attendance --maxWorkers=3` at `a789d89bcf` (before any change): `Tests:       2124 passed, 2124 total` (229 suites).
- The same run after the fix and the new specs: `Test Suites: 232 passed, 232 total`, `Tests:       2141 passed, 2141 total`, exit 0.
- `npx tsc --noEmit -p tsconfig.build.json`: `tsc exit=0`.
- `npx jest src/misc/thin-controller-delegation.spec.ts src/auth/assignable-role-reachability.spec.ts src/actor-required-controllers.spec.ts src/common` (other suites that reach the changed services): `Tests:       7854 passed, 7854 total`.
- `npx eslint --fix --max-warnings=0` on every file changed here: exit 0.

Mutations (each restored, then re-run green):

| Mutation | Expected failing run | Restored |
| --- | --- | --- |
| M1: `commitOperation` answers the base check before dispatch (the pre-`07323dc4a3` order) | new INV-AUTHZ-025 attendance spec: `Tests:       2 failed, 5 passed, 7 total` (same-school grant holder not assigned, single and batch) | 7 passed |
| M2: no grant before `checkEntryRefsInTenant` (the fix removed) | no-oracle spec: `Tests:       2 failed, 4 passed, 6 total` (entries, entries/bulk) | 6 passed |
| M3: `resolveAuthorizedAttendanceClassOrganizationFromRows` without the "grant held in this class's school" check (`attendance-class-ownership.helper.ts:78`) | FR-002 + class-ownership specs: `Tests:       8 failed, 48 passed, 56 total` (sibling-school grant and sibling-school class, direct, sync single and batch) | `Tests:       63 passed, 63 total` (with the INV-AUTHZ-025 spec) |

## Claim 1: every attendance write needs BP-ATTENDANCE-CAPTURE-001. Proven (no unguarded reachable path)

Enumeration: `grep -rn "attendance_records\.\(create\|update\|upsert\|createMany\|updateMany\|delete\)" backend/src --include="*.ts" | grep -v spec`,
plus `attendance_entries.*` writes and raw SQL (`DELETE FROM`/`UPDATE attendance_records`).
Line numbers are at HEAD after `1e2d47e589`. "Grant" means
`requireAttendanceCaptureGrants` (`attendance-capture-grant.helper.ts:59`;
tenant, principal, SCHOOL, ACTIVE, effective, not revoked, active school). "Class" means
`resolveAuthorizedAttendanceClassOrganization` (`attendance-class-ownership.helper.ts:172`):
grant again at :185, grant in the class's own school at :75-80, no label bypass at :100-105,
assignment at :109-149. Tenant and school predicates are in the write's own `where`/`data`.

| Write | Route | Grant (before target read) | Class + assignment | Tenant / school predicate |
| --- | --- | --- | --- | --- |
| `attendance-write-authz.helper.ts:70` create | POST /attendance/records | :41 | :56 `assertCanMarkClass` | :75-76 (`requireAttendanceClassLeaf` :65) |
| `attendance-sessions.service.ts:152` create | POST /attendance/sessions | :109 (**moved here by `1e2d47e589`; it used to run only after the section read**) | :130 `resolveMarkableClassLeaf` | :156-157 |
| `attendance-records.service.ts:120` updateMany | PATCH /attendance/records/:id | `attendance-record-authz.helper.ts:42` | record-authz :54 | :122-124 (tenant, organization, not approved) |
| `attendance-records.service.ts:163` deleteMany | DELETE /attendance/records/:id | record-authz :42 | record-authz :54 | :165-168 |
| `attendance-record-version.helper.ts:39,70` (register version + entry) | POST /attendance/entries | `attendance-bulk.service.ts:43` via `attendance-service-delegates.helper.ts:36` (**added by `1e2d47e589`**; again at `attendance-write-authz.helper.ts:154` in the tx) | write-authz :166 | write-authz :175 `assertAttendanceLeaf` |
| `attendance-entry-transaction.helper.ts:78,94` | POST /attendance/entries/bulk | `attendance-bulk.service.ts:43` (**added**), again in the tx at :60 | write-authz :166 | write-authz :175 |
| `attendance-mark-transaction.helper.ts:58,138` | POST /attendance/records/bulk | **none**, refused for everyone first: `attendance-mark.service.ts:55`, `isAttendanceBulkMarkingApproved()` returns the constant `false` (`attendance-bulk-policy.helper.ts:13`) | snapshot helper without grants (label bypass still present): see F-6 | :62-65 |
| `sync-upsert.runners.ts:252` updateManyAndReturn, :293 create, `sync-attendance-entries.ts:122,134` | /sync/intents, batch item, conflict APPLY_AUTHORED, legacy /sync/record | intents and batch: `sync-operation.service.ts:105` -> `sync-operation-admission.helper.ts:37`; every path: runner :187 `resolveMarkableClassLeaf` -> class-ownership :185 | runner :187 | :253-261 (tenant, organization, class, date, version, not approved) |
| `sync-attendance-record-delete.helper.ts:34` raw DELETE (via `softDeleteSafe`) | intents delete (`sync-operation-commit.helper.ts:161,169`), legacy record (`sync-record.controller.ts:116,124`), conflict (`sync-conflict-apply.helper.ts:42,49`) | `assertCanDelete` -> `assertAttendanceRecordMutable` -> record-authz :42 | record-authz :54 | the SQL predicates tenant, organization, `status <> 'approved'` |
| `sync-helper.service.ts:122` raw UPDATE `updated_at` | none | n/a | n/a | `touchUpdatedAtSafe` has no caller (`grep` finds only its definition) |
| `admin/admin.controller.ts:130` `attendance_entries.deleteMany` | DELETE /admin/test-data/cleanup | none (role label `admin`) | none | tenant only (see F-7) |

The legacy `/sync/record/:table` routes refuse attendance before any read:
`assertSyncReplayAdmitted` (`sync-offline-admission.helper.ts:75`) admits a table only if
its mapped operation is in the compiled profile.

Approval (`status: 'approved'`) rides on the same writes. PATCH runs the grant and class
check at `attendance-records.service.ts:108` and then `assertCanApproveAttendanceRecord` at :111.
Sync checks the label at runner :143 (record-independent), then the grant and class at
:187, then the approver row in the class's school at :198.

No role-label bypass remains on these paths. The FR-002 spec's "a role label only" cases
pass, and the label-bypass mutation that the builder recorded in the evidence file
(`8 failed`) is consistent with M3 above.

## Claim 2: the denial does not leak. Not proven as recorded; proven after `1e2d47e589`

`attendance-capture-no-oracle.FR-002.spec.ts` sends a no-grant caller's request twice, once
naming existing rows and once naming fresh ids, and compares the answers. At `8a35c80770` it
failed `Tests:       3 failed, 3 passed, 6 total`:

- POST /attendance/entries and /entries/bulk, existing ids: the grant refusal. Fresh ids:
  `"code":"AUTH.TENANT.MISMATCH","message":"One or more attendance records are not in your tenant","details":{"attendanceRecordIds":["f0000000-0000-4000-8000-00000000ffff"]}`.
  `checkEntryRefsInTenant` ran in the facade before any grant.
- POST /attendance/sessions, fresh section: `"message":"Class section not found in tenant"`;
  existing section: `"The capability for this operation is not granted."`.

After the fix, `Tests:       6 passed, 6 total`. That includes POST /attendance/records and
PATCH/DELETE /attendance/records/:id, which were already identical, and the log assertion:
the only denial line is `denied capability=BP-ATTENDANCE-CAPTURE-001`, with no principal,
tenant, school, register, learner, class or section id
(`attendance-capture-grant.helper.ts:70`).

On `/sync/intents` and batch, a no-grant caller is refused before any target read
(`sync-operation.service.ts:105`). The INV-AUTHZ-025 attendance spec (claim 4) shows that
existing and fresh ids give identical answers for no-grant and label-only callers.

Residual (F-5, LOW, not fixed): a caller who holds the grant in the school but is not
assigned to the class can still tell existing from missing registers on DELETE. A temporary
probe (not committed) printed
`PROBE existing={"status":403,"body":{"message":"You can only mark attendance for a class you are assigned to",...}}`
and `PROBE missing={"status":404,"body":{"code":"RESOURCE.NOT_FOUND",...}}`
(`resolveMutableAttendanceRecordLeaf` reads the register before the class check; the same
helper serves sync delete).

## Claim 3: `students.delete` / `classes.delete` are gone from sync. Proven, with one consequence to decide (F-2)

- Catalogue, journeys, conflict contracts and profile: the builder's FR-006 spec (12) is in
  the green run above. The probe's validation message lists the remaining allowlist:
  `operation_id must be one of the following values: attendance_records.upsert, grades.upsert, security_rounds.upsert, attendance_records.delete, grades.delete, security_rounds.delete`.
- Keyed table list (`/sync/record/:table`): `students` and `classes` have no entry in
  `SYNC_RECORD_OPERATION_IDS` (`sync-offline-admission.helper.ts:41-44`), so
  `assertSyncReplayAdmitted` refuses them before any read.
- Conflict resolution: `loadAuthorizedConflict` answers 404 for a stored conflict whose
  `operation_id` is not in the catalogue (`sync-conflict-access.helper.ts:42-47`), so an
  old `students.delete` conflict can no longer be applied.
- An old queued intent at HTTP (`sync-online-only-old-intent.FR-006.http.spec.ts`,
  `Tests:       4 passed, 4 total`, with `BrightPathValidationPipe`): 400 with code
  `VALIDATION.FIELD_INVALID` on `operation_id`. That is typed and non-retryable; it is never
  a success and never reaches the service. An intent claimed before the change cannot be
  replayed into an effect either: claims commit in the same transaction as the effect, and
  the DTO refuses the operation id before `findOperationIntent`.

## Claim 4: the base-version answer runs only after the table's authorization. Proven for attendance (new spec) and for grades (builder's spec)

`sync-attendance-base-version-oracle.INV-AUTHZ-025.spec.ts`, `Tests:       7 passed, 7 total`.
Three unauthorized callers were probed, single and batch: no grant; principal and admin
labels only; a same-school grant holder not assigned to the class. Each sent an existing
register with no base, the same register with a stale base, and a fresh id. All answers were
byte-identical (403, batch `UNAUTHORIZED`), named no version, wrote nothing and claimed
nothing. Control: the assigned teacher gets `SYNC.BASE_VERSION.REQUIRED`, then the stale
answer carrying the server version. M1 proves the spec detects the old order.

## Claim 5: who lost access (local staging seed and recorded journeys)

Sources: `deploy/selfhost/seed/synthetic-seed.sql` (accounts, `user_roles` labels at lines
331-336, class A homeroom = the teacher's staff row, every `class_subjects` row taught by the
teacher). `deploy/selfhost/seed/e2e-principals.mjs:146-148` (school grants issued through the
product route: teacher -> `teacher`, finance preparer, finance approver).
`deploy/selfhost/seed/e2e-principals.sql` (grant-less grantee with a `teacher` label; guardian
and payer `parent`; learner `student`). `first-school-role.catalogue.ts:181-210`: only `teacher`
holds BP-ATTENDANCE-CAPTURE-001; `school_administrator` does not. No credential file was read.

The behaviour column comes from a temporary probe (not committed) that used mocks shaped
like the seed. It was not run against the live staging stack:
`PROBE role=teacher status=submitted -> admitted`,
`PROBE role=teacher status=approved -> 403 Only a school leader may approve an attendance register`,
`PROBE role=admin status=submitted -> 403 The capability for this operation is not granted.`,
`PROBE role=admin status=approved -> 403 The capability for this operation is not granted.`

| Seeded account | Label / grant | Legacy `/attendance` or sync write | Legacy or sync approval | Attendance step in a recorded journey |
| --- | --- | --- | --- | --- |
| synthetic.teacher | `teacher` row + teacher grant; homeroom of 7A, subject teacher of 7A-7C | still can, for its assigned classes | cannot (it never could: no leader label) | `list-a-attendance.spec.ts` SESSION/CAPTURE/COMMIT, PROJECTION, CORRECT run on `/teacher/attendance/configured` (configured-session routes; their helpers are not the ones changed here). `ux-attendance-lowend-usability.spec.ts:152` uses `/attendance/mark/:classId`, which submits through `configured.submit` (`apps/portal/src/pages/MarkAttendance.tsx:76`). Unaffected. |
| synthetic.admin | `admin` row, no teacher grant | **lost** (403 capability) | **lost** (403 capability) | `list-a-attendance.spec.ts` POLICY-001 (configured policy route) and `attendance.spec.ts` "/attendance/stats" (a read). No recorded admin attendance write or approval. Unaffected. |
| synthetic.operator | `platform_admin`, PLATFORM grant | none (no school role row) | none | none |
| synthetic.preparer / approver | `finance` / `bursar` + finance grants | none (not attendance roles) | none | none |
| synthetic.grantee | `teacher` label, no grant | **lost** (it had a label; now 403 capability) | n/a | none |
| guardian, payer, learner | `parent`, `student` | none | none | none |

`grep -rln "attendance/records\|attendance/entries\|attendance/sessions\|sync/intents\|sync/record" apps/portal/e2e`
finds no file, and no e2e spec approves an attendance register. So no recorded journey step
fails because of this change. What is lost has no recorded journey: the legacy portal tracker
writes (`apps/portal/src/lib/api/attendance.ts`) for admin, principal and school-admin
accounts, and **any approval of a legacy or sync register by any seeded account** (F-4).

## Claim 6: `sync-feature-57-fr020-029-rows.spec.ts` `{ count: 0 }`. Not weakened

No value changed. Before and after the change: `14b5528610 count0=1 count1=5 expects=86` and
`HEAD count0=1 count1=5 expects=86`. `git diff -w 14b5528610 HEAD` on the file shows only
added lines: the `captureGrantStore(ANY_TEACHER_CAPTURE)` spreads and their `...{` wrappers.
The re-indentation inside the new `...{}` wrapper made `{ count: 0 }` show up as a changed
line. The value has been there since `821385a5e5`, at line 881, in the replay mock of the
FR-028 row (line 775). That row's requirement (feature 57 FR-028): "Every sync, preload, pull
and conflict operation MUST predicate tenant, school leaf and resource explicitly ... and
effectful sends implement the durable idempotency contract." The stored intent there is
`COMMITTED`, so `commitOperation` returns before `createMany`. The row's assertions are
unchanged: `upsert.upsert` is not called, and both altered resends answer
`IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST`.

## Claim 7: US-14.4 archive-effect-wiring, "pre-existing since `e109df5dbc`". Partly true; the failure was introduced on this branch

On this tree: `Tests:       2 failed, 22 passed, 24 total` ("delete before archive",
"delete after restore"). Cause:
`Received: "OTHER:Cannot read properties of undefined (reading 'findMany')"`. The spec's fake
has no `user_roles`, which `assertSyncStudentDeletable` reads
(`sync-record-delete-scope.helper.ts:38-41`).

- `e109df5dbc NOT ancestor of origin/dev`. It is on this branch
  (`git log --oneline origin/dev..HEAD` lists it).
- `spec-diff-lines=       0` between `origin/dev` and HEAD: the spec is unchanged.
- `at origin/dev: 0 refs to assertSyncStudentDeletable`: the code under test does not exist
  on `origin/dev`. `git log -S"assertSyncStudentDeletable" origin/dev..HEAD` finds only
  `e109df5dbc`.

So the failure predates the three verified commits but is new relative to `origin/dev`. This
branch introduced it, and the merge bar will be red until the fixture gets a `user_roles`
model, or the spec's subject moves to a table whose delete authz needs no role rows. Per the
lane instructions it was not run on `origin/dev`. That the spec passes there is inferred from
the identical spec and the absent helper, not observed.

## Findings by severity

HIGH: none.

MEDIUM
- F-1 (fixed, `8a35c80770` + `1e2d47e589`): existence oracle for no-grant callers on POST
  /attendance/entries, /entries/bulk (the refusal named the unknown ids) and
  /attendance/sessions. The record's "grant before any target read" table was wrong for those
  rows.
- F-2 (open, CTO): one removed operation in a batch makes `SyncOperationBatchDto` validation
  refuse the whole batch with 400. The current Flutter client (`intent_transport.dart`
  `_classifyStatus`: 400 -> every id `IntentState.rejected`) then marks every queued item in
  that batch, legitimate attendance included, as terminally rejected. Nothing is applied and
  nothing is claimed as success, but the intents are lost to rejection. The Flutter catalogue
  (`apps/flutter/lib/core/offline/intent/intent_catalogue.dart:100,107`) still emits both
  operations until regeneration. The builder's batch test bypasses the HTTP pipe, so its
  per-item `UNSUPPORTED_VERSION` is not what clients receive.
- F-3 (open): the US-14.4 spec is red on this branch (claim 7), not pre-existing relative to
  `origin/dev`.
- F-4 (open, CTO decision, not a defect to patch): an approval now needs a leader label and
  approver row (`ATTENDANCE_APPROVER_ROLES`: admin, school_admin, principal) plus a teacher
  capture grant plus a class assignment. The catalogue gives the capture grant only to
  `teacher`, so in the seed no account can approve a legacy or sync register.

LOW
- F-5: on DELETE /attendance/records/:id and sync delete, a same-school grant holder who is not
  assigned to the class gets 403 for an existing register and 404 for a missing one (probe
  lines under claim 2).
- F-6: POST /attendance/records/bulk (`commitBulkAttendance`) reads no capture grant and keeps
  the privileged label bypass (`resolveAttendanceClassOrganizationFromSnapshot` passes no
  grants). It is unreachable today because `isAttendanceBulkMarkingApproved()` is `false`, but
  it would return if bulk marking were approved without also adding the grant.
- F-7: DELETE /admin/test-data/cleanup deletes every `attendance_entries` row in the tenant on
  the `admin` label. It is env-gated to development/test, and local staging runs `development`.

INFO
- `touchUpdatedAtSafe` (`sync-helper.service.ts:114`) has no caller.

## Open questions for the CTO

1. F-2: validate batch items one by one, so a removed operation gets a per-item typed refusal
   and its neighbours are processed, or accept whole-batch refusal until the Flutter
   catalogue is regenerated?
2. F-4: who approves a legacy or sync attendance register now? A leader capture grant, an
   approval capability separate from capture (feature 01 line 282 lists "approve" as a
   separate capability), or no approval on the legacy paths?
3. F-3: who repairs the US-14.4 fixture before merge (it is in the `e109df5dbc` package)?
