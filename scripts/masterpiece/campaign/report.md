# Audit fix campaign

Dead-code candidates are inventoried separately and are not dispatched as bugs. Each source file belongs to exactly one wave, so all waves may run concurrently.

## Summary

| Metric | Count |
|---|---:|
| Sweep files discovered | 204 |
| Sweep files parsed | 204 |
| Sweep files skipped | 0 |
| Raw findings read | 1512 |
| Invalid findings skipped | 0 |
| Near-duplicates collapsed | 0 |
| Dispatchable findings | 1293 |
| Dead-code candidates | 219 |
| Dispatch waves | 80 |

<!-- TRIAGE_SUMMARY {"dead_code": 219, "dispatchable_findings": 1293, "duplicates_merged": 0, "findings_in": 1512, "input_files": 204, "invalid_findings_skipped": 0, "parsed_files": 204, "skipped_files": 0, "waves": 80} -->

## Dispatchable findings by class × surface × severity

<!-- BEGIN CLASS_SURFACE_SEVERITY -->
| Class | Surface | Critical | High | Medium | Low | Total |
|---|---|---:|---:|---:|---:|---:|
| silent-failure | portal | 0 | 1 | 73 | 2 | 76 |
| silent-failure | flutter | 0 | 1 | 6 | 0 | 7 |
| silent-failure | backend | 0 | 13 | 77 | 8 | 98 |
| silent-failure | edge | 0 | 0 | 10 | 1 | 11 |
| silent-failure | packages | 0 | 0 | 0 | 0 | 0 |
| authz | portal | 0 | 22 | 66 | 5 | 93 |
| authz | flutter | 0 | 4 | 3 | 0 | 7 |
| authz | backend | 0 | 42 | 55 | 7 | 104 |
| authz | edge | 0 | 15 | 27 | 4 | 46 |
| authz | packages | 0 | 0 | 0 | 0 | 0 |
| inert-control | portal | 0 | 1 | 5 | 6 | 12 |
| inert-control | flutter | 0 | 0 | 1 | 0 | 1 |
| inert-control | backend | 0 | 2 | 12 | 3 | 17 |
| inert-control | edge | 0 | 0 | 1 | 0 | 1 |
| inert-control | packages | 0 | 0 | 0 | 0 | 0 |
| validation | portal | 0 | 0 | 8 | 1 | 9 |
| validation | flutter | 0 | 1 | 0 | 0 | 1 |
| validation | backend | 0 | 4 | 15 | 0 | 19 |
| validation | edge | 0 | 0 | 7 | 0 | 7 |
| validation | packages | 0 | 0 | 0 | 0 | 0 |
| race | portal | 0 | 0 | 6 | 0 | 6 |
| race | flutter | 0 | 0 | 0 | 0 | 0 |
| race | backend | 0 | 20 | 59 | 7 | 86 |
| race | edge | 0 | 0 | 8 | 1 | 9 |
| race | packages | 0 | 0 | 0 | 0 | 0 |
| truncation | portal | 0 | 1 | 48 | 1 | 50 |
| truncation | flutter | 0 | 0 | 3 | 0 | 3 |
| truncation | backend | 0 | 3 | 68 | 6 | 77 |
| truncation | edge | 0 | 2 | 0 | 1 | 3 |
| truncation | packages | 0 | 0 | 0 | 0 | 0 |
| offline | portal | 0 | 2 | 3 | 0 | 5 |
| offline | flutter | 0 | 0 | 5 | 1 | 6 |
| offline | backend | 0 | 0 | 3 | 0 | 3 |
| offline | edge | 0 | 0 | 1 | 0 | 1 |
| offline | packages | 0 | 0 | 0 | 0 | 0 |
| money | portal | 0 | 7 | 38 | 1 | 46 |
| money | flutter | 0 | 0 | 1 | 0 | 1 |
| money | backend | 0 | 10 | 26 | 0 | 36 |
| money | edge | 0 | 6 | 7 | 2 | 15 |
| money | packages | 0 | 0 | 2 | 0 | 2 |
| i18n-a11y | portal | 0 | 0 | 5 | 1 | 6 |
| i18n-a11y | flutter | 0 | 0 | 0 | 0 | 0 |
| i18n-a11y | backend | 0 | 0 | 1 | 0 | 1 |
| i18n-a11y | edge | 0 | 0 | 0 | 0 | 0 |
| i18n-a11y | packages | 0 | 0 | 0 | 0 | 0 |
| other | portal | 0 | 18 | 169 | 12 | 199 |
| other | flutter | 0 | 4 | 8 | 1 | 13 |
| other | backend | 0 | 39 | 115 | 22 | 176 |
| other | edge | 0 | 8 | 29 | 2 | 39 |
| other | packages | 0 | 0 | 1 | 0 | 1 |
<!-- END CLASS_SURFACE_SEVERITY -->

## Dead-code candidates by surface and severity

| Surface | Critical | High | Medium | Low | Total |
|---|---:|---:|---:|---:|---:|
| portal | 0 | 0 | 0 | 213 | 213 |
| flutter | 0 | 0 | 0 | 1 | 1 |
| backend | 0 | 0 | 0 | 5 | 5 |
| edge | 0 | 0 | 0 | 0 | 0 |
| packages | 0 | 0 | 0 | 0 | 0 |

## Wave plan

Waves are ordered by severity mass (`critical=4`, `high=3`, `medium=2`, `low=1`). A mixed-class file stays with the file's dominant strategy rather than being split across agents.

| Wave | Surface | Primary class | Findings | Files | C/H/M/L | Mass |
|---|---|---|---:|---:|---:|---:|
| W001 | backend | other | 25 | 12 | 0/16/7/2 | 64 |
| W002 | portal | authz | 25 | 23 | 0/14/11/0 | 64 |
| W003 | backend | authz | 25 | 20 | 0/16/4/5 | 61 |
| W004 | backend | authz | 25 | 25 | 0/11/14/0 | 61 |
| W005 | backend | other | 25 | 23 | 0/12/10/3 | 59 |
| W006 | backend | race | 25 | 12 | 0/11/12/2 | 59 |
| W007 | backend | money | 25 | 18 | 0/9/16/0 | 59 |
| W008 | backend | authz | 25 | 10 | 0/9/15/1 | 58 |
| W009 | portal | other | 25 | 22 | 0/9/15/1 | 58 |
| W010 | portal | authz | 25 | 10 | 0/7/18/0 | 57 |
| W011 | backend | other | 25 | 6 | 0/9/13/3 | 56 |
| W012 | backend | silent-failure | 25 | 8 | 0/7/17/1 | 56 |
| W013 | edge | authz | 25 | 5 | 0/7/17/1 | 56 |
| W014 | portal | money | 25 | 17 | 0/7/17/1 | 56 |
| W015 | backend | other | 25 | 8 | 0/6/19/0 | 56 |
| W016 | backend | silent-failure | 25 | 21 | 0/7/16/2 | 55 |
| W017 | edge | authz | 25 | 10 | 0/7/16/2 | 55 |
| W018 | backend | race | 25 | 25 | 0/4/21/0 | 54 |
| W019 | portal | truncation | 25 | 20 | 0/3/22/0 | 53 |
| W020 | edge | other | 25 | 7 | 0/6/15/4 | 52 |
| W021 | backend | other | 25 | 13 | 0/3/21/1 | 52 |
| W022 | backend | other | 25 | 13 | 0/2/22/1 | 51 |
| W023 | portal | other | 25 | 8 | 0/2/22/1 | 51 |
| W024 | backend | other | 25 | 13 | 0/1/24/0 | 51 |
| W025 | portal | other | 25 | 13 | 0/1/24/0 | 51 |
| W026 | portal | other | 25 | 13 | 0/1/24/0 | 51 |
| W027 | portal | other | 25 | 13 | 0/1/24/0 | 51 |
| W028 | portal | other | 25 | 13 | 0/1/24/0 | 51 |
| W029 | portal | silent-failure | 25 | 21 | 0/1/24/0 | 51 |
| W030 | portal | other | 25 | 10 | 0/2/21/2 | 50 |
| W031 | backend | other | 25 | 13 | 0/1/23/1 | 50 |
| W032 | backend | other | 25 | 25 | 0/0/25/0 | 50 |
| W033 | backend | silent-failure | 25 | 25 | 0/0/25/0 | 50 |
| W034 | portal | authz | 25 | 25 | 0/0/25/0 | 50 |
| W035 | portal | other | 25 | 25 | 0/0/25/0 | 50 |
| W036 | portal | other | 25 | 25 | 0/0/25/0 | 50 |
| W037 | portal | other | 25 | 25 | 0/0/25/0 | 50 |
| W038 | portal | silent-failure | 25 | 25 | 0/0/25/0 | 50 |
| W039 | backend | truncation | 25 | 25 | 0/0/24/1 | 49 |
| W040 | backend | truncation | 25 | 12 | 0/3/17/5 | 48 |
| W041 | backend | other | 25 | 9 | 0/1/20/4 | 47 |
| W042 | edge | other | 21 | 15 | 0/5/15/1 | 46 |
| W043 | backend | other | 25 | 25 | 0/0/21/4 | 46 |
| W044 | backend | validation | 16 | 14 | 0/3/13/0 | 35 |
| W045 | flutter | other | 14 | 11 | 0/4/8/2 | 30 |
| W046 | edge | money | 13 | 8 | 0/5/6/2 | 29 |
| W047 | portal | money | 14 | 14 | 0/0/14/0 | 28 |
| W048 | backend | authz | 15 | 15 | 0/0/12/3 | 27 |
| W049 | backend | inert-control | 10 | 8 | 0/2/7/1 | 21 |
| W050 | portal | other | 15 | 15 | 0/0/6/9 | 21 |
| W051 | portal | inert-control | 11 | 11 | 0/1/5/5 | 18 |
| W052 | flutter | silent-failure | 8 | 7 | 0/1/7/0 | 17 |
| W053 | flutter | authz | 6 | 5 | 0/4/2/0 | 16 |
| W054 | edge | validation | 7 | 3 | 0/0/6/1 | 13 |
| W055 | portal | authz | 9 | 9 | 0/0/4/5 | 13 |
| W056 | portal | i18n-a11y | 7 | 5 | 0/0/5/2 | 12 |
| W057 | backend | silent-failure | 8 | 8 | 0/0/3/5 | 11 |
| W058 | portal | offline | 4 | 4 | 0/2/2/0 | 10 |
| W059 | backend | money | 5 | 5 | 0/0/5/0 | 10 |
| W060 | flutter | offline | 5 | 5 | 0/0/5/0 | 10 |
| W061 | portal | silent-failure | 5 | 5 | 0/0/4/1 | 9 |
| W062 | edge | authz | 4 | 4 | 0/0/4/0 | 8 |
| W063 | edge | race | 4 | 2 | 0/0/4/0 | 8 |
| W064 | edge | silent-failure | 4 | 3 | 0/0/4/0 | 8 |
| W065 | portal | race | 4 | 4 | 0/0/4/0 | 8 |
| W066 | portal | truncation | 4 | 4 | 0/0/3/1 | 7 |
| W067 | portal | validation | 4 | 4 | 0/0/3/1 | 7 |
| W068 | backend | race | 5 | 5 | 0/0/2/3 | 7 |
| W069 | flutter | truncation | 3 | 3 | 0/0/3/0 | 6 |
| W070 | edge | truncation | 2 | 1 | 0/1/1/0 | 5 |
| W071 | backend | other | 5 | 5 | 0/0/0/5 | 5 |
| W072 | backend | offline | 2 | 2 | 0/0/2/0 | 4 |
| W073 | packages | money | 2 | 2 | 0/0/2/0 | 4 |
| W074 | flutter | validation | 1 | 1 | 0/1/0/0 | 3 |
| W075 | backend | i18n-a11y | 1 | 1 | 0/0/1/0 | 2 |
| W076 | edge | inert-control | 1 | 1 | 0/0/1/0 | 2 |
| W077 | edge | offline | 1 | 1 | 0/0/1/0 | 2 |
| W078 | flutter | inert-control | 1 | 1 | 0/0/1/0 | 2 |
| W079 | flutter | money | 1 | 1 | 0/0/1/0 | 2 |
| W080 | packages | other | 1 | 1 | 0/0/1/0 | 2 |

## Top 20 fix hubs

Counts include dispatchable, de-duplicated bug findings only.

| Rank | File | Findings |
|---:|---|---:|
| 1 | `backend/src/grades/rubrics-scoring.service.ts` | 6 |
| 2 | `supabase/functions/bulk-import-execute/index.ts` | 6 |
| 3 | `supabase/functions/download-submissions/index.ts` | 6 |
| 4 | `supabase/functions/send-payment-reminder/index.ts` | 6 |
| 5 | `backend/src/immunizations/immunizations.service.ts` | 5 |
| 6 | `supabase/functions/bulk-import-validate/index.ts` | 5 |
| 7 | `supabase/functions/generate-subscription-invoice-pdf/index.ts` | 5 |
| 8 | `supabase/functions/store-integration-credentials/index.ts` | 5 |
| 9 | `supabase/functions/whatsapp-webhook/index.ts` | 5 |
| 10 | `apps/portal/src/pages/library/LibraryDashboard.tsx` | 4 |
| 11 | `apps/portal/src/pages/security/MFASettingsPage.tsx` | 4 |
| 12 | `apps/portal/src/pages/teacher/hooks/useTeacherMessagesLogic.ts` | 4 |
| 13 | `apps/portal/src/pages/university/dean/Dashboard.tsx` | 4 |
| 14 | `backend/src/admin/admin-cost-metrics.service.ts` | 4 |
| 15 | `backend/src/alumni/alumni-events.service.ts` | 4 |
| 16 | `backend/src/assessments/assessments-read.controller.ts` | 4 |
| 17 | `backend/src/boarding/boarding-allocations.service.ts` | 4 |
| 18 | `backend/src/consents/consents.service.ts` | 4 |
| 19 | `backend/src/content/documents-manager.service.ts` | 4 |
| 20 | `backend/src/counseling/counseling-sessions.service.ts` | 4 |

## Skipped inputs

None.
