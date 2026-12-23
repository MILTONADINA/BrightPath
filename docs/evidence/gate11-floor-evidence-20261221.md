# Gate [11] floor evidence — 2026-12-21

Status: evidence and proposal only. The live floor remains `MIN_BLOCKS=2075`; the detector and ratchet are not edited by round 2. This is not a passing gate, a coverage proof, or release approval.

Bound code: the six-tip integration merge head `63fd42fbbc838dca07fa69c922eed210e3ab95d2`; the only subsequent backend changes in this evidence commit are semantics-preserving formatting of two specs (whitespace, quote spelling and optional trailing commas). The final commit can be rescanned with the commands below.

## A. Detector provenance

Commands:

    git rev-parse 6743a871c1:scripts/count-assertion-free-specs.py HEAD:scripts/count-assertion-free-specs.py
    git diff 6743a871c1 HEAD -- scripts/count-assertion-free-specs.py scripts/assertion-free-spec-ratchet.sh

Both detector blob lines are `3c6cf68257fe4a60ad87b53aaa8696276d87a622`. There is no Python detector diff. The only executable wrapper change since the base is the floor value. For precision, the diff also includes its provenance comment and removal of the final newline; it is not literally an exclusively floor-line diff:

```diff
diff --git a/scripts/assertion-free-spec-ratchet.sh b/scripts/assertion-free-spec-ratchet.sh
index 57b9595d4d..f63727978c 100644
--- a/scripts/assertion-free-spec-ratchet.sh
+++ b/scripts/assertion-free-spec-ratchet.sh
@@ -81,7 +81,9 @@ MIN_SPEC_FILES=800
 # route retirements and assertion sweeps, e.g. 826ff60bd9, e093b87fd3,
 # 385a8727ca, eac791429c), and the detector selftest still catches every
 # planted shape. Re-derive the same way; never set it above the live count.
-MIN_BLOCKS=2300
+# 2026-12-18: 2100 at feature/b80-cloud7-repair-real-tests-p1 (48 changed spec
+# files, 284 -> 0 blocks, zero files gained a block; selftest PASS).
+MIN_BLOCKS=2075
 COUNT=$(python3 "$DETECTOR" backend/src "$MIN_SPEC_FILES" "$MIN_BLOCKS") || exit 1

 case "$COUNT" in
@@ -114,4 +116,4 @@ if [ "$COUNT" -lt "$BASELINE" ]; then
   echo "PASS (improved — tighten with: sh $0 --update)"
 else
   echo "PASS"
-fi
+fi
\ No newline at end of file
```

The empty context line in the displayed diff omits Git's single-space context marker so this Markdown does not contain trailing whitespace. The 2300 → 2075 change predates this job. Round 2 leaves both wrapper and detector equal to its starting head `4069ba2b5c`.

## B. Detector self-test and live gate

    python3 scripts/count-assertion-free-specs.py --selftest

Last line:

    PASS: assertion-free detector selftest (3 positive, 2 negative shapes)

    sh scripts/assertion-free-spec-ratchet.sh

Exit 1, last line:

    FAIL: detector found only 175 assertion-free blocks (floor 2075); the pattern may be blind

The measurement below imports the unchanged detector and calls its `count_source` / exact catch regex on archived sources. It does not override the production gate or its floor. The detector counts empty/comment-only catch blocks, not every vacuous test and not runtime-expanded test cases.

## C. Base, each real-tests merge and head

Reproduction, from the repository root after the frozen lockfile install:

    node docs/evidence/gate11-floor-audit-20261221.mjs --selftest
    nice -n 10 node docs/evidence/gate11-floor-audit-20261221.mjs HEAD "$TMPDIR/gate11-audit.json"

Run the task memory guard before the second command. The probe uses `git archive <ref> backend/src` in memory; it creates no worktree, extracts no historical tree and reads no environment files. It scans all archived `*.spec.ts` files with the canonical detector; spec helpers are read only to resolve assertion calls. Six round-1 real-tests merge commits are measured, in actual first-parent order (p5 precedes p4).

| Tree | Commit | Spec files | Flagged catch blocks |
| --- | --- | ---: | ---: |
| base | `6743a871c1499c1cf7385fac111bff9083cc9f2e` | 7012 | 2384 |
| real-tests-p0 | `26487118abde98773447477e84f5e3e3e5764d82` | 7016 | 1857 |
| real-tests-p1 | `7947e32f1d83eb562fd08740d6204d8fdd759000` | 7016 | 1573 |
| real-tests-p2 | `d34eb7b58d4494495e8fa32cb513a678f28a72cb` | 7017 | 1312 |
| real-tests-p3 | `4e2a2e96e7a79045adcc3ceb09e044b6a7b8d69a` | 7017 | 836 |
| real-tests-p5 | `ad694b255acff24797713bcd569bbe36fbf41f8c` | 7017 | 643 |
| real-tests-p4 | `af0531969bfb65ce748aca1faeff0ecfb82898af` | 7017 | 175 |
| head | `63fd42fbbc838dca07fa69c922eed210e3ab95d2` | 7056 | 175 |

No decrease after the last real-tests merge is being attributed to round-2 production work. The reduction is present before round 2.

## D. Rewrites, removed declarations and per-file test counts

The full deterministic measurement is `gate11-floor-measurements-20261221.json`; the executable probe is `gate11-floor-audit-20261221.mjs`. Classification is declaration-based, not a speculative equivalence proof:

- 1,239 original flagged catch occurrences are in retained/uniquely-extended-title test declarations that now reach an assertion and no longer contain a flagged catch.
- 970 original flagged catch occurrences are in old declarations no longer retained under that matching rule. These are removed declarations, including broader renames/replacements and consolidation into `it.each` matrices; this number MUST NOT be presented as 970 deleted behaviors.
- 173 original occurrences remain inside retained test declarations; two additional occurrences are outside a recognized test callback. These account for all 175 residual catches. There are zero unresolved classifications.
- A matched title is the full describe/test path plus occurrence, or a unique same-file test title equal to the old title or extended by ` —` / ` →`. An ambiguous rename is never credited as a retained rewrite.
- Assertions are real `expect(...).toX(...)` matcher calls, including negation/promise chains and reachable local/named spec-helper functions. Asymmetric factories such as `expect.any` alone are not assertions. An assertion being present is not proof it checks the right value.

Reconciliation: 1,239 + 970 + 173 + 2 = 2,384; 1,239 + 970 = the 2,209 removed catches. The first classifier draft did not follow helpers or extended titles and was not used for these final numbers. Its failure mode is covered by the probe self-test, including ambiguous/deleted-title and asymmetric-matcher negative controls.

Test-count definitions: direct `it(`/`test(` AST declarations (D) are counted without comments/string false positives; all declarations (A) also count `it.each`, `test.each` and modifier forms once, not per generated case. A smaller A count can be consolidation rather than lost runtime scenarios. 148 files lost flagged catches; 139 of those lost direct or total declarations. Every affected file is listed, including the nine whose declaration counts did not decrease. `loss` marks either D or A decreasing.

| File | Flagged before → after | D before → after | A before → after | Loss |
| --- | ---: | ---: | ---: | :---: |
| `backend/src/academic/courses.service.spec.ts` | 1 → 0 | 24 → 22 | 24 → 22 | loss |
| `backend/src/academic/grade-levels.service.spec.ts` | 2 → 0 | 20 → 17 | 21 → 18 | loss |
| `backend/src/academic/programs.service.spec.ts` | 1 → 0 | 28 → 26 | 29 → 27 | loss |
| `backend/src/academic/report-cards/report-cards.controller.spec.ts` | 2 → 0 | 17 → 16 | 18 → 17 | loss |
| `backend/src/academic/terms.service.spec.ts` | 1 → 0 | 30 → 28 | 30 → 28 | loss |
| `backend/src/activities/activities-sports-facade.spec.ts` | 3 → 0 | 48 → 46 | 48 → 46 | loss |
| `backend/src/activities/activities.controller.spec.ts` | 120 → 0 | 240 → 235 | 240 → 235 | loss |
| `backend/src/activities/activities.service.spec.ts` | 3 → 0 | 78 → 74 | 78 → 74 | loss |
| `backend/src/admin/admin.controller.spec.ts` | 3 → 0 | 12 → 12 | 12 → 12 | — |
| `backend/src/ai/ai.controller.spec.ts` | 6 → 0 | 15 → 14 | 17 → 16 | loss |
| `backend/src/ai/ai.service.spec.ts` | 1 → 0 | 36 → 34 | 37 → 35 | loss |
| `backend/src/alumni/alumni-contributions.controller.spec.ts` | 3 → 0 | 26 → 25 | 26 → 25 | loss |
| `backend/src/alumni/alumni.controller.spec.ts` | 8 → 0 | 35 → 25 | 35 → 25 | loss |
| `backend/src/alumni/alumni.service.spec.ts` | 3 → 0 | 79 → 77 | 79 → 77 | loss |
| `backend/src/analytics/advanced-analytics.controller.spec.ts` | 5 → 0 | 12 → 11 | 12 → 11 | loss |
| `backend/src/analytics/advanced-analytics.service.spec.ts` | 12 → 0 | 69 → 61 | 69 → 61 | loss |
| `backend/src/analytics/analytics.controller.spec.ts` | 6 → 0 | 34 → 33 | 36 → 35 | loss |
| `backend/src/analytics/insights.service.spec.ts` | 8 → 0 | 47 → 39 | 47 → 39 | loss |
| `backend/src/analytics/stats.service.spec.ts` | 26 → 0 | 125 → 117 | 125 → 117 | loss |
| `backend/src/assessments/assessments.controller.spec.ts` | 8 → 0 | 27 → 15 | 27 → 18 | loss |
| `backend/src/assessments/assessments.service.spec.ts` | 7 → 0 | 85 → 77 | 85 → 77 | loss |
| `backend/src/assets/assets.controller.spec.ts` | 5 → 0 | 28 → 28 | 29 → 29 | — |
| `backend/src/assets/assets.service.spec.ts` | 1 → 0 | 64 → 68 | 64 → 68 | — |
| `backend/src/assignments/assignments-admin.controller.spec.ts` | 10 → 0 | 24 → 12 | 24 → 12 | loss |
| `backend/src/assignments/assignments.controller.spec.ts` | 4 → 0 | 9 → 5 | 9 → 5 | loss |
| `backend/src/assignments/assignments.service.spec.ts` | 1 → 0 | 67 → 65 | 67 → 65 | loss |
| `backend/src/attendance/attendance.controller.spec.ts` | 36 → 0 | 101 → 64 | 101 → 65 | loss |
| `backend/src/attendance/attendance.service.spec.ts` | 39 → 0 | 102 → 79 | 102 → 80 | loss |
| `backend/src/auth/app-roles.spec.ts` | 2 → 0 | 30 → 28 | 30 → 28 | loss |
| `backend/src/auth/auth.controller.spec.ts` | 12 → 0 | 124 → 120 | 125 → 121 | loss |
| `backend/src/auth/auth.module.spec.ts` | 5 → 0 | 9 → 6 | 9 → 6 | loss |
| `backend/src/auth/roles.controller.spec.ts` | 3 → 0 | 54 → 53 | 55 → 54 | loss |
| `backend/src/auth/roles.guard.spec.ts` | 3 → 0 | 29 → 28 | 29 → 28 | loss |
| `backend/src/auth/supabase.strategy.spec.ts` | 1 → 0 | 30 → 29 | 32 → 31 | loss |
| `backend/src/backup/backup.controller.spec.ts` | 6 → 0 | 12 → 6 | 12 → 6 | loss |
| `backend/src/backup/backup.service.spec.ts` | 8 → 0 | 29 → 20 | 29 → 21 | loss |
| `backend/src/boarding/boarding-exeat-mess.controller.spec.ts` | 1 → 0 | 10 → 12 | 10 → 12 | — |
| `backend/src/boarding/boarding-mess.controller.spec.ts` | 2 → 0 | 12 → 11 | 12 → 11 | loss |
| `backend/src/boarding/boarding-rooms.controller.spec.ts` | 4 → 0 | 14 → 13 | 14 → 13 | loss |
| `backend/src/boarding/boarding.controller.spec.ts` | 6 → 0 | 23 → 22 | 23 → 22 | loss |
| `backend/src/boarding/boarding.service.spec.ts` | 9 → 0 | 82 → 78 | 82 → 78 | loss |
| `backend/src/calendar/calendar.controller.spec.ts` | 1 → 0 | 22 → 21 | 22 → 21 | loss |
| `backend/src/calendar/calendar.service.spec.ts` | 10 → 0 | 47 → 38 | 47 → 38 | loss |
| `backend/src/classes/classes.service.spec.ts` | 1 → 0 | 52 → 50 | 52 → 50 | loss |
| `backend/src/common/encryption.service.spec.ts` | 2 → 0 | 17 → 15 | 17 → 15 | loss |
| `backend/src/common/filters/http-exception.filter.spec.ts` | 5 → 1 | 44 → 44 | 45 → 45 | — |
| `backend/src/common/guards/subscription.guard.spec.ts` | 1 → 0 | 37 → 34 | 37 → 34 | loss |
| `backend/src/common/interceptors/logging.interceptor.spec.ts` | 4 → 3 | 16 → 14 | 16 → 14 | loss |
| `backend/src/common/logger/winston.config.spec.ts` | 1 → 0 | 6 → 5 | 6 → 5 | loss |
| `backend/src/communication/announcements.service.spec.ts` | 1 → 0 | 26 → 25 | 26 → 25 | loss |
| `backend/src/communication/communication.controller.spec.ts` | 7 → 0 | 42 → 41 | 42 → 41 | loss |
| `backend/src/communication/communication.service.spec.ts` | 3 → 0 | 31 → 27 | 31 → 27 | loss |
| `backend/src/communication/messages.service.spec.ts` | 8 → 0 | 44 → 39 | 45 → 40 | loss |
| `backend/src/communication/sms/sms.controller.spec.ts` | 4 → 0 | 12 → 11 | 12 → 11 | loss |
| `backend/src/communication/sms/sms.service.spec.ts` | 16 → 0 | 54 → 37 | 54 → 37 | loss |
| `backend/src/departments/departments.controller.spec.ts` | 12 → 0 | 27 → 26 | 27 → 26 | loss |
| `backend/src/disciplinary/disciplinary.controller.spec.ts` | 69 → 0 | 170 → 171 | 173 → 174 | — |
| `backend/src/disciplinary/disciplinary.service.spec.ts` | 7 → 0 | 84 → 85 | 84 → 85 | — |
| `backend/src/enrollments/enrollments.controller.spec.ts` | 67 → 0 | 196 → 192 | 196 → 192 | loss |
| `backend/src/enrollments/enrollments.service.spec.ts` | 6 → 0 | 125 → 121 | 125 → 121 | loss |
| `backend/src/entitlements/entitlements.controller.spec.ts` | 31 → 0 | 76 → 48 | 76 → 49 | loss |
| `backend/src/entitlements/entitlements.service.spec.ts` | 14 → 0 | 44 → 29 | 45 → 30 | loss |
| `backend/src/exams/exams.controller.spec.ts` | 82 → 0 | 153 → 71 | 155 → 73 | loss |
| `backend/src/exams/exams.service.spec.ts` | 19 → 0 | 110 → 87 | 111 → 88 | loss |
| `backend/src/export/export.service.spec.ts` | 5 → 0 | 39 → 33 | 39 → 33 | loss |
| `backend/src/feature-flags/feature-flag.guard.spec.ts` | 2 → 0 | 9 → 8 | 9 → 8 | loss |
| `backend/src/feature-flags/feature-flags.controller.spec.ts` | 4 → 0 | 20 → 19 | 20 → 19 | loss |
| `backend/src/feature-flags/feature-flags.service.spec.ts` | 9 → 0 | 44 → 36 | 44 → 36 | loss |
| `backend/src/files/files.controller.spec.ts` | 9 → 0 | 14 → 8 | 14 → 11 | loss |
| `backend/src/files/files.service.spec.ts` | 8 → 0 | 48 → 40 | 48 → 40 | loss |
| `backend/src/finance/billing.controller.spec.ts` | 8 → 0 | 39 → 38 | 39 → 38 | loss |
| `backend/src/finance/invoices.service.spec.ts` | 8 → 0 | 71 → 62 | 72 → 63 | loss |
| `backend/src/finance/payment-cleanup.service.spec.ts` | 12 → 0 | 47 → 37 | 47 → 37 | loss |
| `backend/src/finance/payments.service.spec.ts` | 13 → 0 | 87 → 75 | 88 → 76 | loss |
| `backend/src/finance/reconciliation.service.spec.ts` | 19 → 0 | 78 → 61 | 79 → 62 | loss |
| `backend/src/financial/financial.controller.spec.ts` | 30 → 0 | 62 → 61 | 62 → 61 | loss |
| `backend/src/financial/financial.service.spec.ts` | 31 → 0 | 105 → 81 | 106 → 82 | loss |
| `backend/src/gdpr/gdpr.controller.spec.ts` | 10 → 0 | 18 → 17 | 18 → 17 | loss |
| `backend/src/gdpr/gdpr.service.spec.ts` | 13 → 0 | 34 → 22 | 34 → 22 | loss |
| `backend/src/grades/assessments/assessments.controller.spec.ts` | 7 → 0 | 18 → 11 | 18 → 12 | loss |
| `backend/src/grades/grades-read.controller.spec.ts` | 3 → 0 | 14 → 10 | 14 → 11 | loss |
| `backend/src/grades/grades.controller.spec.ts` | 19 → 0 | 58 → 38 | 58 → 39 | loss |
| `backend/src/grades/grades.service.spec.ts` | 7 → 0 | 232 → 222 | 232 → 222 | loss |
| `backend/src/guardians/guardians.controller.spec.ts` | 39 → 0 | 66 → 65 | 66 → 65 | loss |
| `backend/src/hod/hod.controller.spec.ts` | 56 → 0 | 104 → 47 | 104 → 49 | loss |
| `backend/src/institution/institution.controller.spec.ts` | 159 → 0 | 312 → 311 | 312 → 311 | loss |
| `backend/src/institution/services/jss.service.spec.ts` | 1 → 0 | 93 → 91 | 93 → 91 | loss |
| `backend/src/institution/services/pre-primary.service.spec.ts` | 23 → 0 | 73 → 57 | 73 → 57 | loss |
| `backend/src/institution/services/primary.service.spec.ts` | 6 → 0 | 45 → 40 | 45 → 40 | loss |
| `backend/src/institution/services/secondary.service.spec.ts` | 2 → 0 | 65 → 64 | 65 → 64 | loss |
| `backend/src/integrations/integrations.controller.spec.ts` | 2 → 0 | 13 → 12 | 14 → 13 | loss |
| `backend/src/integrations/integrations.service.spec.ts` | 17 → 0 | 62 → 45 | 62 → 45 | loss |
| `backend/src/lab/lab.controller.spec.ts` | 52 → 0 | 113 → 60 | 113 → 61 | loss |
| `backend/src/library/library-circulation.controller.spec.ts` | 15 → 0 | 36 → 20 | 36 → 22 | loss |
| `backend/src/library/library-fines.controller.spec.ts` | 3 → 0 | 9 → 7 | 9 → 9 | loss |
| `backend/src/library/library.controller.spec.ts` | 24 → 0 | 54 → 37 | 54 → 39 | loss |
| `backend/src/library/library.service.spec.ts` | 7 → 0 | 48 → 48 | 48 → 49 | — |
| `backend/src/logs/logs.controller.spec.ts` | 2 → 0 | 10 → 9 | 12 → 11 | loss |
| `backend/src/medical-records/medical-records.controller.spec.ts` | 11 → 0 | 31 → 21 | 31 → 21 | loss |
| `backend/src/medical-records/medical-records.service.spec.ts` | 2 → 0 | 29 → 29 | 29 → 29 | — |
| `backend/src/messages/messages.controller.spec.ts` | 5 → 0 | 11 → 5 | 11 → 6 | loss |
| `backend/src/messages/messages.service.spec.ts` | 7 → 0 | 40 → 33 | 40 → 33 | loss |
| `backend/src/notifications/notification.controller.spec.ts` | 10 → 0 | 27 → 26 | 27 → 26 | loss |
| `backend/src/notifications/notification.service.spec.ts` | 18 → 0 | 147 → 134 | 147 → 134 | loss |
| `backend/src/notifications/notifications.service.spec.ts` | 12 → 0 | 74 → 73 | 74 → 73 | loss |
| `backend/src/onboarding/onboarding.controller.spec.ts` | 4 → 0 | 20 → 18 | 20 → 18 | loss |
| `backend/src/onboarding/onboarding.service.spec.ts` | 3 → 0 | 38 → 37 | 39 → 38 | loss |
| `backend/src/organization/organization-onboarding.controller.spec.ts` | 4 → 0 | 10 → 9 | 10 → 9 | loss |
| `backend/src/organization/organization.controller.spec.ts` | 3 → 0 | 20 → 19 | 20 → 19 | loss |
| `backend/src/organization/organization.service.spec.ts` | 15 → 0 | 74 → 57 | 75 → 58 | loss |
| `backend/src/owner/owner.controller.spec.ts` | 12 → 2 | 49 → 38 | 50 → 41 | loss |
| `backend/src/owner/owner.service.spec.ts` | 16 → 0 | 91 → 81 | 91 → 82 | loss |
| `backend/src/parents/parents.controller.spec.ts` | 14 → 0 | 29 → 28 | 31 → 30 | loss |
| `backend/src/parents/parents.service.spec.ts` | 14 → 0 | 60 → 54 | 60 → 54 | loss |
| `backend/src/platform/platform.controller.spec.ts` | 4 → 0 | 25 → 24 | 25 → 24 | loss |
| `backend/src/platform/platform.service.spec.ts` | 28 → 0 | 104 → 83 | 104 → 83 | loss |
| `backend/src/queues/processors/email.processor.spec.ts` | 6 → 0 | 25 → 19 | 25 → 20 | loss |
| `backend/src/queues/processors/report.processor.spec.ts` | 1 → 0 | 27 → 26 | 28 → 27 | loss |
| `backend/src/queues/processors/sms.processor.spec.ts` | 2 → 0 | 18 → 16 | 18 → 16 | loss |
| `backend/src/search/indexers/student.indexer.spec.ts` | 1 → 0 | 11 → 9 | 11 → 9 | loss |
| `backend/src/search/search.controller.spec.ts` | 5 → 0 | 13 → 12 | 13 → 12 | loss |
| `backend/src/security/security.controller.spec.ts` | 3 → 0 | 44 → 43 | 44 → 43 | loss |
| `backend/src/security/security.service.spec.ts` | 15 → 0 | 85 → 73 | 85 → 73 | loss |
| `backend/src/settings/settings.controller.spec.ts` | 50 → 0 | 104 → 103 | 104 → 103 | loss |
| `backend/src/settings/settings.service.spec.ts` | 14 → 0 | 62 → 61 | 62 → 61 | loss |
| `backend/src/staff/staff.controller.spec.ts` | 26 → 0 | 46 → 45 | 48 → 47 | loss |
| `backend/src/staff/staff.service.spec.ts` | 7 → 0 | 53 → 46 | 53 → 46 | loss |
| `backend/src/students/students.controller.spec.ts` | 3 → 0 | 24 → 23 | 24 → 23 | loss |
| `backend/src/students/students.service.spec.ts` | 11 → 0 | 78 → 70 | 80 → 72 | loss |
| `backend/src/subscriptions/subscription.service.spec.ts` | 13 → 0 | 43 → 33 | 43 → 33 | loss |
| `backend/src/supabase/supabase.service.spec.ts` | 4 → 0 | 10 → 5 | 10 → 5 | loss |
| `backend/src/teacher/teacher.controller.spec.ts` | 108 → 0 | 235 → 234 | 235 → 234 | loss |
| `backend/src/teacher/teacher.service.spec.ts` | 22 → 0 | 129 → 110 | 129 → 110 | loss |
| `backend/src/timetable/timetable-entries-crud.controller.spec.ts` | 6 → 0 | 28 → 21 | 28 → 23 | loss |
| `backend/src/timetable/timetable-entries.controller.spec.ts` | 6 → 0 | 22 → 15 | 22 → 17 | loss |
| `backend/src/timetable/timetable.controller.spec.ts` | 9 → 0 | 40 → 30 | 40 → 32 | loss |
| `backend/src/timetable/timetable.service.spec.ts` | 9 → 0 | 85 → 80 | 85 → 80 | loss |
| `backend/src/transport/transport-drivers.controller.spec.ts` | 6 → 0 | 19 → 18 | 20 → 19 | loss |
| `backend/src/transport/transport-route-stops.controller.spec.ts` | 3 → 0 | 14 → 13 | 15 → 14 | loss |
| `backend/src/transport/transport-routes.controller.spec.ts` | 5 → 0 | 28 → 27 | 28 → 27 | loss |
| `backend/src/transport/transport.controller.spec.ts` | 6 → 0 | 28 → 27 | 28 → 27 | loss |
| `backend/src/transport/transport.service.spec.ts` | 1 → 0 | 75 → 74 | 75 → 74 | loss |
| `backend/src/tvet/tvet.controller.spec.ts` | 165 → 0 | 318 → 317 | 318 → 317 | loss |
| `backend/src/tvet/tvet.service.spec.ts` | 1 → 0 | 84 → 83 | 86 → 85 | loss |
| `backend/src/university/university.controller.spec.ts` | 116 → 0 | 216 → 215 | 216 → 215 | loss |
| `backend/src/university/university.service.spec.ts` | 10 → 0 | 90 → 82 | 90 → 82 | loss |
| `backend/src/users/users.controller.spec.ts` | 10 → 0 | 39 → 33 | 41 → 36 | loss |
| `backend/src/users/users.service.spec.ts` | 6 → 0 | 45 → 41 | 45 → 41 | loss |

The requested example is reproduced exactly: `backend/src/activities/activities.controller.spec.ts` has 240 → 235 direct/total declarations while its 120 flagged catches become zero. A matrix example is `hod.controller.spec.ts`: its removed standalone declarations are replaced by parameterized missing-identity cases. No declaration count in this table is claimed to be a coverage or behavioral-equivalence measurement.

## E. Fixed-rule sample of forty formerly flagged blocks

Population: the 1,239 retained-and-asserted original catch occurrences, sorted by file (English collation) then original UTF-16 catch offset. Rule fixed before mutation runs: for i=0..39, choose zero-based rank floor(i × (N−1) / 39). This samples the rewritten subset, not all removed declarations; it is not a random estimate of suite quality. Full paths/titles/assertions are preserved in the JSON companion. Assertions in shared helpers are prefixed by their helper name.

“Yes” below means the stated wrong return would violate the observed assertion; it does not mean every possible defect is detected. Refusal assertions fail if the code wrongly resolves with any value. Scope-only assertions do not generally establish return-value correctness.

### Sample 1 — rank 1

File: `backend/src/academic/report-cards/report-cards.controller.spec.ts:321`.
Former title: generateReportCard — falsy tenant/sub
Current title: generateReportCard — falsy tenant/sub — refused with ForbiddenException before any service call

Current assertions:

    expectRefusedBeforeAnyService: expect(Promise.resolve().then(call)).rejects.toThrow(error)
    expectRefusedBeforeAnyService: expect(calledServiceMocks()).toEqual([])

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects. Executed scratch mutation below.

### Sample 2 — rank 32

File: `backend/src/activities/activities.controller.spec.ts:1848`.
Former title: recordSessionAttendance — falsy tenant/sub
Current title: recordSessionAttendance — falsy tenant/sub

Current assertions:

    expectRefusedWithoutServiceCall: expect((async () => invoke())()).rejects.toThrow(refusal)
    expectRefusedWithoutServiceCall: expect(fn).not.toHaveBeenCalled()

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects. Executed scratch mutation below.

### Sample 3 — rank 64

File: `backend/src/activities/activities.controller.spec.ts:2106`.
Former title: updateSportsEvent — falsy tenant/sub
Current title: updateSportsEvent — falsy tenant/sub

Current assertions:

    expectRefusedWithoutServiceCall: expect((async () => invoke())()).rejects.toThrow(refusal)
    expectRefusedWithoutServiceCall: expect(fn).not.toHaveBeenCalled()

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 4 — rank 96

File: `backend/src/activities/activities.controller.spec.ts:2279`.
Former title: createHouse with user but no tenant_id
Current title: createHouse with user but no tenant_id

Current assertions:

    expectRefusedWithoutServiceCall: expect((async () => invoke())()).rejects.toThrow(refusal)
    expectRefusedWithoutServiceCall: expect(fn).not.toHaveBeenCalled()

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 5 — rank 127

File: `backend/src/admin/admin.controller.spec.ts:165`.
Former title: getImportHistory — non-numeric limit (validated upstream by the DTO pipe)
Current title: getImportHistory — non-numeric limit (validated upstream by the DTO pipe)

Current assertions:

    expect(errorsFor('abc')).resolves.toEqual(['limit'])
    expect(errorsFor('101')).resolves.toEqual(['limit'])
    expect(errorsFor('50')).resolves.toEqual([])

Wrong-value sensitivity: Yes for the tested DTO behavior: changing the produced validation-error fields breaks the exact errorsFor arrays. This tests validation, not the downstream database result.

### Sample 6 — rank 159

File: `backend/src/analytics/stats.service.spec.ts:1821`.
Former title: getRevenueByPaymentMethod — branch edge cases
Current title: getRevenueByPaymentMethod — branch edge cases

Current assertions:

    expectEveryQueryScopedToTenant: expect(calls.length).toBeGreaterThan(0)
    expectEveryQueryScopedToTenant: expect(ownProfileLookup || json.includes('"tenant-1"')).toBe(true)
    expectEveryQueryScopedToTenant: expect(invoke()).resolves.not.toBeInstanceOf(Error)
    expectEveryQueryScopedToTenant: assertScoped: expect(calls.length).toBeGreaterThan(0)
    expectEveryQueryScopedToTenant: assertScoped: expect(ownProfileLookup || json.includes('"tenant-1"')).toBe(true)

Wrong-value sensitivity: No, not generally. These query/scope checks can still pass with an incorrect non-Error return value; no exact returned-value claim is justified.

### Sample 7 — rank 191

File: `backend/src/auth/auth.controller.spec.ts:1492`.
Former title: getCurrentUserRoles — falsy tenant/sub
Current title: getCurrentUserRoles — falsy tenant/sub

Current assertions:

    expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1)
    expect(bound.filter((v: unknown) => v !== '')).toEqual(
          bound.filter((v: unknown) => v !== '').map(() => null),
        )
    expect(result).toEqual(
          expect.objectContaining({ roles: [], grant_schools: [] }),
        )

Wrong-value sensitivity: No, not generally. These query/scope checks can still pass with an incorrect non-Error return value; no exact returned-value claim is justified.

### Sample 8 — rank 223

File: `backend/src/boarding/boarding.controller.spec.ts:282`.
Former title: deleteDormitory — user absent
Current title: deleteDormitory — user absent

Current assertions:

    expectRefusedWithoutServiceCall: expect((async () => invoke())()).rejects.toThrow(refusal)
    expectRefusedWithoutServiceCall: expect(fn).not.toHaveBeenCalled()

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 9 — rank 254

File: `backend/src/disciplinary/disciplinary.controller.spec.ts:1499`.
Former title: findAllIncidents — falsy tenant/sub
Current title: findAllIncidents — falsy tenant/sub → ForbiddenException, nothing reached

Current assertions:

    expectRefusal: expect(thrown).toBeInstanceOf(refusal)
    expectRefusal: expect(thrown instanceof Error ? thrown.message : '').toContain(message)
    expectRefusal: expect([name, fn.mock.calls.length]).toEqual([name, 0])
    expectRefusal: expect(mockAudit.log).not.toHaveBeenCalled()

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 10 — rank 286

File: `backend/src/disciplinary/disciplinary.controller.spec.ts:1873`.
Former title: updateCounselingSession — falsy tenant/sub
Current title: updateCounselingSession — falsy tenant/sub → ForbiddenException, nothing reached

Current assertions:

    expectRefusal: expect(thrown).toBeInstanceOf(refusal)
    expectRefusal: expect(thrown instanceof Error ? thrown.message : '').toContain(message)
    expectRefusal: expect([name, fn.mock.calls.length]).toEqual([name, 0])
    expectRefusal: expect(mockAudit.log).not.toHaveBeenCalled()

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 11 — rank 318

File: `backend/src/enrollments/enrollments.controller.spec.ts:1270`.
Former title: findByStudent — user absent
Current title: findByStudent — user absent

Current assertions:

    expectRefusedWithoutServiceCall: expect((async () => invoke())()).rejects.toThrow(refusal)
    expectRefusedWithoutServiceCall: expect(fn).not.toHaveBeenCalled()

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 12 — rank 350

File: `backend/src/enrollments/enrollments.controller.spec.ts:1558`.
Former title: complete — user absent
Current title: complete — user absent

Current assertions:

    expectRefusedWithoutServiceCall: expect((async () => invoke())()).rejects.toThrow(refusal)
    expectRefusedWithoutServiceCall: expect(fn).not.toHaveBeenCalled()

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 13 — rank 381

File: `backend/src/feature-flags/feature-flags.controller.spec.ts:224`.
Former title: setOverride — user absent
Current title: setOverride — user absent

Current assertions:

    expect(
          controller.setOverride('param1', { enabled: true }, fixture({})),
        ).resolves.toEqual({ error: 'No tenant_id available' })
    expect(mockFlagsService.setTenantOverride).not.toHaveBeenCalled()

Wrong-value sensitivity: Yes for the asserted value: the result is compared to an exact object or scalar; a different result fails that matcher.

### Sample 14 — rank 413

File: `backend/src/financial/financial.controller.spec.ts:778`.
Former title: initiateMpesaPayment user empty
Current title: initiateMpesaPayment user empty

Current assertions:

    expectRefusedWithoutServiceCall: expect((async () => invoke())()).rejects.toThrow(refusal)
    expectRefusedWithoutServiceCall: expect(fn).not.toHaveBeenCalled()

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 15 — rank 445

File: `backend/src/guardians/guardians.controller.spec.ts:493`.
Former title: findOne — user absent
Current title: findOne — user absent — refused with ForbiddenException before any service call

Current assertions:

    expectRefusedBeforeAnyService: expect(Promise.resolve().then(call)).rejects.toThrow(error)
    expectRefusedBeforeAnyService: expect(calledServiceMocks()).toEqual([])

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 16 — rank 477

File: `backend/src/institution/institution.controller.spec.ts:1452`.
Former title: createPrePrimaryAssessment — falsy tenant/sub
Current title: createPrePrimaryAssessment — falsy tenant/sub — forwards exactly create with the request's own values

Current assertions:

    expectDelegatesExactly: expect(calledServiceMocks()).toEqual(expected)
    expectDelegatesExactly: expect(result).toBe(sentinel)

Wrong-value sensitivity: Yes: exact delegated arguments and sentinel result identity are checked; a different returned value fails toBe(sentinel). Executed scratch mutation below.

### Sample 17 — rank 508

File: `backend/src/institution/institution.controller.spec.ts:1915`.
Former title: appointPrefect — falsy tenant/sub
Current title: appointPrefect — falsy tenant/sub — forwards exactly appointPrefect with the request's own values

Current assertions:

    expectDelegatesExactly: expect(calledServiceMocks()).toEqual(expected)
    expectDelegatesExactly: expect(result).toBe(sentinel)

Wrong-value sensitivity: Yes: exact delegated arguments and sentinel result identity are checked; a different returned value fails toBe(sentinel). Executed scratch mutation below.

### Sample 18 — rank 540

File: `backend/src/institution/institution.controller.spec.ts:2368`.
Former title: getChildMilestoneProgress with user but no sub
Current title: getChildMilestoneProgress with user but no sub — forwards exactly getMilestoneProgress with the request's own values

Current assertions:

    expectDelegatesExactly: expect(calledServiceMocks()).toEqual(expected)
    expectDelegatesExactly: expect(result).toBe(sentinel)

Wrong-value sensitivity: Yes: exact delegated arguments and sentinel result identity are checked; a different returned value fails toBe(sentinel).

### Sample 19 — rank 572

File: `backend/src/institution/institution.controller.spec.ts:2727`.
Former title: getJSSScores with user but no sub
Current title: getJSSScores with user but no sub — forwards exactly getScores with the request's own values

Current assertions:

    expectDelegatesExactly: expect(calledServiceMocks()).toEqual(expected)
    expectDelegatesExactly: expect(result).toBe(sentinel)

Wrong-value sensitivity: Yes: exact delegated arguments and sentinel result identity are checked; a different returned value fails toBe(sentinel).

### Sample 20 — rank 604

File: `backend/src/institution/institution.controller.spec.ts:3073`.
Former title: getStudentClubs with user but no sub
Current title: getStudentClubs with user but no sub — forwards exactly getClubs with the request's own values

Current assertions:

    expectDelegatesExactly: expect(calledServiceMocks()).toEqual(expected)
    expectDelegatesExactly: expect(result).toBe(sentinel)

Wrong-value sensitivity: Yes: exact delegated arguments and sentinel result identity are checked; a different returned value fails toBe(sentinel).

### Sample 21 — rank 635

File: `backend/src/institution/services/pre-primary.service.spec.ts:1191`.
Former title: should use null when staff not found for toilet log
Current title: should use null when staff not found for toilet log

Current assertions:

    expect(result).toEqual({ id: 'tl-1' })
    expect(toiletCreate).toHaveBeenCalledWith({
            data: expect.objectContaining({
              tenant_id: 'tn1',
              student_id: 's1',
              success: true,
              prompted: false,
              recorded_by: null, // staff-less: nullable FK, NOT the auth id
            }),
          })

Wrong-value sensitivity: Yes for the asserted value: the result is compared to an exact object or scalar; a different result fails that matcher.

### Sample 22 — rank 667

File: `backend/src/notifications/notifications.service.spec.ts:1620`.
Former title: getUnreadCount — empty ids
Current title: getUnreadCount — empty ids

Current assertions:

    expect(service.getUnreadCount('', '')).resolves.toBe(0)
    expect(mockPrismaService.notifications.count).toHaveBeenCalledWith({
          where: {
            recipient_id: '',
            tenant_id: '',
            status: { not: 'read' },
            deleted_at: null,
          },
        })

Wrong-value sensitivity: Yes for the asserted value: the result is compared to an exact object or scalar; a different result fails that matcher. Executed scratch mutation below.

### Sample 23 — rank 699

File: `backend/src/parents/parents.controller.spec.ts:511`.
Former title: grantConsent — user absent
Current title: grantConsent — user absent

Current assertions:

    expectRefusedWithoutServiceCall: expect((async () => invoke())()).rejects.toThrow(refusal)
    expectRefusedWithoutServiceCall: expect(fn).not.toHaveBeenCalled()

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 24 — rank 731

File: `backend/src/settings/settings.controller.spec.ts:770`.
Former title: upsertAdmissionNumberSettings — user absent
Current title: upsertAdmissionNumberSettings — user absent

Current assertions:

    expectRefusedWithoutServiceCall: expect((async () => invoke())()).rejects.toThrow(refusal)
    expectRefusedWithoutServiceCall: expect(fn).not.toHaveBeenCalled()

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 25 — rank 762

File: `backend/src/settings/settings.controller.spec.ts:972`.
Former title: findAuditLogs null
Current title: findAuditLogs null

Current assertions:

    expectRefusedWithoutServiceCall: expect((async () => invoke())()).rejects.toThrow(refusal)
    expectRefusedWithoutServiceCall: expect(fn).not.toHaveBeenCalled()

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 26 — rank 794

File: `backend/src/staff/staff.controller.spec.ts:379`.
Former title: assignSubject with null tenant_id
Current title: assignSubject with null tenant_id

Current assertions:

    expectRefusal: expect(outcome).toBeInstanceOf(errorClass)
    expectRefusal: expect(outcome).toHaveProperty('message', message)
    expectRefusal: expect(grown).toBe(0)

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 27 — rank 826

File: `backend/src/teacher/teacher.controller.spec.ts:1610`.
Former title: getTeacherStats — falsy tenant/sub
Current title: getTeacherStats — falsy tenant/sub

Current assertions:

    expectRefusal: expect(outcome).toBeInstanceOf(errorClass)
    expectRefusal: expect(outcome).toHaveProperty('message', message)
    expectRefusal: expect(grown).toBe(0)

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 28 — rank 858

File: `backend/src/teacher/teacher.controller.spec.ts:2047`.
Former title: getClassStudentCount — falsy tenant/sub
Current title: getClassStudentCount — falsy tenant/sub

Current assertions:

    expectRefusal: expect(outcome).toBeInstanceOf(errorClass)
    expectRefusal: expect(outcome).toHaveProperty('message', message)
    expectRefusal: expect(grown).toBe(0)

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 29 — rank 889

File: `backend/src/teacher/teacher.controller.spec.ts:2302`.
Former title: getMyClasses null user
Current title: getMyClasses null user

Current assertions:

    expectRefusal: expect(outcome).toBeInstanceOf(errorClass)
    expectRefusal: expect(outcome).toHaveProperty('message', message)
    expectRefusal: expect(grown).toBe(0)

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 30 — rank 921

File: `backend/src/teacher/teacher.controller.spec.ts:2552`.
Former title: getParentsByIds null user
Current title: getParentsByIds null user

Current assertions:

    expectRefusal: expect(outcome).toBeInstanceOf(errorClass)
    expectRefusal: expect(outcome).toHaveProperty('message', message)
    expectRefusal: expect(grown).toBe(0)

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 31 — rank 953

File: `backend/src/transport/transport.controller.spec.ts:375`.
Former title: findAllVehicles null user
Current title: findAllVehicles null user

Current assertions:

    expectRefusedWithoutServiceCall: expect((async () => invoke())()).rejects.toThrow(refusal)
    expectRefusedWithoutServiceCall: expect(fn).not.toHaveBeenCalled()

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 32 — rank 985

File: `backend/src/tvet/tvet.controller.spec.ts:2125`.
Former title: approveAttachment — falsy tenant/sub
Current title: approveAttachment — falsy tenant/sub

Current assertions:

    expectRefusal: expect(outcome).toBeInstanceOf(errorClass)
    expectRefusal: expect(outcome).toHaveProperty('message', message)
    expectRefusal: expect(grown).toBe(0)

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 33 — rank 1016

File: `backend/src/tvet/tvet.controller.spec.ts:2523`.
Former title: getInstructorTraineeCount — user absent
Current title: getInstructorTraineeCount — user absent

Current assertions:

    expectRefusal: expect(outcome).toBeInstanceOf(errorClass)
    expectRefusal: expect(outcome).toHaveProperty('message', message)
    expectRefusal: expect(grown).toBe(0)

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 34 — rank 1048

File: `backend/src/tvet/tvet.controller.spec.ts:2902`.
Former title: deleteCompetencyUnit with no user
Current title: deleteCompetencyUnit with no user

Current assertions:

    expectRefusal: expect(outcome).toBeInstanceOf(errorClass)
    expectRefusal: expect(outcome).toHaveProperty('message', message)
    expectRefusal: expect(grown).toBe(0)

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 35 — rank 1080

File: `backend/src/tvet/tvet.controller.spec.ts:3178`.
Former title: approveLogbookEntry with user but no tenant_id or sub
Current title: approveLogbookEntry with user but no tenant_id or sub

Current assertions:

    expectRefusal: expect(outcome).toBeInstanceOf(errorClass)
    expectRefusal: expect(outcome).toHaveProperty('message', message)
    expectRefusal: expect(grown).toBe(0)

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 36 — rank 1112

File: `backend/src/tvet/tvet.controller.spec.ts:3435`.
Former title: deleteTrade with user but no tenant_id
Current title: deleteTrade with user but no tenant_id

Current assertions:

    expectRefusal: expect(outcome).toBeInstanceOf(errorClass)
    expectRefusal: expect(outcome).toHaveProperty('message', message)
    expectRefusal: expect(grown).toBe(0)

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 37 — rank 1143

File: `backend/src/university/university.controller.spec.ts:1397`.
Former title: createDepartment — falsy tenant/sub
Current title: createDepartment — falsy tenant/sub — refused with ForbiddenException before any service call

Current assertions:

    expectRefusedBeforeAnyService: expect(Promise.resolve().then(call)).rejects.toThrow(error)
    expectRefusedBeforeAnyService: expect(calledServiceMocks()).toEqual([])

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 38 — rank 1175

File: `backend/src/university/university.controller.spec.ts:1730`.
Former title: getThesisSubmissions — falsy tenant/sub
Current title: getThesisSubmissions — falsy tenant/sub — refused with ForbiddenException before any service call

Current assertions:

    expectRefusedBeforeAnyService: expect(Promise.resolve().then(call)).rejects.toThrow(error)
    expectRefusedBeforeAnyService: expect(calledServiceMocks()).toEqual([])

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 39 — rank 1207

File: `backend/src/university/university.controller.spec.ts:2002`.
Former title: getFacultiesSimple empty user
Current title: getFacultiesSimple empty user — refused with ForbiddenException before any service call

Current assertions:

    expectRefusedBeforeAnyService: expect(Promise.resolve().then(call)).rejects.toThrow(error)
    expectRefusedBeforeAnyService: expect(calledServiceMocks()).toEqual([])

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Sample 40 — rank 1239

File: `backend/src/university/university.controller.spec.ts:2233`.
Former title: getDeptStaff empty user
Current title: getDeptStaff empty user — refused with ForbiddenException before any service call

Current assertions:

    expectRefusedBeforeAnyService: expect(Promise.resolve().then(call)).rejects.toThrow(error)
    expectRefusedBeforeAnyService: expect(calledServiceMocks()).toEqual([])

Wrong-value sensitivity: Yes for this refusal contract: wrongly returning any resolved value fails the exact rejection/error assertion; downstream no-call assertions also protect against side effects.

### Five executed production-code mutations

Command (run after the memory guard; TMPDIR explicitly set to the Hermes scratch root):

    export TMPDIR=/Users/milton/.hermes/cache/scratch
    nice -n 10 node docs/evidence/gate11-sample-mutations-20261221.mjs "$TMPDIR/gate11-audit.json" "$TMPDIR/gate11-mutations.json"

The retained run used the job scratch audit.json/mutations.json paths. The probe archives only backend source/test-support/manifests, binds the already-installed Jest binary directly, and uses the same synchronized dependency symlinks. It runs each named sample before mutation, replaces one production method body, checks one expected assertion failure, restores exact original bytes, reruns that same named test, and removes the scratch export in `finally`. No tracked production source or test assertion is modified.

The other cases in each file are excluded by the explicit test-name selector; the skip counts below are honest selection counts, not newly added skips. A separate complete run of the four sample spec files together with all changed unit specs and the two formatted specs passed 17 suites / 993 tests.

| Sample | Production method / wrong return | Expected failing run | Restored run |
| --- | --- | --- | --- |
| 1 | `academic/report-cards/report-cards.controller.ts::generateReportCard`: `return { wrong: true };` | exit 1; `Tests:       1 failed, 17 skipped, 18 total` | exit 0; `Tests:       17 skipped, 1 passed, 18 total` |
| 2 | `activities/activities-session-actions.controller.ts::recordSessionAttendance`: `return { wrong: true };` | exit 1; `Tests:       1 failed, 234 skipped, 235 total` | exit 0; `Tests:       234 skipped, 1 passed, 235 total` |
| 16 | `institution/institution-pre-primary.controller.ts::createPrePrimaryAssessment`: `this.prePrimaryService.create(req.user.sub, data); return { wrong: true };` | exit 1; `Tests:       1 failed, 310 skipped, 311 total` | exit 0; `Tests:       310 skipped, 1 passed, 311 total` |
| 17 | `institution/institution-secondary-prefect.controller.ts::appointPrefect`: `this.secondaryService.appointPrefect(req.user.sub, data); return { wrong: true };` | exit 1; `Tests:       1 failed, 310 skipped, 311 total` | exit 0; `Tests:       310 skipped, 1 passed, 311 total` |
| 22 | `notifications/notification.service.ts::getUnreadCount`: `return this.records.getUnreadCount(userId, tenantId).then(() => 999);` | exit 1; `Tests:       1 failed, 72 skipped, 73 total` | exit 0; `Tests:       72 skipped, 1 passed, 73 total` |

The restored run ended with `GATE11 SCRATCH_REMOVED /Users/milton/.hermes/cache/scratch/gate11-mutations-5gSXlR`. The complete selected-source run command and last line are retained in the round-2 integration JSON report.

## F. Proposed floor only

The wrapper comment says to keep the blindness floor just under the measured count, re-derive from source changes plus passing detector self-tests, and never set it above the live count. Its p1 provenance measured 2,100 and set 2,075, a 25-block gap. Applying that same concrete gap to 175 gives **150**. That is a proposal, not an authorization, and the prose rule does not uniquely mandate a numerical gap.

No floor, threshold, ceiling, detector, baseline or existing migration is changed by this job. In particular, 150 has NOT been installed. Any approval must account for the removed/consolidated declarations and weak scope-only/value-defined assertions, not reinterpret the 2,209-count decrease as 2,209 independently strong new behavioral tests.

## LESSONS / retained limitations

| Anomaly | Instance fix | Tool cause | Class check | Proof |
| --- | --- | --- | --- | --- |
| Naive title/inline-expect classification called helper rewrites unresolved or deleted | Follow local and named spec-helper functions, recognize unique title extensions, and distinguish asymmetric factories | gate11-floor-audit-20261221.mjs assertionsOf/currentTest | --selftest has positive helper/rename and negative absent/ambiguous/factory fixtures; total classification must reconcile | GATE11 AUDIT_SELFTEST PASS: helpers, renamed/deleted/ambiguous titles and matcher-only assertions |
| A package-manager launch inside the partial scratch export auto-installed against the shared node_modules link | Quarantined that owned partial backend dependency tree; reran the required root frozen install; bind the installed Jest binary directly | gate11-sample-mutations-20261221.mjs jest launcher | --selftest requires the installed binary and rejects module-admission failures; scratch runs never invoke a package manager | root retry: Already up to date; Generated Prisma Client (v7.10.0); all five real mutant/restored pairs then completed |
| Matcher-output admission initially recognized Expected: but not Jest’s multiline - Expected diff | Retain exit-one and exactly-one-failed-test requirements; recognize both genuine assertion renderings | gate11-sample-mutations-20261221.mjs validateMutation | Positive equality/diff/refusal fixtures; negative missing-module and wrong-exit fixtures | GATE11 MUTATION_SELFTEST PASS: equality/diff/refusal formats admitted; module/exit errors refused; installed binary only |
| The host Python lacks tarfile.extractall(filter=...) | The optional inherited-red scratch probe validates paths and rejects links before extraction | scratch-only inherited.py | Assertion rejects environment-file archives and absolute/traversal/link entries | the repeat reproduced the base’s same census and release-catalogue failures and removed its scratch tree |
| Exact token equality overstates a Prettier-only change because optional trailing commas are tokens | Compare position/trivia-independent TypeScript ASTs, preserving literal values and operator nodes | scratch-only verify-final.mjs syntaxTree | Positive quote/trailing-comma example and negative changed-asserted-value example before comparing both real spec files | ROUND2_PRESERVATION PASS confirms both formatting ASTs unchanged; no assertion changes |

The proposal establishes neither whole-backend coverage nor equivalence of removed tests. Docker, real-PostgreSQL ledger replay, full CI, contract generation and any hosted systems are outside this evidence run. The OpenAPI paging census remains a separately reproduced inherited red until centralized regeneration.
