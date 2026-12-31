# J001: which store holds enrolment (facts, options, recommendation)

Base: 30bde52717, branch `feature/portal-enrolment-20261222`. No backend file, migration or stored row was changed.
Sites are from `git grep -w` over the tree, tests and spec helpers excluded. Paths are under `backend/src/` unless written in full.

## The finding in short

The two stores are not mirrored: no trigger, view or job copies one into the other.
`enrolment_memberships` is read only by the create/batch operations themselves, the cohort capacity counts and learner onboarding.
Attendance, grades, fee obligations, class lists, the student list, withdrawal, edge reports and the phone app read `student_enrollments` only.

So a learner enrolled through `POST /enrolment-memberships` (the J002 screen):

- is on no attendance roster, grade sheet or fee run, and shows no class in the student list;
- cannot be withdrawn: withdrawal (`BP-PROGRESSION-WITHDRAW-001`) works on a `student_enrollments` id, and the database refuses update and delete of a membership (`supabase/migrations/20261110122500_enrolment_create_boundaries.sql:315-322`).

## Enabled journeys and the store each uses (list A)

| Journey | Store | Where |
| --- | --- | --- |
| 18 cohort publish / capacity | memberships (count) | `academic-versions/academic-cohort-version.helper.ts:120` |
| 21 enrolment create (no portal screen before this branch) | writes memberships | `enrolment-create/enrolment-create-transaction.helper.ts:81` |
| 55 enrolment batch (backend only, no portal screen) | writes memberships | `enrollments/enrolment-batch/enrolment-batch-item.helper.ts:106` |
| 50 learner onboard | writes neither; reads memberships | `learner-onboard/learner-onboard.helper.ts:184` |
| 51 learner batch (learner-only) | writes neither on the live path | `enrollments/learner-batch/learner-batch.service.ts:140` (`learnerOnly: true`) |
| 22 withdraw; screen `/academic/enrollments/:enrolmentId/withdraw` | legacy | `enrollments/enrolment-exit-scope.helper.ts:41`, `enrolment-exit-write.helper.ts:83`, `enrollment-status-guard.ts:40` |
| Screens `/academic/enrollments/:classId?`, `/admin/enrollment`, `/admin/enrollments` (`apps/portal/src/release/enabled-screens.ts:57-60`) | legacy (`GET /enrollments`) | `enrollments/enrollments-lists.service.ts:62` |
| 23-28 attendance | legacy | `attendance/attendance-configured-session.helper.ts:100`, `attendance-entries-enrollment.helper.ts:106` |
| 30-35 grades | legacy | `academic-publication/grade-draft-cohort.helper.ts:69`, `grade-target.helper.ts:125` |
| 37 fee obligations | legacy | `finance-collection/obligations/finance-obligation-issue.helper.ts:60`, `finance-obligation-capture.helper.ts:162` |
| Student list (read-back for 50 and 51) | legacy | `students/students-list-select.ts:24`, `students-list-page.helper.ts:56` |

`docs/release/V1_LIST_A_INVENTORY.md:72` marks row 21 PROVEN with a journey that validates and commits a roster row. On this tree that path creates a learner only, so it writes no membership.

## `enrolment_memberships`: every reader and writer

- Writer: `enrolment-create/enrolment-create-transaction.helper.ts:81` (callers: `enrolment-create.service.ts:46`, `enrollments/enrolment-batch/enrolment-batch-item.helper.ts:106`).
- Readers: `enrolment-create/enrolment-create-transaction.helper.ts:38,108`; `enrolment-create/enrolment-create.service.ts:43`; `academic-versions/academic-cohort-version.helper.ts:120`; `learner-onboard/learner-onboard.helper.ts:184`; raw SQL `enrollments/enrolment-batch/enrolment-batch-capacity.helper.ts:30`.
- Database: insert guard, append-only and no-truncate triggers and deny policy (`20261110122500_enrolment_create_boundaries.sql:309-338`); capacity guard (`20261110124411_31_academic_version_intents.sql:111,129`).
- No Prisma relation include, edge function, portal or Flutter reader.

## `student_enrollments`: database objects

No function, view or trigger reads or writes the table (`git grep -w student_enrollments -- supabase/migrations`, all eight matching files read line by line). What the migrations hold:

- table, indexes and unique key: `20260117000000_baseline.sql:5644,9994-10018`; foreign keys `:13188-13206`; history bridge `20260117000001_bridge_clean_replay_history_divergence.sql:36`
- index `20260404000001_add_financial_soft_deletes.sql:15`; active-unique index `20260717000000_enrollments_active_unique_index.sql:22`
- row security and four tenant policies: `20260404000002_close_rls_gaps.sql:2326-2341`
- `enrolment_exits.enrolment_id` references the table: `20261110124419_14_domain_persistence.sql:143`

The learner-only batch path was re-read on this tree: `learner-batch.service.ts:79,140` pass `learnerOnly: true`, `learner-batch-item-commit.helper.ts:82-84` then takes `decideLearnerOnlyItem` (`learner-only-item-helper.ts`, which sets `enrollment_id: null` and writes no enrolment), not `decideItem`.

## `student_enrollments`: writers

`enrollments/`: `enrollment-batch-promote.helper.ts:124`; `enrollment-batch-withdraw.helper.ts:44`; `enrollment-bulk-capacity-guard.ts:74`; `enrollment-capacity-guard.ts:110`; `enrollment-delete.helper.ts:21`; `enrollment-promotion-writer.ts:100,135`; `enrollment-status-guard.ts:40`; `enrollments-mutations-transfer.helper.ts:142`; `enrollments-promotions.service.ts:95`; `learner-batch/learner-batch-item-commit.helper.ts:227` (no production caller, see `r2-dead-legacy-writer-20261202.md`).
`gdpr/`: `gdpr-erasure.service.ts:108`.
`students/`: `student-soft-delete.helper.ts:51`; `student-status-transition.helper.ts:146`; `students-create-helpers.service.ts:185`; `students-enroll-ops.service.ts:172,182`.
Generic by-name handling that lists the table: `backup/backup-restore-guard.helper.ts:76`; `academic/live-cascade-children.helper.ts:469`.
Seeds and scripts: `deploy/selfhost/seed/e2e-principals.sql:296,335`; `deploy/selfhost/seed/synthetic-seed.sql:297`; `scripts/create-test-users.ts:706`; `scripts/create-test-users-correct.ts:126`.

## `student_enrollments`: readers, direct

- `academic-publication/`: `grade-draft-cohort.helper.ts:69`; `grade-target.helper.ts:125,143`
- `academic/`: `academic-timetable-init.service.ts:105`; `report-cards/report-card-class-authz.helper.ts:143`; `report-cards/report-card-complete-read.helper.ts:80`; `report-cards/report-card-term-class.helper.ts:15`
- `analytics/`: `analytics-access-scope.helper.ts:198`; `analytics-capability-student.helper.ts:40`; `attendance-report-dataset.helper.ts:53`; `class-performance-report-dataset.helper.ts:40`; `participation-contest-prisma.store.ts:104`; `stats-class.service.ts:93`; `stats-grade-levels.service.ts:73`
- `assessments/`: `lms-quiz-attempt.helper.ts:57`; `lms-quiz-journey-attempt.helper.ts:57`; `lms-quiz-journey-publish.helper.ts:90`
- `assignments/assignment-grade-authz.ts:141`
- `attendance/`: `attendance-configured-session.helper.ts:100`; `attendance-entries-enrollment.helper.ts:106`
- `classes/class-scoped-read.helper.ts:90`; `common/guards/school-scoped-resource.guards.ts:239`
- `communication/`: `announcement-audience.guard.ts:185`; `sms/sms-recipient-materialization.helper.ts:77`
- `counseling/counseling-referral.helper.ts:82`
- `enrollments/`: `enrollment-active-year-guard.ts:48,78,130`; `enrollment-batch-promote.helper.ts:64`; `enrollment-batch-withdraw.helper.ts:29`; `enrollment-bulk-capacity-guard.ts:44`; `enrollment-bulk-enroll.helper.ts:60`; `enrollment-capacity-guard.ts:50`; `enrollment-class-counts.helper.ts:55,57,85`; `enrollment-promotion-source.helper.ts:108`; `enrollment-promotion-writer.ts:103`; `enrollment-status-guard.ts:50`; `enrollment-totals.helper.ts:25,26,27`; `enrollment-write-scope.guard.ts:131,134`; `enrollments-bulk.service.ts:73,104`; `enrollments-lists.service.ts:62,72,92,116,144,167`; `enrollments-mutations-transfer.helper.ts:62,76`; `enrollments-promotions.service.ts:45`; `enrollments-query.service.ts:31,43,112,141`; `enrolment-exit-scope.helper.ts:41`; `enrolment-exit-write.helper.ts:83`; `learner-batch/learner-batch-item-commit.helper.ts:174,192`; `student-enrollments-compat.service.ts:39`
- `exams/`: `exams-completeness.service.ts:101`; `exams-missing-roster.util.ts:28`
- `finance-collection/obligations/`: `finance-obligation-capture.helper.ts:162`; `finance-obligation-issue.helper.ts:60`
- `finance/bulk-invoice-preflight.helper.ts:132`; `gdpr/gdpr-data.service.ts:64`
- `grades/`: `grades-assessment-context.helper.ts:145`; `grades-read-authorization.helper.ts:84`; `grades-teacher-performance.service.ts:66`
- `lms/`: `lms-attempt-audience.helper.ts:18`; `lms-material-audience.helper.ts:10`
- `notifications/report-card-email-authz.helper.ts:112`
- `parents/`: `parents-access-scope.helper.ts:151`; `parents-profile.service.ts:12`
- `record-boundaries/attendance-projections/attendance-projection-access.helper.ts:154`
- `students/`: `students-enroll-ops.service.ts:156`; `students-pages.service.ts:121`; `students-profile.service.ts:97`
- `sync/sync-attendance-entries.ts:53`
- `teacher/`: `teacher-assessment-reads.helper.ts:51`; `teacher-assessment-roster.helper.ts:70,150`; `teacher-class-counts.service.ts:30`; `teacher-classes.service.ts:122,180`; `teacher-grade-status.helper.ts:17`; `teacher-parents.service.ts:44`; `teacher-students.service.ts:106,151`
- `timetable/`: `timetable-student.service.ts:36`; `timetable-version-projection.helper.ts:38`
- `university/university-registrar-dashboard.service.ts:26`

## `student_enrollments`: readers through a relation or raw SQL

- `academic/report-cards/`: `report-cards.helpers.ts:94`; `report-cards.service.ts:42,57,64`
- `analytics/`: `attendance-report-dataset.helper.ts:111`; `class-performance-report-dataset.helper.ts:105`; `participation-indicator-prisma.store.ts:105`; `report-dataset-disclosure.helper.ts:79`
- `assignments/`: `assignment-organization-scope.helper.ts:300`; `assignment-parent-read.helper.ts:29`; `lms-assignment-journey.helper.ts:222`
- `attendance/attendance-read-scope.helper.ts:277`; `classes/classes-list-query.helper.ts:36,54`; `common/student-taught-by-staff.helper.ts:20`
- `export/`: `export-json.helper.ts:67`; `export-students-row.helper.ts:15`
- `grades/`: `grades-reports.service.ts:32`; `grades-teacher-stats.service.ts:75`; `grades-transcript.service.ts:52`
- `lms/video/lms-video-join.helper.ts:43`
- `parents/parents-children.service.ts:43,72,74,144,157`
- `record-boundaries/attendance-projections/attendance-projection-access.helper.ts:134`
- `students/`: `student-by-profile-select.ts:44`; `student-detail-select.ts:33`; `students-list-page.helper.ts:56`; `students-list-select.ts:24`; `students-profile.service.ts:148`; `students-transcript.service.ts:58,80`
- `teacher/`: `teacher-classes.service.ts:116`; `teacher-effective-assignment.helper.ts:25,52`; `teacher-widgets.service.ts:54,89`
- Raw SQL: `analytics/stats-grade-levels.service.ts:162`; `attendance/attendance-teacher-stats.helper.ts:59`; `exams/exams-completeness.helper.ts:52`; `finance/bulk-invoice-applicability.helper.ts:163`; `finance/invoice-collection-by-grade.helper.ts:48`; `hod/hod-announcement-write.helper.ts:71`; `lms/lms-discussion-legacy-contribution.adapter.ts:166`; `messages/conversation-recipient-directory.helper.ts:102,293,403`; `record-boundaries/messages/message-class-audience.helper.ts:134,230`
- Edge functions: `supabase/functions/generate-report-card/index.ts:323`; `generate-student-report/current-enrollment.ts:28`; `get-attendance-report/index.ts:226`; `get-class-performance/index.ts:167`
- Flutter: `apps/flutter/lib/features/grades/providers/grade_section_resolver.dart:17` (reads the API payload)
- Portal screens read it as a field of API payloads, for example `apps/portal/src/pages/Students.tsx:210` and `pages/student/StudentHome.tsx:52`.

## Why this is not a rename

A legacy row names a class section, grade level and academic year. A membership names a cohort version and calendar version.
The cohort view carries no class section (`backend/src/academic-versions`, DTO fields name, level code, capacity, calendar), and no mapping between the two was found.
Sections drive rosters, timetables, teacher assignment and fees, so the legacy readers cannot simply point at memberships.

## Options

| Option | What it means | Cost | Risk |
| --- | --- | --- | --- |
| A. Keep both, one rule | Every enrolment write also writes the other store in the same transaction; the school links each cohort to a class section | One additive migration (link), both writers, the 15 legacy writer files, a withdrawal end event | Two truths stay; any missed writer drifts silently |
| B. One store: memberships | All readers move to memberships, behind one read helper | Migration (section link, end of membership), one helper, up to 74 direct-read, 29 relation-read and 9 raw-SQL files (some overlap), 4 edge functions; a backfill of existing rows | Largest; backfill moves stored data and is an owner decision |
| C. One store: legacy | Create and batch write `student_enrollments`; memberships retired | Smallest code change | Loses the exact school-period-cohort membership of Feature 31 FR-021 and its append-only history |
| D. Do nothing | Leave as is | None | The divergence above the moment row 21 or 55 is used by a school |

## Recommendation (for the owner to overrule)

Option B as the target, reached in slices, because Feature 31 FR-021 and Feature 96 name the membership as the enrolment.

1. Now: do not route or admit the J002 screen for a school that uses attendance, grades or fees. This branch registers no route.
2. Slice 1: the cohort-to-section link, an end-of-membership fact, one read helper "current enrolments", and the enabled-journey readers (withdraw, attendance, grades, fee obligations, student list). About twelve reader files by the table above plus their guards.
3. Slice 2: the remaining readers, edge functions and seeds; then the legacy writers are retired.
4. Backfill of existing `student_enrollments` rows is a separate owner decision with its own dry run. Nothing is moved by this branch.
