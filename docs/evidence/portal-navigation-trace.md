# P1-56 teacher navigation trace (2026-12-22)

Derived from source by `apps/portal/src/tests/portal-navigation/screen-operations.mjs`; the same result is declared in
`capability-projection/teacherDeclarations.*.ts` and checked by `teacherEntries.declarations.test.ts`. The operations are the
calls a screen's hooks and handlers can make, not an observed request log. Shared shell calls (session, layout) are not
counted. `components/AppSidebar.tsx` is imported only by its test; the mounted sidebar is `components/layout/AppSidebar.tsx`,
which draws the useRoleNavigation entries. A "teacher entry" is every entry of the teaching block of useRoleNavigation, the
`// Teacher` block of the two sidebars, and each bottom-bar entry a teacher is offered.

Release-build rule: a teaching entry (`/teacher/*`, `/grades/class-entry`) is gated for everyone; a shared entry only in the
menu of someone whose role rows are all teacher. "Release build" below is the teacher's view. A call counts as the screen's
own, including the capability read (`GET /me/capabilities`), as in `docs/security/inventories/portal-release-calls.json`; the
shared session transport does not. No declared operation is a deny-only catalogue entry. To regenerate the declarations run
`node apps/portal/src/tests/portal-navigation/generate-declarations.mjs`.

| Entry | Drawn by | Screen | Operations (uncatalogued) | Release build |
| --- | --- | --- | --- | --- |
| `/teacher/home` | useRoleNavigation | `pages/teacher/TeacherHome.tsx` | 10 (10) | hidden |
| `/teacher/my-classes` | useRoleNavigation, AppSidebar, IconSidebar | `pages/teacher/MyClasses.tsx` | 4 (4) | hidden |
| `/teacher/attendance` | useRoleNavigation | `pages/teacher/TeacherAttendance.tsx` | 9 (9) | hidden |
| `/teacher/attendance/configured` | useRoleNavigation | `pages/attendance/ConfiguredSessionMark.tsx` | 10 (4) | hidden |
| `/teacher/assessments` | useRoleNavigation, AppSidebar | `pages/teacher/TeacherAssessments.tsx` | 9 (9) | hidden |
| `/academic/assessment-definitions` | useRoleNavigation | `pages/academic/AssessmentDefinitionsPage.tsx` | 9 (7) | hidden |
| `/teacher/grade-entry` | useRoleNavigation | `pages/teacher/GradeEntry.tsx` | 5 (5) | hidden |
| `/grades/class-entry` | useRoleNavigation | `pages/grades/GradeEntry.tsx` | 6 (3) | hidden |
| `/teacher/materials` | useRoleNavigation, AppSidebar, IconSidebar | `pages/teacher/Materials.tsx` | 7 (7) | hidden |
| `/teacher/timetable` | useRoleNavigation | `pages/teacher/TeacherTimetable.tsx` | 2 (2) | hidden |
| `/teacher/messages` | useRoleNavigation | `pages/teacher/TeacherMessages.tsx` | 21 (21) | hidden |
| `/teacher/analytics` | useRoleNavigation | `pages/teacher/TeacherAnalytics.tsx` | 6 (6) | hidden |
| `/attendance/tracker` | AppSidebar, IconSidebar | `pages/attendance/AttendanceTracker.tsx` | 7 (7) | hidden |
| `/grades/manager` | AppSidebar, IconSidebar, BottomNav, BottomNavigation | `pages/grades/GradesManager.tsx` | 15 (10) | hidden |
| `/calendar` | AppSidebar | `pages/Calendar.tsx` | 11 (11) | hidden |
| `/communication` | AppSidebar | `pages/Communication.tsx` | 32 (32) | hidden |
| `/dashboard` | BottomNav, BottomNavigation | `pages/Dashboard.tsx` | 9 (9) | hidden |
| `/students` | BottomNav, BottomNavigation | `pages/Students.tsx` | 31 (31) | hidden |
| `/settings` | BottomNav, BottomNavigation | `pages/Settings.tsx` | 50 (50) | hidden |

## Operations per entry

`requirement` is the release-catalogue requirement; `-` is uncatalogued.

### /teacher/home

- `AssessmentsReadController_findAll` -
- `AttendanceStatsController_getTeacherStats` -
- `GradesTeacherStatsController_getAssessmentStats` -
- `GradesTeacherStatsController_getClassPerformance` -
- `OrganizationDetailController_getDetailedConfig` -
- `StaffByUserController_findByUserId` -
- `TeacherActivityController_getActivityFeed` -
- `TeacherClassCountsController_getStudentCountForClasses` -
- `TeacherClassesController_getTeacherClasses` -
- `TimetableEntriesController_getTeacherSchedule` -

### /teacher/my-classes

- `StaffByUserController_findByUserId` -
- `TeacherClassCountsController_getStudentCountForClasses` -
- `TeacherClassesController_getClassRoster` -
- `TeacherClassesController_getTeacherClasses` -

### /teacher/attendance

- `AttendanceController_findAllRecords` -
- `AttendanceController_removeRecord` -
- `AttendanceController_updateRecord` -
- `AttendanceWriteController_bulkUpsertEntries` -
- `AttendanceWriteController_createRecord` -
- `AuthController_checkPermission` -
- `OrganizationDetailController_getDetailedConfig` -
- `SecurityEventsController_logEvent` -
- `TimetableEntriesController_getTeacherSchedule` -

### /teacher/attendance/configured

- `AttendanceConfiguredCommitController_commit` BP-ATTENDANCE-COMMIT-001
- `AttendanceConfiguredSessionController_get` BP-ATTENDANCE-PROJECTION-001
- `AttendanceConfiguredSessionController_open` BP-ATTENDANCE-SESSION-001
- `AttendanceConfiguredSessionController_roster` BP-ATTENDANCE-PROJECTION-001
- `AttendanceCorrectionController_correct` BP-ATTENDANCE-CORRECT-001
- `AttendanceMarkableClassesController_findMarkableClasses` -
- `AttendancePolicyController_current` BP-ATTENDANCE-POLICY-001
- `ClassesController_findAll` -
- `OrganizationDetailController_getDetailedConfig` -
- `UxJourneysCapabilitiesController_project` -

### /teacher/assessments

- `AssessmentsController_create` -
- `AssessmentsController_remove` -
- `AssessmentsReadController_findAll` -
- `AuthController_checkPermission` -
- `OrganizationDetailController_getDetailedConfig` -
- `SecurityEventsController_logEvent` -
- `TeacherClassesController_getTeacherClasses` -
- `TeacherController_getCurrentTerm` -
- `TeacherController_getStaffRecord` -

### /academic/assessment-definitions

- `AcademicAssessmentAssignmentsController_holders` -
- `AcademicAssessmentAssignmentsController_mine` -
- `AcademicAssessmentAssignmentsController_school` -
- `AcademicAssessmentPolicyController_listPolicies` -
- `AcademicAssessmentReadController_list` -
- `AcademicAssessmentReadController_versions` -
- `AcademicStructureController_change` BP-ASSESSMENT-DEFINE-001
- `AcademicStructureController_define` BP-ASSESSMENT-DEFINE-001
- `UxJourneysCapabilitiesController_project` -

### /teacher/grade-entry

- `AssessmentsReadController_findAll` -
- `GradesAssessmentReadsController_gradeCountsByAssessment` -
- `TeacherClassesController_getClassStudentCount` -
- `TeacherController_getCurrentTerm` -
- `TimetableEntriesController_getTeacherSchedule` -

### /grades/class-entry

- `AcademicPublicationBulkController_confirm` -
- `AcademicPublicationBulkController_preview` -
- `AcademicPublicationGradesController_draftCohort` BP-GRADE-DRAFT-001
- `AcademicPublicationGradesController_saveDraft` BP-GRADE-DRAFT-001
- `AcademicPublicationGradesController_submit` BP-GRADE-SUBMIT-001
- `AssessmentsReadController_findOne` -

### /teacher/materials

- `AuthController_checkPermission` -
- `CourseMaterialsWriteController_create` -
- `LmsMaterialsController_deleteMaterial` -
- `LmsMaterialsWriteController_getDownloadUrl` -
- `TeacherAnalyticsController_getTeacherMaterials` -
- `TeacherClassesController_getTeacherClasses` -
- `TeacherController_getStaffRecord` -

### /teacher/timetable

- `OrganizationDetailController_getDetailedConfig` -
- `TimetableEntriesController_getTeacherSchedule` -

### /teacher/messages

- `AiController_getSettings` -
- `AiController_suggestMessage` -
- `AuthController_checkPermission` -
- `CommunicationController_deleteMessage` -
- `CommunicationController_sendMessage` -
- `CommunicationMessagesReadController_getMessages` -
- `EntitlementsQuotaController_checkQuota` -
- `EntitlementsQuotaController_getCurrentUsage` -
- `EntitlementsQuotaController_incrementUsage` -
- `FinanceGatewaySettingsController_getMpesa` -
- `NotificationsSentController_listSent` -
- `SecurityEventsController_logEvent` -
- `SettingsIntegrationsController_findSmsSettings` -
- `SettingsIntegrationsController_findWhatsappSettings` -
- `SmsController_sendBulkSms` -
- `SmsController_sendSms` -
- `TeacherAnalyticsController_getAllParents` -
- `TeacherClassesController_getClassParents` -
- `TeacherClassesController_getMyClasses` -
- `UNPUBLISHED GET /integrations/provider/airtel` -
- `UNPUBLISHED GET /integrations/provider/mtn` -

### /teacher/analytics

- `AssessmentsReadController_findAll` -
- `GradesAssessmentReadsController_gradesByAssessments` -
- `StaffByUserController_findByUserId` -
- `TeacherAnalyticsController_getAnalyticsClasses` -
- `TeacherClassesController_getClassEnrollments` -
- `TeacherStatsController_getAssignmentStats` -

### /attendance/tracker

- `AttendanceController_findAllRecords` -
- `AttendanceController_removeRecord` -
- `AttendanceController_updateRecord` -
- `AttendanceWriteController_bulkUpsertEntries` -
- `AttendanceWriteController_createRecord` -
- `AuthController_checkPermission` -
- `SecurityEventsController_logEvent` -

### /grades/manager

- `AcademicPublicationAppealsController_file` -
- `AcademicPublicationAppealsController_resolve` -
- `AcademicPublicationPublicationController_correct` BP-GRADE-CORRECT-001
- `AcademicPublicationPublicationController_publish` BP-GRADE-PUBLISH-001
- `AcademicPublicationPublicationController_withdraw` BP-GRADE-WITHDRAW-001
- `AcademicPublicationReadsController_history` BP-GRADE-APPROVE-001
- `AcademicPublicationReadsController_listPublished` BP-GRADE-PUBLISH-001
- `AssessmentsReadController_findAll` -
- `GpaProjectionController_current` -
- `GpaProjectionController_publish` -
- `GpaRuleController_activateRule` -
- `GpaRuleController_currentRule` -
- `GradingScaleVersionController_activateVersion` -
- `GradingScaleVersionController_currentVersion` -
- `UNPUBLISHED GET /grades/transcript-readiness/gpa` -

### /calendar

- `AuthController_checkPermission` -
- `CalendarController_createEvent` -
- `CalendarController_deleteEvent` -
- `CalendarController_updateEvent` -
- `CalendarEventsReadController_getEvents` -
- `CalendarSettingsController_getSettings` -
- `ClassesController_findAll` -
- `DepartmentsController_findAll` -
- `MiscCalendarAttendeesController_addAttendees` -
- `OrganizationDetailController_getDetailedConfig` -
- `SecurityEventsController_logEvent` -

### /communication

- `AuthController_checkPermission` -
- `BillingPlansController_getPlanTier` -
- `ClassesController_findAll` -
- `CommunicationApprovalsController_list` -
- `CommunicationApprovalsController_review` -
- `CommunicationSettingsController_getInstitutionLevel` -
- `CommunicationSettingsController_getSettings` -
- `CommunicationSettingsController_listPermissions` -
- `CommunicationSettingsController_saveSettings` -
- `CommunicationSettingsController_upsertPermission` -
- `CommunicationsController_attach` -
- `CommunicationsController_createDraft` -
- `CommunicationsController_remove` -
- `CommunicationsController_send` -
- `CommunicationsPagesController_findPage` -
- `DepartmentsController_findAll` -
- `EntitlementsController_getEntitlementsForTenant` -
- `EntitlementsQuotaController_logDenial` -
- `EntitlementsSubscriptionController_getActivePlans` -
- `EntitlementsSubscriptionController_getPlanFeatures` -
- `EntitlementsSubscriptionController_getTenantSubscription` -
- `FinanceMessageTemplatesController_create` -
- `FinanceMessageTemplatesController_list` -
- `FinanceMessageTemplatesController_remove` -
- `FinanceMessageTemplatesController_update` -
- `HodController_capabilities` -
- `OrganizationBillingController_upgradePlan` -
- `SecurityEventsController_logEvent` -
- `UNPUBLISHED GET /communications/recipients/parents` -
- `UNPUBLISHED GET /communications/recipients/staff` -
- `UNPUBLISHED GET /communications/recipients/students` -
- `UxJourneysCapabilitiesController_project` -

### /dashboard

- `BillingPlansController_getPlanTier` -
- `EntitlementsController_getEntitlementsForTenant` -
- `EntitlementsQuotaController_logDenial` -
- `EntitlementsSubscriptionController_getActivePlans` -
- `EntitlementsSubscriptionController_getPlanFeatures` -
- `EntitlementsSubscriptionController_getTenantSubscription` -
- `HodController_capabilities` -
- `OrganizationBillingController_upgradePlan` -
- `UxJourneysCapabilitiesController_project` -

### /students

- `AcademicController_findAllYears` -
- `AuthController_checkPermission` -
- `BillingPlansController_getPlanTier` -
- `ClassesController_findAll` -
- `ClassesController_findOne` -
- `EnrollmentsClassQueriesController_getActiveCount` -
- `EnrollmentsController_checkExisting` -
- `EnrollmentsMutationsController_create` -
- `EntitlementsController_getEntitlementsForTenant` -
- `EntitlementsQuotaController_logDenial` -
- `EntitlementsSubscriptionController_getActivePlans` -
- `EntitlementsSubscriptionController_getPlanFeatures` -
- `EntitlementsSubscriptionController_getTenantSubscription` -
- `FeatureFlagsController_getAllFlags` -
- `FeatureFlagsController_updateFlag` -
- `HodController_capabilities` -
- `OrganizationBillingController_upgradePlan` -
- `OrganizationDetailController_getDetailedConfig` -
- `SecurityEventsController_logEvent` -
- `StudentsController_create` -
- `StudentsController_findAll` -
- `StudentsController_getStats` -
- `StudentsController_updateStatus` -
- `UNPUBLISHED GET /export/grades/csv?{*}` -
- `UNPUBLISHED GET /export/grades/excel?{*}` -
- `UNPUBLISHED GET /export/grades/pdf?{*}` -
- `UNPUBLISHED GET /export/students/csv?tenantId={*}` -
- `UNPUBLISHED GET /export/students/excel?tenantId={*}` -
- `UNPUBLISHED GET /export/students/pdf?tenantId={*}` -
- `UNPUBLISHED GET /platform/feature-flags` -
- `UxJourneysCapabilitiesController_project` -

### /settings

- `AnalyticsActivityController_getActivityFeed` -
- `AnalyticsMetricsController_calculateRealTimeUsage` -
- `AnalyticsMetricsController_fetchValidationRules` -
- `AnalyticsMetricsController_updateValidationRules` -
- `AuthController_checkPermission` -
- `BackupController_exportData` -
- `BackupController_getStatus` -
- `BillingPlansController_getActivePlan` -
- `BillingPlansController_getPlanTier` -
- `BillingUpgradeRequestsController_create` -
- `EntitlementsController_getEntitlementsForTenant` -
- `EntitlementsQuotaController_logDenial` -
- `EntitlementsSubscriptionController_getActivePlans` -
- `EntitlementsSubscriptionController_getPlanFeatures` -
- `EntitlementsSubscriptionController_getTenantSubscription` -
- `FinanceGatewaySettingsController_getMpesa` -
- `FinanceGatewaySettingsController_getStripe` -
- `FinanceGatewaySettingsController_setMpesa` -
- `FinanceGatewaySettingsController_setStripe` -
- `FinanceGatewaySettingsController_testMpesa` -
- `FinanceGatewaySettingsController_testStripe` -
- `HodController_capabilities` -
- `NotificationPreferencesController_getMyPreferences` -
- `NotificationPreferencesController_saveMyPreferences` -
- `OrganizationBillingController_cancelTransfer` -
- `OrganizationBillingController_upgradePlan` -
- `OrganizationConfigController_getCountryPreset` -
- `OrganizationController_getSchoolBasic` -
- `OrganizationReferenceController_getCountryPresets` -
- `OrganizationSchoolController_updateSchool` -
- `PlanTemplatesController_findAll` -
- `PlatformAdminController_getTransferRequests` -
- `SecurityController_terminateAllMySessions` -
- `SecurityController_terminateMyOtherSessions` -
- `SecurityController_terminateSession` -
- `SecurityEventsController_logEvent` -
- `SecurityOnpremController_getCurrentSession` -
- `SecurityOnpremController_getSessionDetails` -
- `SecurityPreferencesController_getPreferences` -
- `SecurityPreferencesController_updatePreferences` -
- `SettingsDataPrivacyController_requestDeletion` -
- `SettingsIntegrationsController_findSmsSettings` -
- `SettingsIntegrationsController_findWhatsappSettings` -
- `SettingsIntegrationsController_upsertSmsSettings` -
- `SettingsIntegrationsController_upsertWhatsappSettings` -
- `SettingsSystemController_upsertSystem` -
- `UNPUBLISHED GET /settings/system/backup_frequency` -
- `UsersController_getMyProfile` -
- `UsersController_updateMyProfile` -
- `UxJourneysCapabilitiesController_project` -

## J055 platform administrator invitation: NO-WORK

- Screen: `apps/portal/src/pages/identity/AdministratorInvitationPage.tsx:48` issues.
- Wire call: `apps/portal/src/lib/api/identity/administrator-invitation-api.ts:39-40`, `POST /platform/tenants/{tenantId}/administrator-invitations` with `Idempotency-Key`.
- Route: `apps/portal/src/routes/identity.routes.tsx:56`; release screen: `apps/portal/src/release/enabled-screens.ts:26`.
- Binding: `navOperationBindings.ts` (`/platform-admin/administrator-invitations` -> `BP-INVITATION-ISSUE-001`).
- Entry: `apps/portal/src/pages/tenancy-lifecycle/platform/PlatformTenantLifecyclePage.tsx:99`.
- Link shown once: `components/identity/InvitationLinkPanel.tsx` (component state only).
- Existing identity invitation screens: `pages/identity/IdentityInvitationsPage.tsx`, `pages/identity/IdentityAcceptInvitationPage.tsx`.
