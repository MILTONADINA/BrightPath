# feature-62 staffing records: trace of the three tables (audit J096, J107, J087)

Base commit 6224309197. Generated with `git grep -n -E <pattern> 6224309197` (the whole tracked tree).
Writer search over the same tree: no `.create/.createMany/.update/.updateMany/.upsert/.delete/.deleteMany` on any of the three delegates, no
`INSERT INTO` / `UPDATE` / `DELETE FROM` naming them in SQL, no nested relation `create`/`connect`, no edge function and no seed.
`staff/staff-assignments.service.ts` writes `subject_assignments` (another table); `staff/staff-by-user.service.ts:53` records that
`staff_subject_assignments` is never written. Backup restore lists the tables to guard cascades; it restores rows, it does not produce them.
**Conclusion for all three: no production writer exists; none is NO-WORK.**

Scope: all three are school data (tenant plus school leaf). Departments carry `organization_id`; subject assignments are of a school's staff;
milestones carry `organization_id` (docs/architecture/RBAC.md: school records are tenant and school scoped).

## J096 staff_departments: 183 lines in 58 files

- apps/portal/src/integrations/supabase/types.ts: 32854, 32867, 32873, 32879
- apps/portal/src/types/common-operations.ts: 124, 158
- apps/portal/src/types/database.ts: 104, 105, 106, 107
- apps/portal/src/types/database.types.ts: 18949, 18985, 18992, 18999
- backend/prisma/applied-ddl.sql: 695, 696, 5035, 5322, 5323, 5324, 7565, 7567, 7569, 7570, 7573, 7574, 7577, 7578, 7581, 7582, 8331
- backend/prisma/migrations/0_baseline/migration.sql: 5699, 5710, 10236, 13440, 13443, 13446
- backend/prisma/schema.prisma: 2926, 6333, 6357, 6373, 7186
- backend/src/academic/live-cascade-children.helper.ts: 553
- backend/src/assessments/assessment-read.helper.spec.ts: 65, 359
- backend/src/backup/backup-restore-guard.helper.spec.ts: 262
- backend/src/backup/backup-restore-guard.helper.ts: 123, 130
- backend/src/backup/backup-restore.service.spec.ts: 130
- backend/src/common/graph-department-policy-acceptance.spec.ts: 147
- backend/src/common/graph-department-policy-policy-helper.spec.ts: 171
- backend/src/common/graph-department-policy-policy-helper.ts: 16
- backend/src/common/guards/department-family-operation.guard.spec.ts: 159
- backend/src/departments/FR-001.family-outcome-requires-admission.spec.ts: 42, 54, 191
- backend/src/departments/FR-002.capability-and-leaf-scope.spec.ts: 524, 526
- backend/src/departments/FR-004.department-facts-not-authority.spec.ts: 27, 42, 102, 119, 155, 172, 224, 253, 262, 271
- backend/src/departments/FR-004.family-surface-sweep.spec.ts: 21, 42, 127, 166, 194, 275
- backend/src/departments/US-13.1.titles-grant-nothing.spec.ts: 35
- backend/src/departments/department-delete-guard.ts: 7, 16, 20, 46
- backend/src/departments/department-family-boundary.helper.spec.ts: 40, 53, 78
- backend/src/departments/department-family-boundary.helper.ts: 7, 17, 31, 32, 33, 34, 35, 36, 52
- backend/src/departments/departments-stats.helper.ts: 34
- backend/src/departments/departments.controller.spec.ts: 757
- backend/src/departments/departments.service.spec.ts: 51, 423, 498, 506, 530, 564, 580, 596, 609, 664, 676, 687, 871
- backend/src/departments/departments.service.ts: 106
- backend/src/grades/grades-assessment-publish-authz.helper.spec.ts: 52, 80
- backend/src/grades/grades-bulk-ownership.helper.spec.ts: 44
- backend/src/grades/grades-ownership.service.spec.ts: 25, 68
- backend/src/grades/grades.service.spec.ts: 303
- backend/src/grades/hod-department-guard-subject-admit.spec.ts: 28
- backend/src/grades/hod-department-guard.spec.ts: 59
- backend/src/grades/rubrics-scoring.service.spec.ts: 63, 212
- backend/src/grades/rubrics-scoring.w011.spec.ts: 45, 118
- backend/src/hod/hod-announcement-write.helper.ts: 50
- backend/src/hod/hod-delegate-membership.helper.ts: 40
- backend/src/sync/sync-delete-authz.service.spec.ts: 31, 64, 281
- docs/audit/MEGA_SWEEP_BACKLOG.md: 263, 615, 616
- docs/audit/_round11_findings.json: 100, 105, 106, 109, 110, 111
- docs/evidence/preflight-g3-4-rls-nonbypass-20261202-outside-census.txt: 983
- docs/evidence/rows-rows-a-scale-20261127.md: 72, 75
- docs/evidence/scale-row-proofs-20261127.md: 200, 204, 253
- features/feature-13-department-policy.md: 39, 53, 99
- scripts/masterpiece/campaign/triage.json: 13182, 13184
- scripts/masterpiece/campaign/waves.json: 10652, 10654
- supabase/functions/bulk-import-execute/import-row-fields.ts: 26
- supabase/functions/bulk-import-execute/import-row-fields_test.ts: 3, 35, 45, 48, 59
- supabase/functions/bulk-import-execute/index.ts: 42, 908
- supabase/migrations/20260117000000_baseline.sql: 5361, 5372, 9856, 13044, 13047, 13050
- supabase/migrations/20260117000007_add_fk_indexes.sql: 260, 261
- supabase/migrations/20260403000001_add_missing_updated_at.sql: 79, 366, 367, 368
- supabase/migrations/20260404000002_close_rls_gaps.sql: 2156, 2158, 2160, 2161, 2164, 2165, 2168, 2169, 2172, 2173
- supabase/migrations/20260404000003_add_missing_tenant_id_indexes.sql: 30
- supabase/migrations/20260817011500_close_department_postgrest_bypass.sql: 16, 39, 40, 41
- supabase/migrations/20260817021000_w008_hod_authority_and_scoping.sql: 24
- supabase/migrations/tests/w003_department_postgrest_boundary.test.mjs: 59

## J107 staff_subject_assignments: 112 lines in 37 files

- apps/portal/src/integrations/supabase/types.ts: 33116, 33129, 33135, 33141, 33147, 33153
- apps/portal/src/lib/staffAssignments.ts: 93
- apps/portal/src/types/database.types.ts: 19231, 19264, 19271, 19278, 19285, 19292
- backend/prisma/applied-ddl.sql: 697, 698, 699, 700, 7628, 7630, 7632, 7633, 7636, 7637, 7640, 7641, 7644, 7645
- backend/prisma/migrations/0_baseline/migration.sql: 5778, 5788, 10275, 13473, 13476, 13479, 13482, 13485
- backend/prisma/schema.prisma: 282, 1541, 6343, 6932, 7233, 8910, 8927, 8928, 8929, 8930
- backend/src/academic/live-cascade-children.helper.ts: 246
- backend/src/academic/subject-delete-guard.helper.spec.ts: 41
- backend/src/academic/subject-delete-guard.helper.ts: 67
- backend/src/academic/subjects-admin.controller.spec.ts: 34
- backend/src/assessments/assessment-read.helper.spec.ts: 64, 353
- backend/src/backup/backup-restore-guard.helper.ts: 113
- backend/src/grades/grades-assessment-publish-authz.helper.spec.ts: 47
- backend/src/grades/grades-bulk-ownership.helper.spec.ts: 41
- backend/src/grades/grades-ownership.service.spec.ts: 24, 65
- backend/src/grades/grades.service.spec.ts: 300
- backend/src/grades/hod-department-guard-subject-admit.spec.ts: 27, 53
- backend/src/grades/hod-department-guard.spec.ts: 56
- backend/src/grades/rubrics-scoring.service.spec.ts: 62, 209
- backend/src/grades/rubrics-scoring.w011.spec.ts: 44, 112
- backend/src/hod/hod-announcement-write.helper.ts: 53
- backend/src/hod/hod-department-staff.service.spec.ts: 17, 31, 67, 128, 129, 133, 147
- backend/src/hod/hod-department-staff.service.ts: 88
- backend/src/messages/conversation-recipient-directory.helper.ts: 180, 280, 386
- backend/src/messages/conversations-parent-teacher.service.spec.ts: 184
- backend/src/record-boundaries/messages/message-class-audience.helper.ts: 88
- backend/src/staff/staff-by-user.service.ts: 53
- backend/src/sync/sync-delete-authz.service.spec.ts: 30, 61
- docs/audit/MEGA_SWEEP_BACKLOG.md: 615, 616
- docs/audit/_round5_findings.json: 120
- docs/evidence/preflight-g3-4-rls-nonbypass-20261202-outside-census.txt: 991
- scripts/masterpiece/campaign/triage.json: 9548, 19268
- scripts/masterpiece/campaign/waves.json: 8772, 19670
- supabase/migrations/20260117000000_baseline.sql: 5440, 5450, 9895, 13077, 13080, 13083, 13086, 13089
- supabase/migrations/20260117000007_add_fk_indexes.sql: 262, 263, 264, 265
- supabase/migrations/20260404000002_close_rls_gaps.sql: 2219, 2221, 2223, 2224, 2227, 2228, 2231, 2232, 2235, 2236
- supabase/migrations/20260817021000_w008_hod_authority_and_scoping.sql: 23

## J087 developmental_milestones: 227 lines in 43 files

- apps/portal/src/hooks/usePreprimary.ts: 12, 37, 44
- apps/portal/src/integrations/supabase/types.ts: 8958, 12916, 12929, 12935
- apps/portal/src/lib/api/institution/pre-primary.ts: 6, 28, 130, 132, 133
- apps/portal/src/lib/api/preprimary.ts: 196, 216, 218, 220
- apps/portal/src/pages/preprimary/DevelopmentMilestones.tsx: 14, 54
- apps/portal/src/tests/hooks/usePreprimary.tenant-day.test.ts: 13
- apps/portal/src/tests/lib/api/institution-extended.test.ts: 21, 42, 45, 52
- apps/portal/src/tests/lib/api/institution.test.ts: 23, 78, 82, 87, 89, 571
- apps/portal/src/tests/lib/api/preprimary.test.ts: 27, 203, 205, 212
- apps/portal/src/tests/pages/preprimary/DevelopmentMilestones.test.tsx: 28
- apps/portal/src/types/database.types.ts: 3903, 6314, 6362, 6369
- backend/lint_output.json: 1
- backend/openapi.json: 131592
- backend/openapi.released.json: 49731
- backend/prisma/applied-ddl.sql: 520, 6258, 6260, 6262, 6263, 6266, 6267, 6270, 6271, 6274, 6275
- backend/prisma/migrations/0_baseline/migration.sql: 2119, 2134, 8631, 8634, 11583, 11913, 11916
- backend/prisma/schema.prisma: 1436, 2939, 2957, 2958, 4853, 7113
- backend/src/common/controller-dto-swagger-coverage.exceptions.json: 159, 160
- backend/src/common/security-content/route-inventory.baseline.json: 88
- backend/src/institution/institution-pre-primary.controller.ts: 105
- backend/src/institution/institution.controller.spec.ts: 224, 226, 926, 927, 1178, 1179, 1180, 1187, 1188, 1490, 1493, 2334, 2337, 2343, 2346
- backend/src/institution/institution.service.spec.ts: 31, 178, 180
- backend/src/institution/portal-route-role-alignment.spec.ts: 26
- backend/src/institution/services/portal-compat.service.spec.ts: 13, 38, 274, 283
- backend/src/institution/services/portal-compat.service.ts: 128
- backend/src/institution/services/pre-primary-milestones.service.spec.ts: 27, 83, 90, 107, 140, 169, 199
- backend/src/institution/services/pre-primary-milestones.service.ts: 24, 46, 82, 84
- backend/src/institution/services/pre-primary.service.spec.ts: 31, 458, 471, 476, 1076, 1080, 1126, 1137, 1307, 1363, 1417
- backend/src/institution/services/secondary-scope.sec-f8-sib.spec.ts: 284
- docs/evidence/gate11-deleted-tests-20261221-p3.json: 359, 9051
- docs/evidence/gate11-deleted-tests-20261221-p3b.json: 16808, 17248, 17249, 17437, 17438, 17444, 17445, 17654, 17655, 18053, 18054, 18060, 18061, 18987, 19427, 19428, 19616, 19617, 19623, 19624, 19833, 19834, 20232, 20233, 20239, 20240, 21166, 21606, 21607, 21795, 21796, 21802, 21803, 22012, 22013, 22411, 22412, 22418, 22419
- docs/evidence/gate11-deleted-tests-20261221.json: 131079, 131519, 131520, 131708, 131709, 131715, 131716, 131925, 131926, 132324, 132325, 132331, 132332, 133258, 133698, 133699, 133887, 133888, 133894, 133895, 134104, 134105, 134503, 134504, 134510, 134511, 135437, 135877, 135878, 136066, 136067, 136073, 136074, 136283, 136284, 136682, 136683, 136689, 136690
- docs/evidence/preflight-g3-4-rls-nonbypass-20261202-outside-census.txt: 361
- packages/dart-sdk/README.md: 496
- packages/dart-sdk/doc/InstitutionApi.md: 30, 787, 788, 800, 802
- packages/dart-sdk/lib/src/api/institution_api.dart: 1553
- packages/dart-sdk/test/institution_api_test.dart: 138, 139
- packages/shared/src/api/generated/operations.ts: 7358
- scripts/.openapi-response-schema-baseline.json: 457
- scripts/domain-persistence-contract-baseline.json: 393
- supabase/migrations/20260117000000_baseline.sql: 1781, 1796, 8251, 8254, 11187, 11517, 11520
- supabase/migrations/20260117000007_add_fk_indexes.sql: 85
- supabase/migrations/20260404000002_close_rls_gaps.sql: 849, 851, 853, 854, 857, 858, 861, 862, 865, 866
