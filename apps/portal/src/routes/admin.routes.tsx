/**
 * Admin / school-admin route definitions.
 * Includes /admin/*, /hr/*, and related management routes.
 */

import { RouteObject, Navigate, useLocation } from "react-router-dom";
import { rbacRoute } from "./route-helpers";
import { routesInBuild } from "./release-profile-routes";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { workLeaveRoutes } from "./work-leave.routes";
// Feature 16 FR-001 / feature 43: prototype HR leave paths are not admitted.
const FeatureNotAvailablePage = lazyWithRetry(
  () => import("@/pages/employment/FeatureNotAvailablePage"),
  "FeatureNotAvailablePage",
);

/**
 * Redirect that preserves the incoming query string (and hash).
 * react-router's <Navigate to="/x" /> drops `location.search` unless the search
 * is explicitly included in `to`. Alias routes (e.g. /settings/billing ->
 * /finance/subscription-billing) must forward params like `?upgrade=true` so
 * contextual deep-links (QuotaBlockDialog "Upgrade Plan") survive the redirect.
 */
// eslint-disable-next-line react-refresh/only-export-components
function RedirectPreservingQuery({ to }: { to: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: to, search, hash }} replace />;
}

const RoleGrantsPage = lazyWithRetry(() => import("@/pages/admin/role-grants/RoleGrantsPage"), "RoleGrantsPage");
const SubjectDesignationPage = lazyWithRetry(() => import("@/pages/admin/academic-catalogues/SubjectDesignationPage"), "SubjectDesignationPage");
const ProgressionPolicyPage = lazyWithRetry(() => import("@/pages/admin/academic-catalogues/ProgressionPolicyPage"), "ProgressionPolicyPage");

// Admin lazy imports
const AdminDashboard = lazyWithRetry(() => import("@/pages/AdminDashboardRoute"), "AdminDashboard");
const AdvancedAnalytics = lazyWithRetry(() => import("@/pages/AdvancedAnalytics"), "AdvancedAnalytics");
const UsersRoles = lazyWithRetry(() => import("@/pages/admin/UsersRoles"), "UsersRoles");
const SchoolSettings = lazyWithRetry(() => import("@/pages/admin/SchoolSettings"), "SchoolSettings");
const AcademicStructure = lazyWithRetry(() => import("@/pages/admin/AcademicStructure"), "AcademicStructure");
const Enrollment = lazyWithRetry(() => import("@/pages/admin/Enrollment"), "Enrollment");
const Integrations = lazyWithRetry(() => import("@/pages/admin/Integrations"), "Integrations");
const VideoProviderProfile = lazyWithRetry(() => import("@/pages/integrations/VideoProviderProfile"), "VideoProviderProfile");
const ProviderCallbackReceipts = lazyWithRetry(() => import("@/pages/admin/provider-callbacks/ProviderCallbackReceipts"), "ProviderCallbackReceipts");
const CommunicationsPolicies = lazyWithRetry(() => import("@/pages/admin/CommunicationsPolicies"), "CommunicationsPolicies");
const DataTools = lazyWithRetry(() => import("@/pages/admin/DataTools"), "DataTools");
const SecurityEvents = lazyWithRetry(() => import("@/pages/security/SecurityEvents"), "SecurityEvents");
const AuditEvidencePage = lazyWithRetry(() => import("@/pages/security/audit-evidence/AuditEvidencePage"), "AuditEvidencePage");
const TransportManagement = lazyWithRetry(() => import("@/pages/admin/TransportManagement"), "TransportManagement");
const DisciplinaryManagement = lazyWithRetry(() => import("@/pages/admin/DisciplinaryManagement"), "DisciplinaryManagement");
const ActivitiesManagement = lazyWithRetry(() => import("@/pages/admin/ActivitiesManagement"), "ActivitiesManagement");
const BoardingManagement = lazyWithRetry(() => import("@/pages/admin/BoardingManagement"), "BoardingManagement");
const RubricsManagement = lazyWithRetry(() => import("@/pages/admin/RubricsManagement"), "RubricsManagement");
const ExamManagement = lazyWithRetry(() => import("@/pages/admin/ExamManagement"), "ExamManagement");
const AssetManagement = lazyWithRetry(() => import("@/pages/admin/AssetManagement"), "AssetManagement");
const InventoryManagement = lazyWithRetry(() => import("@/pages/inventory/InventoryManagement"), "InventoryManagement");
const AssetRegisterPage = lazyWithRetry(() => import("@/pages/inventory/asset-stock/AssetRegisterPage"), "AssetRegisterPage");
const AssetDetailPage = lazyWithRetry(() => import("@/pages/inventory/asset-stock/AssetDetailPage"), "AssetDetailPage");
const StockItemDetailPage = lazyWithRetry(() => import("@/pages/inventory/asset-stock/StockItemDetailPage"), "StockItemDetailPage");
const AssetJourneysWorkspace = lazyWithRetry(() => import("@/pages/asset-journeys/AssetJourneysWorkspace"), "AssetJourneysWorkspace");
const SubjectCatalog = lazyWithRetry(() => import("@/pages/admin/SubjectCatalog"), "SubjectCatalog");
const AutomationWorkflows = lazyWithRetry(() => import("@/pages/admin/AutomationWorkflows"), "AutomationWorkflows");
const PredictiveAnalytics = lazyWithRetry(() => import("@/pages/analytics/PredictiveAnalytics"), "PredictiveAnalytics");
const WebhooksManagement = lazyWithRetry(() => import("@/pages/admin/WebhooksManagement"), "WebhooksManagement");
const APIKeysManagement = lazyWithRetry(() => import("@/pages/admin/APIKeysManagement"), "APIKeysManagement");
const ErrorLogs = lazyWithRetry(() => import("@/pages/admin/ErrorLogs"), "ErrorLogs");
const CommunicationTemplates = lazyWithRetry(() => import("@/pages/admin/CommunicationTemplates"), "CommunicationTemplates");
const ReportTemplates = lazyWithRetry(() => import("@/pages/admin/ReportTemplates"), "ReportTemplates");
const PaymentGatewaySettings = lazyWithRetry(() => import("@/pages/admin/PaymentGatewaySettings"), "PaymentGatewaySettings");
const BroadcastLogs = lazyWithRetry(() => import("@/pages/admin/BroadcastLogs"), "BroadcastLogs");
const UsageDashboard = lazyWithRetry(() => import("@/pages/admin/UsageDashboard"), "UsageDashboard");
const OnboardingAnalytics = lazyWithRetry(() => import("@/pages/analytics/OnboardingAnalytics"), "OnboardingAnalytics");
const ActivityFeed = lazyWithRetry(() => import("@/pages/admin/ActivityFeed"), "ActivityFeed");
const ExtraCurricularActivities = lazyWithRetry(() => import("@/pages/admin/ExtraCurricularActivities"), "ExtraCurricularActivities");
const EventManagement = lazyWithRetry(() => import("@/pages/admin/EventManagement"), "EventManagement");
const SchoolCalendar = lazyWithRetry(() => import("@/pages/admin/SchoolCalendar"), "SchoolCalendar");
const GuardianManagement = lazyWithRetry(() => import("@/pages/admin/GuardianManagement"), "GuardianManagement");
// Feature 93 (FR-010): tenant SaaS standing / minimum-rights page; under /settings/billing so the 402 redirect exemption applies.
const SubscriptionStandingPage = lazyWithRetry(() => import("@/pages/billing/saas-standing/SubscriptionStandingPage"), "SubscriptionStandingPage");
const AcademicYearManagement = lazyWithRetry(() => import("@/pages/admin/AcademicYearManagement"), "AcademicYearManagement");
const GradeLevelManagement = lazyWithRetry(() => import("@/pages/admin/GradeLevelManagement"), "GradeLevelManagement");
const ClassesManagement = lazyWithRetry(() => import("@/pages/admin/ClassesManagement"), "ClassesManagement");
const AlumniManagement = lazyWithRetry(() => import("@/pages/admin/AlumniManagement"), "AlumniManagement");
const AnnouncementsManagement = lazyWithRetry(() => import("@/pages/admin/AnnouncementsManagement"), "AnnouncementsManagement");
const AttendanceReports = lazyWithRetry(() => import("@/pages/analytics/AttendanceReports"), "AttendanceReports");
const ExportsAndSubmissions = lazyWithRetry(() => import("@/pages/exchange/ExportsAndSubmissions"), "ExportsAndSubmissions");
const AIAssistant = lazyWithRetry(() => import("@/pages/admin/AIAssistant"), "AIAssistant");
const HousesList = lazyWithRetry(() => import("@/pages/admin/HouseManagement"), "HousesList");
const StudentBulkImport = lazyWithRetry(() => import("@/pages/admin/StudentBulkImport"), "StudentBulkImport");
const DocumentManager = lazyWithRetry(() => import("@/pages/admin/DocumentManager"), "DocumentManager");
const ExtraCurricularManager = lazyWithRetry(() => import("@/pages/admin/ExtraCurricularManager"), "ExtraCurricularManager");
const AuditLogViewer = lazyWithRetry(() => import("@/pages/admin/AuditLogViewer"), "AuditLogViewer");
// Feature 37 US-37.1: scoped, metadata-only audit search (GET /audit/search).
const AuditSearch = lazyWithRetry(() => import("@/pages/admin/AuditSearch"), "AuditSearch");
const BackendHealthDashboard = lazyWithRetry(() => import("@/pages/admin/BackendHealthDashboard"), "BackendHealthDashboard");
const BulkOperationsManager = lazyWithRetry(() => import("@/pages/admin/BulkOperationsManager"), "BulkOperationsManager");
const AdminGuardiansManager = lazyWithRetry(() => import("@/pages/admin/GuardiansManager"), "AdminGuardiansManager");
const BatchOperationsDashboard = lazyWithRetry(() => import("@/pages/admin/BatchOperationsDashboard"), "BatchOperationsDashboard");
const UsageTrackingDashboard = lazyWithRetry(() => import("@/pages/admin/UsageTrackingDashboard"), "UsageTrackingDashboard");
const AIToolsPage = lazyWithRetry(() => import("@/pages/admin/AIToolsPage"), "AIToolsPage");
const EnrollmentManager = lazyWithRetry(() => import("@/pages/admin/EnrollmentManager"), "EnrollmentManager");
const SchoolOverviewDashboard = lazyWithRetry(() => import("@/pages/admin/SchoolOverviewDashboard"), "SchoolOverviewDashboard");
const SystemNotificationsDashboard = lazyWithRetry(() => import("@/pages/admin/SystemNotificationsDashboard"), "SystemNotificationsDashboard");
const EntitlementsPage = lazyWithRetry(() => import("@/pages/admin/EntitlementsPage"), "EntitlementsPage");
const DepartmentsManager = lazyWithRetry(() => import("@/pages/admin/DepartmentsManager"), "DepartmentsManager");
const DepartmentPresetsPage = lazyWithRetry(() => import("@/pages/admin/DepartmentPresetsPage"), "DepartmentPresetsPage");
const HODAssignmentsPage = lazyWithRetry(() => import("@/pages/admin/HODAssignmentsPage"), "HODAssignmentsPage");
const ImportWizardPage = lazyWithRetry(() => import("@/pages/admin/ImportWizardPage"), "ImportWizardPage");
const OfflinePacksPage = lazyWithRetry(() => import("@/pages/admin/OfflinePacksPage"), "OfflinePacksPage");
const OfflinePacksManagement = lazyWithRetry(() => import("@/pages/OfflinePacksManagement"), "OfflinePacksManagement");
const CoursesManagement = lazyWithRetry(() => import("@/pages/courses/CoursesManagement"), "CoursesManagement");
const SecurityDashboard = lazyWithRetry(() => import("@/pages/support/security/Dashboard"), "SecurityDashboard");
const CalendarEventsPage = lazyWithRetry(() => import("@/pages/admin/CalendarEventsPage"), "CalendarEventsPage");
const SystemHealthDashboard = lazyWithRetry(() => import("@/pages/platform/SystemHealthDashboard"), "SystemHealthDashboard");

// Conduct and due process workspace (feature 60, staff only; access is granted
// per route in useCapabilities and enforced by backend purpose grants).
const ConductCaseList = lazyWithRetry(() => import("@/pages/conduct/ConductCaseList"), "ConductCaseList");
const ConductCaseDetail = lazyWithRetry(() => import("@/pages/conduct/ConductCaseDetail"), "ConductCaseDetail");
const PurposeGrantsPage = lazyWithRetry(() => import("@/pages/conduct/authority/PurposeGrantsPage"), "PurposeGrantsPage");
const SafetyAssignmentsPage = lazyWithRetry(() => import("@/pages/conduct/authority/SafetyAssignmentsPage"), "SafetyAssignmentsPage");
const MySafetyMeasuresPage = lazyWithRetry(() => import("@/pages/conduct/authority/MySafetyMeasuresPage"), "MySafetyMeasuresPage");
const PolicyVersionPage = lazyWithRetry(() => import("@/pages/conduct/authority/PolicyVersionPage"), "PolicyVersionPage");
const HearingScheduler = lazyWithRetry(() => import("@/pages/conduct/HearingScheduler"), "HearingScheduler");

// HR
const EmploymentRecordsPage = lazyWithRetry(() => import("@/pages/hr/EmploymentRecordsPage"), "EmploymentRecordsPage");
const StaffDirectory = lazyWithRetry(() => import("@/pages/hr/StaffDirectory"), "StaffDirectory");
const StaffAssignmentsPage = lazyWithRetry(() => import("@/pages/hr/StaffAssignmentsPage"), "StaffAssignmentsPage");
// Feature 22 learner membership (server-gated; no role route list owns /learner-membership yet)
const LearnerProgressionPanel = lazyWithRetry(() => import("@/pages/learner-membership/progression/LearnerProgressionPanel"), "LearnerProgressionPanel");
const ProgressionReentryPage = lazyWithRetry(() => import("@/pages/learner-membership/progression/ProgressionReentryPage"), "ProgressionReentryPage");
const ProgressionBatchListPage = lazyWithRetry(() => import("@/pages/learner-membership/progression/ProgressionBatchListPage"), "ProgressionBatchListPage");
const ProgressionBatchApplyPage = lazyWithRetry(() => import("@/pages/learner-membership/progression/ProgressionBatchApplyPage"), "ProgressionBatchApplyPage");
const ProgressionBatchDetailPage = lazyWithRetry(() => import("@/pages/learner-membership/progression/ProgressionBatchDetailPage"), "ProgressionBatchDetailPage");
const TransferSagaListPage = lazyWithRetry(() => import("@/pages/learner-membership/transfers/TransferSagaListPage"), "TransferSagaListPage");
const TransferSagaDetailPage = lazyWithRetry(() => import("@/pages/learner-membership/transfers/TransferSagaDetailPage"), "TransferSagaDetailPage");
const TransferHandoverPacketPage = lazyWithRetry(() => import("@/pages/learner-membership/transfers/TransferHandoverPacketPage"), "TransferHandoverPacketPage");

// Recruitment (feature 32): presentation-only routes; every backend operation stays capability-gated.
const RecruitmentPolicies = lazyWithRetry(() => import("@/pages/staff/recruitment/RecruitmentPolicies"), "RecruitmentPolicies");
const RecruitmentRequisitions = lazyWithRetry(() => import("@/pages/staff/recruitment/RequisitionPublish"), "RecruitmentRequisitions");
const RecruitmentApplicantInbox = lazyWithRetry(() => import("@/pages/staff/recruitment/ApplicantInbox"), "RecruitmentApplicantInbox");
const RecruitmentInterviewScorecard = lazyWithRetry(() => import("@/pages/staff/recruitment/InterviewScorecard"), "RecruitmentInterviewScorecard");
const RecruitmentApplicantDecision = lazyWithRetry(() => import("@/pages/staff/recruitment/ApplicantDecision"), "RecruitmentApplicantDecision");
const RecruitmentOfferManage = lazyWithRetry(() => import("@/pages/staff/recruitment/OfferManage"), "RecruitmentOfferManage");
const RecruitmentConversionWizard = lazyWithRetry(() => import("@/pages/staff/recruitment/ConversionWizard"), "RecruitmentConversionWizard");

// feature-16 protected employment screens (US-16.1, US-16.3, US-16.4, US-16.6)
const ReportConcernPage = lazyWithRetry(() => import("@/pages/employment/ReportConcernPage"), "ReportConcernPage");
const MyConcernsPage = lazyWithRetry(() => import("@/pages/employment/MyConcernsPage"), "MyConcernsPage");
const CaseWorkspacePage = lazyWithRetry(() => import("@/pages/employment/CaseWorkspacePage"), "CaseWorkspacePage");
const ExitChecklistPage = lazyWithRetry(() => import("@/pages/employment/ExitChecklistPage"), "ExitChecklistPage");
const CurrentTransitionPage = lazyWithRetry(() => import("@/pages/employment/CurrentTransitionPage"), "CurrentTransitionPage");

const DutyRulesPage = lazyWithRetry(() => import("@/pages/duty-rules/DutyRulesPage"), "DutyRulesPage");
export const adminRoutes: RouteObject[] = [
  rbacRoute("/admin/duty-rules", DutyRulesPage),
  // Admin Routes
  rbacRoute("/admin/dashboard", AdminDashboard),
  rbacRoute("/analytics/advanced", AdvancedAnalytics),
  rbacRoute("/admin/users-roles", UsersRoles),
  rbacRoute("/admin/role-grants", RoleGrantsPage),
  rbacRoute("/admin/school-settings", SchoolSettings),
  rbacRoute("/admin/academic-structure", AcademicStructure),
  rbacRoute("/admin/core-subjects", SubjectDesignationPage),
  rbacRoute("/admin/progression-policy", ProgressionPolicyPage),
  rbacRoute("/admin/enrollment", Enrollment),
  rbacRoute("/admin/integrations", Integrations),
  rbacRoute("/admin/integrations/video", VideoProviderProfile),
  rbacRoute("/admin/integrations/callbacks", ProviderCallbackReceipts),
  rbacRoute("/admin/communications-policies", CommunicationsPolicies),
  rbacRoute("/admin/data-tools", DataTools),
  rbacRoute("/admin/automation", AutomationWorkflows),
  rbacRoute("/analytics/predictive", PredictiveAnalytics),
  rbacRoute("/admin/rubrics", RubricsManagement),
  rbacRoute("/admin/webhooks", WebhooksManagement),
  rbacRoute("/admin/api-keys", APIKeysManagement),
  rbacRoute("/admin/security", SecurityDashboard),
  rbacRoute("/security/events", SecurityEvents),
  // Feature 78 Audit area: platform operator and school administrator only
  // (route lists in hooks/useCapabilities/roles-admin.ts); backend re-authorizes.
  rbacRoute("/admin/security/audit-evidence", AuditEvidencePage),
  rbacRoute("/admin/error-logs", ErrorLogs),
  rbacRoute("/admin/communication-templates", CommunicationTemplates),
  rbacRoute("/admin/report-templates", ReportTemplates),
  rbacRoute("/admin/payment-gateways", PaymentGatewaySettings),
  rbacRoute("/admin/broadcast-logs", BroadcastLogs),
  rbacRoute("/admin/usage", UsageDashboard),
  // FR-016 / O-05-2: /admin/impersonation-audit is absent from release 1.
  rbacRoute("/admin/transport", TransportManagement),
  rbacRoute("/admin/disciplinary", DisciplinaryManagement),
  rbacRoute("/admin/conduct/cases", ConductCaseList),
  rbacRoute("/admin/conduct/cases/:incidentId", ConductCaseDetail),
  rbacRoute("/admin/conduct/hearings/:hearingId", HearingScheduler),
  rbacRoute("/admin/conduct/purpose-grants", PurposeGrantsPage),
  rbacRoute("/admin/conduct/safety-assignments", SafetyAssignmentsPage),
  rbacRoute("/admin/conduct/policy", PolicyVersionPage),
  rbacRoute("/admin/conduct/my-safety-measures", MySafetyMeasuresPage),
  rbacRoute("/admin/activities", ActivitiesManagement),
  rbacRoute("/admin/boarding", BoardingManagement),
  rbacRoute("/admin/exams", ExamManagement),
  rbacRoute("/admin/assets", AssetManagement),
  rbacRoute("/admin/inventory", InventoryManagement),
  rbacRoute("/admin/inventory/assets", AssetRegisterPage),
  rbacRoute("/admin/inventory/assets/:assetId", AssetDetailPage),
  rbacRoute("/admin/inventory/stock/:itemId", StockItemDetailPage),
  rbacRoute("/admin/asset-journeys", AssetJourneysWorkspace),
  rbacRoute("/admin/courses", CoursesManagement),
  rbacRoute("/admin/subjects", SubjectCatalog),
  rbacRoute("/admin/activity-feed", ActivityFeed),
  rbacRoute("/admin/extra-curricular", ExtraCurricularActivities),
  rbacRoute("/admin/events", EventManagement),
  rbacRoute("/admin/calendar", SchoolCalendar),
  rbacRoute("/admin/guardians", GuardianManagement),
  rbacRoute("/admin/academic-years", AcademicYearManagement),
  rbacRoute("/admin/grade-levels", GradeLevelManagement),
  rbacRoute("/admin/classes", ClassesManagement),
  // Feature 50: /admin/alumni is absent from the FIRST_SCHOOL_PORTAL_V1 build.
  ...routesInBuild([rbacRoute("/admin/alumni", AlumniManagement)]),
  rbacRoute("/admin/announcements", AnnouncementsManagement),
  rbacRoute("/admin/student-import", StudentBulkImport),
  rbacRoute("/admin/documents", DocumentManager),
  rbacRoute("/admin/activities-manager", ExtraCurricularManager),
  rbacRoute("/admin/calendar-events", CalendarEventsPage),
  rbacRoute("/admin/enrollments", EnrollmentManager),
  rbacRoute("/admin/ai-assistant", AIAssistant),
  rbacRoute("/admin/houses", HousesList),
  rbacRoute("/admin/audit-logs", AuditLogViewer),
  rbacRoute("/admin/audit-search", AuditSearch),
  rbacRoute("/admin/backend-health", BackendHealthDashboard),
  rbacRoute("/admin/bulk-operations", BulkOperationsManager),
  rbacRoute("/admin/guardians-manager", AdminGuardiansManager),
  rbacRoute("/admin/batch-operations", BatchOperationsDashboard),
  rbacRoute("/admin/usage-tracking", UsageTrackingDashboard),
  rbacRoute("/admin/ai-tools", AIToolsPage),
  rbacRoute("/admin/school-overview", SchoolOverviewDashboard),
  rbacRoute("/admin/system-notifications", SystemNotificationsDashboard),
  rbacRoute("/admin/system-health", SystemHealthDashboard),
  rbacRoute("/admin/entitlements", EntitlementsPage),
  rbacRoute("/admin/departments", DepartmentsManager),
  rbacRoute("/admin/department-presets", DepartmentPresetsPage),
  rbacRoute("/admin/hod-assignments", HODAssignmentsPage),
  rbacRoute("/admin/import", ImportWizardPage),
  rbacRoute("/admin/offline-packs", OfflinePacksPage),
  rbacRoute("/admin/offline-content", OfflinePacksManagement),

  // HR Routes
  rbacRoute("/hr/leave-requests", FeatureNotAvailablePage),
  rbacRoute("/hr/leave-balance", FeatureNotAvailablePage),
  rbacRoute("/hr/staff-directory", StaffDirectory),
  rbacRoute("/hr/employment-records", EmploymentRecordsPage),
  rbacRoute("/hr/staff-assignments", StaffAssignmentsPage),
  rbacRoute("/hr/leave", FeatureNotAvailablePage),
  rbacRoute("/hr/leave-management", FeatureNotAvailablePage),

  // Feature 43 (Staff Work, Time and Leave); unreachable until a role capability admits /hr/work-leave
  ...workLeaveRoutes,

  // Recruitment (feature 32, US-32.1..US-32.6)
  rbacRoute("/portal/staff/recruitment/policies", RecruitmentPolicies),
  rbacRoute("/portal/staff/recruitment/requisitions", RecruitmentRequisitions),
  rbacRoute("/portal/staff/recruitment/applications", RecruitmentApplicantInbox),
  rbacRoute("/portal/staff/recruitment/interviews", RecruitmentInterviewScorecard),
  rbacRoute("/portal/staff/recruitment/decisions", RecruitmentApplicantDecision),
  rbacRoute("/portal/staff/recruitment/offers", RecruitmentOfferManage),
  rbacRoute("/portal/staff/recruitment/conversion", RecruitmentConversionWizard),

  // feature-16 protected employment screens; access also needs the route
  // capability (useCapabilities) and server-side admission of each operation.
  rbacRoute("/employment/report-concern", ReportConcernPage),
  rbacRoute("/employment/my-concerns", MyConcernsPage),
  rbacRoute("/employment/current-transition", CurrentTransitionPage),
  rbacRoute("/employment/cases/:caseId", CaseWorkspacePage),
  rbacRoute("/employment/staff/:staffId/exits/:transitionId", ExitChecklistPage),

  // Analytics routes under admin
  rbacRoute("/analytics/onboarding", OnboardingAnalytics),
  rbacRoute("/analytics/attendance-reports", AttendanceReports),
  // Feature 74: presentation-only guard; NestJS capabilities (deny-by-default) authorize.
  rbacRoute("/reports/exchange", ExportsAndSubmissions),

  // Feature 22 learner membership: unreachable until a role route list owns /learner-membership
  rbacRoute("/learner-membership/progression/learners/:learnerId", LearnerProgressionPanel),
  rbacRoute("/learner-membership/progression/learners/:learnerId/reentry", ProgressionReentryPage),
  rbacRoute("/learner-membership/progression/batches", ProgressionBatchListPage),
  rbacRoute("/learner-membership/progression/batches/new", ProgressionBatchApplyPage),
  rbacRoute("/learner-membership/progression/batches/:batchId", ProgressionBatchDetailPage),
  rbacRoute("/learner-membership/transfers", TransferSagaListPage),
  rbacRoute("/learner-membership/transfers/:transferId", TransferSagaDetailPage),
  rbacRoute("/learner-membership/transfers/:transferId/handover", TransferHandoverPacketPage),

  // E2E Test Compatibility: Settings route aliases
  { path: "/admin/settings", element: <Navigate to="/settings" replace /> },
  { path: "/admin/settings/ai", element: <Navigate to="/settings" replace /> },
  { path: "/admin/settings/admission-numbers", element: <Navigate to="/settings" replace /> },
  { path: "/admin/settings/contracts", element: <Navigate to="/settings" replace /> },
  { path: "/owner/settings/subscription", element: <RedirectPreservingQuery to="/owner/billing" /> },
  rbacRoute("/settings/billing/standing", SubscriptionStandingPage),
  { path: "/settings/billing", element: <RedirectPreservingQuery to="/finance/subscription-billing" /> },
  { path: "/settings/subscription", element: <RedirectPreservingQuery to="/finance/subscription-billing" /> },
];
