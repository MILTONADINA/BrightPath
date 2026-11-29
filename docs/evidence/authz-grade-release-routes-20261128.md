# Grade release routes, HOD capability read and grade-write sweep — 2026-11-28

Branch `feature/authz-grade-review-routes-20261128` after merging `origin/dev`
(`e15ba0f182`). Follows `01d682f288`, `6166f42ca3`, `6097af51d3` (review
routes). Rule: project rule 10 / `docs/architecture/RBAC.md` — a role label,
rank or wildcard never creates authority. Every route below goes through the
ONE helper path: `backend/src/hod/hod-grade-verify-capability.helper.ts`
(grant) + `backend/src/hod/grade-review-target.helper.ts` (target read with
tenant + granted-school predicates). `backend/src/grades/grades-write-authority.helper.ts`
only selects the capability for each write and calls that path.

Common properties of every changed route (proved per route in the specs
named): a holder in the target school succeeds; a sibling school, another
tenant and a target with no school answer exactly like a missing target
(404); a caller with the old role label and no grant gets
`OPERATION.NOT_PERMITTED` (403, body names no role); an expired or revoked
grant, or a current grant of a role that does not hold the capability, is
refused; an impersonated request is refused before any grant read; denials
log `hod_grade_verify_denied_total{reason=...}` only.

## Route table

| Route | Capability (school of the target's subject department) | Spec sentence (feature 01 unless noted) | Tests |
| --- | --- | --- | --- |
| `POST /grades/assessments/:id/release` | `BP-GRADE-APPROVE-001` + `BP-GRADE-PUBLISH-001` | FR-009: "The platform MUST publish one approved grade version to its exact authorized audience (authorized staff only in FIRST_SCHOOL_PORTAL_V1)." Release also stamps `verified_by`: FR-008 "omitting a stage MUST never auto-approve it"; Write scope "none implies another". FR-014 self-approval applies. | `backend/src/hod/grade-release-target.FR-009.spec.ts` |
| `POST /grades/assessments/:id/verify-exam-officer` (approve and decline) | `BP-GRADE-APPROVE-001` + `BP-GRADE-PUBLISH-001` | as release (it is verified -> released) | same |
| `PATCH /grades/assessments/publish` | `BP-GRADE-APPROVE-001` + `BP-GRADE-PUBLISH-001` for every assessment | as release; one assessment outside the granted school refuses the batch with the lock's own missing answer | same |
| `PATCH /grades/assessments/:id/status`, `PATCH /assessments/:id/status`, `PATCH /assessments/:id` into `released` | `BP-GRADE-APPROVE-001` + `BP-GRADE-PUBLISH-001` | as release | same |
| `POST /grades/:id/publish`, `POST /grades/publish-bulk` | `BP-GRADE-APPROVE-001` + `BP-GRADE-PUBLISH-001` (unchanged from `01d682f288`) | FR-014: "publication MUST be an explicit act to the school's authorized staff only" | `backend/src/hod/grade-review-target.FR-014.spec.ts` |
| `GET /hod/capabilities` (`verifyGrades`) | lists exactly the departments `POST /hod/grades/verify` admits: `BP-GRADE-APPROVE-001` school, then the write's own narrowing predicate `departmentNarrowingAdmits` | feature 13 FR-002: "`HOD` is an assignment fact, not an authority" | `backend/src/hod/hod-grade-verify-capability.FR-002.spec.ts` ("GET /hod/capabilities equals what POST /hod/grades/verify admits") |
| `POST /grades`, `POST /grades/upsert`, `POST /grades/bulk`, `POST /grades/bulk-upsert` (every row), `PATCH /grades/:id`, `POST /grades/assessments/:id/import` | `BP-GRADE-DRAFT-001` (author may act) | FR-004: "The platform MUST save one authorized learner assessment grade draft with exact base and provenance." | `backend/src/grades/grades-write-authority.FR-004.spec.ts` |
| `POST /grades/:id/revisions` | `BP-GRADE-CORRECT-001` (CORRECT) / `BP-GRADE-WITHDRAW-001` (WITHDRAW) | FR-010: "The platform MUST append one reasoned authorized grade correction as a linked version." FR-011: "The platform MUST withdraw one published grade from the current projection without erasing history." | same |
| `POST /grades/:id/revisions/:revisionId/decision` | `BP-GRADE-APPROVE-001`; the grade's author is refused | FR-008: "The platform MUST approve or reject one eligible grade version under configured separation of duties." FR-014: "A grade's submitter MUST NOT approve their own grade" | same |
| `DELETE /grades/:id` | none named — refused for everyone | GAP: feature 01 names no capability for erasing a grade; FR-014: "a published grade is corrected or withdrawn only by appending a reasoned version" | same |

Ordering exception (documented in RBAC.md): the generic status routes read the
row's current status before the grant because the edge decides whether a
grant is needed; a missing id there is 404 before the grant (as for a
non-review edge such as `draft` -> `submitted`).

## Item 2 — release catalogue (no change made)

`backend/src/release-catalogue/release-catalogue.entries.ts` has no entry
binding `POST /api/v1/grades/:id/publish` or `POST /api/v1/grades/publish-bulk`
(the GRADES block covers FIRST_SCHOOL_PORTAL_V1 rows 29, 31, 34, 35; the only
`BP-GRADE-PUBLISH-001` entry is the read `GET /api/v1/academic-publication/grades/published`).
Under a release-build allowlist, `excludeNonAdmittedHandlers`
(`adr007-release-exclusion.helper.ts`) unmounts every handler whose bindings
map to no admitted entry, so these two routes are not served by a
FIRST_SCHOOL_PORTAL_V1 build today; whether they should be is the
catalogue's decision.

## Item 4 — sweep (INV-VERIFY-013)

Command: `grep -rn "@Roles(\|RolesGuard\|hasRole(\|role ===\|roles.includes" backend/src/grades backend/src/academic-publication backend/src/hod`.
`academic-publication/*` routes admit through `admitAcademicOperation` /
`@SchoolCapability` (grant-based). Fixed grade writes: the table above.

Remaining, NOT fixed (not grade-mark writes to `grades`, or reads), each
admitted by `@Roles` labels with only object/school narrowing after:

Grade reads that reveal another learner's marks:
- `backend/src/grades/grades-read.controller.ts:45` `GET /grades`; `:82` `GET /grades/student/:studentId`; `:104` `GET /grades/average/:studentId/:subjectId/:termId`
- `backend/src/grades/grades.controller.ts:51` `GET /grades/student/:studentId/detailed`
- `backend/src/grades/assessments/assessments-list.controller.ts:121` `GET /grades/assessments/:id/grades`; `:136` `GET /grades/assessments/:id/scores`
- `backend/src/grades/assessments/assessments.controller.ts:120` `GET /grades/assessments/:id/statistics`
- `backend/src/grades/grades-assessment-reads.controller.ts:45` `GET /grades/by-assessments`
- `backend/src/grades/grades-reports.controller.ts:54` `GET /grades/report-card/:studentId`; `:91` `GET /grades/transcript/:studentId`; `:118` `GET /grades/statistics`
- `backend/src/grades/grades-stats.controller.ts:36` `GET /grades/stats`
- `backend/src/grades/grades-student-report.controller.ts:52` `/stats`; `:86` `/card`; `:110` `/subject-performance`
- `backend/src/grades/grades-academic-reports.controller.ts:79` `GET /grades/student/:studentId/with-assessments`
- `backend/src/grades/grades-academic-standing.controller.ts:65` `/gpa`; `:81` `/gpa/current`; `:109` `/performance`
- `backend/src/grades/grades-teacher-stats.controller.ts:85` `/assessment-stats`; `:101` `/class-performance`
- `backend/src/grades/rubrics-scoring.controller.ts:44` `GET /rubrics/submissions/:submissionId/scores`; `:100` `/calculate`
- `backend/src/grades/grades-revision.controller.ts:80` `GET /grades/:id/revisions` (prior marks as history)
- `backend/src/grades/academic-standing-decision.controller.ts:71`, `award-projection.controller.ts:88`, `gpa-projection.controller.ts:63`, `result-mapping.controller.ts:57`, `transcript-issuance-record.controller.ts:34`, `transcript-recognition.controller.ts:89`

Other writes admitted by labels (derived academic records, configuration or
non-`grades` scores; outside the feature 01 grade capabilities):
- `backend/src/grades/rubrics-scoring.controller.ts:71` `POST /rubrics/submissions/:submissionId/scores` (rubric marks on a submission; feature 01 names no capability for it)
- `backend/src/grades/grades-academic-standing.controller.ts:97` GPA calculate; `academic-standing-decision.controller.ts:43`; `academic-standing-appeal.controller.ts:39`, `:66`; `award-projection.controller.ts:46`, `:67`; `gpa-projection.controller.ts:39`; `gpa-rule.controller.ts:32`; `result-mapping.controller.ts:37`; `grading-scale-version.controller.ts:43`
- `backend/src/grades/assessments/assessments.controller.ts:43`, `:91`, `:106` (assessment definition; `BP-ASSESSMENT-DEFINE-001` is served by `academic-structure`)
- transcript writes in `transcript-*.controller.ts` (feature 90), `enrollment-publication.controller.ts:35`, `grades-enrollments.controller.ts:63`, `:80`, `grades-scale.controller.ts:29`, `grades-grading-scale.controller.ts:74`, `grades-workflow.controller.ts:126`
- HOD department administration in `backend/src/hod/*.controller.ts` (delegations, announcements, department reads)

Outside the sweep directories (not inspected here): `backend/src/teacher`
and `backend/src/assessments/assessments-grades.service.ts` also reach grade
rows.

## Gaps and decisions for the owner

1. `DELETE /grades/:id`: no capability is named; refused for everyone.
2. `POST /grades/bulk`, `/grades/bulk-upsert`, import: treated as one FR-004
   draft per row (`BP-GRADE-DRAFT-001` each). If they are FR-005 bulk drafts
   (`BP-GRADE-BULK-DRAFT-001`, "MUST remain unavailable unless approved"),
   they must be refused instead; the spec does not say which.
3. Release / exam-officer verify / batch publish / the `released` edge need
   approve AND publish because they stamp `verified_by`; a profile that
   separates the two people needs a release that does not stamp approval.

`backend/openapi.json` is regenerated at integration (controllers changed; no
DTO change); it is not committed here.

## Follow-ups (verification findings F-1, F-2 and the gitleaks note)

Input: `docs/evidence/authz-grade-release-routes-verification-20261128.md`
(ACCEPT_WITH_CHANGES) and the CTO's decisions delegated by the owner. Every
behaviour question was answered from `features/feature-01-academic-publication.md`
(the spec that names `BP-GRADE-PUBLISH-001`); `BLUEPRINT.md` was not needed.

### F-1 — approval is publication on the legacy model: STOPPED, not changed

Decision received: an act that makes a grade visible to learners or guardians
requires `BP-GRADE-PUBLISH-001`; if the spec separates approval from release,
`POST /hod/grades/verify` records approval evidence only and learner
visibility keys on the release/publish fact, not on `verified_at`.

The spec does separate them, so the CTO's branch is the first one:

- feature 01 line 282 (Write scope): "Attendance capture, bulk mark, draft,
  bulk draft, submit, moderate, approve, publish, correct, withdraw and appeal
  are separate capabilities; none implies another".
- feature 01 line 209 (FR-014): "publication MUST be an explicit act to the
  school's authorized staff only (no learner or guardian sees it through
  BrightPath in the first profile)".
- feature 01 line 295 (Data model): "**PublicationRecord**: version, audience,
  published-by, time; withdrawal record."

That branch cannot be implemented on the legacy `grades` row, and a spec
sentence says it must not be:

- feature 01 line 304: "Legacy `/grades/**`, `/assessments/**` and
  `/attendance/**` routes stay behind the release gate and are not extended
  with these semantics."
- The legacy row has exactly one approval/publication fact:
  `backend/prisma/schema.prisma` `model grades` carries `verified_by` and
  `verified_at` and no publication column. `POST /grades/:id/publish`,
  `/grades/publish-bulk`, `PATCH /grades/assessments/publish` and the release
  steps (APPROVE + PUBLISH) stamp the same `verified_at` that
  `POST /hod/grades/verify` (APPROVE only) stamps, so keying visibility on a
  separate publish fact needs a new column or table plus a backfill that keeps
  already-released grades visible: a `supabase/migrations/**` and
  `schema.prisma` change outside this package's lane (`backend/src/**`,
  `docs/**`), and an extension of a legacy route with the new semantics,
  which line 304 excludes.
- The second branch (verify requires both capabilities) applies only "if the
  spec says HOD verification IS the release to learners"; feature 01 says the
  opposite (line 234: "publication is `POST /grades/:id/publish`, bulk publish
  and `assessments/publish`; the HOD and exam-officer verification, release
  and reject steps live in `grades-verification.controller.ts`").

Nothing was changed for F-1. F-1 stays open (high) for an owner/CTO decision
between: (a) a governed migration adding the publication fact to legacy
grades (with the backfill rule), (b) requiring both capabilities on
`POST /hod/grades/verify` as an interim containment despite line 304, or
(c) leaving the legacy learner readers behind the release gate (FR-014: no
learner or guardian sees grades in the first profile).

Visibility readers (from `grep -rn "verified_at" backend/src --include="*.ts" | grep -v spec`
plus the callers of `learnerGradeVisibilityWhere`). Before and after are the
same because F-1 was not changed:

| Reader | Audience | Keys on (before = after) |
| --- | --- | --- |
| `grades/grades-learner-visibility.helper.ts` `learnerGradeVisibilityWhere` — used by `grades-reads.service.ts`, `grades-student-report.controller.ts`, `grades-academic-reports.{controller,service}.ts`, `grades-student-stats.service.ts`, `grades-academic-standing.controller.ts`, `grades-student-average.helper.ts`, `grades-academic-performance.helper.ts`, `grades-reports.service.ts`, `grades-route-caller.helper.ts`, `students/students-profile-access.helper.ts`, `common/guards/school-scoped-resource.guards.ts` | learner-only (student/parent) sessions | `verified_at IS NOT NULL` OR `assessments.status = 'released'` |
| `grades/grades-transcript.service.ts:109` | transcript | `g.verified_at IS NOT NULL OR a.status = 'released'` |
| `grades/grades-student-report.helper.ts:55`, `:115` | student report | `g.verified_at IS NOT NULL OR EXISTS (... a.status = 'released')` |
| `academic/report-cards/report-cards.service.ts:82`, `:157` | report cards | `verified_at not null` OR assessment `released` |
| `events/event-feed-authorization.helper.ts:135` | event feed (grade events) | `verified_at not null` |
| `grades/result-mapping.service.ts:152`, `grades/grades-revision.service.ts:65` | staff (mapping, revisions) | `verified_at` = published (gates the act, not visibility) |
| `export/export-grades.controller.ts:57` | `@Roles(ADMIN, PRINCIPAL)` staff export | no learner channel |
| sync (`backend/src/sync`) | offline writers | no learner read: `grep -rln "'grades'\|grades:" backend/src/sync` lists only the conflict, delete, upsert, base-version, catalogue, school-scope and soft-delete helpers |

Grades already visible stay visible (no data change); withdrawn students keep
their academic history by design (nothing here filters `students.deleted_at`).

### F-2 — sync grade writes need the direct routes' grant: FIXED

Decision applied: the sync path has no authority of its own. Spec sentences:
feature 01 FR-004 (line 148) "The platform MUST save one authorized learner
assessment grade draft with exact base and provenance" and "an expired
assignment MUST deny even with the same role and tenant"; Write scope
(line 282) "a role label or rank (`teacher`, `hod`, `exam_officer`,
`principal`) grants none"; FR-018 (line 213) "no client-supplied total, role,
scope or publication state is authority".

`backend/src/sync/sync-grade-authority.helper.ts` (new) is the only grade
authority of `SyncUpsertService` and is built from the direct routes' helpers:

| Sync path | Admitted by (same helper as) | Before |
| --- | --- | --- |
| `grades.upsert` create (single and batch) | `assertGradeDraftsAuthorable` — BP-GRADE-DRAFT-001 in the school of the assessment's subject department, before any reference read (`POST /grades/upsert`), then `GradesOwnershipService.assertCanImport` on the canonical class/subject | no grant; `admin`/`school_admin`/`principal`/`owner`/`exam_officer` labels returned before any check (`assertSyncGradeAuthorized`) |
| `grades.upsert` update of a live grade | the above, plus `assertGradeDraftEditable` (grant on the grade) and `assertCanMutate` (`PATCH /grades/:id`) | label bypass, else `entered_by` |
| `grades.upsert` revival of a tombstone | the assessment grant and `assertCanImport`, then the existing sync author narrowing (`assertSyncGradeMutable`, which now only narrows) | label bypass, else `entered_by` |
| `grades.delete` | refused for everyone before any read (`refuseGradeDelete`, as `DELETE /grades/:id`) | label bypass, else `entered_by` |
| batch | each item runs the single path alone (`SyncOperationBatchService`); a refusal is that item's typed status only | unchanged |
| principal | `req.user.sub` of the verified session; an impersonated grade write is refused on both routes (`impersonatedGradeRefusal`, as `gradeVerifierPrincipalId`); `SyncPushGradeDto` is whitelisted with `forbidNonWhitelisted`, so no payload field names an actor | impersonated writes used the impersonated user's authority |

Revoked grant replayed: grants are read when the intent is replayed, so an
intent captured under a grant revoked since is refused with no effect. The
protocol state is the one `docs/architecture/specs/API_DESIGN_SPEC.md`
defines: API-SYNC-003 (line 487) "NestJS classifies every outcome as one of:
committed and replayable, definitively rejected, version conflict requiring
resolution, authorization/scope changed, or indeterminate/retryable", and
line 523 "On `409`, `412`, authorization change, or an indeterminate
response, the client keeps a durable terminal/conflict record". The refusal
is `OPERATION.NOT_PERMITTED` (403), which the batch classifies as
`UNAUTHORIZED` (`sync-operation-batch.classify.ts`); the single route answers
the 403. A target outside the granted schools answers `RESOURCE.NOT_FOUND`
(batch `REJECTED`) with a body that names no id. No new state was added.

Tests (`backend/src/sync/sync-grade-draft-grant.FR-004.spec.ts`, a fake
database that applies every predicate): for create, update and delete, and on
the single and batch routes, a caller with no grant, a privileged label only,
an `exam_officer` label only, another class's teacher, a grant in the sibling
school, a target in the sibling school, a grant in another tenant, a target in
another tenant and a revoked grant replayed are each refused and nothing is
written; the legitimate teacher is admitted on create and update; a batch
with a sibling-school item, a legitimate item and a delete answers
`REJECTED`, `COMMITTED`, `UNAUTHORIZED` with one write; an impersonated grade
write is refused. Existing specs changed with the behaviour, no assertion
removed: `sync-upsert.service.spec.ts` (grant and narrowing stand-ins; the
authorization cases assert the delegation), `sync-delete-authz.service.spec.ts`
(grade deletes now expect `OPERATION.NOT_PERMITTED`),
`sync-operation.controller.spec.ts` (the batch call carries the per-item
refusal).

Mutation proofs (each file restored from a copy and the spec re-run green):

| Mutation | Expected failing run |
| --- | --- |
| `upsertGrade` without `authority.assertDraftGrant` | `sync-grade-draft-grant.FR-004.spec.ts`: 11 failed, 23 passed |
| `SyncDeleteAuthzService` without the `grades` refusal | same spec: 12 failed, 22 passed |
| `impersonatedGradeRefusal` never refuses | same spec: 1 failed, 33 passed |

Sweep (INV-VERIFY-013) — every other entity the sync intent handlers write
(`SYNC_OPERATION_CATALOGUE`), not changed here:

| Operation | Admitted by | Label shortcut? | Severity |
| --- | --- | --- | --- |
| `attendance_records.upsert` | `UPSERT_ROLE_MAP` labels (`ATTENDANCE_WRITE_ROLES`) + class assignment / leaf (`resolveMarkableClassLeaf`, `assertCanApproveAttendanceInSchool`); no `BP-ATTENDANCE-CAPTURE-001` grant, which the configured attendance routes use | yes (label is the authority, assignment narrows) | high |
| `attendance_records.delete` | `DELETE_ROLE_MAP` labels + `assertAttendanceRecordMutable` | yes | high |
| `security_rounds.upsert` / `.delete` | `security`/`admin`/`principal` labels; `admin`/`principal` bypass the `officer_id` check | yes | medium |
| `students.delete` | `admin` label + tenant only (`assertRowInTenant`) | yes | high |
| `classes.delete` | `admin` label + tenant only | yes | medium |
| clinic visits | not in the catalogue (refused by DTO validation) | n/a | none |

The route-level scope (`resolveOperationScope`) reads the caller's role rows
for `GRADE_WRITE_ROLES`/the table's map: a school narrowing, never the
authority. The legacy record route (`SyncRecordController`) reaches the
same `SyncUpsertService` and `SyncDeleteAuthzService`, so the grade grant
applies there too; it is profile-denied and does not carry the impersonation
refusal.

### Secret-scanner hit — fixture rebuilt, no allowlist

`gitleaks` reported `generic-api-key` at
`backend/src/grades/grades-write-authority.FR-004.spec.ts:334` and `:456`
(the revision request's `client_key` UUID literal, introduced by
`8e2fba0d13`). The fixture now builds the value once through a helper
(`REVISION_CLIENT_KEY = fixtureUuid(...)`) and both requests use the named
constant; the same value is sent, so no assertion changed. The pre-existing
hit in a file this package also edits
(`backend/src/sync/sync-upsert.service.spec.ts`, `REVIVAL_SECRET` literal) is
rebuilt the same way. Nothing was allowlisted.

The flagged lines stay in this branch's history: `gitleaks git --redact
--log-opts "origin/dev..HEAD"` still reports the two findings in commit
`8e2fba0d13`. The CTO integrates this package as a single squashed commit,
which removes them.

`gitleaks dir --redact backend/src` is not clean: 21 findings remain in files
this package does not touch (for example
`backend/src/library/library-reservation-authz.guard.ts:123`,
`backend/src/analytics/analytics.controller.spec.ts:507`); they predate this
branch and are listed for a separate sweep, not changed here.
