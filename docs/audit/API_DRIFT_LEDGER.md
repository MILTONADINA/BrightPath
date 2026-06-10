# API Drift Ledger — live-probed ground truth (2026-06-10)

Backend @ localhost:3000. Unauth probe: 404=route absent, 401=exists. Total broken portal calls: **305** (133 realign + 172 build/investigate).

| status | method | portal path | file:line | real route |
|---|---|---|---|---|
| REALIGN | GET | `/class-sections` | apps/portal/src/components/assessments/CreateAssessmentDialog.tsx:57 | `/api/v1/exams/completeness/class-sections` (401) |
| REALIGN | GET | `/courses` | apps/portal/src/components/assessments/CreateAssessmentDialog.tsx:67 | `/api/v1/academic/courses` (401) |
| REALIGN | GET | `/academic-years` | apps/portal/src/components/assessments/CreateAssessmentDialog.tsx:77 | `/api/v1/settings/academic-years` (401) |
| REALIGN | GET | `/class-sections` | apps/portal/src/components/attendance/AttendanceReports.tsx:44 | `/api/v1/exams/completeness/class-sections` (401) |
| REALIGN | POST | `/notifications` | apps/portal/src/components/communication/useMessageSend.ts:201 | `/api/v1/communication/notifications/mark-read` (401) |
| REALIGN | GET | `/bank-accounts` | apps/portal/src/components/fees/BankTransferDialog.tsx:46 | `/api/v1/finance/bank-accounts` (401) |
| REALIGN | POST | `/payments` | apps/portal/src/components/fees/BankTransferDialog.tsx:64 | `/api/v1/finance/payments` (401) |
| REALIGN | GET | `/class-sections` | apps/portal/src/components/fees/InvoiceExportDialog.tsx:49 | `/api/v1/exams/completeness/class-sections` (401) |
| REALIGN | GET | `/terms` | apps/portal/src/components/fees/InvoiceExportDialog.tsx:58 | `/api/v1/academic/terms` (401) |
| REALIGN | GET | `/invoices?${params.toString()}` | apps/portal/src/components/fees/InvoiceExportDialog.tsx:88 | `/api/v1/finance/invoices` (401) |
| REALIGN | GET | `/class-sections` | apps/portal/src/components/fees/PaymentExportDialog.tsx:45 | `/api/v1/exams/completeness/class-sections` (401) |
| REALIGN | GET | `/payments?${params.toString()}` | apps/portal/src/components/fees/PaymentExportDialog.tsx:75 | `/api/v1/finance/analytics/payments` (401) |
| REALIGN | GET | `/invoices` | apps/portal/src/components/fees/PaymentExportDialog.tsx:95 | `/api/v1/finance/invoices` (401) |
| REALIGN | POST | `/auth/roles` | apps/portal/src/components/onboarding/steps/hooks/useInviteManagement.ts:169 | `/api/v1/auth/roles/contexts` (401) |
| REALIGN | POST | `/courses` | apps/portal/src/components/onboarding/steps/imports/CourseImport.tsx:116 | `/api/v1/academic/courses` (401) |
| REALIGN | POST | `/integrations` | apps/portal/src/components/onboarding/steps/integrations/AirtelMoneyIntegration.tsx:94 | `/api/v1/integrations/credentials` (401) |
| REALIGN | POST | `/integrations` | apps/portal/src/components/onboarding/steps/integrations/MTNMoMoIntegration.tsx:97 | `/api/v1/integrations/credentials` (401) |
| REALIGN | GET | `/organizations` | apps/portal/src/components/owner/OrganizationsTab.tsx:45 | `/api/v1/finance/organizations/{*}/available-tenants` (401) |
| REALIGN | POST | `/organizations` | apps/portal/src/components/owner/OrganizationsTab.tsx:52 | `/api/v1/finance/organizations/{*}/billing-contact` (401) |
| REALIGN | GET | `/billing/invoices` | apps/portal/src/components/parents/SubscriptionBillingView.tsx:38 | `/api/v1/finance/invoices` (401) |
| REALIGN | GET | `/class-sections` | apps/portal/src/components/reports/AttendanceReportCard.tsx:64 | `/api/v1/exams/completeness/class-sections` (401) |
| REALIGN | GET | `/class-sections` | apps/portal/src/components/reports/ClassReportCard.tsx:73 | `/api/v1/exams/completeness/class-sections` (401) |
| REALIGN | GET | `/academic-years` | apps/portal/src/components/reports/ClassReportCard.tsx:87 | `/api/v1/settings/academic-years` (401) |
| REALIGN | GET | `/grade-levels?${params.toString()}` | apps/portal/src/components/shared/GradeLevelSelector.tsx:25 | `/api/v1/academic/grade-levels` (401) |
| REALIGN | GET | `/subjects?${params.toString()}` | apps/portal/src/components/shared/Selectors.tsx:70 | `/api/v1/academic/subjects` (401) |
| REALIGN | GET | `/houses` | apps/portal/src/components/shared/Selectors.tsx:155 | `/api/v1/activities/houses` (401) |
| REALIGN | GET | `/academic-years?${params.toString()}` | apps/portal/src/components/shared/Selectors.tsx:203 | `/api/v1/settings/academic-years` (401) |
| REALIGN | GET | `/terms?${params.toString()}` | apps/portal/src/components/shared/Selectors.tsx:249 | `/api/v1/academic/terms` (401) |
| REALIGN | POST | `/departments/bulk` | apps/portal/src/components/staff/DepartmentPresetsWizard.tsx:62 | `/api/v1/attendance/entries/bulk` (401) |
| REALIGN | GET | `/subjects/${subjectId}` | apps/portal/src/hooks/teacher/useClassSubjectInfo.ts:18 | `/api/v1/academic/subjects` (401) |
| REALIGN | GET | `/analytics/attendance?${params.toString()}` | apps/portal/src/hooks/useAdvancedAnalytics.ts:59 | `/api/v1/analytics/attendance/by-class` (401) |
| REALIGN | POST | `/communication/approvals` | apps/portal/src/hooks/useCommunicationTemplates.ts:81 | `/api/v1/communication/approvals/{*}/review` (401) |
| REALIGN | POST | `/tenants` | apps/portal/src/hooks/useTenants.ts:57 | `/api/v1/finance/tenants/{*}/invoices` (401) |
| REALIGN | POST | `/integrations` | apps/portal/src/lib/api/admin/dashboard.ts:225 | `/api/v1/integrations/credentials` (401) |
| REALIGN | POST | `/integrations/mpesa/test` | apps/portal/src/lib/api/admin/dashboard.ts:236 | `/api/v1/finance/settings/mpesa/test` (401) |
| REALIGN | POST | `/integrations/api-keys` | apps/portal/src/lib/api/admin/dashboard.ts:244 | `/api/v1/security/api-keys` (401) |
| REALIGN | GET | `/analytics/charts/financial` | apps/portal/src/lib/api/analytics/risk-and-advanced.ts:278 | `/api/v1/financial/fee-structures` (401) |
| REALIGN | GET | `/analytics/charts/attendance` | apps/portal/src/lib/api/analytics/risk-and-advanced.ts:283 | `/api/v1/analytics/attendance/by-class` (401) |
| REALIGN | DELETE | `/announcements/${id}` | apps/portal/src/lib/api/announcements.ts:83 | `/api/v1/communication/announcements/{*}` (401) |
| REALIGN | DELETE | `/assignments/files/${fileId}` | apps/portal/src/lib/api/assignments/core.ts:159 | `/api/v1/files/confirm` (401) |
| REALIGN | DELETE | `/assignments/submissions/files/${fileId}` | apps/portal/src/lib/api/assignments/core.ts:163 | `/api/v1/files/confirm` (401) |
| REALIGN | POST | `/invitations/accept` | apps/portal/src/lib/api/auth/invitations.ts:29 | `/api/v1/onboarding/invitation/accept` (401) |
| REALIGN | PATCH | `/calendar/settings` | apps/portal/src/lib/api/calendar/settings.ts:22 | `/api/v1/ai/settings` (401) |
| REALIGN | POST | `/academics/classes` | apps/portal/src/lib/api/classes-import.ts:122 | `/api/v1/classes` (401) |
| REALIGN | POST | `/communication/workflows/${workflowId}/toggle` | apps/portal/src/lib/api/communication/integrations-and-workflows.ts:126 | `/api/v1/finance/fee-reminders/rules/{*}/toggle` (401) |
| REALIGN | GET | `/communication/broadcasts/${id}` | apps/portal/src/lib/api/communication/integrations-and-workflows.ts:213 | `/api/v1/communication/broadcasts` (401) |
| REALIGN | GET | `/communication/delivery/${messageId}/recipients` | apps/portal/src/lib/api/communication/integrations-and-workflows.ts:232 | `/api/v1/communications/recipients/{*}` (401) |
| REALIGN | POST | `/communication/notifications/${id}/read` | apps/portal/src/lib/api/communication/messaging.ts:248 | `/api/v1/notifications/{*}/read` (401) |
| REALIGN | POST | `/communication/notifications/read-all` | apps/portal/src/lib/api/communication/messaging.ts:252 | `/api/v1/notifications/read-all` (401) |
| REALIGN | GET | `/conversations` | apps/portal/src/lib/api/conversations.ts:52 | `/api/v1/conversations/parent-teacher` (401) |
| REALIGN | GET | `/conversations/${conversationId}/messages` | apps/portal/src/lib/api/conversations.ts:62 | `/api/v1/communication/messages` (401) |
| REALIGN | POST | `/conversations/${input.conversation_id}/messages` | apps/portal/src/lib/api/conversations.ts:94 | `/api/v1/communication/messages` (401) |
| REALIGN | POST | `/conversations/${conversationId}/read` | apps/portal/src/lib/api/conversations.ts:102 | `/api/v1/notifications/{*}/read` (401) |
| REALIGN | DELETE | `/conversations/messages/${messageId}` | apps/portal/src/lib/api/conversations.ts:106 | `/api/v1/communication/messages/{*}` (401) |
| REALIGN | PATCH | `/conversations/messages/${messageId}` | apps/portal/src/lib/api/conversations.ts:110 | `/api/v1/communication/messages/{*}` (401) |
| REALIGN | POST | `/conversations/parent-teacher/${conversationId}/read` | apps/portal/src/lib/api/conversations.ts:242 | `/api/v1/notifications/{*}/read` (401) |
| REALIGN | POST | `/enrollments/batch-operations/${operationId}/cancel` | apps/portal/src/lib/api/enrollments/batch.ts:97 | `/api/v1/activities/sessions/{*}/cancel` (401) |
| REALIGN | DELETE | `/events/${id}` | apps/portal/src/lib/api/events.ts:117 | `/api/v1/alumni/events` (401) |
| REALIGN | POST | `/finance/payment-gateways/${gatewayId}/toggle` | apps/portal/src/lib/api/financial/gateway-settings.ts:184 | `/api/v1/finance/fee-reminders/rules/{*}/toggle` (401) |
| REALIGN | POST | `/finance/organizations/${orgId}/institutions` | apps/portal/src/lib/api/financial/subscription-management.ts:86 | `/api/v1/owner/institutions` (401) |
| REALIGN | POST | `/finance/invoices/${invoiceId}/cancel` | apps/portal/src/lib/api/financial/subscriptions.ts:198 | `/api/v1/activities/sessions/{*}/cancel` (401) |
| REALIGN | PATCH | `/grades/assessments/${assessmentId}/workflow` | apps/portal/src/lib/api/grades/assessments.ts:160 | `/api/v1/grades/assessments/workflow` (401) |
| REALIGN | DELETE | `/guardians/link/${id}` | apps/portal/src/lib/api/guardians/parent-links.ts:67 | `/api/v1/guardians/link` (401) |
| REALIGN | POST | `/integrations/bank-accounts` | apps/portal/src/lib/api/integrations.ts:105 | `/api/v1/finance/bank-accounts` (401) |
| REALIGN | POST | `/integrations/google-classroom/sync` | apps/portal/src/lib/api/integrations.ts:161 | `/api/v1/finance/bank-accounts/{*}/sync` (401) |
| REALIGN | POST | `/library/resources/${resourceId}/publish` | apps/portal/src/lib/api/library/resources.ts:35 | `/api/v1/grades/assessments/publish` (401) |
| REALIGN | POST | `/library/resources/permissions` | apps/portal/src/lib/api/library/resources.ts:40 | `/api/v1/auth/permissions/check` (401) |
| REALIGN | POST | `/library/resources/${resourceId}/usage` | apps/portal/src/lib/api/library/resources.ts:43 | `/api/v1/billing/usage/increment` (401) |
| REALIGN | POST | `/lms/materials/${materialId}/progress` | apps/portal/src/lib/api/lms/extended.ts:42 | `/api/v1/institution/pre-primary/milestones/progress` (401) |
| REALIGN | DELETE | `/lms/assignments/${id}` | apps/portal/src/lib/api/lms/materials.ts:87 | `/api/v1/assignments/{*}` (401) |
| REALIGN | POST | `/messages/${id}/read` | apps/portal/src/lib/api/messages.ts:78 | `/api/v1/notifications/{*}/read` (401) |
| REALIGN | DELETE | `/messages/${id}` | apps/portal/src/lib/api/messages.ts:90 | `/api/v1/communication/messages/{*}` (401) |
| REALIGN | POST | `/notifications/templates` | apps/portal/src/lib/api/notifications.ts:187 | `/api/v1/communication/templates/defaults` (401) |
| REALIGN | POST | `/notifications/test` | apps/portal/src/lib/api/notifications.ts:198 | `/api/v1/finance/settings/mpesa/test` (401) |
| REALIGN | GET | `/owner/audit-logs` | apps/portal/src/lib/api/owner/billing-and-plans.ts:99 | `/api/v1/platform/audit-logs` (401) |
| REALIGN | POST | `/owner/upgrade-requests/${requestId}/review` | apps/portal/src/lib/api/owner/billing-and-plans.ts:127 | `/api/v1/communication/approvals/{*}/review` (401) |
| REALIGN | GET | `/owner/usage/history` | apps/portal/src/lib/api/owner/management.ts:153 | `/api/v1/counseling/students/{*}/history` (401) |
| REALIGN | GET | `/owner/usage/metrics` | apps/portal/src/lib/api/owner/management.ts:164 | `/api/v1/analytics/engagement/metrics` (401) |
| REALIGN | POST | `/guardians/verify` | apps/portal/src/lib/api/parent-verification.ts:68 | `/api/v1/hod/grades/verify` (401) |
| REALIGN | POST | `/platform/tenants/${tenantId}/activate` | apps/portal/src/lib/api/platform/revenue.ts:135 | `/api/v1/timetables/{*}/activate` (401) |
| REALIGN | POST | `/preprimary/students/${studentId}/feeding-logs` | apps/portal/src/lib/api/preprimary.ts:94 | `/api/v1/institution/pre-primary/feeding-logs` (401) |
| REALIGN | POST | `/preprimary/students/${studentId}/nap-logs` | apps/portal/src/lib/api/preprimary.ts:108 | `/api/v1/institution/pre-primary/nap-logs` (401) |
| REALIGN | POST | `/preprimary/students/${studentId}/daily-report/send` | apps/portal/src/lib/api/preprimary.ts:184 | `/api/v1/communications/{*}/send` (401) |
| REALIGN | PATCH | `/grades/assessments/${assessmentId}/publish` | apps/portal/src/lib/api/principal-portal/approvals.ts:22 | `/api/v1/assignments/{*}/publish` (401) |
| REALIGN | POST | `/principal/grade-release/publish` | apps/portal/src/lib/api/principal.ts:150 | `/api/v1/grades/assessments/publish` (401) |
| REALIGN | POST | `/principal/approvals/assessments/${assessmentId}/approve` | apps/portal/src/lib/api/principal.ts:201 | `/api/v1/boarding/exeats/{*}/approve` (401) |
| REALIGN | POST | `/principal/approvals/leave-requests/${requestId}/approve` | apps/portal/src/lib/api/principal.ts:209 | `/api/v1/boarding/exeats/{*}/approve` (401) |
| REALIGN | POST | `/security/gate-passes/${passId}/process` | apps/portal/src/lib/api/security.ts:168 | `/api/v1/finance/refunds/{*}/process` (401) |
| REALIGN | POST | `/security/2fa/disable` | apps/portal/src/lib/api/security.ts:232 | `/api/v1/security/mfa/{*}/disable` (401) |
| REALIGN | POST | `/security/mfa/methods/${mfaId}/verify` | apps/portal/src/lib/api/sessions/core.ts:269 | `/api/v1/hod/grades/verify` (401) |
| REALIGN | POST | `/security/impersonation/${sessionId}/end` | apps/portal/src/lib/api/sessions/extended.ts:45 | `/api/v1/auth/impersonation/{*}/end` (401) |
| REALIGN | POST | `/security/impersonation/${sessionId}/log-action` | apps/portal/src/lib/api/sessions/extended.ts:52 | `/api/v1/auth/impersonation/{*}/log-action` (401) |
| REALIGN | POST | `/security/2fa/disable` | apps/portal/src/lib/api/settings/extended.ts:162 | `/api/v1/security/mfa/{*}/disable` (401) |
| REALIGN | DELETE | `/staff/departments/${id}` | apps/portal/src/lib/api/staff/departments.ts:178 | `/api/v1/departments/{*}` (401) |
| REALIGN | POST | `/students/import` | apps/portal/src/lib/api/student-import.ts:126 | `/api/v1/grades/assessments/{*}/import` (401) |
| REALIGN | PATCH | `/users/profile/${userId}` | apps/portal/src/lib/api/student-portal/communication.ts:197 | `/api/v1/users/me/profile` (401) |
| REALIGN | GET | `/students/profile/${profileId}/enrollments` | apps/portal/src/lib/api/student-portal/core.ts:282 | `/api/v1/academic/subjects/enrollments` (401) |
| REALIGN | GET | `/students/counseling/sessions` | apps/portal/src/lib/api/students/core.ts:234 | `/api/v1/activities/sessions/list` (401) |
| REALIGN | POST | `/students/counseling/sessions` | apps/portal/src/lib/api/students/core.ts:244 | `/api/v1/activities/sessions/{*}/attendance` (401) |
| REALIGN | GET | `/classes/${classId}/subjects` | apps/portal/src/lib/api/students/dashboard.ts:137 | `/api/v1/academic/subjects` (401) |
| REALIGN | GET | `/attendance/student/${studentId}/summary` | apps/portal/src/lib/api/students/dashboard.ts:183 | `/api/v1/billing/usage/summary` (401) |
| REALIGN | GET | `/library/borrowings/student/${studentId}/detailed` | apps/portal/src/lib/api/students/pages-extended.ts:27 | `/api/v1/enrollments/class/{*}/detailed` (401) |
| REALIGN | GET | `/students/profile/${profileId}/enrollments` | apps/portal/src/lib/api/students/pages-extended.ts:39 | `/api/v1/academic/subjects/enrollments` (401) |
| REALIGN | GET | `/timetable/class/${classId}` | apps/portal/src/lib/api/students/pages.ts:132 | `/api/v1/attendance/stats/class/{*}` (401) |
| REALIGN | GET | `/assignments/class/${classId}` | apps/portal/src/lib/api/students/pages.ts:153 | `/api/v1/attendance/stats/class/{*}` (401) |
| REALIGN | GET | `/library/borrowings/student/${studentId}` | apps/portal/src/lib/api/students/pages.ts:181 | `/api/v1/academic/subjects/enrollments/student/{*}` (401) |
| REALIGN | GET | `/academic/materials` | apps/portal/src/lib/api/students/pages.ts:189 | `/api/v1/lms/materials/detailed` (401) |
| REALIGN | POST | `/organization/plan/cancel` | apps/portal/src/lib/api/tenant/billing.ts:126 | `/api/v1/activities/sessions/{*}/cancel` (401) |
| REALIGN | POST | `/organization/transfer-requests/${requestId}/cancel` | apps/portal/src/lib/api/tenant/billing.ts:280 | `/api/v1/activities/sessions/{*}/cancel` (401) |
| REALIGN | PATCH | `/organization/feature-flags/${featureKey}` | apps/portal/src/lib/api/tenant/plans.ts:110 | `/api/v1/feature-flags/{*}` (401) |
| REALIGN | GET | `/organization/tier/details` | apps/portal/src/lib/api/tenant/plans.ts:276 | `/api/v1/security/sessions/{*}/details` (401) |
| REALIGN | POST | `/university/exams/registrations` | apps/portal/src/lib/api/tertiary-exams.ts:98 | `/api/v1/alumni/registrations/{*}/attend` (401) |
| REALIGN | POST | `/university/exams/timetable` | apps/portal/src/lib/api/tertiary-exams.ts:119 | `/api/v1/exams/timetable` (401) |
| REALIGN | GET | `/university/exams/invigilators` | apps/portal/src/lib/api/tertiary-exams.ts:142 | `/api/v1/exams/timetable/{*}/invigilators` (401) |
| REALIGN | POST | `/university/exams/invigilators` | apps/portal/src/lib/api/tertiary-exams.ts:149 | `/api/v1/exams/invigilators` (401) |
| REALIGN | GET | `/university/course-registrations` | apps/portal/src/lib/api/tertiary.ts:194 | `/api/v1/institution/secondary/course-registrations` (401) |
| REALIGN | GET | `/transport/routes/${routeId}/assignments` | apps/portal/src/lib/api/transport_timetable.ts:134 | `/api/v1/assignments` (401) |
| REALIGN | GET | `/timetable/class/${classId}` | apps/portal/src/lib/api/transport_timetable.ts:166 | `/api/v1/attendance/stats/class/{*}` (401) |
| REALIGN | POST | `/tvet/competency-units/assign` | apps/portal/src/lib/api/tvet/equipment-and-workload.ts:80 | `/api/v1/activities/houses/assign` (401) |
| REALIGN | POST | `/tvet/equipment/${equipmentId}/maintenance` | apps/portal/src/lib/api/tvet/equipment-and-workload.ts:102 | `/api/v1/lab/maintenance` (401) |
| REALIGN | POST | `/communication/logs` | apps/portal/src/lib/communications/email/helpers.ts:39 | `/api/v1/logs/debug` (401) |
| REALIGN | POST | `/finance/idempotency/record` | apps/portal/src/lib/database/transactions.ts:41 | `/api/v1/billing/usage/record` (401) |
| REALIGN | POST | `/academic/enrollment/transfer` | apps/portal/src/lib/enrollmentHistory.ts:103 | `/api/v1/assets/transfer` (401) |
| REALIGN | POST | `/payments/airtel/initiate` | apps/portal/src/lib/payments/PaymentProvider/airtel-money-provider.ts:31 | `/api/v1/finance/mpesa/initiate` (401) |
| REALIGN | POST | `/payments/card/initiate` | apps/portal/src/lib/payments/PaymentProvider/card-bank-providers.ts:22 | `/api/v1/finance/mpesa/initiate` (401) |
| REALIGN | POST | `/payments/mpesa/initiate` | apps/portal/src/lib/payments/PaymentProvider/mpesa-provider.ts:42 | `/api/v1/finance/mpesa/initiate` (401) |
| REALIGN | POST | `/payments/mtn/initiate` | apps/portal/src/lib/payments/PaymentProvider/mtn-momo-provider.ts:38 | `/api/v1/finance/mpesa/initiate` (401) |
| REALIGN | PATCH | `/staff/assignments/${assignmentId}` | apps/portal/src/lib/staffAssignments.ts:103 | `/api/v1/assignments/{*}` (401) |
| REALIGN | POST | `/academic/subjects/enrollments/${enrollmentId}/withdraw` | apps/portal/src/lib/subjects.ts:204 | `/api/v1/enrollments/{*}/withdraw` (401) |
| REALIGN | POST | `/academic/assessments` | apps/portal/src/lib/testDataGenerator.ts:106 | `/api/v1/assessments` (401) |
| REALIGN | POST | `/academic/grades/bulk` | apps/portal/src/lib/testDataGenerator.ts:162 | `/api/v1/attendance/entries/bulk` (401) |
| REALIGN | POST | `/billing/invoices` | apps/portal/src/lib/testDataGenerator.ts:187 | `/api/v1/finance/invoices` (401) |
| REALIGN | GET | `/subjects/${subjectId}` | apps/portal/src/pages/teacher/GradeEntryDetail.tsx:65 | `/api/v1/academic/subjects` (401) |
| BUILD? | PUT | `/profiles/${user.id}` | apps/portal/src/components/admin/EditUserRoleDialog.tsx:103 | (investigate) |
| BUILD? | PUT | `/user-roles/${user.id}` | apps/portal/src/components/admin/EditUserRoleDialog.tsx:111 | (investigate) |
| BUILD? | GET | `/analytics/dashboard-stats` | apps/portal/src/components/analytics/AnalyticsStats.tsx:15 | (investigate) |
| BUILD? | GET | `/attendance-records?${params.toString()}` | apps/portal/src/components/attendance/AttendanceReports.tsx:56 | (investigate) |
| BUILD? | POST | `/grade-scale-settings` | apps/portal/src/components/auth/SetupWizard.tsx:156 | (investigate) |
| BUILD? | POST | `/academic-years` | apps/portal/src/components/auth/SetupWizard.tsx:178 | (investigate) |
| BUILD? | PATCH | `/tenants/${result.tenant_id}` | apps/portal/src/components/auth/SetupWizard.tsx:189 | (investigate) |
| BUILD? | POST | `/course-materials` | apps/portal/src/components/courses/UploadMaterialDialog.tsx:111 | (investigate) |
| BUILD? | POST | `/system-notifications` | apps/portal/src/components/fees/BankTransferDialog.tsx:83 | (investigate) |
| BUILD? | GET | `/student-enrollments` | apps/portal/src/components/fees/InvoiceExportDialog.tsx:100 | (investigate) |
| BUILD? | GET | `/student-enrollments` | apps/portal/src/components/fees/PaymentExportDialog.tsx:87 | (investigate) |
| BUILD? | POST | `/invoices/${invoiceId}/send-reminder` | apps/portal/src/components/fees/SendInvoiceReminder.tsx:118 | (investigate) |
| BUILD? | POST | `/invoices/${invoiceId}/send-reminder` | apps/portal/src/components/fees/SendInvoiceReminder.tsx:129 | (investigate) |
| BUILD? | PUT | `/invoices/${invoiceId}` | apps/portal/src/components/fees/VoidInvoiceDialog.tsx:53 | (investigate) |
| BUILD? | POST | `/audit-logs` | apps/portal/src/components/fees/VoidInvoiceDialog.tsx:63 | (investigate) |
| BUILD? | GET | `/profiles/${recipientId}` | apps/portal/src/components/messaging/MessageComposer.tsx:121 | (investigate) |
| BUILD? | GET | `/profiles/${recipientId}` | apps/portal/src/components/messaging/MessageComposer.tsx:141 | (investigate) |
| BUILD? | GET | `/profiles/${recipientId}` | apps/portal/src/components/messaging/MessageComposer.tsx:161 | (investigate) |
| BUILD? | POST | `/user-roles` | apps/portal/src/components/onboarding/steps/imports/hooks/useStaffImportSubmit.ts:52 | (investigate) |
| BUILD? | GET | `/feature-catalog` | apps/portal/src/components/owner/CustomPlanBuilder.tsx:23 | (investigate) |
| BUILD? | GET | `/parameter-catalog` | apps/portal/src/components/owner/CustomPlanBuilder.tsx:28 | (investigate) |
| BUILD? | GET | `/addon-catalog` | apps/portal/src/components/owner/CustomPlanBuilder.tsx:33 | (investigate) |
| BUILD? | GET | `/pricing-rules` | apps/portal/src/components/owner/CustomPlanBuilder.tsx:38 | (investigate) |
| BUILD? | PUT | `/schools/${schoolId}` | apps/portal/src/components/owner/SuspendSchoolDialog.tsx:68 | (investigate) |
| BUILD? | POST | `/audit-logs` | apps/portal/src/components/owner/SuspendSchoolDialog.tsx:72 | (investigate) |
| BUILD? | GET | `/billing/plan-instance` | apps/portal/src/components/parents/SubscriptionBillingView.tsx:21 | (investigate) |
| BUILD? | GET | `/grading/scale` | apps/portal/src/components/reports/GradeScaleSnapshot.tsx:23 | (investigate) |
| BUILD? | POST | `/upgrade-requests` | apps/portal/src/components/settings/UpgradeRequestDialog.tsx:58 | (investigate) |
| BUILD? | GET | `/user-roles/${staffId}` | apps/portal/src/components/staff/ManageRolesDialog.tsx:45 | (investigate) |
| BUILD? | PUT | `/user-roles/${staffId}` | apps/portal/src/components/staff/ManageRolesDialog.tsx:60 | (investigate) |
| BUILD? | POST | `/invitations/${invitationId}/resend` | apps/portal/src/components/staff/ResendInvitationDialog.tsx:52 | (investigate) |
| BUILD? | POST | `/auth/update-reauth-timestamp` | apps/portal/src/contexts/auth-helpers.ts:150 | (investigate) |
| BUILD? | PUT | `/departments/${id}` | apps/portal/src/hooks/queries/useStaff/departments.ts:74 | (investigate) |
| BUILD? | PUT | `/boarding/dormitories/${id}` | apps/portal/src/hooks/useBoarding/dormitories-rooms.ts:84 | (investigate) |
| BUILD? | GET | `/boarding/hostels?${params}` | apps/portal/src/hooks/useBoarding/stats-tertiary.ts:27 | (investigate) |
| BUILD? | POST | `/calendar/events/${eventId}/attendees` | apps/portal/src/hooks/useCalendarEvents.ts:243 | (investigate) |
| BUILD? | DELETE | `/admin/email-whitelist/${id}` | apps/portal/src/hooks/useEmailWhitelist.ts:90 | (investigate) |
| BUILD? | POST | `/notifications/send-report-card` | apps/portal/src/hooks/useNotifications.ts:228 | (investigate) |
| BUILD? | DELETE | `/tenants/${id}` | apps/portal/src/hooks/useTenants.ts:131 | (investigate) |
| BUILD? | GET | `/integrations/provider/microsoft_teams` | apps/portal/src/integrations/teams/TeamsIntegration.tsx:31 | (investigate) |
| BUILD? | PATCH | `/organization/schools/${schoolId}` | apps/portal/src/lib/api/admin/dashboard.ts:147 | (investigate) |
| BUILD? | PATCH | `/integrations/${id}` | apps/portal/src/lib/api/admin/dashboard.ts:218 | (investigate) |
| BUILD? | PATCH | `/organization/schools/${schoolId}` | apps/portal/src/lib/api/admin/school-settings.ts:56 | (investigate) |
| BUILD? | POST | `/organization/${tenantId}/config` | apps/portal/src/lib/api/admin/school-settings.ts:126 | (investigate) |
| BUILD? | PATCH | `/academic/research-projects/${existingId}` | apps/portal/src/lib/api/admin/school-settings.ts:226 | (investigate) |
| BUILD? | POST | `/academic/research-projects` | apps/portal/src/lib/api/admin/school-settings.ts:228 | (investigate) |
| BUILD? | DELETE | `/academic/research-projects/${id}` | apps/portal/src/lib/api/admin/school-settings.ts:236 | (investigate) |
| BUILD? | POST | `/alumni/donations/${donationId}/thank-you` | apps/portal/src/lib/api/alumni.ts:159 | (investigate) |
| BUILD? | POST | `/analytics/risk/alerts/${alertId}/acknowledge` | apps/portal/src/lib/api/analytics/risk-and-advanced.ts:96 | (investigate) |
| BUILD? | POST | `/analytics/risk/alerts/${alertId}/resolve` | apps/portal/src/lib/api/analytics/risk-and-advanced.ts:103 | (investigate) |
| BUILD? | POST | `/analytics/risk/alerts/${alertId}/dismiss` | apps/portal/src/lib/api/analytics/risk-and-advanced.ts:107 | (investigate) |
| BUILD? | GET | `/analytics/charts/student-performance` | apps/portal/src/lib/api/analytics/risk-and-advanced.ts:273 | (investigate) |
| BUILD? | GET | `/analytics/charts/enrollment` | apps/portal/src/lib/api/analytics/risk-and-advanced.ts:288 | (investigate) |
| BUILD? | DELETE | `/storage/delete` | apps/portal/src/lib/api/assignments/extended.ts:103 | (investigate) |
| BUILD? | DELETE | `/assignments/reminders/${reminderId}` | apps/portal/src/lib/api/assignments/extended.ts:154 | (investigate) |
| BUILD? | POST | `/onboarding/init-standalone` | apps/portal/src/lib/api/auth/core.ts:74 | (investigate) |
| BUILD? | POST | `/onboarding/init-group` | apps/portal/src/lib/api/auth/core.ts:78 | (investigate) |
| BUILD? | GET | `/invitations/${token}` | apps/portal/src/lib/api/auth/invitations.ts:20 | (investigate) |
| BUILD? | GET | `/tenants/${tenantId}/email-whitelist` | apps/portal/src/lib/api/auth/invitations.ts:48 | (investigate) |
| BUILD? | POST | `/tenants/${entry.tenant_id}/email-whitelist` | apps/portal/src/lib/api/auth/invitations.ts:52 | (investigate) |
| BUILD? | DELETE | `/email-whitelist/${id}` | apps/portal/src/lib/api/auth/invitations.ts:55 | (investigate) |
| BUILD? | PATCH | `/finance/bank-transfers/${requestId}/${action}` | apps/portal/src/lib/api/bank-transfer.ts:57 | (investigate) |
| BUILD? | POST | `/finance/payment-events` | apps/portal/src/lib/api/bank-transfer.ts:68 | (investigate) |
| BUILD? | PATCH | `/disciplinary/actions/${id}/complete` | apps/portal/src/lib/api/behavior.ts:186 | (investigate) |
| BUILD? | POST | `/communication/messages/broadcast` | apps/portal/src/lib/api/communication/extended-messaging.ts:92 | (investigate) |
| BUILD? | POST | `/communication/messages/parent-to-school` | apps/portal/src/lib/api/communication/extended-messaging.ts:122 | (investigate) |
| BUILD? | DELETE | `/communication/workflows/${workflowId}` | apps/portal/src/lib/api/communication/integrations-and-workflows.ts:130 | (investigate) |
| BUILD? | POST | `/communication/notifications/update-statuses` | apps/portal/src/lib/api/communication/integrations-and-workflows.ts:182 | (investigate) |
| BUILD? | POST | `/communication/delivery/${notificationId}/retry` | apps/portal/src/lib/api/communication/integrations-and-workflows.ts:239 | (investigate) |
| BUILD? | GET | `/communication/sandbox` | apps/portal/src/lib/api/communication/integrations-and-workflows.ts:258 | (investigate) |
| BUILD? | POST | `/communication/sandbox` | apps/portal/src/lib/api/communication/integrations-and-workflows.ts:263 | (investigate) |
| BUILD? | DELETE | `/admin/contract-overrides/${id}` | apps/portal/src/lib/api/contractOverrides.ts:101 | (investigate) |
| BUILD? | POST | `/conversations` | apps/portal/src/lib/api/conversations.ts:81 | (investigate) |
| BUILD? | POST | `/conversations/${conversationId}/participants` | apps/portal/src/lib/api/conversations.ts:120 | (investigate) |
| BUILD? | DELETE | `/conversations/${conversationId}/participants/${userId}` | apps/portal/src/lib/api/conversations.ts:127 | (investigate) |
| BUILD? | POST | `/conversations/parent-teacher/${conversationId}/close` | apps/portal/src/lib/api/conversations.ts:246 | (investigate) |
| BUILD? | GET | `/conversations/available-teachers` | apps/portal/src/lib/api/conversations.ts:250 | (investigate) |
| BUILD? | POST | `/students/create-with-profile` | apps/portal/src/lib/api/data-ops.ts:100 | (investigate) |
| BUILD? | POST | `/data/import/log` | apps/portal/src/lib/api/data-ops.ts:116 | (investigate) |
| BUILD? | DELETE | `/documents/${id}` | apps/portal/src/lib/api/documents.ts:147 | (investigate) |
| BUILD? | POST | `/documents/${documentId}/log-access` | apps/portal/src/lib/api/documents.ts:177 | (investigate) |
| BUILD? | PATCH | `/events/attendees/${attendeeId}` | apps/portal/src/lib/api/events.ts:161 | (investigate) |
| BUILD? | DELETE | `/events/reminders/${reminderId}` | apps/portal/src/lib/api/events.ts:266 | (investigate) |
| BUILD? | POST | `/exams/practice-tests/results` | apps/portal/src/lib/api/exams/reports.ts:239 | (investigate) |
| BUILD? | POST | `/finance/households/${householdId}/students` | apps/portal/src/lib/api/financial/gateway-settings.ts:239 | (investigate) |
| BUILD? | PATCH | `/finance/receipts/${receiptId}/verify` | apps/portal/src/lib/api/financial/payments.ts:130 | (investigate) |
| BUILD? | POST | `/grades/assessments/${assessmentId}/reject-notify` | apps/portal/src/lib/api/grades/assessments.ts:209 | (investigate) |
| BUILD? | POST | `/grades/scale-settings` | apps/portal/src/lib/api/grades/reports.ts:215 | (investigate) |
| BUILD? | DELETE | `${resourcePath}/${id}` | apps/portal/src/lib/api/index.ts:159 | (investigate) |
| BUILD? | DELETE | `/lms/materials/${materialId}/file` | apps/portal/src/lib/api/lms/extended.ts:65 | (investigate) |
| BUILD? | DELETE | `/lms/materials/${materialId}` | apps/portal/src/lib/api/lms/extended.ts:73 | (investigate) |
| BUILD? | DELETE | `/lms/materials/${id}` | apps/portal/src/lib/api/lms/materials.ts:65 | (investigate) |
| BUILD? | POST | `/messages/${id}/unread` | apps/portal/src/lib/api/messages.ts:82 | (investigate) |
| BUILD? | POST | `/messages/${id}/archive` | apps/portal/src/lib/api/messages.ts:86 | (investigate) |
| BUILD? | POST | `/messages/opt-ins/${userId}` | apps/portal/src/lib/api/messages.ts:171 | (investigate) |
| BUILD? | POST | `/notifications/preferences` | apps/portal/src/lib/api/notifications.ts:208 | (investigate) |
| BUILD? | POST | `/onboarding/invitation-profile` | apps/portal/src/lib/api/onboarding-reference.ts:104 | (investigate) |
| BUILD? | POST | `/owner/billing/overage-invoice` | apps/portal/src/lib/api/owner/billing-and-plans.ts:48 | (investigate) |
| BUILD? | GET | `/owner/schools/${schoolId}/eligible-principals` | apps/portal/src/lib/api/owner/billing-and-plans.ts:137 | (investigate) |
| BUILD? | POST | `/owner/principal-transfer-requests` | apps/portal/src/lib/api/owner/billing-and-plans.ts:147 | (investigate) |
| BUILD? | POST | `/users/${userId}/notification-preferences` | apps/portal/src/lib/api/parent/dashboard.ts:171 | (investigate) |
| BUILD? | PUT | `/platform/changelog` | apps/portal/src/lib/api/platform/dashboard.ts:52 | (investigate) |
| BUILD? | DELETE | `/platform/custom-reports/${reportId}` | apps/portal/src/lib/api/platform/directory-and-reports.ts:154 | (investigate) |
| BUILD? | POST | `/platform/tenants/${tenantId}/suspend` | apps/portal/src/lib/api/platform/revenue.ts:131 | (investigate) |
| BUILD? | PUT | `/platform/maintenance-mode` | apps/portal/src/lib/api/platform/revenue.ts:255 | (investigate) |
| BUILD? | PATCH | `/platform/rate-limits/${id}` | apps/portal/src/lib/api/platform/revenue.ts:268 | (investigate) |
| BUILD? | POST | `/preprimary/students/${studentId}/daily-report` | apps/portal/src/lib/api/preprimary.ts:174 | (investigate) |
| BUILD? | POST | `/preprimary/students/${params.studentId}/milestone-progress` | apps/portal/src/lib/api/preprimary.ts:237 | (investigate) |
| BUILD? | POST | `/primary/students/${studentId}/reading-assessment` | apps/portal/src/lib/api/primary.ts:54 | (investigate) |
| BUILD? | PATCH | `/staff/leave-requests/${requestId}/approve` | apps/portal/src/lib/api/principal-portal/approvals.ts:26 | (investigate) |
| BUILD? | PATCH | `/staff/leave-requests/${requestId}/deny` | apps/portal/src/lib/api/principal-portal/approvals.ts:30 | (investigate) |
| BUILD? | POST | `/principal/approvals/leave-requests/${requestId}/deny` | apps/portal/src/lib/api/principal.ts:217 | (investigate) |
| BUILD? | POST | `/errors/frontend` | apps/portal/src/lib/api/profile.ts:145 | (investigate) |
| BUILD? | PATCH | `/reports/templates/${id}` | apps/portal/src/lib/api/reports.ts:226 | (investigate) |
| BUILD? | DELETE | `/reports/templates/${id}` | apps/portal/src/lib/api/reports.ts:230 | (investigate) |
| BUILD? | DELETE | `/rubrics/${id}` | apps/portal/src/lib/api/rubrics.ts:103 | (investigate) |
| BUILD? | POST | `/security/settings` | apps/portal/src/lib/api/sessions/core.ts:134 | (investigate) |
| BUILD? | POST | `/security/error-logs/${errorId}/resolve` | apps/portal/src/lib/api/sessions/core.ts:223 | (investigate) |
| BUILD? | DELETE | `/security/mfa/methods/${mfaId}` | apps/portal/src/lib/api/sessions/core.ts:273 | (investigate) |
| BUILD? | POST | `/security/sessions/${userId}/delete` | apps/portal/src/lib/api/sessions/extended.ts:109 | (investigate) |
| BUILD? | POST | `/security/sessions/${userId}/sign-out-all` | apps/portal/src/lib/api/sessions/extended.ts:113 | (investigate) |
| BUILD? | POST | `/security/sessions/${sessionId}/activity` | apps/portal/src/lib/api/sessions/extended.ts:117 | (investigate) |
| BUILD? | POST | `/security/sessions/${userId}/revoke-all` | apps/portal/src/lib/api/sessions/extended.ts:207 | (investigate) |
| BUILD? | DELETE | `/security/devices/trusted/${deviceId}` | apps/portal/src/lib/api/sessions/mfa-and-devices.ts:79 | (investigate) |
| BUILD? | POST | `/security/login-attempts` | apps/portal/src/lib/api/sessions/mfa-and-devices.ts:122 | (investigate) |
| BUILD? | DELETE | `/security/login-attempts/${userId}` | apps/portal/src/lib/api/sessions/mfa-and-devices.ts:134 | (investigate) |
| BUILD? | DELETE | `/security/ip-whitelist/${id}` | apps/portal/src/lib/api/sessions/mfa-and-devices.ts:164 | (investigate) |
| BUILD? | POST | `/security/audit-events/${eventId}/resolve` | apps/portal/src/lib/api/sessions/mfa-and-devices.ts:215 | (investigate) |
| BUILD? | POST | `/imports/course-units` | apps/portal/src/lib/api/settings/activities-and-admin.ts:84 | (investigate) |
| BUILD? | POST | `/settings/system` | apps/portal/src/lib/api/settings/core.ts:220 | (investigate) |
| BUILD? | PATCH | `/organization/schools/${schoolId}` | apps/portal/src/lib/api/settings/core.ts:231 | (investigate) |
| BUILD? | POST | `/auth/signup-intents/send-resume` | apps/portal/src/lib/api/settings/country-and-signup.ts:142 | (investigate) |
| BUILD? | PATCH | `/settings/ai/detailed` | apps/portal/src/lib/api/settings/integrations.ts:274 | (investigate) |
| BUILD? | DELETE | `/sms/templates/${id}` | apps/portal/src/lib/api/sms.ts:100 | (investigate) |
| BUILD? | GET | `/invitations` | apps/portal/src/lib/api/staff/departments.ts:194 | (investigate) |
| BUILD? | DELETE | `/storage/file` | apps/portal/src/lib/api/storage.ts:46 | (investigate) |
| BUILD? | PATCH | `/students/${profileId}/class` | apps/portal/src/lib/api/student-import.ts:136 | (investigate) |
| BUILD? | POST | `/users/notification-preferences` | apps/portal/src/lib/api/student-portal/communication.ts:211 | (investigate) |
| BUILD? | GET | `/academic/materials/by-courses` | apps/portal/src/lib/api/students/pages-extended.ts:58 | (investigate) |
| BUILD? | PATCH | `/exams/timetable/slots/${existingId}` | apps/portal/src/lib/api/teacher/assessments-and-grades.ts:290 | (investigate) |
| BUILD? | POST | `/exams/timetable/slots` | apps/portal/src/lib/api/teacher/assessments-and-grades.ts:292 | (investigate) |
| BUILD? | DELETE | `/exams/timetable/slots/${slotId}` | apps/portal/src/lib/api/teacher/assessments-and-grades.ts:297 | (investigate) |
| BUILD? | DELETE | `/teacher/materials/${params.materialId}` | apps/portal/src/lib/api/teacher/classes-and-materials.ts:128 | (investigate) |
| BUILD? | DELETE | `/organization/billing/payment-methods/${id}` | apps/portal/src/lib/api/tenant/billing.ts:103 | (investigate) |
| BUILD? | POST | `/organization/billing/payment-methods/${id}/set-default` | apps/portal/src/lib/api/tenant/billing.ts:107 | (investigate) |
| BUILD? | POST | `/organization/plan/upgrade` | apps/portal/src/lib/api/tenant/billing.ts:118 | (investigate) |
| BUILD? | POST | `/organization/plan/downgrade` | apps/portal/src/lib/api/tenant/billing.ts:122 | (investigate) |
| BUILD? | POST | `/organization/transfer-requests/${requestId}/decide` | apps/portal/src/lib/api/tenant/billing.ts:288 | (investigate) |
| BUILD? | PATCH | `/organization/feature-flags/${id}/toggle` | apps/portal/src/lib/api/tenant/plans.ts:132 | (investigate) |
| BUILD? | PATCH | `/users/${userId}/locale-preference` | apps/portal/src/lib/api/tenant/plans.ts:212 | (investigate) |
| BUILD? | POST | `/university/exams/periods` | apps/portal/src/lib/api/tertiary-exams.ts:82 | (investigate) |
| BUILD? | GET | `/university/exams/registrations` | apps/portal/src/lib/api/tertiary-exams.ts:91 | (investigate) |
| BUILD? | GET | `/university/exams/venues` | apps/portal/src/lib/api/tertiary-exams.ts:128 | (investigate) |
| BUILD? | POST | `/university/exams/venues` | apps/portal/src/lib/api/tertiary-exams.ts:133 | (investigate) |
| BUILD? | GET | `/university/course-offerings` | apps/portal/src/lib/api/tertiary.ts:153 | (investigate) |
| BUILD? | DELETE | `/timetables/class/${classId}/clear` | apps/portal/src/lib/api/timetable/entries.ts:73 | (investigate) |
| BUILD? | PATCH | `/university/chair/sections/${sectionId}` | apps/portal/src/lib/api/university/dashboards.ts:59 | (investigate) |
| BUILD? | POST | `/university/chair/sections` | apps/portal/src/lib/api/university/dashboards.ts:63 | (investigate) |
| BUILD? | POST | `/auth/otp/mark-phone-verified` | apps/portal/src/lib/auth/otpService.ts:126 | (investigate) |
| BUILD? | POST | `/security/sensitive-action-log` | apps/portal/src/lib/auth/reauth.ts:113 | (investigate) |
| BUILD? | POST | `/academic/enrollment/repeat` | apps/portal/src/lib/enrollmentHistory.ts:121 | (investigate) |
| BUILD? | POST | `/academic/enrollment/exit` | apps/portal/src/lib/enrollmentHistory.ts:144 | (investigate) |
| BUILD? | PATCH | `/sync/${table}/${data.id}` | apps/portal/src/lib/offline/sync-service.ts:188 | (investigate) |
| BUILD? | DELETE | `/sync/${table}/${data.id}` | apps/portal/src/lib/offline/sync-service.ts:191 | (investigate) |
| BUILD? | GET | `/currency-rates` | apps/portal/src/lib/payments/currency.ts:54 | (investigate) |
| BUILD? | PATCH | `/payments/${transactionId}` | apps/portal/src/lib/payments/gateways/stripe-gateway.ts:153 | (investigate) |
| BUILD? | POST | `/students/${studentId}/auto-enroll-core` | apps/portal/src/lib/subjects.ts:238 | (investigate) |
| BUILD? | POST | `/students/create-with-profile` | apps/portal/src/lib/testDataGenerator.ts:80 | (investigate) |
| BUILD? | PATCH | `/settings/tenants` | apps/portal/src/pages/admin/hooks/useSchoolSettingsConfig.ts:63 | (investigate) |
| BUILD? | POST | `/principal/assign-hod` | apps/portal/src/pages/principal/HODAuditTool.tsx:68 | (investigate) |
| BUILD? | GET | `/analytics/kcse/${year}` | apps/portal/src/pages/secondary/KCSEAnalytics.tsx:31 | (investigate) |
| BUILD? | POST | `/tvet/logbook-entries` | apps/portal/src/pages/tvet/AttachmentLogbooks.tsx:68 | (investigate) |
