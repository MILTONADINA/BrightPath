# b1231 finish: every API call of the school admin, curriculum, academic data and principal screens has a row and a door

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev` as it is when you start. Deliver ONE new branch `feature/cloud-b1231-screens-school-admin`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-screens-school-admin-report.json` (verdict DONE or PARTIAL, head, per screen done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

## The demand
Every call a screen below makes has a truthful release-catalogue row (its own pending id, on NO release list, never a borrowed registered id) and a stored-grant door with a real-chain test that admits and refuses, OR the call is removed from the screen. Reads too. Your catalogue rows go in your OWN new fragment file under backend/src/release-catalogue/fragments/.
Work only on screens of UNFINISHED roadmap items (roadmap/ says which are under 100). Shared-layout calls (one import reached by many screens) are not yours: name them in the report.
NOT yours (Mac builders): academic versions, grades and attendance screens, including /principal/grade-release and the grade and attendance calls of /principal/dashboard. Name them in the report.

## Gaps of the unfinished items here
- P1-13: Journeys still run on seeded role-label rows (synthetic-seed.sql). They must be re-recorded on accounts made through the product, which needs the typed-id screens fixed first, then Docker.
- P7-48: All-role web and native journeys are not recorded on a current head; screens and provisioning gaps (P1, P4) block several, then Docker and a simulator or device run.
- J049: [checked on dev e2c85bb443] Release catalogue row and role-held read for the list GET /api/v1/academic/level-structures (baseline:131; locale-policy-capability.guard.ts:33 holds only inForce), so the rows and Supersede never show (locale-policy.ts:113).
- J050: [checked on dev 111eac2725] Disposition of applicability cells AC-005 and AC-006 for BP-ACADEMIC-SUBJECT-001 (under the owner's rules agents do not edit the register or receipts), and a role-held subject list read. BUILD: Owner-signed (or otherwise authorised) disposition of the two cells in locale-policy-operations.catalogue.ts and the feature-24 table. Make LOCALE_SUBJECT_READ role-held for the list in locale-policy-capability.guard.ts, catalogue GET /academic/subject-versions, and test with the admission guard real.
- J115: Subject core designation and its screen are off dev; real-route test owed, report verdict PARTIAL.

## The calls (screen, component, binding, call sites), measured on 3afe834ce8; check each on your base
```
/academic/data	AcademicDataManager	GET /api/v1/academic/courses	lib/api/classes.ts:208
/academic/data	AcademicDataManager	GET /api/v1/academic/program-pages	lib/api/academic-program-pages.ts:15
/academic/data	AcademicDataManager	GET /api/v1/academic/terms	hooks/useAcademicData/terms.ts:24
/academic/data	AcademicDataManager	GET /api/v1/academic/years	lib/api/academic-list-pages.ts:68
/admin/academic-years	AcademicYearManagement	GET /api/v1/academic/terms	hooks/useAcademicData/terms.ts:24
/admin/academic-years	AcademicYearManagement	GET /api/v1/academic/years	lib/api/academic-list-pages.ts:68
/admin/academic-years	AcademicYearManagement	POST /api/v1/security/events	lib/audit/auditLogger.ts:60
/admin/role-grants	RoleGrantsPage	GET /api/v1/access/role-grants	pages/admin/role-grants/grants-api.ts:98
/admin/role-grants	RoleGrantsPage	GET /api/v1/access/role-grants/candidates	pages/admin/role-grants/grants-api.ts:102
/admin/role-grants	RoleGrantsPage	POST /api/v1/security/sessions/:userId/revoke-all	pages/admin/role-grants/session-revoke-api.ts:23
/admin/subjects	SubjectCatalog	DELETE /api/v1/academic/subjects/:id	lib/api/subjects.ts:133
/admin/subjects	SubjectCatalog	GET /api/v1/academic/subjects	lib/api/subject-pages.ts:27
/admin/subjects	SubjectCatalog	PATCH /api/v1/academic/subjects/:id	lib/api/subjects.ts:125, lib/api/subjects.ts:181, lib/api/subjects.ts:191
/admin/subjects	SubjectCatalog	POST /api/v1/academic/subjects	lib/api/subjects.ts:102, lib/api/subjects.ts:167
/admin/subjects	SubjectCatalog	POST /api/v1/auth/permissions/check	lib/authorization/checkPermissions.ts:24
/admin/subjects	SubjectCatalog	POST /api/v1/security/events	lib/audit/auditLogger.ts:60
/admin/users-roles	UsersRoles	GET /api/v1/user-roles/:id	components/admin/useEditUserRoleTicks.ts:25
/admin/users-roles	UsersRoles	GET /api/v1/user-roles/all	components/admin/useEditUserRoleTicks.ts:25
/admin/users-roles	UsersRoles	GET /api/v1/users/profiles-with-roles/page	lib/api/admin/dashboard.ts:129
/admin/users-roles	UsersRoles	PUT /api/v1/user-roles/:id/account	components/admin/EditUserRoleDialog.tsx:73
/curriculum/subjects	SubjectCatalogManager	DELETE /api/v1/academic/subjects/:id	lib/api/subjects.ts:133
/curriculum/subjects	SubjectCatalogManager	GET /api/v1/academic/subjects	lib/api/subject-pages.ts:27
/curriculum/subjects	SubjectCatalogManager	PATCH /api/v1/academic/subjects/:id	lib/api/subjects.ts:125, lib/api/subjects.ts:181, lib/api/subjects.ts:191
/curriculum/subjects	SubjectCatalogManager	POST /api/v1/academic/subjects	lib/api/subjects.ts:102, lib/api/subjects.ts:167
/curriculum/subjects	SubjectCatalogManager	POST /api/v1/auth/permissions/check	lib/authorization/checkPermissions.ts:24
/curriculum/subjects	SubjectCatalogManager	POST /api/v1/security/events	lib/audit/auditLogger.ts:60
/principal/access/exits/:exitId	ExitChecklist	GET /api/v1/access/exits/:id	pages/principal/accessCapabilities.ts:237
/principal/access/exits/:exitId	ExitChecklist	POST /api/v1/access/exits	pages/principal/accessCapabilities.ts:248
/principal/access/exits/:exitId	ExitChecklist	POST /api/v1/access/permissions/check	pages/principal/accessCapabilities.ts:55
/principal/access/grants	AccessGrants	GET /api/v1/access/grants	pages/principal/accessCapabilities.ts:196
/principal/access/grants	AccessGrants	GET /api/v1/access/grants/delegable	pages/principal/accessCapabilities.ts:201
/principal/access/grants	AccessGrants	POST /api/v1/access/grants	pages/principal/accessCapabilities.ts:216
/principal/access/grants	AccessGrants	POST /api/v1/access/grants/:id/narrowings	pages/principal/accessCapabilities.ts:228
/principal/access/grants	AccessGrants	POST /api/v1/access/grants/:id/revocations	pages/principal/accessCapabilities.ts:232
/principal/access/grants	AccessGrants	POST /api/v1/access/permissions/check	pages/principal/accessCapabilities.ts:55
/principal/dashboard	PrincipalDashboard	DELETE /api/v1/finance/fee-reminders/rules/:id	lib/api/financial/fee-reminders.ts:148
/principal/dashboard	PrincipalDashboard	DELETE /api/v1/finance/fee-structures/:id	lib/api/financial/invoices.ts:121
/principal/dashboard	PrincipalDashboard	DELETE /api/v1/finance/message-templates/:id	lib/api/financial/fee-reminders.ts:202
/principal/dashboard	PrincipalDashboard	DELETE /api/v1/finance/organizations/:orgId/institutions/:tenantId	lib/api/financial/subscription-management.ts:129
/principal/dashboard	PrincipalDashboard	DELETE /api/v1/finance/subscription-plans/:planId	lib/api/financial/subscription-management.ts:106
/principal/dashboard	PrincipalDashboard	DELETE /api/v1/organization/billing/payment-methods/:id	lib/api/tenant/billing.ts:103
/principal/dashboard	PrincipalDashboard	GET /api/v1/academic/terms	lib/api/financial/invoices.ts:259, lib/api/principal-portal/dashboard.ts:164
/principal/dashboard	PrincipalDashboard	GET /api/v1/academic/years	lib/api/academic-list-pages.ts:68
/principal/dashboard	PrincipalDashboard	GET /api/v1/analytics/dashboard/stats	hooks/useSchoolStats.ts:21
/principal/dashboard	PrincipalDashboard	GET /api/v1/attendance/stats/school	hooks/useAttendanceStats.ts:58
/principal/dashboard	PrincipalDashboard	GET /api/v1/auth/context	lib/api/tenant/plans.ts:177
/principal/dashboard	PrincipalDashboard	GET /api/v1/calendar/events/upcoming	lib/api/principal-portal/dashboard.ts:115
/principal/dashboard	PrincipalDashboard	GET /api/v1/communication/announcements	lib/api/principal-portal/approvals.ts:62
/principal/dashboard	PrincipalDashboard	GET /api/v1/entitlements	lib/api/tenant/plans.ts:67
/principal/dashboard	PrincipalDashboard	GET /api/v1/entitlements/plans	lib/api/tenant/plans.ts:72
/principal/dashboard	PrincipalDashboard	GET /api/v1/entitlements/subscription	lib/api/tenant/plans.ts:57
/principal/dashboard	PrincipalDashboard	GET /api/v1/feature-flags	lib/api/tenant/plans.ts:119, lib/api/tenant/plans.ts:145
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/analytics/avg-invoice	lib/api/financial/subscriptions.ts:112
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/analytics/collection-rate	lib/api/financial/subscriptions.ts:120
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/analytics/monthly-revenue	lib/api/financial/subscriptions.ts:98
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/analytics/mrr	lib/api/financial/subscriptions.ts:106
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/analytics/payment-methods	lib/api/financial/subscriptions.ts:169
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/analytics/payments	lib/api/financial/payment-analytics.ts:71
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/bank-accounts	lib/api/financial/gateway-settings.ts:137
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/bank-accounts/:id	lib/api/financial/gateway-settings.ts:142
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/billing-history	lib/api/financial/subscriptions.ts:220
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/credit-notes	lib/api/financial/credit-notes.ts:111
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/fee-reminders/logs	lib/api/financial/fee-reminders.ts:162
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/fee-reminders/rules	lib/api/financial/fee-reminders.ts:105
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/fee-reminders/stats	lib/api/financial/fee-reminders.ts:170
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/fee-structures	lib/api/financial/fee-structure-pages.ts:9
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/households	lib/api/financial/gateway-settings.ts:224
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/invoices	lib/api/financial/invoice-list-pages.ts:190
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/invoices/:id	lib/api/financial/invoices.ts:170
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/invoices/:id/payments	lib/api/financial/payments.ts:96
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/invoices/:id/pdf-data	lib/api/financial/invoice-documents.ts:42
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/invoices/:id/student-profile	lib/api/financial/invoices.ts:249
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/invoices/:id/tenant	lib/api/financial/invoices.ts:215
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/invoices/export	lib/api/financial/invoices.ts:170, lib/api/financial/invoices.ts:188
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/invoices/recent	lib/api/financial/invoices.ts:170
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/invoices/unpaid	lib/api/financial/invoices.ts:170
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/invoices/unreconciled	lib/api/financial/invoices.ts:170
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/message-templates	lib/api/financial/fee-reminders.ts:177
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/organizations/:orgId/available-tenants	lib/api/financial/subscription-management.ts:164
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/organizations/:orgId/billing-contact	lib/api/financial/subscriptions.ts:248
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/organizations/:orgId/institutions	lib/api/financial/subscription-management.ts:112
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/overdue-fees	lib/api/financial/refunds.ts:218, lib/api/principal-portal/dashboard.ts:148
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/payer/payments/:id	lib/api/financial/payments.ts:47
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/payer/payments/:id/receipt	lib/api/financial/payments.ts:104
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/payment-gateways	lib/api/financial/gateway-settings.ts:173
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/payment-plans	lib/api/financial/payments.ts:198
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/payment-plans/detailed	lib/api/financial/payments.ts:182
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/payment-transactions	lib/api/financial/gateway-transaction-pages.ts:56
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/payments	lib/api/financial/payment-pages.ts:46
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/payments/:id	lib/api/financial/payments.ts:79
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/payments/by-invoices	lib/api/financial/payment-history-helper.ts:16, lib/api/financial/payments.ts:79
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/payments/check-duplicate	lib/api/financial/payments.ts:165, lib/api/financial/payments.ts:79
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/payments/export-page	lib/api/financial/payment-export-pages.ts:57, lib/api/financial/payments.ts:79
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/payments/quarantine	lib/api/financial/payments.ts:79
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/payments/recent	lib/api/financial/payments.ts:79
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/payments/unmatched	lib/api/financial/payments.ts:79
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/payments/unreconciled	lib/api/financial/payments.ts:79
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/platform/plan-instances	lib/api/financial/subscription-platform-catalog.ts:13
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/platform/subscription-invoices	lib/api/financial/subscription-dashboard.ts:43
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/platform/subscription-invoices/:id/pdf	lib/api/financial/subscription-dashboard.ts:63
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/refunds	lib/api/financial/refunds.ts:90, lib/api/financial/refunds.ts:91
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/reports/by-term	lib/api/financial/term-report-pages.ts:230
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/settings/mpesa	lib/api/financial/gateway-settings.ts:44
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/settings/stripe	lib/api/financial/gateway-settings.ts:51
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/stats	lib/api/financial/invoices.ts:128
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/students/:studentId/invoices	lib/api/financial/student-invoice-pages.ts:9
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/students/:studentId/payments	lib/api/financial/payment-history-helper.ts:34
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/students/:studentId/payments/:paymentId/receipt-pdf	lib/api/financial/payments.ts:114
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/students/:studentId/statement	lib/api/financial/student-statement.ts:20
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/students/list-basic	lib/api/financial/student-selectors.ts:9
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/students/list-for-statements	lib/api/financial/statement-students.ts:15
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/students/search	lib/api/financial/invoices.ts:231
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/subscription-addons	lib/api/financial/subscription-management.ts:133
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/subscription-billing-summary	lib/api/financial/subscription-pages.ts:74
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/subscription-invoices/:id/pdf	lib/api/financial/subscriptions.ts:139
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/subscription-invoices/all	lib/api/financial/subscription-dashboard.ts:25
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/subscription-invoices/page	lib/api/financial/subscription-pages.ts:28
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/subscription-invoices/recent	lib/api/financial/subscription-dashboard.ts:88
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/subscription-invoices/upcoming	lib/api/financial/subscription-dashboard.ts:98
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/subscription-payments/page	lib/api/financial/subscription-pages.ts:28
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/subscription-plans	lib/api/financial/subscription-management.ts:49
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/summary-stats	lib/api/financial/invoices.ts:267
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/tenants	lib/api/financial/subscription-platform-catalog.ts:13
/principal/dashboard	PrincipalDashboard	GET /api/v1/finance/users/:userId/organization	lib/api/financial/subscription-management.ts:174
/principal/dashboard	PrincipalDashboard	GET /api/v1/grades/assessments/list	lib/api/principal-portal/dashboard.ts:209
/principal/dashboard	PrincipalDashboard	GET /api/v1/grades/stats	lib/api/principal-portal/dashboard.ts:234
/principal/dashboard	PrincipalDashboard	GET /api/v1/notifications	lib/api/principal-portal/dashboard.ts:88
/principal/dashboard	PrincipalDashboard	GET /api/v1/organization/billing/invoices	lib/api/tenant/billing.ts:60
/principal/dashboard	PrincipalDashboard	GET /api/v1/organization/billing/invoices/:id/download	lib/api/tenant/billing.ts:65
/principal/dashboard	PrincipalDashboard	GET /api/v1/organization/billing/payment-methods	lib/api/tenant/billing.ts:88
/principal/dashboard	PrincipalDashboard	GET /api/v1/organization/config	lib/api/tenant/plans.ts:94
/principal/dashboard	PrincipalDashboard	GET /api/v1/organization/config/detailed	lib/api/tenant/plans.ts:185
/principal/dashboard	PrincipalDashboard	GET /api/v1/organization/country-preset	lib/api/tenant/billing.ts:152
/principal/dashboard	PrincipalDashboard	GET /api/v1/organization/country-presets	lib/api/tenant/billing.ts:197
/principal/dashboard	PrincipalDashboard	GET /api/v1/organization/dunning-settings	lib/api/tenant/dunning.ts:23
/principal/dashboard	PrincipalDashboard	GET /api/v1/organization/locales	lib/api/tenant/locale-preferences.ts:44
/principal/dashboard	PrincipalDashboard	GET /api/v1/organization/tier	lib/api/tenant/plans.ts:262
/principal/dashboard	PrincipalDashboard	GET /api/v1/organization/tier/details	lib/api/tenant/plans.ts:267
/principal/dashboard	PrincipalDashboard	GET /api/v1/organization/translations	lib/api/tenant/billing.ts:218
/principal/dashboard	PrincipalDashboard	GET /api/v1/organization/usage	lib/api/tenant/billing.ts:30
/principal/dashboard	PrincipalDashboard	GET /api/v1/organization/usage/current	lib/api/tenant/billing.ts:37
/principal/dashboard	PrincipalDashboard	GET /api/v1/owner/principal-transfer-requests	lib/api/tenant/transfer-requests.ts:35
/principal/dashboard	PrincipalDashboard	GET /api/v1/platform/plans	lib/api/tenant/plans.ts:230
/principal/dashboard	PrincipalDashboard	GET /api/v1/platform/transfer-requests	lib/api/tenant/transfer-requests.ts:20
/principal/dashboard	PrincipalDashboard	GET /api/v1/principal/approvals/assessments	lib/api/principal-portal/approvals.ts:18
/principal/dashboard	PrincipalDashboard	GET /api/v1/principal/approvals/assessments/count	lib/api/principal-portal/dashboard.ts:55
/principal/dashboard	PrincipalDashboard	GET /api/v1/principal/approvals/counts	lib/api/principal-portal/dashboard.ts:47
/principal/dashboard	PrincipalDashboard	GET /api/v1/principal/approvals/expenses/count	lib/api/principal-portal/dashboard.ts:58
/principal/dashboard	PrincipalDashboard	GET /api/v1/principal/approvals/leave-requests	lib/api/principal-portal/approvals.ts:24
/principal/dashboard	PrincipalDashboard	GET /api/v1/principal/approvals/leave-requests/count	lib/api/principal-portal/dashboard.ts:61
/principal/dashboard	PrincipalDashboard	GET /api/v1/principal/recipient-counts	lib/api/principal-portal/approvals.ts:49
/principal/dashboard	PrincipalDashboard	GET /api/v1/principal/system-alerts	lib/api/principal-portal/dashboard.ts:137
/principal/dashboard	PrincipalDashboard	GET /api/v1/staff/stats	lib/api/staff/departments.ts:136
/principal/dashboard	PrincipalDashboard	GET /api/v1/students/count	lib/api/principal-portal/dashboard.ts:243
/principal/dashboard	PrincipalDashboard	GET /api/v1/users/:id/locale-preference	lib/api/tenant/locale-preferences.ts:51
/principal/dashboard	PrincipalDashboard	PATCH /api/v1/finance/fee-reminders/rules/:id	lib/api/financial/fee-reminders.ts:140
/principal/dashboard	PrincipalDashboard	PATCH /api/v1/finance/fee-structures/:id	lib/api/financial/invoices.ts:110
/principal/dashboard	PrincipalDashboard	PATCH /api/v1/finance/households/:id	lib/api/financial/gateway-settings.ts:240
/principal/dashboard	PrincipalDashboard	PATCH /api/v1/finance/invoices/:id	lib/api/financial/invoices.ts:154, lib/api/financial/subscriptions.ts:235
/principal/dashboard	PrincipalDashboard	PATCH /api/v1/finance/message-templates/:id	lib/api/financial/fee-reminders.ts:194
/principal/dashboard	PrincipalDashboard	PATCH /api/v1/finance/payments/:id	lib/api/financial/payments.ts:88
/principal/dashboard	PrincipalDashboard	PATCH /api/v1/finance/platform/subscription-invoices/:id	lib/api/financial/subscription-dashboard.ts:54
/principal/dashboard	PrincipalDashboard	PATCH /api/v1/finance/receipts/:id/verify	lib/api/financial/payments.ts:141
/principal/dashboard	PrincipalDashboard	PATCH /api/v1/grades/assessments/publish	lib/api/principal-portal/dashboard.ts:259
/principal/dashboard	PrincipalDashboard	PATCH /api/v1/organization/feature-flags/:key	lib/api/tenant/plans.ts:128, lib/api/tenant/plans.ts:154
/principal/dashboard	PrincipalDashboard	PATCH /api/v1/organization/translations/:id	lib/api/tenant/billing.ts:235
/principal/dashboard	PrincipalDashboard	PATCH /api/v1/users/:id/locale-preference	lib/api/tenant/locale-preferences.ts:67
/principal/dashboard	PrincipalDashboard	POST /api/v1/communication/announcements	lib/api/principal-portal/approvals.ts:70
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/bank-accounts	lib/api/financial/gateway-settings.ts:149
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/credit-notes/:creditNoteId/apply	lib/api/financial/credit-notes.ts:170
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/fee-reminders/rules	lib/api/financial/fee-reminders.ts:132
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/fee-reminders/rules/:id/toggle	lib/api/financial/fee-reminders.ts:152
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/fee-reminders/trigger	lib/api/financial/fee-reminders.ts:208
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/fee-structures	lib/api/financial/invoices.ts:98
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/households	lib/api/financial/gateway-settings.ts:232
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/households/:householdId/students	lib/api/financial/gateway-settings.ts:251
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/invoices	lib/api/financial/invoices.ts:165, lib/api/financial/invoices.ts:48
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/invoices/:id/cancel	lib/api/financial/invoices.ts:139, lib/api/financial/subscriptions.ts:261
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/invoices/:id/payments	lib/api/financial/subscription-writes.ts:46
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/invoices/bulk	lib/api/financial/invoices.ts:195
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/invoices/pdf	lib/api/financial/invoice-documents.ts:49
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/message-templates	lib/api/financial/fee-reminders.ts:186
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/mpesa/initiate	lib/api/financial/payment-initiations.ts:27
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/organizations/:orgId/billing-contact	lib/api/financial/subscription-management.ts:187
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/organizations/:orgId/institutions	lib/api/financial/subscription-management.ts:122
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/payment-gateways/:gatewayId/configure	lib/api/financial/gateway-settings.ts:187
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/payment-gateways/:gatewayId/toggle	lib/api/financial/gateway-settings.ts:198
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/payments	lib/api/financial/payments.ts:33, lib/api/financial/payments.ts:63
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/payments/airtel/initiate	lib/api/financial/payment-initiations.ts:68
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/payments/mtn/initiate	lib/api/financial/payment-initiations.ts:55
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/payments/verify-receipt	lib/api/financial/payments.ts:147
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/platform/subscription-invoices/:id/resend	lib/api/financial/subscription-dashboard.ts:73
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/receipts/email	lib/api/financial/payments.ts:129
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/refunds/:id/approve	lib/api/financial/refunds.ts:180
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/refunds/:id/process	lib/api/financial/refunds.ts:205
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/refunds/:id/reject	lib/api/financial/refunds.ts:189
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/refunds/full	lib/api/financial/refunds.ts:132
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/settings/mpesa	lib/api/financial/gateway-settings.ts:73
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/settings/mpesa/test	lib/api/financial/gateway-settings.ts:103
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/settings/stripe	lib/api/financial/gateway-settings.ts:93
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/settings/stripe/test	lib/api/financial/gateway-settings.ts:110
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/stripe/create-intent	lib/api/financial/payment-initiations.ts:36
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/subscription-addons	lib/api/financial/subscription-management.ts:149
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/subscription-invoices/:id/resend	lib/api/financial/subscriptions.ts:154
/principal/dashboard	PrincipalDashboard	POST /api/v1/finance/tenants/:tenantId/invoices	lib/api/financial/subscription-writes.ts:26
/principal/dashboard	PrincipalDashboard	POST /api/v1/grades/assessments/:id/verify-hod	lib/api/principal-portal/approvals.ts:29
/principal/dashboard	PrincipalDashboard	POST /api/v1/organization/:tenantId/config	lib/api/tenant/plans.ts:102
/principal/dashboard	PrincipalDashboard	POST /api/v1/organization/billing/payment-methods	lib/api/tenant/billing.ts:95
/principal/dashboard	PrincipalDashboard	POST /api/v1/organization/billing/payment-methods/:id/set-default	lib/api/tenant/billing.ts:107
/principal/dashboard	PrincipalDashboard	POST /api/v1/organization/feature-flags	lib/api/tenant/plans.ts:160
/principal/dashboard	PrincipalDashboard	POST /api/v1/organization/plan/cancel	lib/api/tenant/billing.ts:130
/principal/dashboard	PrincipalDashboard	POST /api/v1/organization/plan/downgrade	lib/api/tenant/billing.ts:126
/principal/dashboard	PrincipalDashboard	POST /api/v1/organization/plan/upgrade	lib/api/tenant/billing.ts:122
/principal/dashboard	PrincipalDashboard	POST /api/v1/organization/transfer-requests/:id/cancel	lib/api/tenant/transfer-requests.ts:49
/principal/dashboard	PrincipalDashboard	POST /api/v1/organization/transfer-requests/:id/decide	lib/api/tenant/transfer-requests.ts:57
/principal/dashboard	PrincipalDashboard	POST /api/v1/organization/translations	lib/api/tenant/billing.ts:227
/principal/dashboard	PrincipalDashboard	POST /api/v1/owner/principal-transfer-requests	lib/api/tenant/transfer-requests.ts:45
/principal/dashboard	PrincipalDashboard	POST /api/v1/platform/subscription-plans	lib/api/financial/subscription-management.ts:74, lib/api/financial/subscription-management.ts:91
/principal/dashboard	PrincipalDashboard	PUT /api/v1/organization/dunning-settings	lib/api/tenant/dunning.ts:33
/principal/grade-release	GradeRelease	DELETE /api/v1/organization/billing/payment-methods/:id	lib/api/tenant/billing.ts:103
/principal/grade-release	GradeRelease	GET /api/v1/academic/terms	lib/api/principal-portal/dashboard.ts:164
/principal/grade-release	GradeRelease	GET /api/v1/auth/context	lib/api/tenant/plans.ts:177
/principal/grade-release	GradeRelease	GET /api/v1/calendar/events/upcoming	lib/api/principal-portal/dashboard.ts:115
/principal/grade-release	GradeRelease	GET /api/v1/communication/announcements	lib/api/principal-portal/approvals.ts:62
/principal/grade-release	GradeRelease	GET /api/v1/entitlements	lib/api/tenant/plans.ts:67
/principal/grade-release	GradeRelease	GET /api/v1/entitlements/plans	lib/api/tenant/plans.ts:72
/principal/grade-release	GradeRelease	GET /api/v1/entitlements/subscription	lib/api/tenant/plans.ts:57
/principal/grade-release	GradeRelease	GET /api/v1/feature-flags	lib/api/tenant/plans.ts:119, lib/api/tenant/plans.ts:145
/principal/grade-release	GradeRelease	GET /api/v1/finance/overdue-fees	lib/api/principal-portal/dashboard.ts:148
/principal/grade-release	GradeRelease	GET /api/v1/grades/assessments/list	lib/api/principal-portal/dashboard.ts:209
/principal/grade-release	GradeRelease	GET /api/v1/grades/stats	lib/api/principal-portal/dashboard.ts:234
/principal/grade-release	GradeRelease	GET /api/v1/notifications	lib/api/principal-portal/dashboard.ts:88
/principal/grade-release	GradeRelease	GET /api/v1/organization/billing/invoices	lib/api/tenant/billing.ts:60
/principal/grade-release	GradeRelease	GET /api/v1/organization/billing/invoices/:id/download	lib/api/tenant/billing.ts:65
/principal/grade-release	GradeRelease	GET /api/v1/organization/billing/payment-methods	lib/api/tenant/billing.ts:88
/principal/grade-release	GradeRelease	GET /api/v1/organization/config	lib/api/tenant/plans.ts:94
/principal/grade-release	GradeRelease	GET /api/v1/organization/config/detailed	lib/api/tenant/plans.ts:185
/principal/grade-release	GradeRelease	GET /api/v1/organization/country-preset	lib/api/tenant/billing.ts:152
/principal/grade-release	GradeRelease	GET /api/v1/organization/country-presets	lib/api/tenant/billing.ts:197
/principal/grade-release	GradeRelease	GET /api/v1/organization/dunning-settings	lib/api/tenant/dunning.ts:23
/principal/grade-release	GradeRelease	GET /api/v1/organization/locales	lib/api/tenant/locale-preferences.ts:44
/principal/grade-release	GradeRelease	GET /api/v1/organization/tier	lib/api/tenant/plans.ts:262
/principal/grade-release	GradeRelease	GET /api/v1/organization/tier/details	lib/api/tenant/plans.ts:267
/principal/grade-release	GradeRelease	GET /api/v1/organization/translations	lib/api/tenant/billing.ts:218
/principal/grade-release	GradeRelease	GET /api/v1/organization/usage	lib/api/tenant/billing.ts:30
/principal/grade-release	GradeRelease	GET /api/v1/organization/usage/current	lib/api/tenant/billing.ts:37
/principal/grade-release	GradeRelease	GET /api/v1/owner/principal-transfer-requests	lib/api/tenant/transfer-requests.ts:35
/principal/grade-release	GradeRelease	GET /api/v1/platform/plans	lib/api/tenant/plans.ts:230
/principal/grade-release	GradeRelease	GET /api/v1/platform/transfer-requests	lib/api/tenant/transfer-requests.ts:20
/principal/grade-release	GradeRelease	GET /api/v1/principal/approvals/assessments	lib/api/principal-portal/approvals.ts:18
/principal/grade-release	GradeRelease	GET /api/v1/principal/approvals/assessments/count	lib/api/principal-portal/dashboard.ts:55
/principal/grade-release	GradeRelease	GET /api/v1/principal/approvals/counts	lib/api/principal-portal/dashboard.ts:47
/principal/grade-release	GradeRelease	GET /api/v1/principal/approvals/expenses/count	lib/api/principal-portal/dashboard.ts:58
/principal/grade-release	GradeRelease	GET /api/v1/principal/approvals/leave-requests	lib/api/principal-portal/approvals.ts:24
/principal/grade-release	GradeRelease	GET /api/v1/principal/approvals/leave-requests/count	lib/api/principal-portal/dashboard.ts:61
/principal/grade-release	GradeRelease	GET /api/v1/principal/recipient-counts	lib/api/principal-portal/approvals.ts:49
/principal/grade-release	GradeRelease	GET /api/v1/principal/system-alerts	lib/api/principal-portal/dashboard.ts:137
/principal/grade-release	GradeRelease	GET /api/v1/students/count	lib/api/principal-portal/dashboard.ts:243
/principal/grade-release	GradeRelease	GET /api/v1/users/:id/locale-preference	lib/api/tenant/locale-preferences.ts:51
/principal/grade-release	GradeRelease	PATCH /api/v1/grades/assessments/publish	lib/api/principal-portal/dashboard.ts:259
/principal/grade-release	GradeRelease	PATCH /api/v1/organization/feature-flags/:key	lib/api/tenant/plans.ts:128, lib/api/tenant/plans.ts:154
/principal/grade-release	GradeRelease	PATCH /api/v1/organization/translations/:id	lib/api/tenant/billing.ts:235
/principal/grade-release	GradeRelease	PATCH /api/v1/users/:id/locale-preference	lib/api/tenant/locale-preferences.ts:67
/principal/grade-release	GradeRelease	POST /api/v1/communication/announcements	lib/api/principal-portal/approvals.ts:70
/principal/grade-release	GradeRelease	POST /api/v1/grades/assessments/:id/verify-hod	lib/api/principal-portal/approvals.ts:29
/principal/grade-release	GradeRelease	POST /api/v1/organization/:tenantId/config	lib/api/tenant/plans.ts:102
/principal/grade-release	GradeRelease	POST /api/v1/organization/billing/payment-methods	lib/api/tenant/billing.ts:95
/principal/grade-release	GradeRelease	POST /api/v1/organization/billing/payment-methods/:id/set-default	lib/api/tenant/billing.ts:107
/principal/grade-release	GradeRelease	POST /api/v1/organization/feature-flags	lib/api/tenant/plans.ts:160
/principal/grade-release	GradeRelease	POST /api/v1/organization/plan/cancel	lib/api/tenant/billing.ts:130
/principal/grade-release	GradeRelease	POST /api/v1/organization/plan/downgrade	lib/api/tenant/billing.ts:126
/principal/grade-release	GradeRelease	POST /api/v1/organization/plan/upgrade	lib/api/tenant/billing.ts:122
/principal/grade-release	GradeRelease	POST /api/v1/organization/transfer-requests/:id/cancel	lib/api/tenant/transfer-requests.ts:49
/principal/grade-release	GradeRelease	POST /api/v1/organization/transfer-requests/:id/decide	lib/api/tenant/transfer-requests.ts:57
/principal/grade-release	GradeRelease	POST /api/v1/organization/translations	lib/api/tenant/billing.ts:227
/principal/grade-release	GradeRelease	POST /api/v1/owner/principal-transfer-requests	lib/api/tenant/transfer-requests.ts:45
/principal/grade-release	GradeRelease	PUT /api/v1/organization/dunning-settings	lib/api/tenant/dunning.ts:33
/principal/reports/projections/:projection	ReportProjectionView	GET /api/v1/reports/:projection	lib/api/tenant-isolation-reports.ts:116
/principal/reports/projections/:projection	ReportProjectionView	GET /api/v1/reports/templates	lib/api/tenant-isolation-reports.ts:116
```

No migration unless unavoidable: report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register, enabled-screens list or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.

