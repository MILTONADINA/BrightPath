# Gate [11] removed-declaration ledger — 2026-12-21

Status: PARTIAL. 4 of 139 files reviewed at a file boundary; 135 remain. No floor decision or release approval is claimed.

Base: 6743a871c1499c1cf7385fac111bff9083cc9f2e. Launch head: 7f92c3c9d43ec8bbc4dce826f84792519215db7b. The JSON companion inventories every declaration (title, full describe path, occurrence, line, direct/each form) at both refs and after the restores for every file.

## Reviewed totals and restores

At launch head, over 230 unmatched declarations in the four reviewed files: FOLDED 203; RENAMED 0; DELETED WITH REASON 4; DELETED WITHOUT REASON 23.

All 23 reviewed unexplained cases are restored: 13 lab empty-user cases and 10 attendance stats cases. Remaining unexplained in reviewed files: 0. The other files are UNREVIEWED, never silently credited to any of the four categories.

Lab restoration adds a genuinely empty user shape; the old shape labelled user empty actually carried sub/userId. The existing actor-present/no-tenant row and all assertions remain. Attendance restores characterize five absent-user TypeErrors, four exact undefined-actor delegations/returns, and one typed teacher-scope refusal. These are not approval of the product behavior.

## Matching and equivalence limits

Exact describe/test path plus occurrence, otherwise a unique same-file title equal to or extended from the old title by em-dash/arrow. This reproduces the prior probe, not a behavior-equivalence classifier.

One AST it/test callback, including each/modifier forms; a loop declaration is counted once, not once per runtime case.

FOLDED here credits the same handler and identity-refusal behavior, not byte-identical arguments. Old titles saying null passed an object with no user. Typed DTOs, ids, optional arguments and irrelevant identity aliases differ in places. Reviewed controllers reject the missing tenant/actor before consuming these values or invoking services. The row and shape locations plus the assertion-bearing callback are given separately. This does not assert successful-path or HTTP/guard equivalence.

## All files, largest declaration loss first

Full declaration-name inventories are in the JSON arrays declarations_at_base, declarations_at_launch_head and declarations_after_restores for each row below.

| Rank | File | Base → launch → restored declarations | Retained (body unchanged / changed) | Gone | Review |
| ---: | --- | ---: | ---: | ---: | --- |
| 1 | backend/src/exams/exams.controller.spec.ts | 155 → 73 → 73 | 72 / 0 | 83 | DONE |
| 2 | backend/src/hod/hod.controller.spec.ts | 104 → 49 → 49 | 46 / 1 | 57 | DONE |
| 3 | backend/src/lab/lab.controller.spec.ts | 113 → 61 → 61 | 60 / 0 | 53 | DONE |
| 4 | backend/src/attendance/attendance.controller.spec.ts | 101 → 65 → 69 | 64 / 0 | 37 | DONE |
| 5 | backend/src/entitlements/entitlements.controller.spec.ts | 76 → 49 → 49 | 43 / 1 | 32 | UNREVIEWED |
| 6 | backend/src/financial/financial.service.spec.ts | 106 → 82 → 82 | 75 / 7 | 24 | UNREVIEWED |
| 7 | backend/src/exams/exams.service.spec.ts | 111 → 88 → 88 | 86 / 1 | 24 | UNREVIEWED |
| 8 | backend/src/attendance/attendance.service.spec.ts | 102 → 80 → 80 | 62 / 16 | 24 | UNREVIEWED |
| 9 | backend/src/platform/platform.service.spec.ts | 104 → 83 → 83 | 75 / 8 | 21 | UNREVIEWED |
| 10 | backend/src/grades/grades.controller.spec.ts | 58 → 39 → 39 | 38 / 0 | 20 | UNREVIEWED |
| 11 | backend/src/teacher/teacher.service.spec.ts | 129 → 110 → 110 | 106 / 4 | 19 | UNREVIEWED |
| 12 | backend/src/communication/sms/sms.service.spec.ts | 54 → 37 → 37 | 35 / 0 | 19 | UNREVIEWED |
| 13 | backend/src/finance/reconciliation.service.spec.ts | 79 → 62 → 62 | 57 / 1 | 21 | UNREVIEWED |
| 14 | backend/src/integrations/integrations.service.spec.ts | 62 → 45 → 45 | 44 / 1 | 17 | UNREVIEWED |
| 15 | backend/src/organization/organization.service.spec.ts | 75 → 58 → 58 | 55 / 1 | 19 | UNREVIEWED |
| 16 | backend/src/institution/services/pre-primary.service.spec.ts | 73 → 57 → 57 | 49 / 4 | 20 | UNREVIEWED |
| 17 | backend/src/library/library.controller.spec.ts | 54 → 39 → 39 | 29 / 0 | 25 | UNREVIEWED |
| 18 | backend/src/entitlements/entitlements.service.spec.ts | 45 → 30 → 30 | 29 / 0 | 16 | UNREVIEWED |
| 19 | backend/src/library/library-circulation.controller.spec.ts | 36 → 22 → 22 | 20 / 0 | 16 | UNREVIEWED |
| 20 | backend/src/notifications/notification.service.spec.ts | 147 → 134 → 134 | 111 / 23 | 13 | UNREVIEWED |
| 21 | backend/src/assignments/assignments-admin.controller.spec.ts | 24 → 12 → 12 | 10 / 0 | 14 | UNREVIEWED |
| 22 | backend/src/finance/payments.service.spec.ts | 88 → 76 → 76 | 71 / 1 | 16 | UNREVIEWED |
| 23 | backend/src/gdpr/gdpr.service.spec.ts | 34 → 22 → 22 | 19 / 3 | 12 | UNREVIEWED |
| 24 | backend/src/security/security.service.spec.ts | 85 → 73 → 73 | 69 / 0 | 16 | UNREVIEWED |
| 25 | backend/src/alumni/alumni.controller.spec.ts | 35 → 25 → 25 | 22 / 0 | 13 | UNREVIEWED |
| 26 | backend/src/finance/payment-cleanup.service.spec.ts | 47 → 37 → 37 | 34 / 0 | 13 | UNREVIEWED |
| 27 | backend/src/grades/grades.service.spec.ts | 232 → 222 → 222 | 207 / 15 | 10 | UNREVIEWED |
| 28 | backend/src/medical-records/medical-records.controller.spec.ts | 31 → 21 → 21 | 19 / 0 | 12 | UNREVIEWED |
| 29 | backend/src/subscriptions/subscription.service.spec.ts | 43 → 33 → 33 | 29 / 0 | 14 | UNREVIEWED |
| 30 | backend/src/assessments/assessments.controller.spec.ts | 27 → 18 → 18 | 14 / 0 | 13 | UNREVIEWED |
| 31 | backend/src/owner/owner.controller.spec.ts | 50 → 41 → 41 | 39 / 0 | 11 | UNREVIEWED |
| 32 | backend/src/owner/owner.service.spec.ts | 91 → 82 → 82 | 73 / 6 | 12 | UNREVIEWED |
| 33 | backend/src/calendar/calendar.service.spec.ts | 47 → 38 → 38 | 35 / 0 | 12 | UNREVIEWED |
| 34 | backend/src/finance/invoices.service.spec.ts | 72 → 63 → 63 | 61 / 1 | 10 | UNREVIEWED |
| 35 | backend/src/timetable/timetable.controller.spec.ts | 40 → 32 → 32 | 30 / 0 | 10 | UNREVIEWED |
| 36 | backend/src/backup/backup.service.spec.ts | 29 → 21 → 21 | 19 / 1 | 9 | UNREVIEWED |
| 37 | backend/src/analytics/advanced-analytics.service.spec.ts | 69 → 61 → 61 | 56 / 5 | 8 | UNREVIEWED |
| 38 | backend/src/analytics/insights.service.spec.ts | 47 → 39 → 39 | 38 / 1 | 8 | UNREVIEWED |
| 39 | backend/src/analytics/stats.service.spec.ts | 125 → 117 → 117 | 98 / 18 | 9 | UNREVIEWED |
| 40 | backend/src/assessments/assessments.service.spec.ts | 85 → 77 → 77 | 77 / 0 | 8 | UNREVIEWED |
| 41 | backend/src/feature-flags/feature-flags.service.spec.ts | 44 → 36 → 36 | 32 / 3 | 9 | UNREVIEWED |
| 42 | backend/src/files/files.service.spec.ts | 48 → 40 → 40 | 39 / 0 | 9 | UNREVIEWED |
| 43 | backend/src/students/students.service.spec.ts | 80 → 72 → 72 | 68 / 2 | 10 | UNREVIEWED |
| 44 | backend/src/university/university.service.spec.ts | 90 → 82 → 82 | 79 / 0 | 11 | UNREVIEWED |
| 45 | backend/src/messages/messages.service.spec.ts | 40 → 33 → 33 | 32 / 1 | 7 | UNREVIEWED |
| 46 | backend/src/staff/staff.service.spec.ts | 53 → 46 → 46 | 43 / 3 | 7 | UNREVIEWED |
| 47 | backend/src/grades/assessments/assessments.controller.spec.ts | 18 → 12 → 12 | 10 / 0 | 8 | UNREVIEWED |
| 48 | backend/src/backup/backup.controller.spec.ts | 12 → 6 → 6 | 5 / 0 | 7 | UNREVIEWED |
| 49 | backend/src/export/export.service.spec.ts | 39 → 33 → 33 | 33 / 0 | 6 | UNREVIEWED |
| 50 | backend/src/parents/parents.service.spec.ts | 60 → 54 → 54 | 42 / 11 | 7 | UNREVIEWED |
| 51 | backend/src/timetable/timetable-entries-crud.controller.spec.ts | 28 → 23 → 23 | 21 / 0 | 7 | UNREVIEWED |
| 52 | backend/src/timetable/timetable-entries.controller.spec.ts | 22 → 17 → 17 | 15 / 0 | 7 | UNREVIEWED |
| 53 | backend/src/messages/messages.controller.spec.ts | 11 → 6 → 6 | 5 / 0 | 6 | UNREVIEWED |
| 54 | backend/src/queues/processors/email.processor.spec.ts | 25 → 20 → 20 | 19 / 0 | 6 | UNREVIEWED |
| 55 | backend/src/users/users.controller.spec.ts | 41 → 36 → 36 | 30 / 0 | 11 | UNREVIEWED |
| 56 | backend/src/activities/activities.controller.spec.ts | 240 → 235 → 235 | 115 / 120 | 5 | UNREVIEWED |
| 57 | backend/src/communication/messages.service.spec.ts | 45 → 40 → 40 | 36 / 0 | 9 | UNREVIEWED |
| 58 | backend/src/institution/services/primary.service.spec.ts | 45 → 40 → 40 | 37 / 0 | 8 | UNREVIEWED |
| 59 | backend/src/supabase/supabase.service.spec.ts | 10 → 5 → 5 | 0 / 0 | 10 | UNREVIEWED |
| 60 | backend/src/timetable/timetable.service.spec.ts | 85 → 80 → 80 | 75 / 2 | 8 | UNREVIEWED |
| 61 | backend/src/activities/activities.service.spec.ts | 78 → 74 → 74 | 74 / 0 | 4 | UNREVIEWED |
| 62 | backend/src/assignments/assignments.controller.spec.ts | 9 → 5 → 5 | 3 / 0 | 6 | UNREVIEWED |
| 63 | backend/src/auth/auth.controller.spec.ts | 125 → 121 → 121 | 112 / 9 | 4 | UNREVIEWED |
| 64 | backend/src/boarding/boarding.service.spec.ts | 82 → 78 → 78 | 72 / 4 | 6 | UNREVIEWED |
| 65 | backend/src/communication/communication.service.spec.ts | 31 → 27 → 27 | 26 / 0 | 5 | UNREVIEWED |
| 66 | backend/src/enrollments/enrollments.controller.spec.ts | 196 → 192 → 192 | 128 / 64 | 4 | UNREVIEWED |
| 67 | backend/src/enrollments/enrollments.service.spec.ts | 125 → 121 → 121 | 118 / 3 | 4 | UNREVIEWED |
| 68 | backend/src/users/users.service.spec.ts | 45 → 41 → 41 | 38 / 0 | 7 | UNREVIEWED |
| 69 | backend/src/files/files.controller.spec.ts | 14 → 11 → 11 | 4 / 0 | 10 | UNREVIEWED |
| 70 | backend/src/grades/grades-read.controller.spec.ts | 14 → 11 → 11 | 10 / 0 | 4 | UNREVIEWED |
| 71 | backend/src/academic/grade-levels.service.spec.ts | 21 → 18 → 18 | 18 / 0 | 3 | UNREVIEWED |
| 72 | backend/src/auth/auth.module.spec.ts | 9 → 6 → 6 | 0 / 4 | 5 | UNREVIEWED |
| 73 | backend/src/common/guards/subscription.guard.spec.ts | 37 → 34 → 34 | 34 / 0 | 3 | UNREVIEWED |
| 74 | backend/src/academic/courses.service.spec.ts | 24 → 22 → 22 | 22 / 0 | 2 | UNREVIEWED |
| 75 | backend/src/academic/programs.service.spec.ts | 29 → 27 → 27 | 27 / 0 | 2 | UNREVIEWED |
| 76 | backend/src/academic/terms.service.spec.ts | 30 → 28 → 28 | 28 / 0 | 2 | UNREVIEWED |
| 77 | backend/src/activities/activities-sports-facade.spec.ts | 48 → 46 → 46 | 44 / 2 | 2 | UNREVIEWED |
| 78 | backend/src/ai/ai.service.spec.ts | 37 → 35 → 35 | 35 / 0 | 2 | UNREVIEWED |
| 79 | backend/src/alumni/alumni.service.spec.ts | 79 → 77 → 77 | 73 / 2 | 4 | UNREVIEWED |
| 80 | backend/src/assignments/assignments.service.spec.ts | 67 → 65 → 65 | 65 / 0 | 2 | UNREVIEWED |
| 81 | backend/src/auth/app-roles.spec.ts | 30 → 28 → 28 | 28 / 0 | 2 | UNREVIEWED |
| 82 | backend/src/classes/classes.service.spec.ts | 52 → 50 → 50 | 50 / 0 | 2 | UNREVIEWED |
| 83 | backend/src/common/encryption.service.spec.ts | 17 → 15 → 15 | 15 / 0 | 2 | UNREVIEWED |
| 84 | backend/src/common/interceptors/logging.interceptor.spec.ts | 16 → 14 → 14 | 14 / 0 | 2 | UNREVIEWED |
| 85 | backend/src/institution/services/jss.service.spec.ts | 93 → 91 → 91 | 91 / 0 | 2 | UNREVIEWED |
| 86 | backend/src/onboarding/onboarding.controller.spec.ts | 20 → 18 → 18 | 14 / 4 | 2 | UNREVIEWED |
| 87 | backend/src/queues/processors/sms.processor.spec.ts | 18 → 16 → 16 | 16 / 0 | 2 | UNREVIEWED |
| 88 | backend/src/search/indexers/student.indexer.spec.ts | 11 → 9 → 9 | 9 / 0 | 2 | UNREVIEWED |
| 89 | backend/src/academic/report-cards/report-cards.controller.spec.ts | 18 → 17 → 17 | 15 / 2 | 1 | UNREVIEWED |
| 90 | backend/src/ai/ai.controller.spec.ts | 17 → 16 → 16 | 10 / 6 | 1 | UNREVIEWED |
| 91 | backend/src/alumni/alumni-contributions.controller.spec.ts | 26 → 25 → 25 | 21 / 0 | 5 | UNREVIEWED |
| 92 | backend/src/analytics/advanced-analytics.controller.spec.ts | 12 → 11 → 11 | 6 / 5 | 1 | UNREVIEWED |
| 93 | backend/src/analytics/analytics.controller.spec.ts | 36 → 35 → 35 | 29 / 6 | 1 | UNREVIEWED |
| 94 | backend/src/auth/roles.controller.spec.ts | 55 → 54 → 54 | 51 / 3 | 1 | UNREVIEWED |
| 95 | backend/src/auth/roles.guard.spec.ts | 29 → 28 → 28 | 25 / 3 | 1 | UNREVIEWED |
| 96 | backend/src/auth/supabase.strategy.spec.ts | 32 → 31 → 31 | 29 / 2 | 1 | UNREVIEWED |
| 97 | backend/src/boarding/boarding-mess.controller.spec.ts | 12 → 11 → 11 | 9 / 2 | 1 | UNREVIEWED |
| 98 | backend/src/boarding/boarding-rooms.controller.spec.ts | 14 → 13 → 13 | 9 / 4 | 1 | UNREVIEWED |
| 99 | backend/src/boarding/boarding.controller.spec.ts | 23 → 22 → 22 | 16 / 6 | 1 | UNREVIEWED |
| 100 | backend/src/calendar/calendar.controller.spec.ts | 22 → 21 → 21 | 20 / 0 | 2 | UNREVIEWED |
| 101 | backend/src/common/logger/winston.config.spec.ts | 6 → 5 → 5 | 3 / 0 | 3 | UNREVIEWED |
| 102 | backend/src/communication/announcements.service.spec.ts | 26 → 25 → 25 | 24 / 0 | 2 | UNREVIEWED |
| 103 | backend/src/communication/communication.controller.spec.ts | 42 → 41 → 41 | 34 / 7 | 1 | UNREVIEWED |
| 104 | backend/src/communication/sms/sms.controller.spec.ts | 12 → 11 → 11 | 7 / 4 | 1 | UNREVIEWED |
| 105 | backend/src/departments/departments.controller.spec.ts | 27 → 26 → 26 | 14 / 12 | 1 | UNREVIEWED |
| 106 | backend/src/feature-flags/feature-flag.guard.spec.ts | 9 → 8 → 8 | 6 / 1 | 2 | UNREVIEWED |
| 107 | backend/src/feature-flags/feature-flags.controller.spec.ts | 20 → 19 → 19 | 15 / 4 | 1 | UNREVIEWED |
| 108 | backend/src/finance/billing.controller.spec.ts | 39 → 38 → 38 | 30 / 3 | 6 | UNREVIEWED |
| 109 | backend/src/financial/financial.controller.spec.ts | 62 → 61 → 61 | 31 / 30 | 1 | UNREVIEWED |
| 110 | backend/src/gdpr/gdpr.controller.spec.ts | 18 → 17 → 17 | 7 / 10 | 1 | UNREVIEWED |
| 111 | backend/src/guardians/guardians.controller.spec.ts | 66 → 65 → 65 | 26 / 39 | 1 | UNREVIEWED |
| 112 | backend/src/institution/institution.controller.spec.ts | 312 → 311 → 311 | 152 / 159 | 1 | UNREVIEWED |
| 113 | backend/src/institution/services/secondary.service.spec.ts | 65 → 64 → 64 | 61 / 1 | 3 | UNREVIEWED |
| 114 | backend/src/integrations/integrations.controller.spec.ts | 14 → 13 → 13 | 11 / 2 | 1 | UNREVIEWED |
| 115 | backend/src/logs/logs.controller.spec.ts | 12 → 11 → 11 | 8 / 0 | 4 | UNREVIEWED |
| 116 | backend/src/notifications/notification.controller.spec.ts | 27 → 26 → 26 | 16 / 10 | 1 | UNREVIEWED |
| 117 | backend/src/notifications/notifications.service.spec.ts | 74 → 73 → 73 | 60 / 13 | 1 | UNREVIEWED |
| 118 | backend/src/onboarding/onboarding.service.spec.ts | 39 → 38 → 38 | 34 / 3 | 2 | UNREVIEWED |
| 119 | backend/src/organization/organization-onboarding.controller.spec.ts | 10 → 9 → 9 | 5 / 0 | 5 | UNREVIEWED |
| 120 | backend/src/organization/organization.controller.spec.ts | 20 → 19 → 19 | 15 / 0 | 5 | UNREVIEWED |
| 121 | backend/src/parents/parents.controller.spec.ts | 31 → 30 → 30 | 16 / 14 | 1 | UNREVIEWED |
| 122 | backend/src/platform/platform.controller.spec.ts | 25 → 24 → 24 | 20 / 4 | 1 | UNREVIEWED |
| 123 | backend/src/queues/processors/report.processor.spec.ts | 28 → 27 → 27 | 27 / 0 | 1 | UNREVIEWED |
| 124 | backend/src/search/search.controller.spec.ts | 13 → 12 → 12 | 7 / 0 | 6 | UNREVIEWED |
| 125 | backend/src/security/security.controller.spec.ts | 44 → 43 → 43 | 40 / 3 | 1 | UNREVIEWED |
| 126 | backend/src/settings/settings.controller.spec.ts | 104 → 103 → 103 | 53 / 50 | 1 | UNREVIEWED |
| 127 | backend/src/settings/settings.service.spec.ts | 62 → 61 → 61 | 47 / 14 | 1 | UNREVIEWED |
| 128 | backend/src/staff/staff.controller.spec.ts | 48 → 47 → 47 | 21 / 26 | 1 | UNREVIEWED |
| 129 | backend/src/students/students.controller.spec.ts | 24 → 23 → 23 | 20 / 3 | 1 | UNREVIEWED |
| 130 | backend/src/teacher/teacher.controller.spec.ts | 235 → 234 → 234 | 126 / 108 | 1 | UNREVIEWED |
| 131 | backend/src/transport/transport-drivers.controller.spec.ts | 20 → 19 → 19 | 13 / 6 | 1 | UNREVIEWED |
| 132 | backend/src/transport/transport-route-stops.controller.spec.ts | 15 → 14 → 14 | 11 / 3 | 1 | UNREVIEWED |
| 133 | backend/src/transport/transport-routes.controller.spec.ts | 28 → 27 → 27 | 22 / 5 | 1 | UNREVIEWED |
| 134 | backend/src/transport/transport.controller.spec.ts | 28 → 27 → 27 | 21 / 6 | 1 | UNREVIEWED |
| 135 | backend/src/transport/transport.service.spec.ts | 75 → 74 → 74 | 73 / 1 | 1 | UNREVIEWED |
| 136 | backend/src/tvet/tvet.controller.spec.ts | 318 → 317 → 317 | 152 / 165 | 1 | UNREVIEWED |
| 137 | backend/src/tvet/tvet.service.spec.ts | 86 → 85 → 85 | 84 / 1 | 1 | UNREVIEWED |
| 138 | backend/src/university/university.controller.spec.ts | 216 → 215 → 215 | 99 / 116 | 1 | UNREVIEWED |
| 139 | backend/src/library/library-fines.controller.spec.ts | 9 → 9 → 9 | 5 / 0 | 4 | UNREVIEWED |

## 1. backend/src/exams/exams.controller.spec.ts

| Base line and title | At-head disposition | Assertion-bearing replacement / reason |
| --- | --- | --- |
| 97: should be defined | DELETED WITH REASON | backend/src/exams/exams.controller.spec.ts:101; ExamsController > createSession > should delegate to examsService.createSession with JWT tenant_id — Construction/existence is subsumed by this successful controller method invocation with observable result/delegation assertions; retaining a definition-only test would not add behavior. |
| 1092: createSession — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1111; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call createSession — user absent → ForbiddenException, nothing reached |
| 1100: createSession — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1111; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call createSession — falsy tenant/sub → ForbiddenException, nothing reached |
| 1111: findAllSessions — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1116; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — user absent → ForbiddenException, nothing reached |
| 1119: findAllSessions — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1116; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — falsy tenant/sub → ForbiddenException, nothing reached |
| 1130: findOneSession — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1122; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call findOneSession — user absent → ForbiddenException, nothing reached |
| 1141: findOneSession — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1122; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call findOneSession — falsy tenant/sub → ForbiddenException, nothing reached |
| 1154: updateSession — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1127; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call updateSession — user absent → ForbiddenException, nothing reached |
| 1166: updateSession — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1127; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call updateSession — falsy tenant/sub → ForbiddenException, nothing reached |
| 1178: getStatistics — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1133; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getStatistics — user absent → ForbiddenException, nothing reached |
| 1189: getStatistics — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1133; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call getStatistics — falsy tenant/sub → ForbiddenException, nothing reached |
| 1202: createTimetableEntry — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1138; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call createTimetableEntry — user absent → ForbiddenException, nothing reached |
| 1210: createTimetableEntry — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1138; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call createTimetableEntry — falsy tenant/sub → ForbiddenException, nothing reached |
| 1221: getTimetable — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1144; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getTimetable — user absent → ForbiddenException, nothing reached |
| 1232: getTimetable — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1144; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call getTimetable — falsy tenant/sub → ForbiddenException, nothing reached |
| 1242: getSeating — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1150; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getSeating — user absent → ForbiddenException, nothing reached |
| 1253: getSeating — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1150; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call getSeating — falsy tenant/sub → ForbiddenException, nothing reached |
| 1263: getStudentSeating — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1151; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getStudentSeating — user absent → ForbiddenException, nothing reached |
| 1275: getStudentSeating — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1151; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call getStudentSeating — falsy tenant/sub → ForbiddenException, nothing reached |
| 1287: assignInvigilator — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1156; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call assignInvigilator — user absent → ForbiddenException, nothing reached |
| 1295: assignInvigilator — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1156; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call assignInvigilator — falsy tenant/sub → ForbiddenException, nothing reached |
| 1306: getInvigilatorAssignments — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1162; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getInvigilatorAssignments — user absent → ForbiddenException, nothing reached |
| 1317: getInvigilatorAssignments — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1162; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call getInvigilatorAssignments — falsy tenant/sub → ForbiddenException, nothing reached |
| 1328: getStaffSchedule — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1167; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getStaffSchedule — user absent → ForbiddenException, nothing reached |
| 1340: getStaffSchedule — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1167; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call getStaffSchedule — falsy tenant/sub → ForbiddenException, nothing reached |
| 1352: getTerms — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1187; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getTerms — user absent → ForbiddenException, nothing reached |
| 1358: getTerms — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1187; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call getTerms — falsy tenant/sub → ForbiddenException, nothing reached |
| 1368: getClasses — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1188; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getClasses — user absent → ForbiddenException, nothing reached |
| 1374: getClasses — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1188; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call getClasses — falsy tenant/sub → ForbiddenException, nothing reached |
| 1384: getSubjects — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1193; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getSubjects — user absent → ForbiddenException, nothing reached |
| 1390: getSubjects — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1193; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call getSubjects — falsy tenant/sub → ForbiddenException, nothing reached |
| 1400: getClassSections — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1198; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getClassSections — user absent → ForbiddenException, nothing reached |
| 1406: getClassSections — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1198; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call getClassSections — falsy tenant/sub → ForbiddenException, nothing reached |
| 1416: getGradeCompleteness — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1203; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getGradeCompleteness — user absent → ForbiddenException, nothing reached |
| 1424: getGradeCompleteness — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1203; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call getGradeCompleteness — falsy tenant/sub → ForbiddenException, nothing reached |
| 1435: getMissingGrades — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1212; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getMissingGrades — user absent → ForbiddenException, nothing reached |
| 1443: getMissingGrades — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1212; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call getMissingGrades — falsy tenant/sub → ForbiddenException, nothing reached |
| 1454: getExamReportStats — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1172; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getExamReportStats — user absent → ForbiddenException, nothing reached |
| 1462: getExamReportStats — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1172; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call getExamReportStats — falsy tenant/sub → ForbiddenException, nothing reached |
| 1473: generatePdfReport — user absent | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1181; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call generatePdfReport — user absent → ForbiddenException, nothing reached |
| 1481: generatePdfReport — falsy tenant/sub | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1181; shape :1224; ExamsController missing / falsy / empty identity is refused before any service call generatePdfReport — falsy tenant/sub → ForbiddenException, nothing reached |
| 1494: createSession null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1111; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call createSession — user absent → ForbiddenException, nothing reached |
| 1499: createSession user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1111; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call createSession — empty user object → ForbiddenException, nothing reached |
| 1504: findAllSessions null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1116; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — user absent → ForbiddenException, nothing reached |
| 1509: findAllSessions user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1116; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call findAllSessions — empty user object → ForbiddenException, nothing reached |
| 1514: findOneSession null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1122; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call findOneSession — user absent → ForbiddenException, nothing reached |
| 1519: findOneSession user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1122; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call findOneSession — empty user object → ForbiddenException, nothing reached |
| 1524: updateSession null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1127; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call updateSession — user absent → ForbiddenException, nothing reached |
| 1529: updateSession user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1127; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call updateSession — empty user object → ForbiddenException, nothing reached |
| 1538: getStatistics null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1133; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getStatistics — user absent → ForbiddenException, nothing reached |
| 1543: getStatistics user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1133; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call getStatistics — empty user object → ForbiddenException, nothing reached |
| 1548: createTimetableEntry null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1138; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call createTimetableEntry — user absent → ForbiddenException, nothing reached |
| 1553: createTimetableEntry user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1138; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call createTimetableEntry — empty user object → ForbiddenException, nothing reached |
| 1558: getTimetable null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1144; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getTimetable — user absent → ForbiddenException, nothing reached |
| 1563: getTimetable user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1144; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call getTimetable — empty user object → ForbiddenException, nothing reached |
| 1568: generateSeating null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1145; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call generateSeating — user absent → ForbiddenException, nothing reached |
| 1573: generateSeating user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1145; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call generateSeating — empty user object → ForbiddenException, nothing reached |
| 1578: getSeating null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1150; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getSeating — user absent → ForbiddenException, nothing reached |
| 1583: getSeating user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1150; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call getSeating — empty user object → ForbiddenException, nothing reached |
| 1588: getStudentSeating null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1151; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getStudentSeating — user absent → ForbiddenException, nothing reached |
| 1593: getStudentSeating user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1151; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call getStudentSeating — empty user object → ForbiddenException, nothing reached |
| 1598: assignInvigilator null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1156; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call assignInvigilator — user absent → ForbiddenException, nothing reached |
| 1603: assignInvigilator user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1156; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call assignInvigilator — empty user object → ForbiddenException, nothing reached |
| 1611: getInvigilatorAssignments null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1162; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getInvigilatorAssignments — user absent → ForbiddenException, nothing reached |
| 1616: getInvigilatorAssignments user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1162; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call getInvigilatorAssignments — empty user object → ForbiddenException, nothing reached |
| 1623: getStaffSchedule null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1167; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getStaffSchedule — user absent → ForbiddenException, nothing reached |
| 1628: getStaffSchedule user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1167; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call getStaffSchedule — empty user object → ForbiddenException, nothing reached |
| 1635: getTerms null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1187; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getTerms — user absent → ForbiddenException, nothing reached |
| 1640: getTerms user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1187; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call getTerms — empty user object → ForbiddenException, nothing reached |
| 1645: getClasses null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1188; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getClasses — user absent → ForbiddenException, nothing reached |
| 1650: getClasses user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1188; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call getClasses — empty user object → ForbiddenException, nothing reached |
| 1655: getSubjects null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1193; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getSubjects — user absent → ForbiddenException, nothing reached |
| 1660: getSubjects user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1193; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call getSubjects — empty user object → ForbiddenException, nothing reached |
| 1665: getClassSections null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1198; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getClassSections — user absent → ForbiddenException, nothing reached |
| 1670: getClassSections user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1198; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call getClassSections — empty user object → ForbiddenException, nothing reached |
| 1675: getGradeCompleteness null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1203; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getGradeCompleteness — user absent → ForbiddenException, nothing reached |
| 1680: getGradeCompleteness user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1203; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call getGradeCompleteness — empty user object → ForbiddenException, nothing reached |
| 1688: getMissingGrades null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1212; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getMissingGrades — user absent → ForbiddenException, nothing reached |
| 1693: getMissingGrades user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1212; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call getMissingGrades — empty user object → ForbiddenException, nothing reached |
| 1701: getExamReportStats null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1172; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call getExamReportStats — user absent → ForbiddenException, nothing reached |
| 1706: getExamReportStats user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1172; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call getExamReportStats — empty user object → ForbiddenException, nothing reached |
| 1714: generatePdfReport null | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1181; shape :1223; ExamsController missing / falsy / empty identity is refused before any service call generatePdfReport — user absent → ForbiddenException, nothing reached |
| 1719: generatePdfReport user-empty | FOLDED | backend/src/exams/exams.controller.spec.ts:1230; row :1181; shape :1225; ExamsController missing / falsy / empty identity is refused before any service call generatePdfReport — empty user object → ForbiddenException, nothing reached |

## 2. backend/src/hod/hod.controller.spec.ts

| Base line and title | At-head disposition | Assertion-bearing replacement / reason |
| --- | --- | --- |
| 70: should be defined | DELETED WITH REASON | backend/src/hod/hod.controller.spec.ts:74; HodController > findMyDepartment > should find the current HOD department — Construction/existence is subsumed by this successful controller method invocation with observable result/delegation assertions; retaining a definition-only test would not add behavior. |
| 756: findMyDepartment — user absent | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :765; shape :848; HodController request with user absent findMyDepartment refuses with 403 and never reaches the service |
| 762: findMyDepartment — falsy tenant/sub | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :765; shape :850; HodController request with falsy tenant/sub findMyDepartment refuses with 403 and never reaches the service |
| 772: findDepartment — user absent | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :770; shape :848; HodController request with user absent findDepartment refuses with 403 and never reaches the service |
| 778: findDepartment — falsy tenant/sub | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :770; shape :850; HodController request with falsy tenant/sub findDepartment refuses with 403 and never reaches the service |
| 788: getStats — user absent | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :775; shape :848; HodController request with user absent getStats refuses with 403 and never reaches the service |
| 794: getStats — falsy tenant/sub | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :775; shape :850; HodController request with falsy tenant/sub getStats refuses with 403 and never reaches the service |
| 804: findDepartmentStaff — user absent | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :776; shape :848; HodController request with user absent findDepartmentStaff refuses with 403 and never reaches the service |
| 812: findDepartmentStaff — falsy tenant/sub | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :776; shape :850; HodController request with falsy tenant/sub findDepartmentStaff refuses with 403 and never reaches the service |
| 822: countDepartmentStaff — user absent | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :781; shape :848; HodController request with user absent countDepartmentStaff refuses with 403 and never reaches the service |
| 830: countDepartmentStaff — falsy tenant/sub | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :781; shape :850; HodController request with falsy tenant/sub countDepartmentStaff refuses with 403 and never reaches the service |
| 840: findDepartmentSubjects — user absent | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :786; shape :848; HodController request with user absent findDepartmentSubjects refuses with 403 and never reaches the service |
| 848: findDepartmentSubjects — falsy tenant/sub | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :786; shape :850; HodController request with falsy tenant/sub findDepartmentSubjects refuses with 403 and never reaches the service |
| 858: findDelegations — user absent | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :791; shape :848; HodController request with user absent findDelegations refuses with 403 and never reaches the service |
| 866: findDelegations — falsy tenant/sub | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :791; shape :850; HodController request with falsy tenant/sub findDelegations refuses with 403 and never reaches the service |
| 876: findActiveDelegations — user absent | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :796; shape :848; HodController request with user absent findActiveDelegations refuses with 403 and never reaches the service |
| 884: findActiveDelegations — falsy tenant/sub | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :796; shape :850; HodController request with falsy tenant/sub findActiveDelegations refuses with 403 and never reaches the service |
| 894: createDelegation — user absent | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :801; shape :848; HodController request with user absent createDelegation refuses with 403 and never reaches the service |
| 902: createDelegation — falsy tenant/sub | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :801; shape :850; HodController request with falsy tenant/sub createDelegation refuses with 403 and never reaches the service |
| 914: revokeDelegation — user absent | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :806; shape :848; HodController request with user absent revokeDelegation refuses with 403 and never reaches the service |
| 922: revokeDelegation — falsy tenant/sub | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :806; shape :850; HodController request with falsy tenant/sub revokeDelegation refuses with 403 and never reaches the service |
| 932: findPendingGrades — user absent | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :811; shape :848; HodController request with user absent findPendingGrades refuses with 403 and never reaches the service |
| 940: findPendingGrades — falsy tenant/sub | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :811; shape :850; HodController request with falsy tenant/sub findPendingGrades refuses with 403 and never reaches the service |
| 950: verifyGrades — user absent | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :816; shape :848; HodController request with user absent verifyGrades refuses with 403 and never reaches the service |
| 958: verifyGrades — falsy tenant/sub | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :816; shape :850; HodController request with falsy tenant/sub verifyGrades refuses with 403 and never reaches the service |
| 969: findAnnouncements — user absent | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :821; shape :848; HodController request with user absent findAnnouncements refuses with 403 and never reaches the service |
| 975: findAnnouncements — falsy tenant/sub | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :821; shape :850; HodController request with falsy tenant/sub findAnnouncements refuses with 403 and never reaches the service |
| 985: createAnnouncement — user absent | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :826; shape :848; HodController request with user absent createAnnouncement refuses with 403 and never reaches the service |
| 993: createAnnouncement — falsy tenant/sub | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :826; shape :850; HodController request with falsy tenant/sub createAnnouncement refuses with 403 and never reaches the service |
| 1007: findMyDepartment null req | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :765; shape :848; HodController request with user absent findMyDepartment refuses with 403 and never reaches the service |
| 1012: findMyDepartment user empty | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :765; shape :849; HodController request with user empty findMyDepartment refuses with 403 and never reaches the service |
| 1017: findDepartment null req | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :770; shape :848; HodController request with user absent findDepartment refuses with 403 and never reaches the service |
| 1022: findDepartment user empty | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :770; shape :849; HodController request with user empty findDepartment refuses with 403 and never reaches the service |
| 1027: getStats null req | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :775; shape :848; HodController request with user absent getStats refuses with 403 and never reaches the service |
| 1032: getStats user empty | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :775; shape :849; HodController request with user empty getStats refuses with 403 and never reaches the service |
| 1037: findDepartmentStaff null req | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :776; shape :848; HodController request with user absent findDepartmentStaff refuses with 403 and never reaches the service |
| 1042: findDepartmentStaff user empty | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :776; shape :849; HodController request with user empty findDepartmentStaff refuses with 403 and never reaches the service |
| 1047: countDepartmentStaff null req | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :781; shape :848; HodController request with user absent countDepartmentStaff refuses with 403 and never reaches the service |
| 1052: countDepartmentStaff user empty | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :781; shape :849; HodController request with user empty countDepartmentStaff refuses with 403 and never reaches the service |
| 1057: findDepartmentSubjects null req | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :786; shape :848; HodController request with user absent findDepartmentSubjects refuses with 403 and never reaches the service |
| 1062: findDepartmentSubjects user empty | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :786; shape :849; HodController request with user empty findDepartmentSubjects refuses with 403 and never reaches the service |
| 1067: findDelegations null req | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :791; shape :848; HodController request with user absent findDelegations refuses with 403 and never reaches the service |
| 1072: findDelegations user empty | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :791; shape :849; HodController request with user empty findDelegations refuses with 403 and never reaches the service |
| 1077: findActiveDelegations null req | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :796; shape :848; HodController request with user absent findActiveDelegations refuses with 403 and never reaches the service |
| 1082: findActiveDelegations user empty | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :796; shape :849; HodController request with user empty findActiveDelegations refuses with 403 and never reaches the service |
| 1089: createDelegation null req | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :801; shape :848; HodController request with user absent createDelegation refuses with 403 and never reaches the service |
| 1094: createDelegation user empty | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :801; shape :849; HodController request with user empty createDelegation refuses with 403 and never reaches the service |
| 1103: revokeDelegation null req | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :806; shape :848; HodController request with user absent revokeDelegation refuses with 403 and never reaches the service |
| 1108: revokeDelegation user empty | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :806; shape :849; HodController request with user empty revokeDelegation refuses with 403 and never reaches the service |
| 1113: findPendingGrades null req | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :811; shape :848; HodController request with user absent findPendingGrades refuses with 403 and never reaches the service |
| 1118: findPendingGrades user empty | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :811; shape :849; HodController request with user empty findPendingGrades refuses with 403 and never reaches the service |
| 1123: verifyGrades null req | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :816; shape :848; HodController request with user absent verifyGrades refuses with 403 and never reaches the service |
| 1128: verifyGrades user empty | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :816; shape :849; HodController request with user empty verifyGrades refuses with 403 and never reaches the service |
| 1133: findAnnouncements null req | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :821; shape :848; HodController request with user absent findAnnouncements refuses with 403 and never reaches the service |
| 1138: findAnnouncements user empty | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :821; shape :849; HodController request with user empty findAnnouncements refuses with 403 and never reaches the service |
| 1143: createAnnouncement null req | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :826; shape :848; HodController request with user absent createAnnouncement refuses with 403 and never reaches the service |
| 1148: createAnnouncement user empty | FOLDED | backend/src/hod/hod.controller.spec.ts:854; row :826; shape :849; HodController request with user empty createAnnouncement refuses with 403 and never reaches the service |

## 3. backend/src/lab/lab.controller.spec.ts

| Base line and title | At-head disposition | Assertion-bearing replacement / reason |
| --- | --- | --- |
| 64: should be defined | DELETED WITH REASON | backend/src/lab/lab.controller.spec.ts:147; LabController > findEquipment > should get equipment by id — Construction/existence is subsumed by this successful controller method invocation with observable result/delegation assertions; retaining a definition-only test would not add behavior. |
| 873: createEquipment — user absent | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :923; shape :898; LabController caller: user absent createEquipment is refused with 403 Tenant context required and never reaches the service |
| 879: createEquipment — falsy tenant/sub | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :923; shape :904; LabController caller: falsy tenant/sub createEquipment is refused with 403 Tenant context required and never reaches the service |
| 890: findAllEquipment — user absent | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :924; shape :898; LabController caller: user absent findAllEquipment is refused with 403 Tenant context required and never reaches the service |
| 904: findAllEquipment — falsy tenant/sub | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :924; shape :904; LabController caller: falsy tenant/sub findAllEquipment is refused with 403 Tenant context required and never reaches the service |
| 918: findEquipment — user absent | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :925; shape :898; LabController caller: user absent findEquipmentById is refused with 403 Tenant context required and never reaches the service |
| 929: findEquipment — falsy tenant/sub | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :925; shape :904; LabController caller: falsy tenant/sub findEquipmentById is refused with 403 Tenant context required and never reaches the service |
| 939: updateEquipment — user absent | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :926; shape :898; LabController caller: user absent updateEquipment is refused with 403 Tenant context required and never reaches the service |
| 951: updateEquipment — falsy tenant/sub | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :926; shape :904; LabController caller: falsy tenant/sub updateEquipment is refused with 403 Tenant context required and never reaches the service |
| 963: updateEquipmentStatus — user absent | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :930; shape :898; LabController caller: user absent updateEquipmentStatus is refused with 403 Tenant context required and never reaches the service |
| 975: updateEquipmentStatus — falsy tenant/sub | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :930; shape :904; LabController caller: falsy tenant/sub updateEquipmentStatus is refused with 403 Tenant context required and never reaches the service |
| 987: deleteEquipment — user absent | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :934; shape :898; LabController caller: user absent deleteEquipment is refused with 403 Tenant context required and never reaches the service |
| 998: deleteEquipment — falsy tenant/sub | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :934; shape :904; LabController caller: falsy tenant/sub deleteEquipment is refused with 403 Tenant context required and never reaches the service |
| 1008: createMaintenance — user absent | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :935; shape :898; LabController caller: user absent createMaintenance is refused with 403 Tenant context required and never reaches the service |
| 1014: createMaintenance — falsy tenant/sub | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :935; shape :904; LabController caller: falsy tenant/sub createMaintenance is refused with 403 Tenant context required and never reaches the service |
| 1025: findAllMaintenance — user absent | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :939; shape :898; LabController caller: user absent findAllMaintenance is refused with 403 Tenant context required and never reaches the service |
| 1038: findAllMaintenance — falsy tenant/sub | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :939; shape :904; LabController caller: falsy tenant/sub findAllMaintenance is refused with 403 Tenant context required and never reaches the service |
| 1051: completeMaintenance — user absent | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :940; shape :898; LabController caller: user absent completeMaintenance is refused with 403 Tenant context required and never reaches the service |
| 1062: completeMaintenance — falsy tenant/sub | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :940; shape :904; LabController caller: falsy tenant/sub completeMaintenance is refused with 403 Tenant context required and never reaches the service |
| 1072: createChemical — user absent | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :944; shape :898; LabController caller: user absent createChemical is refused with 403 Tenant context required and never reaches the service |
| 1078: createChemical — falsy tenant/sub | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :944; shape :904; LabController caller: falsy tenant/sub createChemical is refused with 403 Tenant context required and never reaches the service |
| 1089: findAllChemicals — user absent | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :948; shape :898; LabController caller: user absent findAllChemicals is refused with 403 Tenant context required and never reaches the service |
| 1101: findAllChemicals — falsy tenant/sub | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :948; shape :904; LabController caller: falsy tenant/sub findAllChemicals is refused with 403 Tenant context required and never reaches the service |
| 1113: updateChemical — user absent | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :949; shape :898; LabController caller: user absent updateChemical is refused with 403 Tenant context required and never reaches the service |
| 1125: updateChemical — falsy tenant/sub | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :949; shape :904; LabController caller: falsy tenant/sub updateChemical is refused with 403 Tenant context required and never reaches the service |
| 1137: getStats — user absent | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :953; shape :898; LabController caller: user absent getStats is refused with 403 Tenant context required and never reaches the service |
| 1143: getStats — falsy tenant/sub | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :953; shape :904; LabController caller: falsy tenant/sub getStats is refused with 403 Tenant context required and never reaches the service |
| 1155: createEquipment null req | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :923; shape :898; LabController caller: user absent createEquipment is refused with 403 Tenant context required and never reaches the service |
| 1160: createEquipment user empty | DELETED WITHOUT REASON → RESTORED | backend/src/lab/lab.controller.spec.ts:957; row :923; shape :918; LabController caller: user truly empty createEquipment is refused with 403 Tenant context required and never reaches the service — The previous row labelled user empty supplied an actor; it did not exercise the old empty user object. Added a real empty-user shape for every route. |
| 1165: findAllEquipment null req | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :924; shape :898; LabController caller: user absent findAllEquipment is refused with 403 Tenant context required and never reaches the service |
| 1170: findAllEquipment user empty | DELETED WITHOUT REASON → RESTORED | backend/src/lab/lab.controller.spec.ts:957; row :924; shape :918; LabController caller: user truly empty findAllEquipment is refused with 403 Tenant context required and never reaches the service — The previous row labelled user empty supplied an actor; it did not exercise the old empty user object. Added a real empty-user shape for every route. |
| 1175: findEquipment null req | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :925; shape :898; LabController caller: user absent findEquipmentById is refused with 403 Tenant context required and never reaches the service |
| 1180: findEquipment user empty | DELETED WITHOUT REASON → RESTORED | backend/src/lab/lab.controller.spec.ts:957; row :925; shape :918; LabController caller: user truly empty findEquipmentById is refused with 403 Tenant context required and never reaches the service — The previous row labelled user empty supplied an actor; it did not exercise the old empty user object. Added a real empty-user shape for every route. |
| 1185: updateEquipment null req | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :926; shape :898; LabController caller: user absent updateEquipment is refused with 403 Tenant context required and never reaches the service |
| 1190: updateEquipment user empty | DELETED WITHOUT REASON → RESTORED | backend/src/lab/lab.controller.spec.ts:957; row :926; shape :918; LabController caller: user truly empty updateEquipment is refused with 403 Tenant context required and never reaches the service — The previous row labelled user empty supplied an actor; it did not exercise the old empty user object. Added a real empty-user shape for every route. |
| 1195: updateEquipmentStatus null req | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :930; shape :898; LabController caller: user absent updateEquipmentStatus is refused with 403 Tenant context required and never reaches the service |
| 1200: updateEquipmentStatus user empty | DELETED WITHOUT REASON → RESTORED | backend/src/lab/lab.controller.spec.ts:957; row :930; shape :918; LabController caller: user truly empty updateEquipmentStatus is refused with 403 Tenant context required and never reaches the service — The previous row labelled user empty supplied an actor; it did not exercise the old empty user object. Added a real empty-user shape for every route. |
| 1209: deleteEquipment null req | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :934; shape :898; LabController caller: user absent deleteEquipment is refused with 403 Tenant context required and never reaches the service |
| 1214: deleteEquipment user empty | DELETED WITHOUT REASON → RESTORED | backend/src/lab/lab.controller.spec.ts:957; row :934; shape :918; LabController caller: user truly empty deleteEquipment is refused with 403 Tenant context required and never reaches the service — The previous row labelled user empty supplied an actor; it did not exercise the old empty user object. Added a real empty-user shape for every route. |
| 1219: createMaintenance null req | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :935; shape :898; LabController caller: user absent createMaintenance is refused with 403 Tenant context required and never reaches the service |
| 1224: createMaintenance user empty | DELETED WITHOUT REASON → RESTORED | backend/src/lab/lab.controller.spec.ts:957; row :935; shape :918; LabController caller: user truly empty createMaintenance is refused with 403 Tenant context required and never reaches the service — The previous row labelled user empty supplied an actor; it did not exercise the old empty user object. Added a real empty-user shape for every route. |
| 1229: findAllMaintenance null req | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :939; shape :898; LabController caller: user absent findAllMaintenance is refused with 403 Tenant context required and never reaches the service |
| 1234: findAllMaintenance user empty | DELETED WITHOUT REASON → RESTORED | backend/src/lab/lab.controller.spec.ts:957; row :939; shape :918; LabController caller: user truly empty findAllMaintenance is refused with 403 Tenant context required and never reaches the service — The previous row labelled user empty supplied an actor; it did not exercise the old empty user object. Added a real empty-user shape for every route. |
| 1239: completeMaintenance null req | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :940; shape :898; LabController caller: user absent completeMaintenance is refused with 403 Tenant context required and never reaches the service |
| 1244: completeMaintenance user empty | DELETED WITHOUT REASON → RESTORED | backend/src/lab/lab.controller.spec.ts:957; row :940; shape :918; LabController caller: user truly empty completeMaintenance is refused with 403 Tenant context required and never reaches the service — The previous row labelled user empty supplied an actor; it did not exercise the old empty user object. Added a real empty-user shape for every route. |
| 1249: createChemical null req | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :944; shape :898; LabController caller: user absent createChemical is refused with 403 Tenant context required and never reaches the service |
| 1254: createChemical user empty | DELETED WITHOUT REASON → RESTORED | backend/src/lab/lab.controller.spec.ts:957; row :944; shape :918; LabController caller: user truly empty createChemical is refused with 403 Tenant context required and never reaches the service — The previous row labelled user empty supplied an actor; it did not exercise the old empty user object. Added a real empty-user shape for every route. |
| 1259: findAllChemicals null req | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :948; shape :898; LabController caller: user absent findAllChemicals is refused with 403 Tenant context required and never reaches the service |
| 1264: findAllChemicals user empty | DELETED WITHOUT REASON → RESTORED | backend/src/lab/lab.controller.spec.ts:957; row :948; shape :918; LabController caller: user truly empty findAllChemicals is refused with 403 Tenant context required and never reaches the service — The previous row labelled user empty supplied an actor; it did not exercise the old empty user object. Added a real empty-user shape for every route. |
| 1269: updateChemical null req | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :949; shape :898; LabController caller: user absent updateChemical is refused with 403 Tenant context required and never reaches the service |
| 1274: updateChemical user empty | DELETED WITHOUT REASON → RESTORED | backend/src/lab/lab.controller.spec.ts:957; row :949; shape :918; LabController caller: user truly empty updateChemical is refused with 403 Tenant context required and never reaches the service — The previous row labelled user empty supplied an actor; it did not exercise the old empty user object. Added a real empty-user shape for every route. |
| 1279: getStats null req | FOLDED | backend/src/lab/lab.controller.spec.ts:957; row :953; shape :898; LabController caller: user absent getStats is refused with 403 Tenant context required and never reaches the service |
| 1284: getStats user empty | DELETED WITHOUT REASON → RESTORED | backend/src/lab/lab.controller.spec.ts:957; row :953; shape :918; LabController caller: user truly empty getStats is refused with 403 Tenant context required and never reaches the service — The previous row labelled user empty supplied an actor; it did not exercise the old empty user object. Added a real empty-user shape for every route. |

## 4. backend/src/attendance/attendance.controller.spec.ts

| Base line and title | At-head disposition | Assertion-bearing replacement / reason |
| --- | --- | --- |
| 92: should be defined | DELETED WITH REASON | backend/src/attendance/attendance.controller.spec.ts:128; AttendanceController > createRecord > should delegate to service — Construction/existence is subsumed by this successful controller method invocation with observable result/delegation assertions; retaining a definition-only test would not add behavior. |
| 933: upsertEntry — user absent | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :969; shape :1035; AttendanceController request with user absent upsertEntry is refused and never reaches the service |
| 939: upsertEntry — falsy tenant/sub | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :969; shape :1037; AttendanceController request with falsy tenant/sub upsertEntry is refused and never reaches the service |
| 950: bulkUpsertEntries — user absent | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :975; shape :1035; AttendanceController request with user absent bulkUpsertEntries is refused and never reaches the service |
| 956: bulkUpsertEntries — falsy tenant/sub | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :975; shape :1037; AttendanceController request with falsy tenant/sub bulkUpsertEntries is refused and never reaches the service |
| 967: findOneRecord — user absent | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :981; shape :1035; AttendanceController request with user absent findOneRecord is refused and never reaches the service |
| 978: findOneRecord — falsy tenant/sub | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :981; shape :1037; AttendanceController request with falsy tenant/sub findOneRecord is refused and never reaches the service |
| 988: updateRecord — user absent | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :987; shape :1035; AttendanceController request with user absent updateRecord is refused and never reaches the service |
| 1000: updateRecord — falsy tenant/sub | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :987; shape :1037; AttendanceController request with falsy tenant/sub updateRecord is refused and never reaches the service |
| 1012: removeRecord — user absent | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :993; shape :1035; AttendanceController request with user absent removeRecord is refused and never reaches the service |
| 1023: removeRecord — falsy tenant/sub | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :993; shape :1037; AttendanceController request with falsy tenant/sub removeRecord is refused and never reaches the service |
| 1035: createRecord null | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :1005; shape :1035; AttendanceController request with user absent createRecord is refused and never reaches the service |
| 1040: createRecord user-empty | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :1005; shape :1036; AttendanceController request with user empty createRecord is refused and never reaches the service |
| 1045: markBulkAttendance null | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :1011; shape :1035; AttendanceController request with user absent markBulkAttendance is refused and never reaches the service |
| 1050: markBulkAttendance user-empty | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :1011; shape :1036; AttendanceController request with user empty markBulkAttendance is refused and never reaches the service |
| 1055: findAllRecords null | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :999; shape :1035; AttendanceController request with user absent findAllRecords is refused and never reaches the service |
| 1060: findAllRecords user-empty | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :999; shape :1036; AttendanceController request with user empty findAllRecords is refused and never reaches the service |
| 1069: findOneRecord null | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :981; shape :1035; AttendanceController request with user absent findOneRecord is refused and never reaches the service |
| 1074: findOneRecord user-empty | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :981; shape :1036; AttendanceController request with user empty findOneRecord is refused and never reaches the service |
| 1079: updateRecord null | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :987; shape :1035; AttendanceController request with user absent updateRecord is refused and never reaches the service |
| 1084: updateRecord user-empty | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :987; shape :1036; AttendanceController request with user empty updateRecord is refused and never reaches the service |
| 1089: removeRecord null | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :993; shape :1035; AttendanceController request with user absent removeRecord is refused and never reaches the service |
| 1094: removeRecord user-empty | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :993; shape :1036; AttendanceController request with user empty removeRecord is refused and never reaches the service |
| 1099: getStudentStats null | DELETED WITHOUT REASON → RESTORED | backend/src/attendance/attendance.controller.spec.ts:1089; row :1066; AttendanceController restored stats identity characterizations (not an authorization approval) getStudentStats null — Not covered by the refusal matrix: stats handlers are explicitly omitted. Restored as an observable characterization, not approval of the missing-actor behavior. |
| 1104: getStudentStats user-empty | DELETED WITHOUT REASON → RESTORED | backend/src/attendance/attendance.controller.spec.ts:1096; row :1066; AttendanceController restored stats identity characterizations (not an authorization approval) getStudentStats user-empty — Not covered by the refusal matrix: stats handlers are explicitly omitted. Restored as an observable characterization, not approval of the missing-actor behavior. |
| 1109: getSchoolStats null | DELETED WITHOUT REASON → RESTORED | backend/src/attendance/attendance.controller.spec.ts:1089; row :1077; AttendanceController restored stats identity characterizations (not an authorization approval) getSchoolStats null — Not covered by the refusal matrix: stats handlers are explicitly omitted. Restored as an observable characterization, not approval of the missing-actor behavior. |
| 1114: getSchoolStats user-empty | DELETED WITHOUT REASON → RESTORED | backend/src/attendance/attendance.controller.spec.ts:1096; row :1077; AttendanceController restored stats identity characterizations (not an authorization approval) getSchoolStats user-empty — Not covered by the refusal matrix: stats handlers are explicitly omitted. Restored as an observable characterization, not approval of the missing-actor behavior. |
| 1119: getTrends null | DELETED WITHOUT REASON → RESTORED | backend/src/attendance/attendance.controller.spec.ts:1089; row :1082; AttendanceController restored stats identity characterizations (not an authorization approval) getTrends null — Not covered by the refusal matrix: stats handlers are explicitly omitted. Restored as an observable characterization, not approval of the missing-actor behavior. |
| 1124: getTrends user-empty | DELETED WITHOUT REASON → RESTORED | backend/src/attendance/attendance.controller.spec.ts:1096; row :1082; AttendanceController restored stats identity characterizations (not an authorization approval) getTrends user-empty — Not covered by the refusal matrix: stats handlers are explicitly omitted. Restored as an observable characterization, not approval of the missing-actor behavior. |
| 1129: getTeacherStats null | DELETED WITHOUT REASON → RESTORED | backend/src/attendance/attendance.controller.spec.ts:1106; AttendanceController restored stats identity characterizations (not an authorization approval) getTeacherStats null — Not covered by the refusal matrix: stats handlers are explicitly omitted. Restored as an observable characterization, not approval of the missing-actor behavior. |
| 1134: getTeacherStats user-empty | DELETED WITHOUT REASON → RESTORED | backend/src/attendance/attendance.controller.spec.ts:1115; AttendanceController restored stats identity characterizations (not an authorization approval) getTeacherStats user-empty — Not covered by the refusal matrix: stats handlers are explicitly omitted. Restored as an observable characterization, not approval of the missing-actor behavior. |
| 1139: upsertEntry null | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :969; shape :1035; AttendanceController request with user absent upsertEntry is refused and never reaches the service |
| 1144: upsertEntry user-empty | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :969; shape :1036; AttendanceController request with user empty upsertEntry is refused and never reaches the service |
| 1149: bulkUpsertEntries null | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :975; shape :1035; AttendanceController request with user absent bulkUpsertEntries is refused and never reaches the service |
| 1154: bulkUpsertEntries user-empty | FOLDED | backend/src/attendance/attendance.controller.spec.ts:1044; row :975; shape :1036; AttendanceController request with user empty bulkUpsertEntries is refused and never reaches the service |
| 1159: getClassStats null | DELETED WITHOUT REASON → RESTORED | backend/src/attendance/attendance.controller.spec.ts:1089; row :1072; AttendanceController restored stats identity characterizations (not an authorization approval) getClassStats null — Not covered by the refusal matrix: stats handlers are explicitly omitted. Restored as an observable characterization, not approval of the missing-actor behavior. |
| 1164: getClassStats user-empty | DELETED WITHOUT REASON → RESTORED | backend/src/attendance/attendance.controller.spec.ts:1096; row :1072; AttendanceController restored stats identity characterizations (not an authorization approval) getClassStats user-empty — Not covered by the refusal matrix: stats handlers are explicitly omitted. Restored as an observable characterization, not approval of the missing-actor behavior. |

## Twenty fixed-rule FOLDED mutation rows

First twenty FOLDED declarations in the first reviewed file (descending declaration loss), ordered by original source line; exclude construction-only declaration.

For each pair of rows, replace only the named production method body in an owned scratch archive with return { wrong: true };. Each named row must fail its actual assertion; runtime/module errors and unselected failures are rejected. Production bytes are restored after each run. Then one complete, unmodified exams spec run executes and passes all twenty rows. No test assertion was mutated.

| Base line / title | Mutated source method | Expected failing assertion location |
| --- | --- | --- |
| 1092: createSession — user absent | backend/src/exams/exams-sessions.controller.ts::createSession | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1100: createSession — falsy tenant/sub | backend/src/exams/exams-sessions.controller.ts::createSession | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1111: findAllSessions — user absent | backend/src/exams/exams-sessions.controller.ts::findAllSessions | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1119: findAllSessions — falsy tenant/sub | backend/src/exams/exams-sessions.controller.ts::findAllSessions | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1130: findOneSession — user absent | backend/src/exams/exams-sessions.controller.ts::findOneSession | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1141: findOneSession — falsy tenant/sub | backend/src/exams/exams-sessions.controller.ts::findOneSession | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1154: updateSession — user absent | backend/src/exams/exams-sessions.controller.ts::updateSession | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1166: updateSession — falsy tenant/sub | backend/src/exams/exams-sessions.controller.ts::updateSession | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1178: getStatistics — user absent | backend/src/exams/exams-sessions.controller.ts::getStatistics | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1189: getStatistics — falsy tenant/sub | backend/src/exams/exams-sessions.controller.ts::getStatistics | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1202: createTimetableEntry — user absent | backend/src/exams/exams.controller.ts::createTimetableEntry | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1210: createTimetableEntry — falsy tenant/sub | backend/src/exams/exams.controller.ts::createTimetableEntry | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1221: getTimetable — user absent | backend/src/exams/exams.controller.ts::getTimetable | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1232: getTimetable — falsy tenant/sub | backend/src/exams/exams.controller.ts::getTimetable | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1242: getSeating — user absent | backend/src/exams/exams.controller.ts::getSeating | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1253: getSeating — falsy tenant/sub | backend/src/exams/exams.controller.ts::getSeating | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1263: getStudentSeating — user absent | backend/src/exams/exams.controller.ts::getStudentSeating | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1275: getStudentSeating — falsy tenant/sub | backend/src/exams/exams.controller.ts::getStudentSeating | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1287: assignInvigilator — user absent | backend/src/exams/exams-operations.controller.ts::assignInvigilator | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |
| 1295: assignInvigilator — falsy tenant/sub | backend/src/exams/exams-operations.controller.ts::assignInvigilator | at Object.<anonymous> (/Users/milton/.hermes/cache/scratch/gate11-deleted-dqd4th/backend/src/exams/exams.controller.spec.ts:1237:26) |

## Verification and explicit limits

Every command and raw result is retained in the verification, mutation-results and checks JSON companions. Passing runs were not repeated. The only edit after them was Prettier type-union spelling in attendance; the report generator proves emitted JavaScript equal before/after that spelling.

- Tests:       137 passed, 137 total — cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-deleted-tests-1221" && nice -n 10 pnpm "--filter" "backend" "exec" "jest" "--runTestsByPath" "src/exams/exams.controller.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/gate11-deleted-verify-lFoLxY/run-3.json"
- Tests:       103 passed, 103 total — cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-deleted-tests-1221" && nice -n 10 pnpm "--filter" "backend" "exec" "jest" "--runTestsByPath" "src/hod/hod.controller.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/gate11-deleted-verify-lFoLxY/run-4.json"
- Tests:       112 passed, 112 total — cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-deleted-tests-1221" && nice -n 10 pnpm "--filter" "backend" "exec" "jest" "--runTestsByPath" "src/lab/lab.controller.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/gate11-deleted-verify-lFoLxY/run-5.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/gate11-deleted-verify-lFoLxY/run-5" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=lab/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"
- Tests:       98 passed, 98 total — cd "/Users/milton/Projects/BrightPath-runtime/work/w-g11-deleted-tests-1221" && nice -n 10 pnpm "--filter" "backend" "exec" "jest" "--runTestsByPath" "src/attendance/attendance.controller.spec.ts" "--maxWorkers=2" "--colors=false" "--json" "--outputFile" "/Users/milton/.hermes/cache/scratch/gate11-deleted-verify-lFoLxY/run-6.json" "--coverage" "--coverageDirectory" "/Users/milton/.hermes/cache/scratch/gate11-deleted-verify-lFoLxY/run-6" "--coverageReporters=json-summary" "--coverageReporters=text-summary" "--collectCoverageFrom=attendance/**/*.ts" "--collectCoverageFrom=!**/*.spec.ts" "--collectCoverageFrom=!**/*.spec-helper.ts" "--collectCoverageFrom=!**/*.d.ts" "--coverageThreshold={}"

Detector: 175, from python3 scripts/count-assertion-free-specs.py backend/src 800 0. This is a measurement with the requested minimum-block argument 0, not the live ratchet verdict.

FAIL: detector found only 175 assertion-free blocks (floor 2075); the pattern may be blind

The live floor remains 2075. Neither detector, wrapper, floor, baseline nor vacuity ratchet changed. No ratchet update command was run.

Focused spec statement coverage: lab 61.39% → 61.39%; attendance 16.38% → 16.38%. These are NOT whole-module-suite or canonical whole-backend percentages. The identical single-file selector and production-source collection were used on each side; production changed lines: none.

### Product follow-up (source out of lane)

Direct empty-user invocations delegate an undefined actor instead of a typed unauthorized refusal. This is method-boundary evidence, not proof of an HTTP guard bypass. No product source was changed.

Methods: getStudentStats, getClassStats, getSchoolStats, getTrends. Source lines: 61, 84, 100, 143. Additive scratch refusal expectations: Tests:       4 failed, 98 skipped, 102 total; failing line: at /Users/milton/.hermes/cache/scratch/gate11-deleted-verify-lFoLxY/backend/src/attendance/attendance.controller.spec.ts:1095:69.

### Unrun / continuation boundary

- Behavior-by-behavior review/restoration of the remaining 135 files
- Whole backend suite and canonical Docker receipt (prohibited in this lane)
- Whole-module test batteries (single-spec-only lane)
- Build and backend tsc (no production source changed)
- Docker, hosted services, migrations and generated contracts (not authorized)

Next file: backend/src/entitlements/entitlements.controller.spec.ts. files_left in the JSON companion is the full ordered continuation list.

## LESSONS

Anomaly | Instance fix | Tool cause | Class check | Proof
--- | --- | --- | --- | ---
Whole-source inventory exceeded terminal capture | Added budget-checked per-rank review; refused full JSON stdout and wrote the declaration ledger to evidence | audit probe --json originally included complete bodies | Oversized diagnostics fail before output; parser rejects count drift and ambiguous title matches; final report reconciles all inventories/dispositions | DECLARATIONS_SELFTEST positive/oversized negative controls and report reconciliation
A shape labelled user empty had an actor | Added the actual empty-object user without deleting the actor-present row | lab.controller.spec.ts tenantlessRequests fixture | Every route asserts ForbiddenException plus no service; scratch wrong-return createEquipment must fail the restored row | RESTORED_ROW_MUTATION and thirteen restored passing rows
Five stats handlers omitted from refusal matrix | Restored all ten old calls with observable characterizations; recorded source follow-up | attendance.controller.spec.ts identityRoutes exclusion and attendance-stats.controller.ts direct sub reads | Added scratch unauthorized-refusal expectations for all four empty-user delegations; each must fail | ATTENDANCE_FOLLOW_UP: four named assertion failures
Manual new type-union layout failed Prettier | Applied exact formatter diff to that type only | Local union formatting, not a product or lint suppression | Package lint and formatter check; emitted-JavaScript equality preserves the passing run | SPEC_FORMAT / BACKEND_LINT / POSTRUN_FORMAT_EQUIVALENT
