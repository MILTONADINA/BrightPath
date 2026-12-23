# BrightPath: Route & Module Classification Inventory

> Multi-Surface Alignment — Route-Level Classification
> Date: 2026-03-20
> Author: Architecture Lead
> Status: Active

---

## Classification Key

Each route/module is classified into its **primary surface** and **UX profile**:

| Surface | Code | Description |
|---------|------|-------------|
| **MKT** | Marketing Website | Public-facing, SEO-critical, no auth required |
| **PRT** | Admin/Customer Portal | Browser-first admin workflows, desktop-optimized |
| **APP** | Operational App | Daily-use workflows in the iOS/Android phone app, mobile-first and offline-capable |
| **PLT** | Platform/Vendor Internal | BrightPath internal operations, platform admin |
| **SHR** | Shared / Cross-Surface | Used by multiple surfaces (auth, onboarding) |
| **DEP** | Deprecated / Dead | Should be removed or merged |

| UX Profile | Description |
|------------|-------------|
| **mobile-first** | Must work excellently on phones; candidate for installable app |
| **desktop-heavy** | High-density data, printing, bulk operations; web portal only |
| **either** | Works well on both; included in both portal and app |

---

## 1. Public Routes (Currently Unauthenticated)

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/` | Index.tsx | **MKT** | either | Landing page with pricing, features, CTAs. Must become SSR/static for SEO |
| `/privacy` | Privacy.tsx | **MKT** | either | Legal page — SEO required |
| `/terms` | Terms.tsx | **MKT** | either | Legal page — SEO required |
| `/security-info` | Security.tsx | **MKT** | either | Trust/security info — SEO helpful |
| `/contact` | Contact.tsx | **MKT** | either | Lead capture — SEO required |
| `/help` | Help.tsx | **MKT** | either | FAQ/help — SEO helpful |
| `/auth` | Auth.tsx | **SHR** | either | Login/signup entry point shared across surfaces |
| `/signup` | NewSignupFlow.tsx | **SHR** | either | Signup flow — shared |
| `/school-admin/signup` | SchoolAdminSignup.tsx | **PRT** | desktop-heavy | School admin signup with org setup |
| `/resume-signup` | ResumeSignup.tsx | **SHR** | either | Resume interrupted signup |
| `/reset-password` | ResetPassword.tsx | **SHR** | either | Password reset |
| `/verify-email` | (redirect) | **SHR** | either | Email verification |
| `/auth/callback` | AuthCallback.tsx | **SHR** | either | OAuth callback handler |
| `/accept-invitation` | AcceptInvitation.tsx | **SHR** | either | Staff/user invitation acceptance |
| `/setup-required` | SetupRequired.tsx | **SHR** | either | Setup instruction page |
| `/setup` | Setup.tsx | **PRT** | desktop-heavy | Initial tenant/profile setup |
| `/forbidden` | Forbidden.tsx | **SHR** | either | 403 error page |
| `*` (catch-all) | NotFound.tsx | **SHR** | either | 404 error page |

---

## 2. Onboarding Routes (Authenticated, Pre-Setup)

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/onboarding/school-admin` | OwnerOnboarding.tsx | **PRT** | desktop-heavy | Multi-step school/org setup wizard |
| `/onboarding/end-user` | EndUserOnboarding.tsx | **APP** | mobile-first | End-user activation and profile setup |
| `/onboarding/welcome` | Welcome.tsx | **SHR** | either | Welcome screen |
| `/onboarding/standalone/school` | StandaloneSchool.tsx | **PRT** | desktop-heavy | Standalone school setup |
| `/onboarding/group/organization` | GroupOrganization.tsx | **PRT** | desktop-heavy | Group/network setup |
| `/onboarding/group/schools` | GroupSchools.tsx | **PRT** | desktop-heavy | Add schools to group |

---

## 3. Teacher Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/teacher/home` | TeacherHome.tsx | **APP** | mobile-first | Daily dashboard — high frequency |
| `/teacher/my-classes` | MyClasses.tsx | **APP** | mobile-first | Class list — quick navigation |
| `/teacher/attendance` | TeacherAttendance.tsx | **APP** | mobile-first | Mark attendance — **#1 mobile workflow** |
| `/teacher/assessments` | TeacherAssessments.tsx | **APP** | either | Assessment management |
| `/teacher/grade-entry` | GradeEntry.tsx | **APP** | either | Grade entry — works on tablet+ |
| `/teacher/grade-entry/:id` | GradeEntryDetail.tsx | **APP** | either | Individual assessment grading |
| `/teacher/materials` | Materials.tsx | **APP** | either | Course materials |
| `/teacher/timetable` | TeacherTimetable.tsx | **APP** | mobile-first | Daily schedule — high frequency |
| `/teacher/messages` | TeacherMessages.tsx | **APP** | mobile-first | Messaging — high frequency |
| `/teacher/analytics` | TeacherAnalytics.tsx | **PRT** | desktop-heavy | Teaching analytics with charts |
| `/teacher/courses` | TeacherCoursesPage.tsx | **APP** | either | Course management |
| `/teacher/course-materials` | CourseMaterials.tsx | **APP** | either | Material publishing |
| `/teacher/assignment-reminders` | AssignmentReminderConfig.tsx | **PRT** | desktop-heavy | Configuration workflow |

---

## 4. Principal Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/principal/dashboard` | PrincipalDashboard.tsx | **APP** | either | Daily overview |
| `/principal/approvals` | Approvals.tsx | **APP** | mobile-first | Quick approval actions |
| `/principal/grade-release` | GradeRelease.tsx | **PRT** | desktop-heavy | Bulk grade release |
| `/principal/broadcast` | Broadcast.tsx | **APP** | either | Send communications |
| `/principal/reports` | PrincipalReports.tsx | **PRT** | desktop-heavy | Report generation |
| `/principal/hod-audit` | HODAuditTool.tsx | **PRT** | desktop-heavy | HOD audit tool |
| `/principal/courses` | CoursesManagement.tsx | **PRT** | desktop-heavy | Course administration |

---

## 5. Finance Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/finance/dashboard` | FinanceDashboard.tsx | **PRT** | desktop-heavy | Financial overview with charts |
| `/finance/fee-profiles` | FeeProfiles.tsx | **PRT** | desktop-heavy | Fee structure configuration |
| `/finance/invoices` | FinanceInvoices.tsx | **PRT** | desktop-heavy | Invoice management — bulk |
| `/finance/payments-receipts` | PaymentsReceipts.tsx | **PRT** | desktop-heavy | Payment tracking — data-heavy |
| `/finance/payments/:paymentId` | StaffPaymentStatusPage.tsx | **PRT** | desktop-heavy | Feature 19 one recorded payment (BP-STATEMENT-VIEW-001 grant); not in the release's enabled screens |
| `/finance/invoices/:invoiceId/report` | InvoiceReportPage.tsx | **PRT** | desktop-heavy | Feature 19 invoice report data and print (BP-STATEMENT-VIEW-001 grant); not in the release's enabled screens |
| `/finance/reconciliation` | Reconciliation.tsx | **PRT** | desktop-heavy | Bank reconciliation |
| `/finance/reports` | FinanceReports.tsx | **PRT** | desktop-heavy | Financial reporting |
| `/finance/analytics` | PaymentAnalytics.tsx | **PRT** | desktop-heavy | Payment analytics |
| `/finance/fee-structures` | FeeStructuresPage.tsx | **PRT** | desktop-heavy | Fee structure setup |
| `/finance/billing` | BillingDashboard.tsx | **PRT** | desktop-heavy | Billing dashboard |
| `/finance/student-summary` | StudentFinancialSummary.tsx | **PRT** | desktop-heavy | Per-student financials |
| `/finance/bank-accounts` | BankAccountsPage.tsx | **PRT** | desktop-heavy | Bank account management |
| `/finance/payment-gateways` | PaymentGatewaysPage.tsx | **PRT** | desktop-heavy | Gateway configuration |
| `/finance/subscription-billing` | SubscriptionBillingPage.tsx | **PRT** | desktop-heavy | Subscription management |
| `/finance/collection/fee-drafts` | collection/FeeDraftsPage.tsx | **PRT** | desktop-heavy | Feature 19 fee drafts and frozen versions; disabled until a release profile admits the row |
| `/finance/collection/issue` | collection/ObligationIssuePage.tsx | **PRT** | desktop-heavy | Feature 19 obligation batch issue and resume; disabled until admitted |
| `/finance/collection/settlements/:settlementId` | collection/SettlementAllocationPage.tsx | **PRT** | desktop-heavy | Feature 19 settlement allocation (settled vs unallocated); disabled until admitted |
| `/finance/collection/provider-operations` | collection/ProviderOperationsPage.tsx | **PRT** | desktop-heavy | Feature 19 provider intent reconciliation (operator); disabled, no provider admitted |

---

## 6. Parent Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/parent/home` | ParentHome.tsx | **APP** | mobile-first | Daily dashboard — **primary mobile user** |
| `/parent/child-grades` | ChildGrades.tsx | **APP** | mobile-first | View child's grades |
| `/parent/child-attendance` | ChildAttendance.tsx | **APP** | mobile-first | View child's attendance |
| `/parent/child-fees` | ChildFees.tsx | **APP** | mobile-first | Fee status and payment |
| `/parent/messages` | ParentMessages.tsx | **APP** | mobile-first | School communications |
| `/parent/profile` | ParentProfile.tsx | **APP** | mobile-first | Profile management |
| `/parent/consent` | ParentalConsentPage.tsx | **APP** | mobile-first | Consent forms |

---

## 7. Student Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/student/home` | StudentHome.tsx | **APP** | mobile-first | Daily dashboard — **primary mobile user** |
| `/student/grades` | StudentGrades.tsx | **APP** | mobile-first | My grades |
| `/student/attendance` | StudentAttendance.tsx | **APP** | mobile-first | My attendance |
| `/student/timetable` | StudentTimetable.tsx | **APP** | mobile-first | Daily schedule |
| `/student/materials` | StudentMaterials.tsx | **APP** | mobile-first | Learning materials |
| `/student/fees` | StudentFees.tsx | **APP** | mobile-first | Fee information |
| `/student/announcements` | StudentAnnouncements.tsx | **APP** | mobile-first | School announcements |
| `/student/assignments/:id` | StudentAssignmentDetail.tsx | **APP** | mobile-first | Assignment details |
| `/student/lms/quizzes/:quizId` | QuizNeedsConnectionPage.tsx | **APP** | mobile-first | Feature 69 online-only quiz (needs a connection; no timer) |
| `/student/lms/materials/:materialId/transcript` | TranscriptViewerPage.tsx | **APP** | mobile-first | Feature 69 transcript and print (print denied until authorized) |
| `/student/services` | StudentServicesPage.tsx | **APP** | mobile-first | Available services |
| `/student/guardians` | GuardiansManager.tsx | **APP** | either | Guardian management |
| `/student/disciplinary` | DisciplinaryManager.tsx | **APP** | either | Disciplinary records |
| `/student/counseling` | CounselingWelfarePage.tsx | **APP** | either | Counseling/welfare |
| `/student/stats` | StudentStatsDashboard.tsx | **APP** | either | Performance stats |

---

## 8. Admin / School Admin Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/dashboard` | Dashboard.tsx | **SHR** | either | Role-based routing hub |
| `/admin/dashboard` | AdminDashboard.tsx | **PRT** | desktop-heavy | Admin overview |
| `/admin/users-roles` | UsersRoles.tsx | **PRT** | desktop-heavy | User/role management |
| `/admin/school-settings` | SchoolSettings.tsx | **PRT** | desktop-heavy | School configuration |
| `/admin/academic-structure` | AcademicStructure.tsx | **PRT** | desktop-heavy | Academic setup |
| `/admin/enrollment` | Enrollment.tsx | **PRT** | desktop-heavy | Enrollment management |
| `/admin/integrations` | Integrations.tsx | **PRT** | desktop-heavy | Third-party integrations |
| `/admin/integrations/video` | VideoProviderProfile.tsx | **PRT** | desktop-heavy | Feature 72 video provider approval profile (read-only; no enable control) |
| `/admin/communications` | CommunicationsPolicies.tsx | **PRT** | desktop-heavy | Communication policies |
| `/admin/data-tools` | DataTools.tsx | **PRT** | desktop-heavy | Data import/export |
| `/admin/transport` | TransportManagement.tsx | **PRT** | desktop-heavy | Transport routes/fleet |
| `/admin/disciplinary` | DisciplinaryManagement.tsx | **PRT** | desktop-heavy | Disciplinary records |
| `/admin/activities` | ActivitiesManagement.tsx | **PRT** | desktop-heavy | Extracurricular activities |
| `/admin/boarding` | BoardingManagement.tsx | **PRT** | desktop-heavy | Boarding/dormitory |
| `/admin/rubrics` | RubricsManagement.tsx | **PRT** | desktop-heavy | Grading rubrics |
| `/admin/exams` | ExamManagement.tsx | **PRT** | desktop-heavy | Exam administration |
| `/admin/assets` | AssetManagement.tsx | **PRT** | desktop-heavy | Asset tracking |
| `/admin/subjects` | SubjectCatalog.tsx | **PRT** | desktop-heavy | Subject catalog |
| `/admin/automation` | AutomationWorkflows.tsx | **PRT** | desktop-heavy | Workflow automation |
| `/admin/webhooks` | WebhooksManagement.tsx | **PRT** | desktop-heavy | Webhook config |
| `/admin/api-keys` | APIKeysManagement.tsx | **PRT** | desktop-heavy | Legacy API-key metadata review and tenant-scoped revocation; no issuance or authentication |
| `/admin/error-logs` | ErrorLogs.tsx | **PRT** | desktop-heavy | Error monitoring |
| `/admin/templates` | CommunicationTemplates.tsx | **PRT** | desktop-heavy | Message templates |
| `/admin/report-templates` | ReportTemplates.tsx | **PRT** | desktop-heavy | Report templates |
| `/admin/payment-settings` | PaymentGatewaySettings.tsx | **PRT** | desktop-heavy | Payment gateway config |
| `/admin/broadcast-logs` | BroadcastLogs.tsx | **PRT** | desktop-heavy | Broadcast history |
| `/admin/usage` | UsageDashboard.tsx | **PRT** | desktop-heavy | Usage tracking |
| `/admin/activity-feed` | ActivityFeed.tsx | **PRT** | desktop-heavy | Activity log |
| `/admin/extracurricular` | ExtraCurricularActivities.tsx | **PRT** | desktop-heavy | Activities management |
| `/admin/events` | EventManagement.tsx | **PRT** | desktop-heavy | Event management |
| `/admin/calendar` | SchoolCalendar.tsx | **PRT** | either | School calendar |
| `/admin/fee-structures` | FeeStructureManagement.tsx | **PRT** | desktop-heavy | Fee setup |
| `/admin/guardians` | GuardianManagement.tsx | **PRT** | desktop-heavy | Guardian management |
| `/admin/academic-years` | AcademicYearManagement.tsx | **PRT** | desktop-heavy | Academic year setup |
| `/admin/grade-levels` | GradeLevelManagement.tsx | **PRT** | desktop-heavy | Grade level config |
| `/admin/classes` | ClassesManagement.tsx | **PRT** | desktop-heavy | Class management |
| `/admin/alumni` | AlumniManagement.tsx | **PRT** | desktop-heavy | Alumni records |
| `/admin/announcements` | AnnouncementsManagement.tsx | **PRT** | either | Announcement management |
| `/admin/documents` | DocumentManager.tsx | **PRT** | desktop-heavy | Document management |
| `/admin/student-import` | StudentBulkImport.tsx | **PRT** | desktop-heavy | Bulk student import |
| `/admin/houses` | HouseManagement.tsx | **PRT** | desktop-heavy | House/hostel management |
| `/admin/audit-logs` | AuditLogViewer.tsx | **PRT** | desktop-heavy | Audit trail |
| `/reports/exchange` | exchange/ExportsAndSubmissions.tsx | **PRT** | desktop-heavy | Feature 74 exports and submissions; online-only; NestJS capabilities deny-by-default |
| `/admin/asset-inventory` | AssetInventory.tsx | **PRT** | desktop-heavy | Asset inventory |
| `/admin/ai-assistant` | AIAssistant.tsx | **PRT** | desktop-heavy | AI tools |

---

## 9. Exam Officer Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/exam/dashboard` | ExamDashboard.tsx | **PRT** | desktop-heavy | Exam overview |
| `/exam/assessments` | AssessmentsManager.tsx | **PRT** | desktop-heavy | Assessment management |
| `/exam/completeness` | CompletenessCheck.tsx | **PRT** | desktop-heavy | Data completeness |
| `/exam/timetable` | ExamTimetable.tsx | **PRT** | desktop-heavy | Exam scheduling |
| `/exam/reports` | ExamReports.tsx | **PRT** | desktop-heavy | Exam analysis |
| `/exam/sessions` | ExamSessionManagement.tsx | **PRT** | desktop-heavy | Session management |
| `/exam/grade-publishing` | GradePublishing.tsx | **PRT** | desktop-heavy | Grade release |

---

## 10. HOD Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/hod/dashboard` | HODDashboardNew.tsx | **APP** | either | Department overview |
| `/hod/courses` | DepartmentCourses.tsx | **PRT** | desktop-heavy | Course management |
| `/hod/grades` | DepartmentGrades.tsx | **PRT** | desktop-heavy | Grade oversight |
| `/hod/communications` | DepartmentCommunications.tsx | **APP** | either | Team messaging |
| `/hod/mean-scores` | MeanScoresDashboard.tsx | **PRT** | desktop-heavy | Score analysis |

---

## 11. Owner / Organization Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/owner/dashboard` | OwnerDashboard.tsx | **PRT** | desktop-heavy | Network overview |
| `/owner/network` | NetworkDashboard.tsx | **PRT** | desktop-heavy | Network analytics |
| `/owner/schools` | SchoolsDirectory.tsx | **PRT** | desktop-heavy | School management |
| `/owner/principals` | AssignPrincipals.tsx | **PRT** | desktop-heavy | Principal assignment |
| `/owner/transfers` | TransferRequests.tsx | **PRT** | desktop-heavy | Transfer requests |
| `/owner/billing` | OrganizationBilling.tsx | **PRT** | desktop-heavy | Organization billing |
| `/owner/settings` | OrganizationSettings.tsx | **PRT** | desktop-heavy | Org settings |
| `/owner/analytics` | NetworkAnalytics.tsx | **PRT** | desktop-heavy | Network analytics |

---

## 12. Platform Admin Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/platform-admin/dashboard` | PlatformDashboard.tsx | **PLT** | desktop-heavy | Platform overview |
| `/platform-admin/tenants` | TenantsManager.tsx | **PLT** | desktop-heavy | Tenant management |
| `/platform-admin/subscriptions` | PlatformSubscriptions.tsx | **PLT** | desktop-heavy | Subscription management |
| `/platform-admin/transfers` | PlatformTransfers.tsx | **PLT** | desktop-heavy | Platform transfers |
| `/platform-admin/presets` | CountryPresets.tsx | **PLT** | desktop-heavy | Country presets |
| `/platform-admin/feature-flags` | PlatformFeatureFlags.tsx | **PLT** | desktop-heavy | Feature toggles |
| `/platform-admin/institution-levels` | InstitutionLevelManager.tsx | **PLT** | desktop-heavy | Institution level config |
| `/platform-admin/revenue` | PlatformRevenueDashboard.tsx | **PLT** | desktop-heavy | Revenue analytics |
| `/platform-admin/email-sms` | EmailSmsConfiguration.tsx | **PLT** | desktop-heavy | Email/SMS config |
| `/platform-admin/database` | DatabaseBrowser.tsx | **PLT** | desktop-heavy | Database browser |
| `/platform-admin/api-keys` | ApiKeysManagement.tsx | **PLT** | desktop-heavy | Read-only legacy API-key metadata diagnostic; no issuance or authentication |
| `/platform-admin/backups` | BackupRestoreConsole.tsx | **PLT** | desktop-heavy | Backup/restore |
| `/platform-admin/support` | SupportTicketsDashboard.tsx | **PLT** | desktop-heavy | Support tickets |
| `/platform-admin/email-templates` | EmailTemplatesManager.tsx | **PLT** | desktop-heavy | Email templates |
| `/platform-admin/analytics-compare` | TenantAnalyticsComparison.tsx | **PLT** | desktop-heavy | Tenant comparison |
| `/platform-admin/webhooks` | WebhookManager.tsx | **PLT** | desktop-heavy | Webhook management |
| `/platform-admin/scheduled-jobs` | ScheduledJobsManager.tsx | **PLT** | desktop-heavy | Job scheduler |
| `/platform-admin/currency` | CurrencyLocalizationSettings.tsx | **PLT** | desktop-heavy | Currency/locale |
| `/platform-admin/white-label` | WhiteLabelSettings.tsx | **PLT** | desktop-heavy | White-label config |
| `/platform-admin/onboarding-status` | OnboardingStatusTracker.tsx | **PLT** | desktop-heavy | Onboarding tracking |
| `/platform-admin/churn` | ChurnAnalysisDashboard.tsx | **PLT** | desktop-heavy | Churn analysis |
| `/platform-admin/quotas` | UsageQuotasManager.tsx | **PLT** | desktop-heavy | Quota management |
| `/platform-admin/referrals` | ReferralProgramManager.tsx | **PLT** | desktop-heavy | Referral program |
| `/platform-admin/map` | GeographicMapView.tsx | **PLT** | desktop-heavy | Geographic view |
| `/platform-admin/bulk-ops` | BulkTenantOperations.tsx | **PLT** | desktop-heavy | Bulk operations |
| `/platform-admin/env-vars` | EnvironmentVariablesManager.tsx | **PLT** | desktop-heavy | Environment config |
| `/platform-admin/changelog` | ChangelogManager.tsx | **PLT** | desktop-heavy | Changelog |
| `/platform-admin/integrations-status` | IntegrationStatusMonitor.tsx | **PLT** | desktop-heavy | Integration monitoring |
| `/platform-admin/live-feed` | LiveActivityFeed.tsx | **PLT** | desktop-heavy | Activity feed |
| `/platform-admin/licenses` | LicenseContractManagement.tsx | **PLT** | desktop-heavy | License management |
| `/platform-admin/gdpr` | GDPRDataExportTools.tsx | **PLT** | desktop-heavy | GDPR tools |
| `/platform-admin/performance` | PerformanceMetricsDashboard.tsx | **PLT** | desktop-heavy | Performance metrics |
| `/platform-admin/ab-testing` | ABTestingConsole.tsx | **PLT** | desktop-heavy | A/B testing |
| `/platform-admin/notifications` | NotificationCenter.tsx | **PLT** | desktop-heavy | Notification center |
| `/platform-admin/security-audit` | SecurityAuditLog.tsx | **PLT** | desktop-heavy | Security audit |
| `/platform-admin/reports` | CustomReportBuilder.tsx | **PLT** | desktop-heavy | Report builder |
| `/platform-admin/crm` | TenantNotesCRM.tsx | **PLT** | desktop-heavy | Tenant CRM |
| `/platform-admin/invoices` | InvoiceManagement.tsx | **PLT** | desktop-heavy | Invoice management |
| `/platform-admin/audit-logs` | PlatformAuditLogs.tsx | **PLT** | desktop-heavy | Audit logs |
| `/platform-admin/diagnostics` | platform/diagnostics/DiagnosticsSettings.tsx | **PLT** | desktop-heavy | Feature 74 operator diagnostics settings; no school-facing control |
| `/platform-admin/health` | SystemHealthDashboard.tsx | **PLT** | desktop-heavy | System health |

No portal route is registered for deployment history, maintenance-mode control,
or editable live throttles. Deployments remain an external release-operations
workflow; maintenance enforcement and runtime-adjustable throttling require an
accepted product and architecture contract before they may be published.

---

## 13. TVET Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/tvet/dashboard` | TVETDashboard.tsx | **APP** | either | TVET overview |
| `/tvet/units` | CompetencyUnits.tsx | **APP** | either | Competency units |
| `/tvet/assessments` | CompetencyAssessments.tsx | **APP** | either | Competency assessment |
| `/tvet/attachments` | IndustryAttachments.tsx | **PRT** | desktop-heavy | Industry attachments |
| `/tvet/logbooks` | AttachmentLogbooks.tsx | **APP** | mobile-first | Logbook entries — field use |
| `/tvet/competency-summary` | CompetencySummaryPage.tsx | **PRT** | desktop-heavy | Summary reports |
| `/tvet/competency-awards` | competency-awards/CompetencyAwardsPage.tsx | **PRT** | desktop-heavy | Award eligibility and recorded award decisions (feature 91; online-only) |

---

## 14. University Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/university/vc` | VCDashboard.tsx | **PRT** | desktop-heavy | VC dashboard |
| `/university/dean` | DeanDashboard.tsx | **PRT** | desktop-heavy | Dean dashboard |
| `/university/lecturer` | LecturerDashboard.tsx | **APP** | either | Lecturer daily view |
| `/university/registrar` | RegistrarDashboard.tsx | **PRT** | desktop-heavy | Registrar admin |
| `/university/department-chair` | DepartmentChairDashboard.tsx | **PRT** | desktop-heavy | Dept chair admin |
| `/university/dvc` | DVCDashboard.tsx | **PRT** | desktop-heavy | DVC dashboard |
| `/tertiary/course-registration` | CourseRegistration.tsx | **APP** | mobile-first | Student registration |
| `/tertiary/academic-standing` | AcademicStanding.tsx | **APP** | mobile-first | Student standing |
| `/tertiary/transcripts` | TranscriptRequests.tsx | **APP** | either | Transcript requests |
| `/tertiary/offerings` | CourseOfferingsPage.tsx | **APP** | either | Course catalog |
| `/tertiary/programs` | ProgramCatalog.tsx | **APP** | either | Program catalog |

---

## 15. Support Staff / Specialized Role Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/support/security` | SecurityDashboard.tsx | **APP** | mobile-first | Security rounds |
| `/support/matron` | MatronDashboard.tsx | **APP** | mobile-first | Boarding supervision |
| `/support/warden` | WardenDashboard.tsx | **APP** | mobile-first | Hostel management |
| `/support/librarian` | LibrarianDashboard.tsx | **APP** | either | Library operations |
| `/support/bursar` | BursarDashboard.tsx | **PRT** | desktop-heavy | Finance operations |
| `/support/alumni` | AlumniDashboard.tsx | **PRT** | desktop-heavy | Alumni management |
| `/alumni/outcomes/employment` | EmploymentOutcomesReport.tsx | **PRT** | desktop-heavy | Employment outcomes report (feature 49) |
| `/alumni/outcomes/geography` | GeographyView.tsx | **PRT** | desktop-heavy | Coarse alumni geography and chapters (feature 49) |
| `/alumni/journeys` | JourneyEvidence.tsx | **PRT** | desktop-heavy | Journey evidence for reviewers (feature 49) |
| `/alumni/international` | InternationalTransfers.tsx | **PRT** | desktop-heavy | International transfers disabled state (feature 49) |
| `/support/sports` | SportsCoachDashboard.tsx | **APP** | mobile-first | Sports/activities |
| `/support/lab` | LabTechnicianDashboard.tsx | **APP** | either | Lab operations |
| `/support/transport` | TransportOfficerDashboard.tsx | **APP** | mobile-first | Transport tracking |
| `/support/procurement` | ProcurementDashboard.tsx | **PRT** | desktop-heavy | Procurement |
| `/support/maintenance` | MaintenanceDashboard.tsx | **APP** | mobile-first | Maintenance requests |
| `/support/catering` | CateringDashboard.tsx | **APP** | mobile-first | Catering/meals |
| `/support/it` | ITSupportDashboard.tsx | **PRT** | desktop-heavy | IT support |
| `/support/stores` | StoresDashboard.tsx | **PRT** | desktop-heavy | Stores/inventory |
| `/nurse/dashboard` | NurseDashboard.tsx | **APP** | mobile-first | Medical overview |
| `/nurse/medical-records` | MedicalRecords.tsx | **APP** | either | Medical records |
| `/nurse/clinic-visits` | ClinicVisits.tsx | **APP** | mobile-first | Walk-in visits |
| `/counselor/dashboard` | CounselorDashboard.tsx | **APP** | either | Counseling |

---

## 16. Shared Functional Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/students` | Students.tsx | **PRT** | desktop-heavy | Student roster |
| `/students/:id` | StudentDetails.tsx | **PRT** | either | Student detail |
| `/staff` | Staff.tsx | **PRT** | desktop-heavy | Staff roster |
| `/settings` | Settings.tsx | **PRT** | desktop-heavy | School settings |
| `/reports` | Reports.tsx | **PRT** | desktop-heavy | Reports hub |
| `/analytics` | Analytics.tsx | **PRT** | desktop-heavy | Analytics hub |
| `/advanced-analytics` | AdvancedAnalytics.tsx | **PRT** | desktop-heavy | Advanced analytics |
| `/calendar` | Calendar.tsx | **APP** | either | Calendar view |
| `/communication` | Communication.tsx | **APP** | either | Communication hub |
| `/library` | Library.tsx | **PRT** | desktop-heavy | Library management |
| `/messages/inbox` | InboxMessages.tsx | **APP** | mobile-first | Message inbox |
| `/messages/:id` | MessageDetailPage.tsx | **APP** | mobile-first | Message detail |
| `/grades/report-cards` | ReportCardGenerator.tsx | **PRT** | desktop-heavy | Report card gen |
| `/grades/entry` | ClassGradeEntry.tsx | **APP** | either | Grade entry |
| `/grades/rubrics` | RubricsManager.tsx | **PRT** | desktop-heavy | Rubrics config |
| `/scheduling/timetable` | ClassTimetable.tsx | **PRT** | desktop-heavy | Timetable builder |
| `/scheduling/viewer` | TimetableViewer.tsx | **APP** | either | Timetable view |
| `/attendance/reports` | AttendanceReports.tsx | **PRT** | desktop-heavy | Attendance reports |
| `/predictive-analytics` | PredictiveAnalytics.tsx | **PRT** | desktop-heavy | Predictions |
| `/onboarding-analytics` | OnboardingAnalytics.tsx | **PRT** | desktop-heavy | Onboarding metrics |

---

## 17. Settings Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/settings/accessibility` | AccessibilitySettings.tsx | **SHR** | either | A11y preferences |
| `/settings/security` | SecuritySettingsPage.tsx | **PRT** | desktop-heavy | Security config |
| `/settings/sessions` | SessionManagementPage.tsx | **PRT** | desktop-heavy | Session management |
| `/security/events` | SecurityEvents.tsx | **PRT** | desktop-heavy | Security events |
| `/security/audit-logs` | AuditLogs.tsx | **PRT** | desktop-heavy | Audit logs |
| `/admin/security/audit-evidence` | audit-evidence/AuditEvidencePage.tsx | **PRT** | desktop-heavy | Feature 78 audit search, evidence export, verify, exceptional access grants (operator and school administrator; export/verify disabled in FIRST_SCHOOL_PORTAL_V1) |
| `/security/impersonation` | ImpersonationAudit.tsx | **PRT** | desktop-heavy | Impersonation audit |
| `/settings/locale` | LocaleSettingsPage.tsx | **PRT** | desktop-heavy | Feature 11 country profile selection, contact try-out, label sets and tenant timezone/currency. Online-only (LB-18); profile status shown truthfully, never "enabled". |
| `/settings/validation` | ValidationRulesPage.tsx | **PRT** | desktop-heavy | Feature 11 plain-language phone/address/name rules of the selected profile. Read-only for tenants: no free-form regex editing (FR-004). |
| `/settings/country` | CountryPresetPage.tsx | **PRT** | desktop-heavy | Legacy `country_presets` inventory. A preset is a seed, never an evidenced profile (feature 11 Assumptions). |
| `/settings/translations` | TranslationsManager.tsx | **PRT** | desktop-heavy | Translation management. Languages stay candidate until reviewed (see `docs/L10N_COVERAGE.md`). |

### 17a. Settings and country-profile API (feature 11)

Backend routes behind the settings pages above. The paths are relative to
`/api/v1`. All of them are NestJS-only: the portal calls them through the
same-origin BFF and never through Supabase. The authority column follows
feature 11 API Requirements. Capabilities are deny-by-default until
OWNER-GRANT-001 is decided.

| Method | Path | Class | Authorization predicate | Notes |
|--------|------|-------|-------------------------|-------|
| `GET` | `/settings/country-profiles` | PLATFORM_CATALOGUE read | authenticated; tenant-agnostic | Paginated (max 100). Only `EVIDENCED` rows unless the caller is the platform operator. |
| `GET` | `/settings/country-profiles/{code}/versions/{version}` | PLATFORM_CATALOGUE read | authenticated; tenant-agnostic | One immutable catalogue version. |
| `GET` | `/settings/country-profile` | tenant + school | caller's tenant and leaf organization from the verified principal | Current `tenant_country_profile_selections` row. |
| `PUT` | `/settings/country-profile` | tenant + school mutation | `settings.country_profile.select` at the leaf; profile `EVIDENCED` and admitted by the active release profile | `Idempotency-Key` + `intent_id`; `409` on stale base. |
| `POST` | `/settings/locale/validate-contact` | tenant + school read | authenticated; rules from the caller's selected profile | No national pattern outside a profile rule set. |
| `POST` | `/settings/locale/validate-name` | tenant + school read | authenticated | Never normalizes; single-part names are valid. |
| `PUT` | `/settings/locale/labels` | tenant + school mutation | `settings.labels.manage`; purpose required | Versioned tenant label sets. |
| `PUT` | `/platform/country-profiles/{code}` | PLATFORM_CATALOGUE write | platform operator only; server-derived scope | Evidence refs required; never sets `ENABLED`. |
| `PATCH` | `/settings/tenants` | tenant (caller tenant from JWT) | existing settings write rule | Validated IANA timezone and canonical currency. Free-form `settings` refuses phone/address/name rules and regular expressions (`noNationalContactPattern`, FR-004). |

There is no route for research, journey-study or device-envelope records.
They are repository evidence under `docs/product/country-evidence/`, checked
by `backend/src/common/country-profiles/evidence-records.cli.ts`.

---

## 18. HR Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/hr/leave-requests` | StaffLeaveRequests.tsx | **PRT** | desktop-heavy | Leave management |
| `/hr/leave-balances` | LeaveBalanceManagement.tsx | **PRT** | desktop-heavy | Leave balances |
| `/hr/directory` | StaffDirectory.tsx | **PRT** | desktop-heavy | Staff directory |
| `/hr/assignments` | StaffAssignmentsPage.tsx | **PRT** | desktop-heavy | Staff assignments |

---

## 19. Vendor Routes

| Route | Page Component | Surface | UX Profile | Notes |
|-------|---------------|---------|------------|-------|
| `/vendor/dashboard` | VendorDashboard.tsx | **PRT** | desktop-heavy | Vendor overview |
| `/vendor/subscriptions` | VendorSubscriptionManagement.tsx | **PRT** | desktop-heavy | Subscription mgmt |

---

## 20. Deprecated / Dead / Mergeable

| Item | File | Reason |
|------|------|--------|
| `IntegrationsDashboard.tsx` | Deleted in working tree | Dead file — removed |
| `OwnerOnboarding.backup.tsx` | Deleted in working tree | Backup file — removed |
| `mpesa-webhook.ts` | Deleted from `src/lib/payments/` | Moved to edge function |
| `supabase-query.ts` | Deleted from `src/lib/` | Direct Supabase access — removed |
| `_refactor1.mjs` | Deleted | Utility script |
| Legacy GraphQL/E2E server | Removed | Bypassed the canonical NestJS API and called Supabase business tables directly |

---

## Summary Statistics

| Surface | Route Count | UX Profile |
|---------|------------|------------|
| **MKT** (Marketing) | 6 | SEO-critical, static/SSR |
| **PRT** (Admin Portal) | ~140 | desktop-heavy |
| **APP** (Operational App) | ~65 | mobile-first or either |
| **PLT** (Platform Internal) | ~42 | desktop-heavy |
| **SHR** (Shared/Cross-Surface) | ~15 | either |
| **DEP** (Deprecated) | 6 | to remove |
| **Total** | ~274 | |

### Key Takeaway
- **~52% of routes** are admin/portal (desktop-heavy) — belong in web portal only
- **~24% of routes** are operational (mobile-first) — primary installable app content
- **~15% of routes** are platform-internal — web portal only, restricted access
- Desktop users are served by the React/MUI portal and its PWA mode; APP does not imply a Flutter desktop target
- **~6% of routes** are shared across surfaces
- **~2% of routes** are marketing/public — must become SSR/static

## 21. Privacy rights API (feature 83)

Portal-only (PRT, desktop-heavy). Deny-by-default until OWNER-GRANT-001.
`@SkipIdempotency` on the capability issue and redeem routes; redemption is
single-use in the export service.

| Route | Surface | UX Profile | Notes |
|-------|---------|------------|-------|
| `POST /api/v1/privacy/rights-cases` | **PRT** | desktop-heavy | Open one identity-opaque case |
| `GET /api/v1/privacy/rights-cases/:id` | **PRT** | desktop-heavy | Case read |
| `POST /api/v1/privacy/rights-cases/:id/access-export/capabilities` | **PRT** | desktop-heavy | Issue single-use export capability |
| `POST /api/v1/privacy/rights-exports/redeem` | **PRT** | desktop-heavy | Redeem once; no interceptor replay |
| `GET /api/v1/privacy/telemetry/signals` | **PRT** | desktop-heavy | Signal health; separate from analytics |

## 22. Communication dispatch boundary (feature 09 FR-023)

`POST /communication/dispatches` is an authenticated, tenant/leaf/resource
backend operation, registered but disabled in FIRST_SCHOOL_PORTAL_V1 under
feature 09 O-09-1. It accepts opaque message/audience references, not recipients
or a caller-selected school/purpose. It does not send during the request.

The existing composition families `/communication`, `/teacher/messages`,
`/principal/broadcast` and `/hod/communications` are APP, not PRT policy or
template administration. `DispatchComposer` remains present but unmounted in
the portal; this change adds no route, navigation entry, native shell or
provider. Feature 09's generic `/portal/communication/*` screen paragraph is
in tension with this route-level classification; the stricter surface boundary
is retained pending an explicit reconciliation. `/admin/communications` remains
PRT policy configuration, not a dispatch-composition exception.
