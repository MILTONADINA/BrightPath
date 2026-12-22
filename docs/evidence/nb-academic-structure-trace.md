# Academic structure: AC1 trace (base 6224309197, 2026-12-22)

Method: `rg` over `backend/src`, `backend/prisma`, `supabase/migrations`, `supabase/functions`, `deploy`, `scripts`, `apps/portal/e2e` for the model and mapped table name, then for Prisma write calls, raw `INSERT/UPDATE/DELETE` and `.from('<table>')`. Static reading only; it does not prove that hosted rows do not exist.

## J084 `academic_programs` (school data through department and faculty; `tenant_id` on the row, no `organization_id`)

- Model: `backend/prisma/schema.prisma:211`.
- Readers: `backend/src/institution-rules/institution-rules-programme.helper.ts:39`; `backend/src/university/university-dashboard.service.ts:43`; `backend/src/university/university-dean-dashboard.helper.ts:110`; `backend/src/university/university-department-delete.helper.ts:58`.
- Database references: `curriculum_rule_versions_programme_fkey` and the trigger `curriculum_rule_versions_programme_leaf` (`supabase/migrations/20261110124526_62_institution_model_records.sql:680`, `:736`); `thesis_submissions` relation.
- Writers found: none for `academic_programs`.
- Another programme record with a writer: `tertiary_programme_versions` (`backend/src/university/university-programme-draft.service.ts:139`), keyed by `programme_key` with per-version ids.
- Conclusion: NOT BUILT. See the spec section "Not built here".

## J086 `course_enrollments` (tenant-only today)

- Model: `backend/prisma/schema.prisma:2640`.
- Readers: `backend/src/timetable/timetable-version-projection.helper.ts:11`; `backend/src/university/university-courses-read.service.ts:62`; `university-dashboard.service.ts:87,92,114`; `university-dean-dashboard.helper.ts:96`; `university-chair-dashboard.helper.ts:50`; `backend/src/auth-calendar-billing/data-health.service.ts:149`.
- Writers found: none.
- Canonical registration writer: `backend/src/university/university-registration-outcome.helper.ts:262,276` (`tertiary_registration_aggregates`, `tertiary_course_reservations`).
- Id spaces: the timetable matches `timetable_version_slots.offering_version_id` against legacy `section_id` (`timetable-version-projection.service.ts:111`); a reservation holds `offering_id` (`course_offerings`). Nothing defines or validates `offering_version_id` (no foreign key, `supabase/migrations/20261110124353_timetable_versions_tables.sql:218`).
- Conclusion: NOT BUILT. Connecting needs a decision that maps the identities; an earlier builder was told this goes to the supervisor (`notes/bring-to-supervisor-20261222.txt:3`).

## J094 `semesters` (tenant-only, legacy)

- Model: `backend/prisma/schema.prisma:6151`; referenced by `student_course_enrollments.semester_id`, `student_gpa_records`, `hostel_allocations`, `exam_periods`.
- Readers: `backend/src/grades/grades-enrollments.service.ts:119`; `backend/src/university/university-exams.service.ts:84`; `university-exam-schedule.helper.ts:71`; `university-registration-sources.helper.ts:212`; `university-registration-transition-state.helper.ts:56`; `university-dean-dashboard.helper.ts:161`.
- Writers found: none.
- Canonical period record with a writer: `tertiary_academic_period_versions` (`backend/src/university/university-academic-period.service.ts:130`).
- Conclusion: no second store. The grades reader is connected to the canonical record (STRUCT-TERM-001). The university readers are outside this job's lanes.

## J115 `subject_catalog` (tenant-only, legacy)

- Model: `backend/prisma/schema.prisma:10037`.
- Reader: `backend/src/billing/billing-subject-catalog.helper.ts:19` (caller `billing-subject-enrollment.service.ts:49`).
- Writers found: none. `subjects` has a writer (`backend/src/academic/subjects-admin.controller.ts`) but holds no core designation and no school key.
- Scope decision: school data (tenant and school), because core status is a school's academic choice and the only reader already has the learner's school.
- Conclusion: no production writer exists; the governed lifecycle is built (STRUCT-SUBJ-001..004).
