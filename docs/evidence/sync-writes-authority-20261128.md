# Sync intent writes: no authority of their own (attendance, students, classes, security rounds)

Date: 2026-11-28. Lane: `backend/src/**`, `docs/**`. Continues
`docs/evidence/authz-grade-release-routes-20261128.md` ("F-2", commit
`c13798fb61`), which made sync grade writes go through the direct routes'
grant and narrowing helpers. INV-VERIFY-013: that fixed one instance of the
class; this package sweeps the rest.

Rule applied (CTO decision under the owner's delegation, deny by default): a
write arriving through sync is admitted by exactly the helpers, capability and
tenant, school and resource predicates of the direct route for that entity and
operation, item by item in a batch; if the direct route does not exist or
refuses the operation for everyone, sync refuses it; a role label alone admits
nothing; the sync principal acts only as itself.

## Rebuilt table: every sync path that writes an entity

Sources: `SYNC_OPERATION_CATALOGUE` (`backend/src/sync/sync-operation-catalogue.ts`),
the controllers under `backend/src/sync` (`grep -n "@Post\|@Patch\|@Delete"`),
`SyncUpsertService.upsert`, `SyncDeleteAuthzService.assertCanDelete`,
`commitOperation` and `applyAuthoredVersion`.

Write routes reaching an entity:

| Route | Reaches | Note |
| --- | --- | --- |
| `POST /sync/intents`, `/sync/intents/batch` | `SyncOperationService` -> `commitOperation` -> `SyncUpsertService` / `SyncDeleteAuthzService` | the eight catalogue operations |
| `POST /sync/conflicts/:id/resolution` (`APPLY_AUTHORED`) | `applyAuthoredVersion` -> the same two services | **missed by the first sweep**: it calls the services directly, with no `resolveOperationScope` / `assertOperationTargetInScope` |
| `POST`/`PATCH`/`DELETE /sync/record/:table[/:id]` | the same two services | profile-denied before any read (`assertSyncReplayAdmitted`); still a code path |
| `POST /sync/:table` | nothing | always `RELEASE.OPERATION.DISABLED` |
| `POST /sync/operations` (typed intake) | nothing today | no handler is registered in `TypedOperationRegistry` (`grep -rn "\.register(" backend/src`) |
| `POST /sync/native-offline/...`, `/sync/repair-advisories`, `/sync/leases/:id/renew`, `/sync/offline-pack` | receipts/advisories/leases/reads only | no entity row |

### Before

| Entity . operation | Direct route | Sync admitted by | Gap |
| --- | --- | --- | --- |
| `attendance_records.upsert` | `POST /attendance/records`, `PATCH /attendance/records/:id`: `@Roles(ATTENDANCE_WRITE_ROLES)` + `assertCanMarkClass` / `resolveAuthorizedAttendanceClassOrganization` (school role rows; privileged labels bypass the assignment) | `ATTENDANCE_WRITE_ROLES` + `resolveMarkableClassLeaf` (same helper) + approval helpers | none against the direct route; no `BP-ATTENDANCE-CAPTURE-001` grant on either (see Stopped) |
| `attendance_records.delete` | `DELETE /attendance/records/:id`: `resolveMutableAttendanceRecordLeaf` | `assertAttendanceRecordMutable` (same helper) | as above |
| `grades.*` | fixed in `c13798fb61` | grant + narrowing | none |
| `students.delete` | `DELETE /students/:id`: `@Roles(ADMIN)` + `StudentSchoolScopeGuard` (live student, `studentReadScopeWhere`, `studentReadRelationshipHolds`) | service: `admin` label + `assertRowInTenant` (tenant only); intents added a school check of their own | **conflict resolution and the legacy route: any student in the tenant**; a withdrawn student re-cascaded (high) |
| `classes.delete` | `DELETE /classes/:id`: `@Roles(CLASSES_WRITE_ROLES)` + `assertClassInOrganizationScope` | service: `admin` label + `assertRowInTenant` | **conflict resolution and the legacy route: any class in the tenant** (medium) |
| `security_rounds.upsert` | `POST /security-ops/rounds`: `security.round.record` grant (`SecurityOperationsCapabilityGuard`; no grant source bound, so everyone is refused), `assertSecurityPrincipalInScope`, `assertRoundOwnership`; an existing id is answered unchanged | `security`/`admin`/`principal` labels; admin/principal edit any round; edits applied | **no grant, no campus scope; edits admitted though no direct route edits** (medium) |
| `security_rounds.delete` | none | labels; admin/principal delete any round | **admitted though no direct route exists** (medium) |
| any entity | the grant-reading direct helpers refuse impersonation (`requestGrantPrincipalId`, `gradeVerifierPrincipalId`); the CTO rule makes it explicit for sync | refused for grade operations on the intents routes only | **attendance, students, classes, rounds written as the impersonated user; legacy record and conflict routes had no refusal** (medium) |

### After

| Entity . operation | Sync admitted by (same helper as) | Commit |
| --- | --- | --- |
| any entity, every sync write route | `impersonatedSyncWriteRefusal` / `assertSyncWritePrincipal` before any read: intents single, each batch item, `requireSyncRecordTenant` (both legacy routes), the conflict resolution route | `697a196e07` |
| `security_rounds.upsert` | `assertSecurityCapabilityGranted` (extracted from the guard, which now calls it) with the same optional `SECURITY_CAPABILITY_GRANTS` token, before any target or intent read (`assertSyncOperationAdmissible`); then `assertSecurityPrincipalInScope` and `assertRoundOwnership`; a replayed id answers the stored round; an edit is refused | `2d00147860` |
| `security_rounds.delete` | refused for everyone before any read (`refuseSecurityRoundRewrite`, in the admission helper and in `SyncDeleteAuthzService`) | `2d00147860` |
| `students.delete` | `assertSyncStudentDeletable`: the actor's own admin role rows, then `studentReadScopeWhere` + `deleted_at: null` + `studentReadRelationshipHolds`; identical 404 otherwise | `e109df5dbc` |
| `classes.delete` | `assertSyncClassDeletable`: the actor's own admin role rows, then `assertClassInOrganizationScope` | `6048642d00` |
| `attendance_records.*` | unchanged (already the direct route's helpers); impersonation refusal added | stopped (below) |
| `grades.*` | unchanged from `c13798fb61`; its grade-only impersonation helper is replaced by the general one | `697a196e07` |

Because the record checks now live in `SyncUpsertService`/`SyncDeleteAuthzService`
themselves, the conflict-resolution and legacy record paths get them too, not
only the intents route.

What a delete does is unchanged: `softDeleteSyncRecord` (student cascade to
active memberships only, class soft-deactivate) is not touched.

## Spec sentences

- Security rounds, `features/feature-33-security-operations.md`:
  - line 74 (FR-007): "Visitor entries, guard rounds, incidents and work orders MUST be four distinct records with separate capabilities".
  - line 132 (Capability separation): "`security.round.record`, `security.visitor.record`, `security.incident.record`, `security.incident.review`, `facility.workorder.manage`, `facility.workorder.complete` are independent; no role label implies another (RBAC.md)."
  - line 79 (FR-012): "Offline round observations MUST replay as allowlisted typed operations with a stable client `id`/`intent_id`; duplicates reconcile to exactly one observation, a replay never overwrites a later correction".
- Students, `features/feature-22-learner-membership.md`:
  - line 93 (FR-001): "Every operation in this feature MUST derive tenant, school (ADR-006 leaf) and actor from the verified server-side principal and MUST predicate every applicable tenant, organization/school and resource scope in the NestJS query path".
  - line 161: "Authority is never inferred from a role label, rank or wildcard".
  - line 260 inventories the direct route: "`DELETE` | `/students/:id` | `remove` | `students.controller.ts` | UserRole.ADMIN".
- Classes, `features/feature-31-record-boundaries.md`:
  - line 99 (FR-005, BP-ACADEMIC-COHORT-001): "period, level, capacity, sibling-school and concurrent-change cases MUST NOT create an invalid or cross-scope cohort."
  - line 200: "Role labels grant nothing (feature 30)."
- Impersonation: `features/feature-05-auth-ceremonies.md` line 414 (O-05-2): "Absent from the release-1 build (not merely denied), with a negative test"; `backend/src/common/request-identity.ts:33`: "release 1 (FR-016): refused, never resolved by reading either subject."
- Revoked authority replayed, `docs/architecture/specs/API_DESIGN_SPEC.md`:
  - line 487 (API-SYNC-003): "NestJS classifies every outcome as one of: committed and replayable, definitively rejected, version conflict requiring resolution, authorization/scope changed, or indeterminate/retryable."
  - line 523: "On `409`, `412`, authorization change, or an indeterminate response, the client keeps a durable terminal/conflict record until the user has seen the outcome or an authorized resolution succeeds."

  Authority is read when the intent is replayed. A revoked grant or role row
  answers 403 (`OPERATION.NOT_PERMITTED`, `SECURITY.CAPABILITY.REQUIRED` or the
  role-row refusal; batch `UNAUTHORIZED`), or `SYNC.AUTHORITY.CHANGED` (batch
  `CHANGED_AUTHORITY`) when the intent carries a captured authority tuple.
  The transaction rolls back, so no intent is claimed and nothing is applied
  or dropped silently. No new state was added. A refused target outside
  the caller's schools answers 404 (batch `REJECTED`) with a body that names
  no id.

`BLUEPRINT.md` was not needed: every question was answered by a feature spec.

## Stopped: attendance needs a capture grant that no direct route checks

The sweep flagged `attendance_records.upsert`/`.delete` (high) for not
requiring `BP-ATTENDANCE-CAPTURE-001`. The spec does require it:

- `features/feature-01-academic-publication.md` line 133 (FR-002, BP-ATTENDANCE-CAPTURE-001): "The platform MUST let the assigned teacher deliberately assign one enabled attendance status to one roster learner while retaining local intent and provenance."
- line 282 (Write scope): "Attendance capture, bulk mark, draft, bulk draft, submit, moderate, approve, publish, correct, withdraw and appeal are separate capabilities; none implies another; a role label or rank (`teacher`, `hod`, `exam_officer`, `principal`) grants none".

No direct route offers a grant-checked capture, so sync has nothing to mirror:

- The legacy routes that write `attendance_records` (`POST /attendance/records`,
  `PATCH`/`DELETE /attendance/records/:id`, `POST /attendance/records/bulk`) are
  `@Roles(...ATTENDANCE_WRITE_ROLES)` plus `assertCanMarkClass` /
  `resolveAuthorizedAttendanceClassOrganization`, where `admin`,
  `school_admin`, `principal`, `owner`, `org_admin` and `platform_admin` role
  rows in the class's school bypass the assignment
  (`PRIVILEGED_ATTENDANCE_ROLES`). `grep -rn "BP-ATTENDANCE-CAPTURE-001" backend/src`
  finds the id only in the role catalogue, the coverage fixture, a policy
  comment and the release catalogue.
- `backend/src/release-catalogue/release-catalogue.entries.ts:2376`: "row 25 BP-ATTENDANCE-CAPTURE-001: no configured-session capture route exists; marks travel only inside the row 26 commit body."
- feature 01 line 304: "Legacy `/grades/**`, `/assessments/**` and `/attendance/**` routes stay behind the release gate and are not extended with these semantics."

The sync attendance path already uses those same helpers (`resolveMarkableClassLeaf`
-> `resolveAuthorizedAttendanceClassOrganization`, `assertAttendanceRecordMutable`,
the approval helpers), so it matches the direct route. Requiring the capture
grant on sync alone would be a new authorization rule. It would also refuse
school administrators that the direct route admits (`school_administrator`
does not hold `BP-ATTENDANCE-CAPTURE-001` in `first-school-role.catalogue.ts`).
Nothing was changed for attendance except the impersonation refusal, which
applies to every sync write. The legitimate offline path is unchanged: the
existing attendance sync specs (`sync-us57-acceptance`,
`sync-attendance-*`, `sync-fr014-attendance-kill-matrix`, `sync-fr016-attendance-leaf`)
pass unmodified.

Open for an owner/CTO decision: (a) add a grant-checked capture route (or
extend the configured commit route, row 26) and then point sync at it, or
(b) require `BP-ATTENDANCE-CAPTURE-001` on the legacy routes and sync
together, despite line 304.

## Tests (named for the requirement rows)

| Spec | Proves |
| --- | --- |
| `backend/src/sync/sync-write-principal.O-05-2.spec.ts` (13) | every catalogue operation on `/sync/intents`, every batch item, the legacy record tables and conflict resolution refuse an impersonated session; the plain principal still reaches the operation path |
| `backend/src/sync/sync-security-round-capability.FR-007.spec.ts` (24) | single and batch: no grant, label only, grant whose role row is in the sibling school, grant in another tenant, revoked grant replayed, another officer's round, sibling-school round (also for a school-A admin), another tenant's round, every edit, every delete and an impersonated officer are refused with no row or intent written; refusal before any record read; the officer with the grant is admitted and the same intent replayed answers once; with no grant source bound (today) the officer is refused like the direct route |
| `backend/src/sync/sync-student-delete-scope.FR-001.spec.ts` (28) | record path (legacy/conflict), single and batch: no admin row, admin label only, a teacher of the learner, sibling-school admin, sibling-school learner, another tenant's admin and learner, revoked row replayed, already-withdrawn learner, impersonated: refused with no effect; the school-A admin is admitted and the replayed intent answers once with one effect; batch items isolated |
| `backend/src/sync/sync-class-delete-scope.FR-005.spec.ts` (30) | the same matrix for classes (principal label without the row, the class's homeroom teacher) |

The fake databases apply every where-predicate and roll a refused transaction
back. Existing specs that changed with the behaviour (no assertion removed):
`sync-upsert.service.spec.ts` (round runner cases run with a bound grant
source; the admin edit case now expects the refusal),
`sync-delete-authz.service.spec.ts` (round deletes refused before any read;
the student lookup asserts the new predicate), `sync-security-round-race.spec.ts`
(concurrent and sequential edits are refused and the round is unchanged; a
create-shaped replay answers the stored round).

## Mutation proofs (each file restored and the spec re-run green)

| Mutation | Expected failing run |
| --- | --- |
| `impersonatedSyncWriteRefusal` never refuses | O-05-2 spec: 12 failed, 1 passed |
| `requireSyncRecordTenant` without the refusal | O-05-2 spec: 1 failed, 12 passed |
| `assertSyncOperationAdmissible` skips the grant | FR-007 spec: 11 failed, 12 passed |
| round edit admitted (runner) | FR-007 + race specs: 3 failed, 22 passed |
| `SyncDeleteAuthzService` without the round refusal | delete-authz spec: 4 failed, 25 passed |
| replay without the existing officer's campus scope | FR-007 spec: 1 failed, 23 passed |
| students: tenant-only check restored | FR-001 spec: 6 failed, 22 passed |
| students: `deleted_at: null` removed | FR-001 spec: 1 failed, 27 passed |
| classes: tenant-only check restored | FR-005 spec: 5 failed, 25 passed |
| classes: school predicate dropped | FR-005 spec: 2 failed, 28 passed |

Survived (recorded, not hidden): removing only `studentReadScopeWhere` from
the student lookup (28 passed), because `studentReadRelationshipHolds`
independently refuses a school it does not cover. The direct guard layers the
same two checks.

## Open questions

1. Attendance capture grant (Stopped, above). Decided and implemented: see
   "Attendance, online-only entities, existence oracle" below.
2. `classes.delete` through sync admits `admin` role rows only; the direct
   route admits `CLASSES_WRITE_ROLES` (admin, principal, deputy_academics,
   director_of_studies). Sync was left narrower (deny by default); widening it
   to match the route needs a decision.
3. Feature 22 line 98 (FR-006): "This feature is online-only in every admitted
   profile until a release profile names an offline-capable portion with
   allowlisted generated operation records". Feature 31 line 284 names only
   "attendance capture/commit" as the offline portion of a later native
   profile. `students.delete` and `classes.delete` therefore probably do not
   belong in `SYNC_OPERATION_CATALOGUE` / `SYNC_OFFLINE_RELEASE_PROFILE` at
   all. That is a release-profile decision, and it is not made here.
   Decided (CTO, delegated): removed; see the section below.
4. On `/sync/intents` an update of an existing record without `base_version`
   answers `SYNC.BASE_VERSION.REQUIRED` (400, batch `REJECTED`) before the
   runner's authorization. The answer differs from a fresh id, for every
   table. This behaviour predates this package and is unchanged except for
   security rounds, where the grant check now runs before any target read.
   Decided and implemented: see the section below.

## Attendance, online-only entities, existence oracle

Date: 2026-11-28. Lane: `backend/src/**`, `docs/**`. The owner delegated the
three open questions above to the CTO; the decisions were implemented unless
a spec sentence said otherwise. None did, so nothing was stopped. One commit
per decision: `2a8a924bca` (online-only entities), `07323dc4a3` (existence
oracle), and the attendance commit that adds this section.
`BLUEPRINT.md` was not needed: every question was answered by a feature spec.

### 1. Attendance capture needs BP-ATTENDANCE-CAPTURE-001 on every path

Spec sentences:

- `features/feature-01-academic-publication.md:133` (FR-002,
  BP-ATTENDANCE-CAPTURE-001): "The platform MUST let the assigned teacher
  deliberately assign one enabled attendance status to one roster learner
  while retaining local intent and provenance."
- `features/feature-01-academic-publication.md:282` (Write scope):
  "Attendance capture, bulk mark, draft, bulk draft, submit, moderate,
  approve, publish, correct, withdraw and appeal are separate capabilities;
  none implies another; a role label or rank (`teacher`, `hod`,
  `exam_officer`, `principal`) grants none".
- `features/feature-01-academic-publication.md:309` (API table) names the
  governed capture operation: "`POST` | `/attendance/sessions/{sessionId}/marks`
  | BP-ATTENDANCE-CAPTURE-001". It is a *proposed* route and does not exist in
  `backend/src` (no `marks` handler in any attendance controller);
  `backend/src/release-catalogue/release-catalogue.entries.ts:2376`: "row 25
  BP-ATTENDANCE-CAPTURE-001: no configured-session capture route exists; marks
  travel only inside the row 26 commit body." So there was no capture route to
  put the grant on, and building one is outside this package.
- `features/feature-01-academic-publication.md:304`: "Legacy `/grades/**`,
  `/assessments/**` and `/attendance/**` routes stay behind the release gate
  and are not extended with these semantics." This bars extending them; it
  does not say they stay as they are for a named profile. Decision applied:
  they must not be a second, weaker door, so the same grant check is put in
  front of them, with no new semantics.

Who holds the capability: `backend/src/auth/role-grants/first-school-role.catalogue.ts:210`
lists `BP-ATTENDANCE-CAPTURE-001` under `teacher` (line 208) only;
`school_administrator` (line 181) does not hold it. No role was changed.

What changed (`backend/src/attendance/attendance-capture-grant.helper.ts`):
the grant is read by `schoolCapabilityGrants`, the same grant-store reader the
other first-school capabilities use (tenant, `SCHOOL` scope, `ACTIVE`,
effective now, not revoked, an active leaf school). Mirroring the grade
draft path after `c13798fb61` (grant first, then the direct routes' own
narrowing):

| Path | Grant before any target read | Class-level grant, school, assignment |
| --- | --- | --- |
| `POST /attendance/records` | `createAttendanceRecord` | `assertCanMarkClass` |
| `POST /attendance/entries`, `/attendance/entries/bulk` | `assertCanMarkEntries` | `resolveAuthorizedAttendanceClassOrganization` per register |
| `POST /attendance/sessions` | (section read first, unchanged) | `resolveMarkableClassLeaf` |
| `PATCH`/`DELETE /attendance/records/:id` | `resolveMutableAttendanceRecordLeaf` | same helper |
| `POST /attendance/records/bulk` | refused for everyone by the bulk policy (BP-ATTENDANCE-BULK-001), unchanged | n/a |
| sync `attendance_records.upsert`/`.delete`, single and each batch item | `assertSyncOperationAdmissible` | the runner and `SyncDeleteAuthzService` call the same class helpers |
| legacy `/sync/record` and conflict resolution | the class helpers | same |

The class-level check (`resolveAuthorizedAttendanceClassOrganizationFromRows`)
requires the grant in the class's own school (a sibling-school or
other-tenant grant answers like a role row elsewhere) and removes the
role-label bypass on writes: a privileged role row (`admin`, `principal`,
...) skips the assignment only where a non-teacher capture grant covers the
school, as `resolveGrantedAttendanceCohort` does; the catalogue has none, so
every capture needs the teacher grant AND a live assignment (homeroom,
section or subject). The read-only markable-classes listing keeps its
role-row answer. The direct write handlers take the principal from
`capturePrincipal` (`requestGrantPrincipalId`), so an impersonated request is
refused before any grant is read; sync already refused it.

The legitimate offline path: a teacher holding the grant for their own class
marks directly and through sync; an offline queue replayed in order is
admitted item by item, its replay adds nothing, a stale base stays
`CONFLICTED` (durable idempotency and conflict states unchanged). An intent
recorded under the grant and replayed after revocation is refused 403
(batch `UNAUTHORIZED`), the API_DESIGN_SPEC API-SYNC-003 "authorization/scope
changed" outcome; the transaction rolls back, so nothing is claimed, applied
or silently dropped.

Consequence (stated plainly): only a principal holding a current
`teacher` grant with BP-ATTENDANCE-CAPTURE-001 in the class's school and
assigned to the class can now write attendance through the legacy routes or
sync. Principals, school administrators and admins without such a grant and
assignment are refused, including the approval transition (status
`approved`) that rides on those writes.

Staging journeys (list A attendance rows): the six list A attendance journeys
(`apps/portal/e2e/list-a-attendance.spec.ts`: BP-ATTENDANCE-POLICY-001,
SESSION/CAPTURE/COMMIT-001, PROJECTION-001, CORRECT-001, plus the report and
audit rows) run on `/teacher/attendance/configured` and the configured-session
routes (`attendance/configured-sessions/...`, own grants:
BP-ATTENDANCE-SESSION-001, -COMMIT-001, -CORRECT-001). None of those routes
changed, so those journeys behave the same. What behaves differently is the
legacy portal attendance tracker (`apps/portal/src/hooks/useAttendance.ts`,
`hooks/queries/useAttendance.ts`, `lib/api/attendance.ts`: `POST
/attendance/records`, `/attendance/entries/bulk`, `PATCH`/`DELETE
/attendance/records/:id`) and native offline attendance sync: an admin or
principal account, or a teacher without a teacher grant in that school or not
assigned to the class, now gets 403 there.

### 2. Students and cohorts are online-only

- `features/feature-22-learner-membership.md:98` (FR-006): "This feature is
  online-only in every admitted profile until a release profile names an
  offline-capable portion with allowlisted generated operation records".
- `features/feature-31-record-boundaries.md:284` (Offline-capable portion):
  "FIRST_SCHOOL_PORTAL_V1: none ... For a later native profile: only
  attendance capture/commit as allowlisted generated operation records".

Both say what the sweep reported, so `students.delete` and `classes.delete`
left `SYNC_OPERATION_CATALOGUE`, `SYNC_OPERATION_JOURNEYS` and
`SYNC_OPERATION_CONFLICT_CONTRACTS` (the profile lists `SYNC_OPERATION_IDS`).
No other student or cohort write was in the catalogue. An intent naming either
is an unknown operation: the DTO `@IsIn` allowlist refuses it at the HTTP
boundary, and the catalogue lookup refuses it with `SYNC.ENVELOPE.REFUSED`
(batch `UNSUPPORTED_VERSION`) before any read. The direct routes are
unchanged; `SyncDeleteAuthzService` keeps its student/class scope for the
legacy record and conflict paths.

### 3. No existence oracle on sync updates

`commitOperation` answered `SYNC.BASE_VERSION.REQUIRED` (400) and `.STALE`
(with the server version) before the table's authorization. Now the record's
version is read before dispatch but answered only from an `admitted` hook
(`backend/src/sync/sync-target-admitted.ts`) that the attendance, grade and
security-round runners and the delete path call at their authorization point,
before any write; the intent claim moved into the same hook, so a refusal
still claims nothing. A dispatch that never calls it gets it afterwards in the
same transaction. An unauthorized caller gets the same refusal for an existing
and a fresh id; an authorized caller keeps the 400.

### Tests (named for the requirement rows)

| Spec | Proves |
| --- | --- |
| `backend/src/sync/sync-attendance-capture-grant.FR-002.spec.ts` (48) | direct (POST, DELETE), sync single (upsert, delete) and sync batch: no grant, label only, another class's teacher, sibling-school grant, other-tenant grant, revoked grant replayed, impersonated, sibling-school and other-tenant classes refused with no register or intent; a no-grant caller refused before any class/register read, alike for an existing and a fresh id; the teacher admitted online, by an in-order offline replay (replay adds nothing, stale base `CONFLICTED`); an intent replayed after revocation `UNAUTHORIZED`, never applied |
| `backend/src/attendance/attendance-capture-grant.helper.spec.ts` (5) | the grant read (principal, tenant, SCHOOL, ACTIVE, teacher role); other principal, other tenant, revoked refused alike; school and school-wide coverage |
| `backend/src/sync/sync-online-only-entities.FR-006.spec.ts` (12) | registries hold no student or cohort operation; DTO and catalogue refuse them; single and batch with no read, intent or effect |
| INV-AUTHZ-025 block in `backend/src/sync/sync-grade-draft-grant.FR-004.spec.ts` (13) | the base-version answer never precedes authorization, single and batch, missing and stale base; the authorized teacher keeps 400 |

Existing specs that changed with the behaviour (no assertion removed): the
FR-001 and FR-005 intents cases now expect the unknown-operation refusal;
mocked-upsert sync specs call the `admitted` hook as the runners do; fixtures
of legitimate attendance writers now hold a capture grant
(`attendance-capture-grant.spec-helper.ts`); the tests that asserted the
admin/principal label bypass now assert its refusal and then admission once
the admin is assigned (`attendance-class-ownership.helper.spec.ts`,
`attendance.service.spec.ts`, `attendance-bulk.service.spec.ts`,
`attendance-record-authz.helper.spec.ts`, `attendance-sessions.service.spec.ts`,
`sync-delete-authz.service.spec.ts`, `sync-attendance-idor.spec.ts`).

### Mutation proofs (each file restored and the spec re-run green)

| Mutation | Expected failing run |
| --- | --- |
| attendance: no class-level capture grant | FR-002 spec: 8 failed, 40 passed |
| attendance: no grant before the sync target read | FR-002 spec: 1 failed, 47 passed |
| attendance: role-label bypass restored | 7 attendance/sync specs: 8 failed, 186 passed |
| online-only: `students.delete` re-added to the catalogue | FR-006 + FR-001 specs: 24 failed, 16 passed |
| online-only: `classes.delete` re-added to all three registries | FR-006 + FR-005 specs: 25 failed, 17 passed |
| oracle: HEAD commit helper (base check before authorization) | INV-AUTHZ-025 block: 12 failed, 1 passed |
| oracle: hook moved before the grade grant | INV-AUTHZ-025 block: 12 failed, 1 passed |

### Checks

`npx tsc --noEmit -p tsconfig.build.json` exit 0; `npx jest src/sync
src/attendance src/students src/classes src/common/security-content
src/common/validation --maxWorkers=3`: 338 suites, 3563 tests passed;
prettier and `eslint --max-warnings=0` clean on the changed files;
`check-tenancy-invariants.mjs` and `check-endpoint-dto-binding.mjs` exit 0;
backend vacuous-test ratchet PASS (27, baseline 27).

Red only until the CTO regenerates at integration: `backend/openapi.json`
still lists `students.delete`/`classes.delete` in the `operation_id` enum
(openapi-freshness), and the generated `packages/dart-sdk` model and
`apps/flutter/lib/core/offline/intent/intent_catalogue.dart` still name them
(outside this lane). `backend/operation-catalogue.json` does not name them.

Not fixed (pre-existing, outside this change): `backend/src/domain-persistence/US-14.4.archive-effect-wiring.spec.ts`
"delete before archive"/"delete after restore" fail because its fake has no
`user_roles` since `e109df5dbc` (students delete scope); this package does not
touch that path.


## Follow-ups from the independent verification (ACCEPT_WITH_CHANGES)

Date: 2026-11-28. Lane: `backend/src/**`, `docs/**`. Source:
`docs/evidence/verify-attendance-sync-authority-20261128.md` (F-2, F-3, F-4,
F-5). One commit per item. `backend/openapi.json` and the Dart SDK were not
regenerated (the CTO does that at integration).

### F-2: one removed operation no longer refuses a whole sync batch

Decision (CTO, from CLAUDE.md rule 6): `/sync/intents/batch` validates its
items one by one. Spec sentences:

- `features/feature-57-api-sync.md:155`: "A batch of 100 intents with one
  unsupported version: the other 99 are processed; the one item gets
  `UNSUPPORTED_VERSION`."
- `features/feature-57-api-sync.md:210`: per item `COMMITTED or REJECTED or
  PENDING or CONFLICTED or INDETERMINATE or UNAUTHORIZED or
  UNSUPPORTED_VERSION`; "whole-request `400` for arbitrary table/credential".

The vocabulary already has the state: `UNSUPPORTED_VERSION`
(`SYNC_BATCH_ITEM_STATUSES`, `sync-operation-batch.classify.ts`), which the
single path's catalogue lookup already answers (`SYNC.ENVELOPE.REFUSED`).
The Flutter client treats it as terminal, not resendable
(`apps/flutter/lib/core/offline/intent/intent_record.dart`, read-only):
`bool get dispatchable => this == queued || this == pending;` and
`needsAttention` includes `this == unsupportedVersion`;
`intent_wire_results.dart` maps `'UNSUPPORTED_VERSION' =>
IntentState.unsupportedVersion`.

What changed:

- `backend/src/sync/dto/sync-operation-batch-item.dto.ts` (new):
  `SyncOperationBatchItemDto` = `OmitType(SyncOperationRecordDto,
  ['operation_id'])` plus `operation_id` checked for shape only
  (`@IsString() @Matches(/^[A-Za-z0-9._:-]{1,128}$/)`). Every other field of
  every item (UUID intent id, digest, sequence, payload, unknown fields such
  as `table`) is validated exactly as before, so a structurally invalid
  envelope is still one 400.
- `SyncOperationBatchDto.items` validates with that item class.
- `SyncOperationBatchService.submitOne` refuses an operation outside
  `SYNC_OPERATION_IDS` before calling the single-operation path (no read, no
  claim, no effect), with `SYNC.ENVELOPE.REFUSED`, typed
  `UNSUPPORTED_VERSION`. The neighbours are processed normally.

Wire shapes: the request schema in OpenAPI is unchanged in type (`items` is
still documented as `[SyncOperationRecordDto]` with the `operation_id` enum);
only the `items` description changed. The behaviour change on the wire: a
batch item naming an operation outside the enum now gets a 201 per-item
`{intent_id, status: 'UNSUPPORTED_VERSION', code: 'SYNC.ENVELOPE.REFUSED'}`
instead of a whole-request 400. The single `/sync/intents` route is unchanged
(400 `VALIDATION.FIELD_INVALID`).

Tests:

| Spec | Proves |
| --- | --- |
| `backend/src/sync/sync-batch-item-validation.F-2.http.spec.ts` (12, new) | real pipe, real batch and single-operation services, fake DB: [mark, old `students.delete`, mark] applies both marks (two upserts, two intents claimed) and answers the delete alone `UNSUPPORTED_VERSION` with no delete authz, no soft delete, no student read and no claim; the whole body is byte-identical whether the learner exists or not; `classes.delete`, `students.upsert`, `unknown.operation` alike; not an array, an array body, 101 items, an empty batch, an item naming `table`, an item without an intent id, a non-identifier operation id: one 400 `VALIDATION.*`, nothing processed |
| `sync-online-only-old-intent.FR-006.http.spec.ts` | its batch case recorded the old whole-batch 400 (the F-2 finding); it now asserts the decided behaviour (201, both items reach the batch service). The single-route cases are unchanged |
| `sync-operation-batch.spec.ts`, `sync-write-principal.O-05-2.spec.ts` | fixtures only: their items now carry a catalogue `operation_id` (one used the removed `students.delete` as a committing neighbour); assertions unchanged |

Mutations:

| Mutation | Result |
| --- | --- |
| M-F2a: batch items validated whole by `SyncOperationRecordDto` again (`@Type`) | F-2 spec: `Tests:       5 failed, 7 passed, 12 total`; restored `12 passed` |
| M-F2b: the batch service's catalogue pre-check disabled | survived (`Tests:       24 passed, 24 total` with the FR-006 spec): the single path's catalogue lookup (`validateOperation`) refuses the same item with the same code before any read. Defence in depth, recorded, not hidden |

### F-3: the US-14.4 archive-effect-wiring spec exercises the real student delete check

`backend/src/domain-persistence/US-14.4.archive-effect-wiring.spec.ts`
("delete before archive", "delete after restore") failed on this branch
because `assertSyncStudentDeletable` (`e109df5dbc`,
`sync-record-delete-scope.helper.ts`) reads `user_roles` and the spec's fake
had none (`OTHER:Cannot read properties of undefined (reading 'findMany')`).
The code was right; the fixture was stale.

Fix (fixture only): the fake now holds what the check reads, a school admin
role row for the actor (`user_roles.findMany`) and a student in that school
(`organization_id`). Every assertion is kept; added: when admitted, the role
rows are read for exactly the actor and tenant, and the student lookup
carries `id`, `tenant_id` and `deleted_at: null`; when archived, neither is
read.

- The HEAD fixture copied to a temporary spec on this tree (then removed):
  `Tests:       2 failed, 22 passed, 24 total`.
- After the fix: `Tests:       24 passed, 24 total`.
- Mutation M-F3 (`SyncDeleteAuthzService.assertCanDelete` without
  `admitTenantLocalClient`, i.e. the archive effect not wired):
  `Tests:       1 failed, 23 passed, 24 total` ("delete after archive");
  restored `24 passed`.

### F-5 (LOW): an unassigned same-school grant holder can no longer tell an existing register from a missing one

Before: on `DELETE /attendance/records/:id` (and `PATCH`, and the sync
`attendance_records.delete`, which share `resolveMutableAttendanceRecordLeaf`)
a caller holding `BP-ATTENDANCE-CAPTURE-001` in the school but not assigned
to the class got 403 "You can only mark attendance for a class you are
assigned to" for an existing register and 404 `RESOURCE.NOT_FOUND` for a
missing one. Spec sentence: `features/feature-01-academic-publication.md`
(Data Ownership, Cross-scope access): "Wrong tenant, wrong leaf, unknown id
and unauthorized resource answer an identical not-found/denied body
(INV-AUTHZ-025)."

Fix (`backend/src/attendance/attendance-record-authz.helper.ts`): once the
caller has a capture grant, a missing register and every 403 of the class
authorization (class unresolved, sibling school, not assigned) answer the
refusal a caller with no grant gets, 403 "The capability for this operation
is not granted.", with the same capability-only log line
(`denied capability=BP-ATTENDANCE-CAPTURE-001`). An internal call with no
actor keeps its 404. The assigned teacher is still admitted.

Wire change: for an authenticated caller these routes answer 403 (the
no-grant body) instead of 404 for a missing register; on sync a missing
register's delete is now `UNAUTHORIZED` instead of `REJECTED` (both
terminal). No DTO or OpenAPI schema changed.

Tests: `backend/src/attendance/attendance-register-target-no-oracle.F-5.spec.ts`
(7): DELETE, PATCH and sync delete for an existing register of an unassigned
class, a sibling-school register and a missing id are byte-identical to the
no-grant refusal and write nothing; the log line is the capability-only
line; the assigned teacher is admitted. Specs that asserted the old answers
now assert the new one (no assertion removed):
`attendance-record-authz.helper.spec.ts` (outside the tenant: 403
no-grant), `attendance-record-update-day.spec.ts` (missing register: 403),
`sync-delete-authz.service.spec.ts` (admin row, no assignment: the no-grant
message).

Mutation M-F5 (the HEAD helper restored): F-5 spec
`Tests:       4 failed, 3 passed, 7 total`; restored `7 passed`.

### F-4: who approves an attendance register. Not answered by the spec; nothing changed (deny by default)

Today an approval (status `approved` on PATCH /attendance/records/:id or a
sync `attendance_records.upsert`) needs an approver label and row
(`ATTENDANCE_APPROVER_ROLES`: admin, school_admin, principal) AND a current
teacher `BP-ATTENDANCE-CAPTURE-001` grant in the class's school AND a live
class assignment. The catalogue gives that grant only to `teacher`
(`backend/src/auth/role-grants/first-school-role.catalogue.ts:181-216`:
`school_administrator` holds `BP-ATTENDANCE-POLICY-001` and
`BP-ATTENDANCE-PROJECTION-001` only; `teacher` holds SESSION, CAPTURE,
COMMIT, CORRECT, PROJECTION), so no seeded account can approve.

What was searched, and what it says:

- Feature 01 (`grep -n -i "approv\|finalis\|finaliz\|lock\|review"`): no
  attendance approval requirement, capability or route. The attendance
  rows are CAPTURE (FR-002, "the assigned teacher") and BULK (FR-003).
  Line 210 (FR-015): "a register commits only when complete (owned by
  BP-ATTENDANCE-COMMIT-001); corrections append superseding versions".
  Line 282 (Write scope): "Attendance capture, bulk mark, draft, bulk draft,
  submit, moderate, approve, publish, correct, withdraw and appeal are
  separate capabilities; none implies another; a role label or rank ...
  grants none". The "approve" there is the grade row (BP-GRADE-APPROVE-001,
  FR-008); the API table has no attendance approval route. Line 304:
  "Legacy `/grades/**`, `/assessments/**` and `/attendance/**` routes stay
  behind the release gate and are not extended with these semantics."
- Feature 31 (owner of the attendance aggregate): line 27, US-31.2 "**As a**
  teacher and school administrator ... **I want** to open the right
  configured session and commit one complete reviewed aggregate"; line 100
  (FR-006, BP-ATTENDANCE-COMMIT-001): "Committing a session MUST be one
  complete reviewed aggregate"; line 153: "School values (register kinds,
  status codes, who may correct) come only from the school's signed-off
  written practice."
- PRODUCT_SPEC: line 1027 (`BP-ATTENDANCE-COMMIT-001`): "Commit one complete
  reviewed session aggregate ..."; line 243: "Teacher / HOD / exam officer /
  grade approver | Teach assigned cohorts; mark attendance; ...". No
  attendance approver.
- BLUEPRINT.md 17.4 Attendance aggregate (L3822-3826): "The assigned teacher
  deliberately records or bulk-confirms statuses, reviews unmarked/changed
  membership, then submits one stable aggregate operation." 13.5
  (L2880-2898): review then one idempotent aggregate commit; "Correction
  after commit creates a new authorized version". No approval step.
- Operation catalogue (`release-catalogue.entries.ts`): the attendance
  capability ids are `BP-ATTENDANCE-CAPTURE-001 BP-ATTENDANCE-COMMIT-001
  BP-ATTENDANCE-CORRECT-001 BP-ATTENDANCE-POLICY-001
  BP-ATTENDANCE-PROJECTION-001 BP-ATTENDANCE-SESSION-001`; no approval
  operation (`attendance-approve-capability-ids=0` across features,
  docs/product, backend/src and BLUEPRINT.md).
- The only source naming an approver is a platform invariant, not a product
  spec: `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:4027`
  INV-AUTHZ-037 "Approving an attendance register MUST be a school-leadership
  act ... Only a caller holding an approver role (`admin`, `school_admin`,
  `principal`) MAY write status `approved` ... The approver set is a CTO
  default (2026-11-06) that the owner may change." It is expressed in role
  labels, which feature 01 line 282 says grant nothing.

Neither the feature specs, PRODUCT_SPEC nor BLUEPRINT.md name who approves a
legacy or sync register, so per the instruction nothing was changed and the
deny-by-default state stays.

Owner question (F-4): the legacy `attendance_records.status = 'approved'`
transition has no counterpart in the governed attendance model. Which
reading applies?

- Reading A, "finalising is the assigned teacher's commit": the governed
  equivalent of an approved register is the complete aggregate commit
  (BP-ATTENDANCE-COMMIT-001), which BLUEPRINT 17.4 (L3822-3826) gives to
  "The assigned teacher" and the catalogue grants to `teacher` only;
  corrections after it are BP-ATTENDANCE-CORRECT-001. Under A the legacy
  approval is either the capturing assigned teacher's own act (drop the
  leader-label requirement of INV-AUTHZ-037) or is not offered on the
  legacy/sync paths at all (feature 01 line 304: legacy routes "are not
  extended with these semantics").
- Reading B, "approval is a separate school-leadership review": INV-AUTHZ-037
  (approval is "a school-leadership act"), US-31.2's actor ("teacher and
  school administrator") and feature 01 line 282 ("approve" is a separate
  capability that capture does not imply). Under B approval needs its own
  capability id (none exists in the catalogue), granted to
  `school_administrator` (and/or principal) at the register's school,
  checked through the grant model with tenant and school predicates, with
  no class assignment and no capture grant required, and INV-AUTHZ-037
  restated in capabilities instead of labels.

Staging journeys that write or approve attendance (`apps/portal/e2e/`,
read-only; no credential file read). `grep -rln
"attendance/records\|attendance/entries\|attendance/sessions\|sync/intents\|sync/record" apps/portal/e2e`
finds no file (exit 1), and the only "approv" hits in the attendance
journeys are the low-end harness strings ("never an approval",
"Evidence complete (not an approval)").

| Journey step | Role (fixture) | Writes / approves | Routes and helpers | On this tree |
| --- | --- | --- | --- | --- |
| `list-a-attendance.spec.ts` BP-ATTENDANCE-POLICY-001 (line 38) | admin (`declareListAJourney('attendance', ['admin', 'teacher'], ...)`, line 36) | writes an attendance policy | `/attendance/policy`, configured-policy routes | unaffected: none of the changed helpers |
| `list-a-attendance.spec.ts` SESSION/CAPTURE/COMMIT-001 (line 76) | teacher | writes marks and commits | `/teacher/attendance/configured`; `attendance/configured-sessions/...` (own grants via `resolveGrantedAttendanceCohort`) | unaffected |
| `list-a-attendance.spec.ts` PROJECTION-001 (line 118) | teacher | read | same | unaffected |
| `list-a-attendance.spec.ts` CORRECT-001 (line 151) | teacher | appends a correction | `commits/:id/corrections` | unaffected |
| `ux-attendance-lowend-usability.spec.ts` 50-learner commit (line 147) | teacher (`teacherPage`) | commits | `/attendance/mark/:classId` -> `configured.submit` (`apps/portal/src/pages/MarkAttendance.tsx:76`) | unaffected |
| `attendance.spec.ts` tracker, teacher page, stats | teacher, admin | none (page renders, a read) | n/a | unaffected |

`attendance-grant-cohort.helper.ts` (the configured-session authority)
imports only the two message constants from `attendance-class-ownership.helper.ts`,
so no recorded journey step reaches a helper changed on this branch. No
recorded step approves a register, so no step fails because of F-4; what is
lost (approval of a legacy or sync register by any seeded account) has no
recorded journey. The CTO decides whether the seed gains a grant once the
owner answers the question above.
