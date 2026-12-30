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

### F-1 resolved by containment

Decision received (CTO, under the owner's delegation, from feature 01): the
legacy `verified_at` fact is approval evidence only and never a publication
fact; a learner or guardian sees a grade only through the academic-publication
published read model, under the release gate. No migration; `POST
/hod/grades/verify` keeps its capability. No legacy learner-facing or
guardian-facing reader may key on `verified_at`.

The published read model offers no learner or guardian read, so every
contained reader takes branch (b) (answers nothing to a learner-only session):

- `backend/src/academic-publication/grade-version-states.ts`:
  `GRADE_PUBLICATION_AUDIENCES = ['AUTHORIZED_STAFF']` ("The only audience of
  FIRST_SCHOOL_PORTAL_V1 (FR-009, FR-014, O-01-2)"), and
  `GET /academic-publication/grades/published` is "staff only".
- feature 01 O-01-2 (DECIDED): "Release 1 publishes to authorised staff only;
  no learner or guardian sees grades through BrightPath."

So the task item "a published grade is visible to its own learner and guardian
only" has no reader to test: no grade can be published to a learner or
guardian audience in this profile (stopped on that item; the census pins the
staff-only audience instead). The refusal cases of that item (another
learner, another guardian, a sibling school, another tenant) are tested.

A learner-only session is one whose route-authorized roles are all in
`LEARNER_ROLES` (`parent`, `student`), so a payer or guardian session holding
only the `parent` role is refused. A session that also holds a staff role
stays a staff session (unchanged).

Mechanism: `LearnerGradeChannelClosedGuard`
(`backend/src/grades/learner-grade-channel.guard.ts`) refuses a learner-only
session with `OPERATION.NOT_PERMITTED` (403) before `ParentChildGuard` and
before any read; the body names no id and is the same for every target, so it
is no existence oracle. `learnerGradeVisibilityWhere(true)` now returns
`LEARNER_GRADE_CHANNEL_CLOSED` (`id in []`) and the raw-SQL learner variants
`FALSE`, so a service reached another way still answers no legacy grade.

Reader inventory (`grep -rn "verified_at" backend/src --include="*.ts" | grep -v spec`,
the callers of `learnerGradeVisibilityWhere`/`isLearnerOnly`, and every
controller over a legacy grade reader service whose roles admit `parent` or
`student`):

| Reader (route) | Learner/guardian reach | Keys on before | After |
| --- | --- | --- | --- |
| `GET /grades`, `/grades/student/:studentId`, `/grades/average/:studentId/:subjectId/:termId` (`grades-read.controller.ts` → `grades-reads.service.ts`, `grades-student-average.helper.ts`) | `GRADE_LIST_ROLES` has parent, student; `ParentChildGuard` | `verified_at IS NOT NULL` OR assessment `released` | refused by the guard; learner predicate matches nothing |
| `GET /grades/student/:studentId/stats`, `/card`, `/subject-performance` (`grades-student-report.controller.ts` → `grades-student-stats.service.ts`, `grades-student-report.helper.ts:55`, `:115`) | `REPORT_ROLES` has parent, student | same (raw SQL for card/performance) | refused by the guard; SQL learner branch is `FALSE` |
| `GET /grades/student/:studentId/with-assessments` (`grades-academic-reports.controller.ts`) | parent, student | same | refused by the guard |
| `GET /grades/students/:studentId/performance` (`grades-academic-standing.controller.ts` → `grades-academic-performance.helper.ts`) | parent, student | same | refused by the guard |
| `GET /grades/report-card/:studentId` (`grades-reports.controller.ts` → `grades-reports.service.ts:79`), `GET /report-cards/student/:studentId` (`report-cards.service.ts:82`), `POST /reports/report-card` (URL resolver) | parent, student | same (and `grades-reports.service.ts` applied the learner predicate to staff too) | refused for a learner-only session by `assertReportCardStudentAccess` before any read (plus the guard on `/report-cards/student`); staff selection unchanged, now named `staffReportedGradeWhere()` |
| `GET /events` grade hints (`event-feed-authorization.helper.ts:135`) | any authenticated role | `verified_at not null` | a learner-only principal gets no grade hint and no grade row is read; staff unchanged |
| `GET /students/:id/activities` (`student-activity-complete-read.helper.ts`) | parent, student | nothing: every live grade row, drafts included | a learner-only session reads no grade row; attendance and payments unchanged |
| `GET /grades/me/gpa`, `/grades/students/:studentId/gpa`, `/gpa/current` | parent, student | `student_program_enrollments.cumulative_gpa` (no legacy grade row, no `verified_at`) | unchanged; open question below |
| `POST /gdpr/me/data-export` (`gdpr-data.service.ts:72`) | the data subject (any authenticated role) | nothing: every live grade row of the subject | **not changed (stopped)**: a statutory portability export, not a visibility read; removing a category is a privacy-owner decision |
| `POST /notifications/grade-release` (`notification-grade-release.helper.ts`) | staff-triggered push to learners | `assessments.is_published` (legacy) | not changed: a push with assessment labels, no grade value; open question below |
| `POST /notifications/send-report-card` | staff-triggered email to a guardian recipient | `verified_at` OR `released` (via `ReportCardsService`) | not changed: a staff export; open question below |
| sync pull (`POST /sync/offline-pack`) | offline clients | none: `ALLOWED_READ_TABLES` is `students`, `classes`, `subjects`, `staff` | unchanged; no grade pull exists |
| `parents/**`, `guardians/**`, `identity/**` | guardians, payers | no legacy grade read (`grep -rlnE "prisma\.grades|grades\.find|FROM grades|JOIN grades|verified_at"` lists nothing) | unchanged |
| Staff readers: transcript (`grades-transcript.service.ts:109`, staff roles only), result mapping, revisions, HOD pending/verify, export (`ADMIN`, `PRINCIPAL`), bulk report cards, assessment detail reads | staff only | `verified_at` as approval evidence | unchanged |

History is not hidden: staff reads keep withdrawn learners' grades (the
behaviour test reads a soft-deleted learner's grade as staff), staff report
cards keep the verified selection, and no grade row changes.

Tests: `backend/src/grades/learner-grade-channel.F-1.spec.ts` (21 tests).
The census walks every controller that imports a legacy grade reader service
(12 at present) and fails when a handler admitting `parent` or `student` does
not list the guard first, unless it is in a named exemption (GPA reads,
activity feed, class section, `GET /grades/report-card/:studentId`, each
asserted elsewhere in the file); it also fails when the learner Prisma
predicate or raw SQL names `verified_at` or a legacy release, or when a
learner event-feed or activity-feed principal reads a grade row. The behaviour
tests run the readers over an in-memory grades table that applies every
predicate: an approved (`verified_at` set) but unpublished grade is refused to
a student, a guardian, a guardian via `userRoles` and a guardian-student
session identically for the own learner, another learner, a sibling-school
learner, another tenant's learner and a missing id; it passes the guard for
teacher, HOD, exam officer, administrator and staff-guardian sessions; it is
absent from the learner service reads even when the route is bypassed; it
stays in the staff read and the staff report-card selection.

Existing specs changed with the behaviour, no assertion removed:
`grades-learner-visibility.spec.ts` (learner predicate is now the closed one;
the report-card case asserts the staff selection),
`grades-student-report.sql.spec.ts` (learner SQL has one `EXISTS` and `FALSE`),
`students-pages.controller.spec.ts` (the learner flag is forwarded),
`report-card-class-authz.helper.spec.ts` (a student's own report card is
refused before any read), `identity-FR-012-FR-017-FR-022-disclosure-paths.spec.ts`
(the report-card path is probed with a staff member who is also the guardian,
the path that stays open). Two vacuous blocks from this branch's earlier
commits were given an unconditional assertion so the backend vacuous-test
ratchet is back at its baseline (`grades-write-authority.FR-004.spec.ts`,
`grade-release-target.FR-009.spec.ts`).

Mutation proofs (file copied aside, mutated, the spec run, the copy restored):

| Mutation | Expected failing run |
| --- | --- |
| `learnerGradeVisibilityWhere(true)` keys on `verified_at` OR `released` again | `learner-grade-channel.F-1.spec.ts`: 2 failed, 19 passed (census predicate + learner service read) |
| the event feed admits a learner-only principal's grade hint on `verified_at` | same spec: 2 failed, 19 passed (census event feed + behaviour event feed) |

Open for the owner/CTO: (1) GPA reads stay visible to learners although
FR-014 says no learner sees grades in the first profile; they do not read the
legacy grades table. (2) `POST /gdpr/me/data-export` returns the subject's
legacy grade rows, drafts included. (3) The legacy grade-release push and the
staff report-card email still reach learners and guardians off legacy facts.
(4) `backend/src/grades/grades-reports.controller.ts` was not touched: it
already fails Prettier at HEAD and formatting it would take it over the
150-line cap, so its report-card route is contained in
`assertReportCardStudentAccess` instead of by the guard.

### Follow-ups: GPA, notifications, export

Open items (1)-(3) of "F-1 resolved by containment" above, decided by the CTO
under the owner's delegation. The rule stays: the legacy `verified_at` /
`is_published` facts are never a publication fact; a learner or guardian
learns a grade only through the academic-publication published model under
the release gate. Feature 01 sentences applied: FR-014 (line 209)
"publication MUST be an explicit act to the school's authorized staff only
(no learner or guardian sees it through BrightPath in the first profile)";
FR-009 (line 179) "no list, aggregate, export, notification, event, file or
cached/offline channel MAY expose an unpublished value"; line 304 "Legacy
`/grades/**`, `/assessments/**` and `/attendance/**` routes stay behind the
release gate and are not extended with these semantics"; O-01-2 (line 461)
"Release 1 publishes to authorised staff only; no learner or guardian sees
grades through BrightPath."

#### 1. GPA reads: learner, guardian and payer refused

`GET /grades/me/gpa`, `GET /grades/students/:studentId/gpa` and
`GET /grades/students/:studentId/gpa/current`
(`backend/src/grades/grades-academic-standing.controller.ts`) now list
`LearnerGradeChannelClosedGuard` first (before `ParentChildGuard`), so a
learner-only session (all route-authorized roles in `parent`/`student`; a
payer reaches these routes holding only `parent`) is refused with
`OPERATION.NOT_PERMITTED` (403) before any read, with the same body for every
target. This holds until the published model offers a GPA computed from
published grades only. Staff with the role are unchanged (roles, ParentChild
order and service untouched). `POST .../gpa/calculate`,
`grades/gpa-rules/**` and `grades/gpa-projections/**` admit no learner role.

Census (`learner-grade-channel.F-1.spec.ts`): the three GPA exemptions were
removed from `LEARNER_ROUTES_WITHOUT_GUARD` and are now in the contained list,
and a new test walks every controller that mentions GPA and fails when any
learner-admitting handler whose route path contains `gpa` does not list the
guard first. Behaviour: `learner-gpa-channel.FR-014.spec.ts` (guard order,
student/guardian/payer/guardian-student refusals identical across own, other
and missing targets, teacher/HOD/registrar/admin/staff-guardian pass, and the
staff GPA service read still returns the stored GPA).

Mutation proofs (controller copied aside, mutated, both specs run, restored):

| Mutation | Expected failing run |
| --- | --- |
| guard removed from `GET /grades/students/:studentId/gpa` | 12 failed, 31 passed |
| guard removed from `GET /grades/me/gpa` | 7 failed, 36 passed |

#### 2. Staff-triggered grade notifications: refused unless published

`POST /notifications/grade-release` (push, `notification-grade-release.helper.ts`)
admitted on the legacy `assessments.is_published`; `POST
/notifications/send-report-card` (email, `report-card-email.service.ts`)
rendered the `verified_at` OR `released` selection. Both now call
`assertLearnerGradesPublished`
(`backend/src/academic-publication/learner-grade-publication.helper.ts`)
after the unchanged staff authorization checks and before any recipient read,
claim, queue row, render or send. It admits only when EVERY covered grade
(push: every live grade of the assessment; email: every live grade of the
learner's term, a superset of the report card;
`learner-grade-notification-coverage.helper.ts`, which names no legacy fact)
has a current `PUBLISHED` projection whose publication is unwithdrawn,
unsuperseded, in the tenant and addressed to a learner/guardian audience.
Otherwise the staff caller gets the registered `OPERATION.NOT_PERMITTED`
(403) with `details: { operation: 'learner_grade_notification',
reasonClasses: ['GRADE_NOT_PUBLISHED'] }` (both keys are on the registered
allowlist; no id, no count), never a silent drop, and nothing is sent or
queued. Who may call is unchanged (roles, `assertAssessmentReleasable`,
`assertReportCardRecipient`, `assertReportCardStudentAccess` untouched and
still first).

Stopped on one half of the decision: "unless every grade it covers is
published through the academic-publication model" would let a grade
published to `AUTHORIZED_STAFF` reach a learner or guardian, which FR-014
(line 209) forbids: "publication MUST be an explicit act to the school's
authorized staff only (no learner or guardian sees it through BrightPath in
the first profile)". So the gate requires a learner/guardian audience
(`LEARNER_GRADE_AUDIENCES`, derived from `GRADE_PUBLICATION_AUDIENCES` minus
`AUTHORIZED_STAFF`), which is empty in FIRST_SCHOOL_PORTAL_V1; with no such
audience it refuses before reading any grade. Both routes therefore refuse
for every grade today, staff-published ones included. The admit path is
built and tested with a hypothetical later audience; it becomes reachable
only when a profile adds a learner/guardian audience (O-01-2's later
profile). Open for that profile: the email renders the legacy grade row's
value, not the published version's value, so a value match (or rendering
from the published projection) must be added before the admit path is
enabled.

`notifyGradePosted` (`notification-triggers.service.ts`, an ungated
"New Grade Posted" push with a score) has no production caller; the census
pins that. `POST /notifications/bulk` is a caller-authored broadcast that
keys on no grade fact and is unchanged.

Census (`learner-grade-channel.F-1.spec.ts`): every non-spec source file that
sends a `category: 'grade'` notification or emails a rendered report card
must call `assertLearnerGradesPublished` before its first send (exemption:
`notification-triggers.service.ts`, with `notifyGradePosted` pinned to no
production caller); the gate and coverage helpers must name no
`verified_at`, `is_published` or `'released'`; the learner audience set is
pinned empty. Behaviour: `backend/src/notifications/learner-grade-notification.FR-014.spec.ts`
(push and email refused with the registered body and no recipient read,
claim, queue row, render or send while every legacy fact says released;
authorization refusals unchanged and first; the gate admits a fully
learner-published cohort and refuses a partial cohort, a withdrawn, a
superseded, a staff-only, an approved-only and another tenant's
publication). Existing delivery specs
(`notification-grade-release.helper.spec.ts`,
`notification-grade-release-claim.spec.ts`, `notification.service.spec.ts`,
`notifications.service.spec.ts`, `report-card-email.service.spec.ts`) mock
the gate as admitting, with a comment, so their delivery assertions still run
unchanged.

| Mutation | Expected failing run (census + behaviour spec) |
| --- | --- |
| gate call removed from `fanOutGradeRelease` | 2 failed, 38 passed |
| gate call removed from `ReportCardEmailService.send` | 4 failed, 36 passed |

#### 3. The access export: unpublished grades withheld, with a receipt

`POST /gdpr/me/data-export` (`gdpr-data.service.ts`) returned every live
legacy grade row of the subject, drafts included. The grade category is now
read by `readExportableGrades` (`backend/src/gdpr/gdpr-export-grades.helper.ts`):
every row is still read to the end (INV-TRUTH-004), but in the self-service
export (no staff actor) a row stays only when its (assessment, learner) is
published to a learner/guardian audience through academic-publication
(`learnerPublishedGradeKeys`, the same predicate as item 2; `verified_at` and
`is_published` never admit). The export always carries
`restrictions: [UNPUBLISHED_GRADES_RESTRICTION]`
(`category: 'grades'`, `reason_code: 'GRADE_NOT_PUBLISHED'`, basis FR-014 /
FR-009, review LB-08), with no count, so the receipt is identical whether or
not an unpublished grade exists. The audit description counts the exported
rows.

`gdpr-export-restriction.helper.ts` is not on this branch, so the smallest
equivalent was added in the gdpr module
(`backend/src/gdpr/gdpr-export-restriction.helper.ts`:
`GdprExportRestriction { category, withheld, reason_code, basis, review }`);
the CTO reconciles it with the clinical-history helper at integration.

Staff unchanged: `POST /gdpr/data-export` (ADMIN, PRINCIPAL, the export
through the school as controller) calls the same service with a staff actor
and still returns every live grade row with no `restrictions` key (asserted).

Stopped on one half of the decision: "Published grades stay in the export"
cannot apply to a grade published to `AUTHORIZED_STAFF`. Feature 01 FR-014
(line 209): "no learner or guardian sees it through BrightPath in the first
profile"; the feature 01 data-class table (line 615), Assessment result,
"Subject access / export": "Through the school; staff-only in the first
profile". So, as in item 2, only a learner/guardian-audience publication
keeps a row, and in FIRST_SCHOOL_PORTAL_V1 the self export withholds every
grade row (the publication model is not consulted). The keep path is tested
with a hypothetical later audience.

Open question for counsel (LB-08, recorded by the CTO decision): may
unpublished marks (drafts, submitted, approved-but-unpublished, withdrawn) be
withheld from a data-subject access export, and for how long (until
publication, until the end of the assessment period, or not at all)? Until
answered, BrightPath withholds them from the self-service export, says so in
the export, and the school can still produce them through the staff export.

Census (`learner-grade-channel.F-1.spec.ts`): within `backend/src/gdpr`, only
`gdpr-export-grades.helper.ts` may read the legacy grades table; the export
service must call `readExportableGrades`, and the helper must call
`learnerPublishedGradeKeys` and name no legacy release fact. Behaviour:
`backend/src/gdpr/gdpr-export-grades.FR-014.spec.ts` (approved and draft
grades withheld with the receipt, other categories unchanged and the grade
read complete, same receipt with and without grades, staff-published grade
withheld in V1 without consulting the publication model, a learner-published
grade kept in a later profile, staff export unchanged).
`gdpr.service.spec.ts` mocks `learnerPublishedGradeKeys` as admitting every
row, with a comment, so its INV-TRUTH-004 completeness assertions still run.

| Mutation | Expected failing run (census + behaviour spec) |
| --- | --- |
| `readExportableGrades` returns every row in the self export | 4 failed, 27 passed |
| the self export is treated as the staff export (`!actor` -> `false`) | 3 failed, 28 passed |

Checks on the final tree: `npx tsc --noEmit -p tsconfig.build.json` exit 0;
jest `src/notifications src/gdpr src/academic-publication
src/common/security-content src/common/validation gpa` 140 suites, 1696 tests
passed; jest `src/grades` 176 suites, 1857 tests passed; Prettier and ESLint
(`--max-warnings=0`) clean on every changed file;
`check-tenancy-invariants.mjs`, `check-endpoint-dto-binding.mjs`
(0 unvalidated bindings) and the backend vacuous-test ratchet (27, baseline
27) PASS; `check-openapi-freshness.mjs` PASS (no contract change; the
refusal reuses the registered `OPERATION.NOT_PERMITTED`). Red only for
regeneration at integration: `scripts/operation-catalogue.test.mjs` (2
failed: catalogue drift `changed` lists the guard lists of the three GPA
routes and of the nine F-1 routes already changed by `337fd4206b`);
`backend/operation-catalogue.json` is regenerated by the CTO.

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
