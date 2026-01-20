/**
 * Main routing configuration
 * Delegates to sub-routers for better organization
 */

import { useRoutes, RouteObject, Navigate } from "react-router-dom";
import { Suspense, lazy } from "react";
import { OnboardingGuard } from "@/components/auth/OnboardingGuard";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

// Public routes
import Index from "@/pages/Index";
import Auth from "@/pages/Auth";
import NotFound from "@/pages/NotFound";
import Forbidden from "@/pages/Forbidden";
// import { publicRoutes } from "./public.routes"; // Not needed with useRoutes

// Lazy-loaded public pages
// About.tsx deleted - orphaned file
const Privacy = lazy(() => import("@/pages/Privacy"));
const Terms = lazy(() => import("@/pages/Terms"));
const SecurityPage = lazy(() => import("@/pages/Security"));
const Contact = lazy(() => import("@/pages/Contact"));
const AcceptInvitation = lazy(() => import("@/pages/AcceptInvitation"));
const SchoolAdminSignup = lazyWithRetry(() => import("@/pages/SchoolAdminSignup"), "SchoolAdminSignup");
const NewSignupFlow = lazy(() => import("@/pages/NewSignupFlow"));
const ResumeSignup = lazy(() => import("@/pages/ResumeSignup"));
const ResetPassword = lazy(() => import("@/pages/ResetPassword"));
const AuthCallback = lazy(() => import("@/pages/AuthCallback"));
const SetupRequired = lazy(() => import("@/pages/SetupRequired"));
const Setup = lazy(() => import("@/pages/Setup"));
const DashboardPage = lazy(() => import("@/pages/Dashboard"));
const OwnerOnboarding = lazy(() => import("@/pages/OwnerOnboarding"));
const EndUserOnboarding = lazy(() => import("@/pages/EndUserOnboarding"));
const OnboardingWelcome = lazy(() => import("@/pages/onboarding/Welcome"));
const StandaloneSchool = lazy(
  () => import("@/pages/onboarding/StandaloneSchool")
);
const GroupOrganization = lazy(
  () => import("@/pages/onboarding/GroupOrganization")
);
const GroupSchools = lazy(() => import("@/pages/onboarding/GroupSchools"));
const HelpPage = lazy(() => import("@/pages/Help"));
const MessageDetailPage = lazy(() => import("@/components/communication/MessageDetailPage").then(module => ({ default: module.MessageDetailPage })));

// Role-specific lazy-loaded pages
// Teacher
const TeacherHome = lazy(() => import("@/pages/teacher/TeacherHome"));
const MyClasses = lazy(() => import("@/pages/teacher/MyClasses"));
const TeacherAttendance = lazy(
  () => import("@/pages/teacher/TeacherAttendance")
);
const TeacherAssessments = lazy(
  () => import("@/pages/teacher/TeacherAssessments")
);
const GradeEntry = lazy(() => import("@/pages/teacher/GradeEntry"));
const GradeEntryDetail = lazy(() => import("@/pages/teacher/GradeEntryDetail")); // Newly Added
const Materials = lazy(() => import("@/pages/teacher/Materials"));
const TeacherTimetable = lazy(() => import("@/pages/teacher/TeacherTimetable"));
const TeacherMessages = lazy(() => import("@/pages/teacher/TeacherMessages"));
const TeacherAnalytics = lazy(() => import("@/pages/teacher/TeacherAnalytics"));
const CoursesManagement = lazy(() => import("@/pages/courses/CoursesManagement"));
const CourseMaterials = lazy(() => import("@/pages/teacher/CourseMaterials"));

// Principal
const PrincipalDashboard = lazy(
  () => import("@/pages/principal/PrincipalDashboard")
);
const Approvals = lazy(() => import("@/pages/principal/Approvals"));
const GradeRelease = lazy(() => import("@/pages/principal/GradeRelease"));
const Broadcast = lazy(() => import("@/pages/principal/Broadcast"));
const PrincipalReports = lazy(
  () => import("@/pages/principal/PrincipalReports")
);
const HODAuditTool = lazy(() => import("@/pages/principal/HODAuditTool"));

// Finance
const FinanceDashboard = lazy(() => import("@/pages/finance/FinanceDashboard"));
const FeeProfiles = lazy(() => import("@/pages/finance/FeeProfiles"));
const InvoicesPage = lazy(() => import("@/pages/finance/FinanceInvoices"));
const PaymentsReceipts = lazy(() => import("@/pages/finance/PaymentsReceipts"));
const Reconciliation = lazy(() => import("@/pages/finance/Reconciliation"));
const FinanceReports = lazy(() => import("@/pages/finance/FinanceReports"));

// Parent
const ParentHome = lazy(() => import("@/pages/parent/ParentHome"));
const ParentGrades = lazy(() => import("@/pages/parent/ChildGrades"));
const ParentAttendance = lazy(() => import("@/pages/parent/ChildAttendance"));
const ParentFees = lazy(() => import("@/pages/parent/ChildFees"));
const ParentMessages = lazy(() => import("@/pages/parent/ParentMessages"));
const ParentProfile = lazy(() => import("@/pages/parent/ParentProfile"));
const ParentalConsent = lazy(
  () => import("@/pages/parent/ParentalConsentPage")
);

// Student
const StudentHome = lazy(() => import("@/pages/student/StudentHome"));
const StudentGrades = lazy(() => import("@/pages/student/StudentGrades"));
const StudentAttendance = lazy(
  () => import("@/pages/student/StudentAttendance")
);
const StudentTimetable = lazy(() => import("@/pages/student/StudentTimetable"));
const StudentMaterials = lazy(() => import("@/pages/student/StudentMaterials"));
const StudentFees = lazy(() => import("@/pages/student/StudentFees"));
const StudentAnnouncements = lazy(
  () => import("@/pages/student/StudentAnnouncements")
);

// Exam Officer
const ExamDashboard = lazy(() => import("@/pages/exam/ExamDashboard"));
const AssessmentsManager = lazy(
  () => import("@/pages/exam/AssessmentsManager")
);
const Completeness = lazy(() => import("@/pages/exam/CompletenessCheck"));
const ExamTimetable = lazy(() => import("@/pages/exam/ExamTimetable"));
const ExamReports = lazy(() => import("@/pages/exam/ExamReports"));

// HOD
const HODDashboard = lazy(() => import("@/pages/hod/HODDashboardNew"));
const DepartmentCourses = lazy(() => import("@/pages/hod/DepartmentCourses"));
const DepartmentGrades = lazy(() => import("@/pages/hod/DepartmentGrades"));
const DepartmentCommunications = lazy(
  () => import("@/pages/hod/DepartmentCommunications")
);

// TVET (Technical & Vocational Education)
const TVETDashboard = lazy(() => import("@/pages/tvet/TVETDashboard"));
const CompetencyUnits = lazy(() => import("@/pages/tvet/CompetencyUnits"));
const CompetencyAssessments = lazy(() => import("@/pages/tvet/CompetencyAssessments"));
const IndustryAttachments = lazy(() => import("@/pages/tvet/IndustryAttachments"));
const AttachmentLogbooks = lazy(() => import("@/pages/tvet/AttachmentLogbooks"));

// University Admin Dashboards
const VCDashboard = lazy(() => import("@/pages/university/vc/Dashboard"));
const DeanDashboard = lazy(() => import("@/pages/university/dean/Dashboard"));
const LecturerDashboard = lazy(() => import("@/pages/university/lecturer/Dashboard"));
const RegistrarDashboard = lazy(() => import("@/pages/university/registrar/Dashboard"));
const DepartmentChairDashboard = lazy(() => import("@/pages/university/department-chair/Dashboard"));
const DVCDashboard = lazy(() => import("@/pages/university/dvc/Dashboard"));

// TVET Admin Dashboards
const TVETPrincipalDashboard = lazy(() => import("@/pages/tvetadmin/principal/Dashboard"));
const TVETInstructorDashboard = lazy(() => import("@/pages/tvetadmin/instructor/Dashboard"));
const TVETLiaisonDashboard = lazy(() => import("@/pages/tvetadmin/liaison/Dashboard"));
const TVETHODDashboard = lazy(() => import("@/pages/tvetadmin/hod/Dashboard"));
const WorkshopSupervisorDashboard = lazy(() => import("@/pages/tvetadmin/workshop/Dashboard"));

// Support Staff Dashboards
const SecurityDashboard = lazy(() => import("@/pages/support/security/Dashboard"));
const MatronDashboard = lazy(() => import("@/pages/support/matron/Dashboard"));
const WardenDashboard = lazy(() => import("@/pages/support/warden/Dashboard"));
const LibrarianDashboard = lazy(() => import("@/pages/support/librarian/Dashboard"));
const BursarDashboard = lazy(() => import("@/pages/support/bursar/Dashboard"));
const AlumniDashboard = lazy(() => import("@/pages/support/alumni/Dashboard"));
const SportsCoachDashboard = lazy(() => import("@/pages/support/sports/Dashboard"));
const LabTechnicianDashboard = lazy(() => import("@/pages/support/lab/Dashboard"));
const TransportOfficerDashboard = lazy(() => import("@/pages/support/transport/Dashboard"));
const ProcurementDashboard = lazy(() => import("@/pages/support/procurement/Dashboard"));
const MaintenanceDashboard = lazy(() => import("@/pages/support/maintenance/Dashboard"));
const CateringDashboard = lazy(() => import("@/pages/support/catering/Dashboard"));
const ITSupportDashboard = lazy(() => import("@/pages/support/it/Dashboard"));
const StoresDashboard = lazy(() => import("@/pages/support/stores/Dashboard"));

// Tertiary Education
const CourseRegistration = lazy(() => import("@/pages/tertiary/CourseRegistration"));
const AcademicStanding = lazy(() => import("@/pages/tertiary/AcademicStanding"));
const TranscriptRequests = lazy(() => import("@/pages/tertiary/TranscriptRequests"));

// Nurse
const NurseDashboard = lazy(() => import("@/pages/nurse/NurseDashboard"));
const MedicalRecords = lazy(() => import("@/pages/nurse/MedicalRecords"));
const ClinicVisits = lazy(() => import("@/pages/nurse/ClinicVisits"));

// Counselor  
const CounselorDashboard = lazy(() => import("@/pages/counselor/CounselorDashboard"));

// Owner
const OwnerConsole = lazy(() => import("@/pages/owner/NetworkDashboard"));
const OwnerDashboard = lazy(() => import("@/pages/owner/OwnerDashboard"));
const OwnerSchools = lazy(() => import("@/pages/owner/SchoolsDirectory"));
const AssignPrincipals = lazy(() => import("@/pages/owner/AssignPrincipals"));
const TransferRequests = lazy(() => import("@/pages/owner/TransferRequests"));
const OwnerBilling = lazy(() => import("@/pages/owner/OrganizationBilling"));
const OwnerSettings = lazy(() => import("@/pages/owner/OrganizationSettings"));

// Platform Admin
const PlatformAdminDashboard = lazy(
  () => import("@/pages/platform/PlatformDashboard")
);
const Tenants = lazy(() => import("@/pages/platform/TenantsDirectory"));
const Subscriptions = lazy(
  () => import("@/pages/platform/PlatformSubscriptions")
);
const Transfers = lazy(() => import("@/pages/platform/PlatformTransfers"));
const Presets = lazy(() => import("@/pages/platform/CountryPresets"));
const FeatureFlags = lazy(
  () => import("@/pages/platform/PlatformFeatureFlags")
);
const InstitutionLevelManager = lazy(
  () => import("@/pages/platform/InstitutionLevelManager")
);
const PlatformRevenueDashboard = lazy(
  () => import("@/pages/platform/PlatformRevenueDashboard")
);
const EmailSmsConfiguration = lazy(
  () => import("@/pages/platform/EmailSmsConfiguration")
);
const DatabaseBrowser = lazy(
  () => import("@/pages/platform/DatabaseBrowser")
);
const ApiKeysManagement = lazy(
  () => import("@/pages/platform/ApiKeysManagement")
);
const BackupRestoreConsole = lazy(
  () => import("@/pages/platform/BackupRestoreConsole")
);
const SupportTicketsDashboard = lazy(
  () => import("@/pages/platform/SupportTicketsDashboard")
);
const EmailTemplatesManager = lazy(
  () => import("@/pages/platform/EmailTemplatesManager")
);
const TenantAnalyticsComparison = lazy(
  () => import("@/pages/platform/TenantAnalyticsComparison")
);
const WebhookManager = lazy(
  () => import("@/pages/platform/WebhookManager")
);
const ScheduledJobsManager = lazy(
  () => import("@/pages/platform/ScheduledJobsManager")
);
const CurrencyLocalizationSettings = lazy(
  () => import("@/pages/platform/CurrencyLocalizationSettings")
);
const WhiteLabelSettings = lazy(
  () => import("@/pages/platform/WhiteLabelSettings")
);
const OnboardingStatusTracker = lazy(
  () => import("@/pages/platform/OnboardingStatusTracker")
);
const ChurnAnalysisDashboard = lazy(
  () => import("@/pages/platform/ChurnAnalysisDashboard")
);
const UsageQuotasManager = lazy(
  () => import("@/pages/platform/UsageQuotasManager")
);
const ReferralProgramManager = lazy(
  () => import("@/pages/platform/ReferralProgramManager")
);
const GeographicMapView = lazy(
  () => import("@/pages/platform/GeographicMapView")
);
const BulkTenantOperations = lazy(
  () => import("@/pages/platform/BulkTenantOperations")
);
const EnvironmentVariablesManager = lazy(
  () => import("@/pages/platform/EnvironmentVariablesManager")
);
const ChangelogManager = lazy(
  () => import("@/pages/platform/ChangelogManager")
);
const IntegrationStatusMonitor = lazy(
  () => import("@/pages/platform/IntegrationStatusMonitor")
);
const LiveActivityFeed = lazy(
  () => import("@/pages/platform/LiveActivityFeed")
);
const LicenseContractManagement = lazy(
  () => import("@/pages/platform/LicenseContractManagement")
);
const GDPRDataExportTools = lazy(
  () => import("@/pages/platform/GDPRDataExportTools")
);
const PerformanceMetricsDashboard = lazy(
  () => import("@/pages/platform/PerformanceMetricsDashboard")
);
const ABTestingConsole = lazy(
  () => import("@/pages/platform/ABTestingConsole")
);
const NotificationCenter = lazy(
  () => import("@/pages/platform/NotificationCenter")
);
const SecurityAuditLog = lazy(
  () => import("@/pages/platform/SecurityAuditLog")
);
const CustomReportBuilder = lazy(
  () => import("@/pages/platform/CustomReportBuilder")
);
const TenantNotesCRM = lazy(
  () => import("@/pages/platform/TenantNotesCRM")
);
const InvoiceManagement = lazy(
  () => import("@/pages/platform/InvoiceManagement")
);
const Deployments = lazy(() => import("@/pages/platform/PlatformDeployments"));
const AuditLogs = lazy(() => import("@/pages/platform/PlatformAuditLogs"));
const SystemHealthDashboard = lazy(
  () => import("@/pages/platform/SystemHealthDashboard")
);

// Admin
const AdminDashboard = lazyWithRetry(
  () => import("@/pages/admin/AdminDashboard"),
  "AdminDashboard"
);
const AdvancedAnalytics = lazyWithRetry(
  () => import("@/pages/AdvancedAnalytics"),
  "AdvancedAnalytics"
);
const UsersRoles = lazyWithRetry(
  () => import("@/pages/admin/UsersRoles"),
  "UsersRoles"
);
const SchoolSettings = lazyWithRetry(
  () => import("@/pages/admin/SchoolSettings"),
  "SchoolSettings"
);
const AcademicStructure = lazyWithRetry(
  () => import("@/pages/admin/AcademicStructure"),
  "AcademicStructure"
);
const Enrollment = lazyWithRetry(
  () => import("@/pages/admin/Enrollment"),
  "Enrollment"
);
const Integrations = lazyWithRetry(
  () => import("@/pages/admin/Integrations"),
  "Integrations"
);
const CommunicationsPolicies = lazyWithRetry(
  () => import("@/pages/admin/CommunicationsPolicies"),
  "CommunicationsPolicies"
);
const DataTools = lazyWithRetry(
  () => import("@/pages/admin/DataTools"),
  "DataTools"
);
// SecurityDashboard already declared above (line 153)
const SecurityEvents = lazy(() => import("@/pages/security/SecurityEvents"));
const ImpersonationAudit = lazy(
  () => import("@/pages/admin/ImpersonationAudit")
);
const SessionManagement = lazy(
  () => import("@/pages/settings/SessionManagement")
);

// Additional Admin Pages
const TransportManagement = lazy(
  () => import("@/pages/admin/TransportManagement")
);
const DisciplinaryManagement = lazy(
  () => import("@/pages/admin/DisciplinaryManagement")
);
const ActivitiesManagement = lazy(
  () => import("@/pages/admin/ActivitiesManagement")
);
const BoardingManagement = lazy(
  () => import("@/pages/admin/BoardingManagement")
);
const RubricsManagement = lazy(
  () => import("@/pages/admin/RubricsManagement")
);
const ExamManagement = lazy(
  () => import("@/pages/admin/ExamManagement")
);
const AssetManagement = lazy(
  () => import("@/pages/admin/AssetManagement")
);
const InventoryManagement = lazy(
  () => import("@/pages/inventory/InventoryManagement")
);
const SubjectCatalog = lazy(
  () => import("@/pages/admin/SubjectCatalog")
);
const AutomationWorkflows = lazy(
  () => import("@/pages/admin/AutomationWorkflows")
);
const PredictiveAnalytics = lazy(
  () => import("@/pages/analytics/PredictiveAnalytics")
);
const WebhooksManagement = lazy(
  () => import("@/pages/admin/WebhooksManagement")
);
const APIKeysManagement = lazy(
  () => import("@/pages/admin/APIKeysManagement")
);
const ErrorLogs = lazy(() => import("@/pages/admin/ErrorLogs"));
const CommunicationTemplates = lazy(
  () => import("@/pages/admin/CommunicationTemplates")
);
const ReportTemplates = lazy(
  () => import("@/pages/admin/ReportTemplates")
);
const PaymentGatewaySettings = lazy(
  () => import("@/pages/admin/PaymentGatewaySettings")
);
const BroadcastLogs = lazy(() => import("@/pages/admin/BroadcastLogs"));
const UsageDashboard = lazy(() => import("@/pages/admin/UsageDashboard"));
const PaymentAnalytics = lazy(
  () => import("@/pages/finance/PaymentAnalytics")
);
const OnboardingAnalytics = lazy(
  () => import("@/pages/analytics/OnboardingAnalytics")
);
const ActivityFeed = lazy(() => import("@/pages/admin/ActivityFeed"));
const ExtraCurricularActivities = lazy(
  () => import("@/pages/admin/ExtraCurricularActivities")
);
const EventManagement = lazy(() => import("@/pages/admin/EventManagement"));
const StaffLeaveRequests = lazy(
  () => import("@/pages/hr/StaffLeaveRequests")
);
const SchoolCalendar = lazy(() => import("@/pages/admin/SchoolCalendar"));
const FeeStructureManagement = lazy(
  () => import("@/pages/finance/FeeStructureManagement")
);
const GuardianManagement = lazy(
  () => import("@/pages/admin/GuardianManagement")
);
const AcademicYearManagement = lazy(
  () => import("@/pages/admin/AcademicYearManagement")
);
const GradeLevelManagement = lazy(
  () => import("@/pages/admin/GradeLevelManagement")
);
const ClassesManagement = lazy(
  () => import("@/pages/admin/ClassesManagement")
);
const LeaveBalanceManagement = lazy(
  () => import("@/pages/hr/LeaveBalanceManagement")
);
const AlumniManagement = lazy(
  () => import("@/pages/admin/AlumniManagement")
);
const AnnouncementsManagement = lazy(
  () => import("@/pages/admin/AnnouncementsManagement")
);
const LibraryBookManagement = lazy(
  () => import("@/pages/library/LibraryBookManagement")
);
const TransportRouteManagement = lazy(
  () => import("@/pages/transport/TransportRouteManagement")
);
const AttendanceReports = lazy(
  () => import("@/pages/analytics/AttendanceReports")
);
const AIAssistant = lazy(
  () => import("@/pages/admin/AIAssistant")
);
const AccessibilitySettings = lazy(
  () => import("@/pages/settings/AccessibilitySettings")
);
const HousesList = lazy(
  () => import("@/pages/admin/HouseManagement")
);
const InboxMessages = lazy(
  () => import("@/pages/messaging/InboxMessages")
);
const ExamSessionManagement = lazy(
  () => import("@/pages/exam/ExamSessionManagement")
);
const StudentFinancialSummary = lazy(
  () => import("@/pages/finance/StudentFinancialSummary")
);
const ReportCardGenerator = lazy(
  () => import("@/pages/grades/ReportCardGenerator")
);
const ClassGradeEntry = lazy(
  () => import("@/pages/grades/GradeEntry")
);
const StudentBulkImport = lazy(
  () => import("@/pages/admin/StudentBulkImport")
);
const OverdueBooks = lazy(
  () => import("@/pages/library/OverdueBooks")
);
const ClassTimetable = lazy(
  () => import("@/pages/scheduling/ClassTimetable")
);
const BorrowingHistory = lazy(
  () => import("@/pages/library/BorrowingHistory")
);
const DocumentManager = lazy(
  () => import("@/pages/admin/DocumentManager")
);
const AlumniDonations = lazy(
  () => import("@/pages/alumni/AlumniDonations")
);
const AssignmentSubmissions = lazy(
  () => import("@/pages/lms/AssignmentSubmissions")
);
const CourseOfferingsPage = lazy(
  () => import("@/pages/tertiary/CourseOfferingsPage")
);
const CompetencySummaryPage = lazy(
  () => import("@/pages/tvet/CompetencySummaryPage")
);
const ProgramCatalog = lazy(
  () => import("@/pages/tertiary/ProgramCatalog")
);
const StaffDirectory = lazy(
  () => import("@/pages/hr/StaffDirectory")
);
const StaffAssignmentsPage = lazy(
  () => import("@/pages/hr/StaffAssignmentsPage")
);
const EventAttendeesPage = lazy(
  () => import("@/pages/events/EventAttendeesPage")
);
const MedicalRecordsPage = lazy(
  () => import("@/pages/health/MedicalRecordsPage")
);
const DormitoryManagement = lazy(
  () => import("@/pages/boarding/DormitoryManagement")
);
const SMSBroadcast = lazy(
  () => import("@/pages/communication/SMSBroadcast")
);
const AssetInventory = lazy(
  () => import("@/pages/admin/AssetInventory")
);
const BillingDashboard = lazy(
  () => import("@/pages/finance/BillingDashboard")
);
const AuditLogViewer = lazy(
  () => import("@/pages/admin/AuditLogViewer")
);
const BankAccountsPage = lazy(
  () => import("@/pages/finance/BankAccountsPage")
);
const TransportFleet = lazy(
  () => import("@/pages/transport/TransportFleet")
);
const AssignmentReminderConfig = lazy(
  () => import("@/pages/teacher/AssignmentReminderConfig")
);
const ExtraCurricularManager = lazy(
  () => import("@/pages/admin/ExtraCurricularManager")
);
const ClinicVisitsPage = lazy(
  () => import("@/pages/health/ClinicVisitsPage")
);
const CounselingWelfarePage = lazy(
  () => import("@/pages/student/CounselingWelfarePage")
);
const StudentStatsDashboard = lazy(
  () => import("@/pages/student/StudentStatsDashboard")
);
const WebhooksManager = lazy(
  () => import("@/pages/admin/WebhooksManager")
);
const SecuritySettingsPage = lazy(
  () => import("@/pages/settings/SecuritySettingsPage")
);
const PaymentGatewaysPage = lazy(
  () => import("@/pages/finance/PaymentGatewaysPage")
);
const SessionManagementPage = lazy(
  () => import("@/pages/settings/SessionManagementPage")
);
const RubricsManager = lazy(
  () => import("@/pages/grades/RubricsManager")
);
const CalendarEventsPage = lazy(
  () => import("@/pages/admin/CalendarEventsPage")
);
const FeeStructuresPage = lazy(
  () => import("@/pages/finance/FeeStructuresPage")
);
const EnrollmentManager = lazy(
  () => import("@/pages/admin/EnrollmentManager")
);
const SubscriptionBillingPage = lazy(
  () => import("@/pages/finance/SubscriptionBillingPage")
);
const CommunicationsHub = lazy(
  () => import("@/pages/communication/CommunicationsHub")
);
const TeacherCoursesPage = lazy(
  () => import("@/pages/teacher/TeacherCoursesPage")
);
const TimetableViewer = lazy(
  () => import("@/pages/scheduling/TimetableViewer")
);
const GuardiansManager = lazy(
  () => import("@/pages/student/GuardiansManager")
);
const DisciplinaryManager = lazy(
  () => import("@/pages/student/DisciplinaryManager")
);
const AnnouncementsPage = lazy(
  () => import("@/pages/communication/AnnouncementsPage")
);
const AttendanceTracker = lazy(
  () => import("@/pages/attendance/AttendanceTracker")
);
const AlumniManager = lazy(
  () => import("@/pages/alumni/AlumniManager")
);
const ClassesManager = lazy(
  () => import("@/pages/admin/ClassesManager")
);
const LeaveManagement = lazy(
  () => import("@/pages/hr/LeaveManagement")
);
const LibraryDashboard = lazy(
  () => import("@/pages/library/LibraryDashboard")
);
const GradeLevelsManager = lazy(
  () => import("@/pages/academic/GradeLevelsManager")
);
const AcademicCalendarManager = lazy(
  () => import("@/pages/academic/AcademicCalendarManager")
);
const CountriesManager = lazy(
  () => import("@/pages/settings/CountriesManager")
);
const SchoolOverviewDashboard = lazy(
  () => import("@/pages/admin/SchoolOverviewDashboard")
);
const ReportCardsGenerator = lazy(
  () => import("@/pages/grades/ReportCardsGenerator")
);
const GradesManager = lazy(
  () => import("@/pages/grades/GradesManager")
);
const AttendanceStatsDashboard = lazy(
  () => import("@/pages/attendance/AttendanceStatsDashboard")
);
const ActivitiesDashboard = lazy(
  () => import("@/pages/activities/ActivitiesDashboard")
);
const AdvancedAnalyticsDashboard = lazy(
  () => import("@/pages/analytics/AdvancedAnalyticsDashboard")
);
const AcademicDataManager = lazy(
  () => import("@/pages/academic/AcademicDataManager")
);
const AccessibilitySettingsPage = lazy(
  () => import("@/pages/settings/AccessibilitySettingsPage")
);
const AirtelMoneyPayments = lazy(
  () => import("@/pages/finance/AirtelMoneyPayments")
);
const MpesaPayments = lazy(
  () => import("@/pages/finance/MpesaPayments")
);
const SMSMessagingCenter = lazy(
  () => import("@/pages/messaging/SMSMessagingCenter")
);
const PDFGenerator = lazy(
  () => import("@/pages/finance/PDFGenerator")
);
const BackendHealthDashboard = lazy(
  () => import("@/pages/admin/BackendHealthDashboard")
);
const MedicalRecordsManager = lazy(
  () => import("@/pages/health/MedicalRecordsManager")
);
const NotificationsCenter = lazy(
  () => import("@/pages/messaging/NotificationsCenter")
);
const BulkOperationsManager = lazy(
  () => import("@/pages/admin/BulkOperationsManager")
);
const BankAccountsDashboard = lazy(
  () => import("@/pages/finance/BankAccountsDashboard")
);
const AssignmentsDashboard = lazy(
  () => import("@/pages/lms/AssignmentsDashboard")
);
const AutomationWorkflowsManager = lazy(
  () => import("@/pages/admin/AutomationWorkflowsManager")
);
const AdminGuardiansManager = lazy(
  () => import("@/pages/admin/GuardiansManager")
);
const LeaveManagementDashboard = lazy(
  () => import("@/pages/hr/LeaveManagementDashboard")
);
const DisciplinaryDashboard = lazy(
  () => import("@/pages/admin/DisciplinaryDashboard")
);
const ClinicVisitsDashboard = lazy(
  () => import("@/pages/nurse/ClinicVisitsDashboard")
);
const CounselingDashboard = lazy(
  () => import("@/pages/counselor/CounselingDashboard")
);
const BatchOperationsDashboard = lazy(
  () => import("@/pages/admin/BatchOperationsDashboard")
);
const EnrollmentsDashboard = lazy(
  () => import("@/pages/admin/EnrollmentsDashboard")
);
const CalendarEventsManager = lazy(
  () => import("@/pages/calendar/CalendarEventsManager")
);
const HouseholdsManager = lazy(
  () => import("@/pages/finance/HouseholdsManager")
);
const MTNMobileMoneyPayments = lazy(
  () => import("@/pages/finance/MTNMobileMoneyPayments")
);
const MeanScoresDashboard = lazy(
  () => import("@/pages/hod/MeanScoresDashboard")
);
const NetworkAnalyticsDashboard = lazy(
  () => import("@/pages/org/NetworkAnalyticsDashboard")
);
const SessionManagementDashboard = lazy(
  () => import("@/pages/security/SessionManagementDashboard")
);
const PredictiveAnalyticsDashboard = lazy(
  () => import("@/pages/analytics/PredictiveAnalyticsDashboard")
);
const PaymentPlansManager = lazy(
  () => import("@/pages/finance/PaymentPlansManager")
);
const StripePaymentsManager = lazy(
  () => import("@/pages/finance/StripePaymentsManager")
);
const TimetableGeneratorPage = lazy(
  () => import("@/pages/scheduling/TimetableGeneratorPage")
);
const UsageTrackingDashboard = lazy(
  () => import("@/pages/admin/UsageTrackingDashboard")
);
const WebhooksDashboard = lazy(
  () => import("@/pages/admin/WebhooksDashboard")
);
const WhatsAppMessagingPage = lazy(
  () => import("@/pages/messaging/WhatsAppMessagingPage")
);
const AIToolsPage = lazy(
  () => import("@/pages/admin/AIToolsPage")
);
const BoardingDashboard = lazy(
  () => import("@/pages/boarding/BoardingDashboard")
);
const BroadcastLogsDashboard = lazy(
  () => import("@/pages/messaging/BroadcastLogsDashboard")
);
const CommunicationTemplatesManager = lazy(
  () => import("@/pages/messaging/CommunicationTemplatesManager")
);
const ErrorLogsDashboard = lazy(
  () => import("@/pages/admin/ErrorLogsDashboard")
);
const ImpersonationAuditDashboard = lazy(
  () => import("@/pages/security/ImpersonationAuditDashboard")
);
const LibraryManagementPage = lazy(
  () => import("@/pages/library/LibraryManagementPage")
);
const NotificationPreferencesPage = lazy(
  () => import("@/pages/settings/NotificationPreferencesPage")
);
const OnboardingAnalyticsDashboard = lazy(
  () => import("@/pages/analytics/OnboardingAnalyticsDashboard")
);
const ReportTemplatesManager = lazy(
  () => import("@/pages/reports/ReportTemplatesManager")
);
const SecurityEventsDashboard = lazy(
  () => import("@/pages/security/SecurityEventsDashboard")
);
const TransportDashboard = lazy(
  () => import("@/pages/transport/TransportDashboard")
);
const SubscriptionAnalyticsDashboard = lazy(
  () => import("@/pages/finance/SubscriptionAnalyticsDashboard")
);
const SharedResourcesDashboard = lazy(
  () => import("@/pages/resources/SharedResourcesDashboard")
);
const TertiaryExamsDashboard = lazy(
  () => import("@/pages/exams/TertiaryExamsDashboard")
);
const SubjectCatalogManager = lazy(
  () => import("@/pages/curriculum/SubjectCatalogManager")
);
const StudentServicesPage = lazy(
  () => import("@/pages/student/StudentServicesPage")
);
const SMSMessagingPage = lazy(
  () => import("@/pages/messaging/SMSMessagingPage")
);
const StaffDashboard = lazy(
  () => import("@/pages/staff/StaffDashboard")
);
const TimetableDashboard = lazy(
  () => import("@/pages/scheduling/TimetableDashboard")
);
const TenantsManager = lazy(
  () => import("@/pages/platform/TenantsManager")
);
const SystemNotificationsDashboard = lazy(
  () => import("@/pages/admin/SystemNotificationsDashboard")
);
const AssetsDashboard = lazy(
  () => import("@/pages/admin/AssetsDashboard")
);
const CourseMaterialsPage = lazy(
  () => import("@/pages/curriculum/CourseMaterialsPage")
);
const CourseCreditsPage = lazy(
  () => import("@/pages/academic/CourseCreditsPage")
);
const AuditLogsDashboard = lazy(
  () => import("@/pages/admin/AuditLogsDashboard")
);
const AutomationWorkflowsPage = lazy(
  () => import("@/pages/admin/AutomationWorkflowsPage")
);
const EnrollmentsManager = lazy(
  () => import("@/pages/academic/EnrollmentsManager")
);
const EntitlementsPage = lazy(
  () => import("@/pages/admin/EntitlementsPage")
);
const DeliveryTrackingPage = lazy(
  () => import("@/pages/messaging/DeliveryTrackingPage")
);
const GradeVerificationPage = lazy(
  () => import("@/pages/grading/GradeVerificationPage")
);
const MpesaPaymentsPage = lazy(
  () => import("@/pages/finance/MpesaPaymentsPage")
);
const MessagingChannelsPage = lazy(
  () => import("@/pages/messaging/MessagingChannelsPage")
);
const LocaleSettingsPage = lazy(
  () => import("@/pages/settings/LocaleSettingsPage")
);
const ParentStudentLinksPage = lazy(
  () => import("@/pages/parent/ParentStudentLinksPage")
);
const BillingContactPage = lazy(
  () => import("@/pages/finance/BillingContactPage")
);
const PricingTiersPage = lazy(
  () => import("@/pages/platform/PricingTiersPage")
);
const SubscriptionPlansManager = lazy(
  () => import("@/pages/platform/SubscriptionPlansManager")
);
const TranslationsManager = lazy(
  () => import("@/pages/settings/TranslationsManager")
);
const AirtelPaymentsPage = lazy(
  () => import("@/pages/finance/AirtelPaymentsPage")
);
const CountryPresetPage = lazy(
  () => import("@/pages/settings/CountryPresetPage")
);
const DepartmentsManager = lazy(
  () => import("@/pages/admin/DepartmentsManager")
);
const DataToolsPage = lazy(
  () => import("@/pages/admin/DataToolsPage")
);
const DepartmentPresetsPage = lazy(
  () => import("@/pages/admin/DepartmentPresetsPage")
);
const GradeScaleSnapshotPage = lazy(
  () => import("@/pages/grading/GradeScaleSnapshotPage")
);
const HODAssignmentsPage = lazy(
  () => import("@/pages/admin/HODAssignmentsPage")
);
const ImportWizardPage = lazy(
  () => import("@/pages/admin/ImportWizardPage")
);
const ValidationRulesPage = lazy(
  () => import("@/pages/settings/ValidationRulesPage")
);
const UsageTrackingPage = lazy(
  () => import("@/pages/analytics/UsageTrackingPage")
);
const UserSessionsPage = lazy(
  () => import("@/pages/security/UserSessionsPage")
);
const OfflinePacksPage = lazy(
  () => import("@/pages/admin/OfflinePacksPage")
);
const PrincipalTransferPage = lazy(
  () => import("@/pages/platform/PrincipalTransferPage")
);
const MFASettingsPage = lazy(
  () => import("@/pages/security/MFASettingsPage")
);
const PaymentGatewaySettingsPage = lazy(
  () => import("@/pages/finance/PaymentGatewaySettingsPage")
);
const RateLimitConfiguration = lazy(
  () => import("@/pages/platform/RateLimitConfiguration")
);
const OfflinePacksManagement = lazy(
  () => import("@/pages/OfflinePacksManagement")
);
const FeeReminders = lazy(() => import("@/pages/finance/FeeRemindersPage"));
const ConversationsPage = lazy(
  () => import("@/pages/messaging/ConversationsPage")
);

// Shared pages (accessible to multiple roles)
const Students = lazy(() => import("@/pages/Students"));
const Staff = lazy(() => import("@/pages/Staff"));
const Departments = lazy(() => import("@/pages/Departments"));
const Settings = lazy(() => import("@/pages/Settings"));
const Reports = lazy(() => import("@/pages/Reports"));
const Analytics = lazy(() => import("@/pages/Analytics"));
const LibraryPage = lazy(() => import("@/pages/Library"));
const Communication = lazy(() => import("@/pages/Communication"));
const HouseholdsPage = lazy(() => import("@/pages/HouseholdsPage"));
const CommunicationHub = lazy(() => import("@/pages/CommunicationHub"));
const StudentDetails = lazy(() => import("@/pages/StudentDetails"));
const Calendar = lazy(() => import("@/pages/Calendar"));
const SubscriptionPlans = lazy(
  () => import("@/pages/platform/SubscriptionPlans")
);

// Detail pages (previously missing from active router)
const InvoiceDetail = lazy(() => import("@/pages/InvoiceDetail"));
const AssessmentDetail = lazy(() => import("@/pages/grades/AssessmentDetail"));

// Vendor
const VendorDashboard = lazy(
  () => import("@/pages/vendor/VendorDashboard")
);
const PrincipalTransferRequests = lazy(
  () => import("@/pages/vendor/PrincipalTransferRequests")
);

// LMS
const DiscussionForums = lazy(
  () => import("@/pages/lms/DiscussionForums")
);

// NotificationCenter is already declared above (line 284)

// Org Admin
const OrgAdminDashboard = lazy(
  () => import("@/pages/org/OrgAdminDashboard")
);

// Advanced Features (New)
const HouseManagement = lazy(() => import("@/components/house/HouseManagement").then(module => ({ default: module.HouseManagementPage })));
const ClinicManagement = lazy(() => import("@/components/health/ClinicManagement").then(module => ({ default: module.ClinicManagementPage })));
const StaffLeaveManagement = lazy(() => import("@/pages/staff/LeaveManagement").then(module => ({ default: module.StaffLeaveManagementPage })));
const ExamSeatingGenerator = lazy(() => import("@/components/exams/ExamSeatingGenerator").then(module => ({ default: module.ExamSeatingGenerator })));
const InvigilatorSchedule = lazy(() => import("@/pages/exam/InvigilatorSchedule").then(module => ({ default: module.InvigilatorSchedulePage })));
// AlumniDashboard already declared above (line 158)

// Scheduling
const ScheduleCreator = lazy(() => import("@/pages/scheduling/ScheduleCreator"));
const AdvancedScheduling = lazy(() => import("@/pages/scheduling/AdvancedScheduling"));

// Pre-Primary / Kindergarten (ECD)
const ECDDashboard = lazy(() => import("@/pages/preprimary/ECDDashboard"));
const DevelopmentMilestones = lazy(() => import("@/pages/preprimary/DevelopmentMilestones"));
const MealsNaps = lazy(() => import("@/pages/preprimary/MealsNaps"));
const DailyReports = lazy(() => import("@/pages/preprimary/DailyReports"));

// Primary School
const PrimarySchoolDashboard = lazy(() => import("@/pages/primary/PrimaryDashboard"));
const HomeworkTracker = lazy(() => import("@/pages/primary/HomeworkTracker"));
const ReadingProgram = lazy(() => import("@/pages/primary/ReadingProgram"));

// Junior Secondary School
const JSSPrincipalDashboard = lazy(() => import("@/pages/jss/JSSPrincipalDashboard"));
const ClubsManagement = lazy(() => import("@/pages/jss/ClubsManagement"));
const SubjectStreaming = lazy(() => import("@/pages/jss/SubjectStreaming"));

// Secondary School
const SecondaryPrincipalDashboard = lazy(() => import("@/pages/secondary/SecondaryPrincipalDashboard"));
const SubjectCombinations = lazy(() => import("@/pages/secondary/SubjectCombinations"));
const UniversityApplications = lazy(() => import("@/pages/secondary/UniversityApplications"));
const KCSEAnalytics = lazy(() => import("@/pages/secondary/KCSEAnalytics"));
const CareerCounseling = lazy(() => import("@/pages/secondary/CareerCounseling"));

// Pre-Primary Additional
const ToiletTraining = lazy(() => import("@/pages/preprimary/ToiletTraining"));
const ActivityAssessment = lazy(() => import("@/pages/preprimary/ActivityAssessment"));

// Primary Additional
const CATManagement = lazy(() => import("@/pages/primary/CATManagement"));
const PrefectSystem = lazy(() => import("@/pages/primary/PrefectSystem"));
const KCPEPrep = lazy(() => import("@/pages/primary/KCPEPrep"));

// JSS Additional
const PracticalAssessments = lazy(() => import("@/pages/jss/PracticalAssessments"));
const CareerExploration = lazy(() => import("@/pages/jss/CareerExploration"));
const BECEPrep = lazy(() => import("@/pages/jss/BECEPrep"));

// Secondary Additional
const FormStreaming = lazy(() => import("@/pages/secondary/FormStreaming"));
const PrefectBoard = lazy(() => import("@/pages/secondary/PrefectBoard"));

// Nurse Routes
import { nurseRoutes } from "./nurse.routes";
// Counselor Routes
import { counselorRoutes } from "./counselor.routes";

// Import CommandMenu at route level to avoid Dialog Portal errors
import { CommandMenu } from "@/components/navigation/CommandMenu";
import { RBACRoute } from "@/components/RBACRoute";

// Layout wrapper for public pages
function PublicPageLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CommandMenu />
      <main id="main-content" tabIndex={-1}>
        <ErrorBoundary>{children}</ErrorBoundary>
      </main>
    </>
  );
}

// Layout wrapper that includes main, OnboardingGuard, and CommandMenu
function ProtectedPageLayout({ children }: { children: React.ReactNode }) {
  // FIX: Force re-mount of OnboardingGuard when user changes to ensure fresh state
  const { user } = useAuth();
  
  return (
    <>
      <CommandMenu />
      <OnboardingGuard key={user?.id}>
        <main id="main-content" tabIndex={-1}>
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
      </OnboardingGuard>
    </>
  );
}

import MonitoringDashboardDirect from "@/pages/MonitoringDashboard";
import { useAuth } from "@/contexts/AuthContext";

// Helper function to create RBAC-protected route elements
function createRBACRoute(
  path: string,
  Component: React.LazyExoticComponent<() => JSX.Element> | React.ComponentType
) {
  return (
    <RBACRoute path={path}>
      <ErrorBoundary>
        <Suspense fallback={<LoadingSpinner />}>
          <Component />
        </Suspense>
      </ErrorBoundary>
    </RBACRoute>
  );
}

export function AppRoutes() {
  const routesConfig: RouteObject[] = [
    // Public routes
    {
      path: "/",
      element: (
        <PublicPageLayout>
          <Index />
        </PublicPageLayout>
      ),
    },
    {
      path: "/auth",
      element: (
        <PublicPageLayout>
          <Auth />
        </PublicPageLayout>
      ),
    },
    // New signup flow with email verification
    {
      path: "/signup",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <NewSignupFlow />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    // Email verification route (for email link redirects)
    {
      path: "/verify-email",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <NewSignupFlow />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    // Signin alias (redirect to /auth for backwards compatibility)
    { path: "/signin", element: <Navigate to="/auth" replace /> },
    // /about route removed - About.tsx deleted as orphaned file
    {
      path: "/contact",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <Contact />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/privacy",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <Privacy />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/terms",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <Terms />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/security-info",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <SecurityPage />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/accept-invitation",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <AcceptInvitation />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/school-admin/signup",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <SchoolAdminSignup />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/resume-signup",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <ResumeSignup />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/reset-password",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <ResetPassword />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    // OAuth Callback Route (BLOCKER-002 FIX)
    {
      path: "/auth/callback",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <AuthCallback />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    // Setup Required Page (CRITICAL-003 FIX)
    {
      path: "/setup-required",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <SetupRequired />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    // Setup Page for OAuth users without profiles (BLOCKER-006 FIX)
    {
      path: "/setup",
      element: (
        <ProtectedPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <Setup />
          </Suspense>
        </ProtectedPageLayout>
      ),
    },

    // Onboarding routes (protected but accessible during onboarding)
    {
      path: "/onboarding/school-admin",
      element: (
        <ProtectedPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <OwnerOnboarding />
          </Suspense>
        </ProtectedPageLayout>
      ),
    },
    {
      path: "/onboarding/end-user",
      element: (
        <ProtectedPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <EndUserOnboarding />
          </Suspense>
        </ProtectedPageLayout>
      ),
    },
    {
      path: "/onboarding/welcome",
      element: (
        <ProtectedPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <OnboardingWelcome />
          </Suspense>
        </ProtectedPageLayout>
      ),
    },
    {
      path: "/onboarding/standalone/school",
      element: (
        <ProtectedPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <StandaloneSchool />
          </Suspense>
        </ProtectedPageLayout>
      ),
    },
    {
      path: "/onboarding/group/organization",
      element: (
        <ProtectedPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <GroupOrganization />
          </Suspense>
        </ProtectedPageLayout>
      ),
    },
    {
      path: "/onboarding/group/schools",
      element: (
        <ProtectedPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <GroupSchools />
          </Suspense>
        </ProtectedPageLayout>
      ),
    },

    // Protected Routes
    {
      path: "/",
      element: <ProtectedRoute />,
      children: [
        {
          path: "/monitoring",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/monitoring", MonitoringDashboardDirect),
            },
          ],
        },
        {
          path: "/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: (
                <Suspense fallback={<LoadingSpinner />}>
                  <DashboardPage />
                </Suspense>
              ),
            },
          ],
        },
        {
          path: "/help",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: (
                <Suspense fallback={<LoadingSpinner />}>
                  <HelpPage />
                </Suspense>
              ),
            },
          ],
        },
        {
          path: "/messages/:messageId",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: (
                <Suspense fallback={<LoadingSpinner />}>
                  <MessageDetailPage />
                </Suspense>
              ),
            },
          ],
        },

        // Teacher Routes
        {
          path: "/teacher/home",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/home", TeacherHome),
            },
          ],
        },
        {
          path: "/teacher/my-classes",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/my-classes", MyClasses),
            },
          ],
        },
        {
          path: "/teacher/attendance",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/teacher/attendance",
                TeacherAttendance
              ),
            },
          ],
        },
        {
          path: "/teacher/assessments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/teacher/assessments",
                TeacherAssessments
              ),
            },
          ],
        },
        {
          path: "/teacher/grade-entry",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/grade-entry", GradeEntry),
            },
            {
              path: ":assessmentId",
              element: createRBACRoute("/teacher/grade-entry/:assessmentId", GradeEntryDetail),
            },
          ],
        },
        {
          path: "/teacher/materials",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/materials", Materials),
            },
          ],
        },
        {
          path: "/teacher/courses",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/courses", CoursesManagement),
            },
          ],
        },
        {
          path: "/teacher/timetable",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/timetable", TeacherTimetable),
            },
          ],
        },
        {
          path: "/teacher/messages",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/messages", TeacherMessages),
            },
          ],
        },
        {
          path: "/teacher/analytics",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/analytics", TeacherAnalytics),
            },
          ],
        },

        // Principal Routes
        {
          path: "/principal/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/principal/dashboard",
                PrincipalDashboard
              ),
            },
          ],
        },
        {
          path: "/principal/approvals",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/principal/approvals", Approvals),
            },
          ],
        },
        {
          path: "/principal/grade-release",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/principal/grade-release",
                GradeRelease
              ),
            },
          ],
        },
        {
          path: "/principal/broadcast",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/principal/broadcast", Broadcast),
            },
          ],
        },
        {
          path: "/principal/reports",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/principal/reports", PrincipalReports),
            },
          ],
        },
        {
          path: "/principal/hod-audit",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/principal/hod-audit", HODAuditTool),
            },
          ],
        },
        {
          path: "/principal/courses",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/principal/courses", CoursesManagement),
            },
          ],
        },

        // Finance Routes
        {
          path: "/finance/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/dashboard", FinanceDashboard),
            },
          ],
        },
        {
          path: "/finance/fee-profiles",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/fee-profiles", FeeProfiles),
            },
          ],
        },
        {
          path: "/finance/invoices",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/invoices", InvoicesPage),
            },
          ],
        },
        {
          path: "/finance/payments-receipts",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/finance/payments-receipts",
                PaymentsReceipts
              ),
            },
          ],
        },
        {
          path: "/finance/payments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/payments", PaymentsReceipts),
            },
          ],
        },
        {
          path: "/finance/reconciliation",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/finance/reconciliation",
                Reconciliation
              ),
            },
          ],
        },

        // Nurse Routes
        ...nurseRoutes,
        // Counselor Routes
        ...counselorRoutes,
        {
          path: "/finance/reports",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/reports", FinanceReports),
            },
          ],
        },
        {
          path: "/finance/analytics",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/analytics", Analytics),
            },
          ],
        },

        // Parent Routes
        {
          path: "/parent/home",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/parent/home", ParentHome),
            },
          ],
        },
        {
          path: "/parent/child-grades",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/parent/child-grades", ParentGrades),
            },
          ],
        },
        {
          path: "/parent/child-attendance",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/parent/child-attendance",
                ParentAttendance
              ),
            },
          ],
        },
        {
          path: "/parent/child-fees",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/parent/child-fees", ParentFees),
            },
          ],
        },
        {
          path: "/parent/messages",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/parent/messages", ParentMessages),
            },
          ],
        },
        {
          path: "/parent/profile",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/parent/profile", ParentProfile),
            },
          ],
        },
        {
          path: "/parent/consent",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/parent/consent", ParentalConsent),
            },
          ],
        },

        // Student Routes
        {
          path: "/student/home",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/student/home", StudentHome),
            },
          ],
        },
        {
          path: "/student/grades",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/student/grades", StudentGrades),
            },
          ],
        },
        {
          path: "/student/attendance",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/student/attendance",
                StudentAttendance
              ),
            },
          ],
        },
        {
          path: "/student/timetable",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/student/timetable", StudentTimetable),
            },
          ],
        },
        {
          path: "/student/materials",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/student/materials", StudentMaterials),
            },
          ],
        },
        {
          path: "/student/fees",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/student/fees", StudentFees),
            },
          ],
        },
        {
          path: "/student/announcements",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/student/announcements",
                StudentAnnouncements
              ),
            },
          ],
        },

        // Teacher Course Materials
        {
          path: "/teacher/course-materials",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/course-materials", CourseMaterials),
            },
          ],
        },

        // Exam Officer Routes
        {
          path: "/exam/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/exam/dashboard", ExamDashboard),
            },
          ],
        },
        {
          path: "/exam/assessments-manager",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/exam/assessments-manager",
                AssessmentsManager
              ),
            },
          ],
        },
        {
          path: "/exam/completeness",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/exam/completeness", Completeness),
            },
          ],
        },
        {
          path: "/exam/timetable",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/exam/timetable", ExamTimetable),
            },
          ],
        },
        {
          path: "/exam/reports",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/exam/reports", ExamReports),
            },
          ],
        },

        // HOD Routes
        {
          path: "/hod/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/hod/dashboard", HODDashboard),
            },
          ],
        },
        {
          path: "/hod/department-courses",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/hod/department-courses",
                DepartmentCourses
              ),
            },
          ],
        },
        {
          path: "/hod/department-grades",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/hod/department-grades",
                DepartmentGrades
              ),
            },
          ],
        },
        {
          path: "/hod/department-communications",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/hod/department-communications",
                DepartmentCommunications
              ),
            },
          ],
        },

        // TVET Routes
        {
          path: "/tvet/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tvet/dashboard", TVETDashboard),
            },
          ],
        },
        {
          path: "/tvet/units",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tvet/units", CompetencyUnits),
            },
          ],
        },
        {
          path: "/tvet/assessments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tvet/assessments", CompetencyAssessments),
            },
          ],
        },
        {
          path: "/tvet/attachments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tvet/attachments", IndustryAttachments),
            },
          ],
        },
        {
          path: "/tvet/attachments/:attachmentId/logbook",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tvet/attachments/:attachmentId/logbook", AttachmentLogbooks),
            },
          ],
        },

        // Tertiary Education Routes
        {
          path: "/tertiary/registration",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tertiary/registration", CourseRegistration),
            },
          ],
        },
        {
          path: "/tertiary/gpa",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tertiary/gpa", AcademicStanding),
            },
          ],
        },
        {
          path: "/tertiary/transcripts",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tertiary/transcripts", TranscriptRequests),
            },
          ],
        },

        // University Admin Routes
        {
          path: "/university/vc/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/university/vc/dashboard", VCDashboard),
            },
          ],
        },
        {
          path: "/university/dean/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/university/dean/dashboard", DeanDashboard),
            },
          ],
        },
        {
          path: "/university/lecturer/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/university/lecturer/dashboard", LecturerDashboard),
            },
          ],
        },
        {
          path: "/university/registrar/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/university/registrar/dashboard", RegistrarDashboard),
            },
          ],
        },

        // TVET Admin Routes
        {
          path: "/tvet/principal/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tvet/principal/dashboard", TVETPrincipalDashboard),
            },
          ],
        },
        {
          path: "/tvet/instructor/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tvet/instructor/dashboard", TVETInstructorDashboard),
            },
          ],
        },
        {
          path: "/tvet/liaison/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tvet/liaison/dashboard", TVETLiaisonDashboard),
            },
          ],
        },
        {
          path: "/tvet/hod/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tvet/hod/dashboard", TVETHODDashboard),
            },
          ],
        },
        {
          path: "/tvet/workshop/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tvet/workshop/dashboard", WorkshopSupervisorDashboard),
            },
          ],
        },
        {
          path: "/university/department-chair/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/university/department-chair/dashboard", DepartmentChairDashboard),
            },
          ],
        },
        {
          path: "/security/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/security/dashboard", SecurityDashboard),
            },
          ],
        },
        {
          path: "/university/dvc/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/university/dvc/dashboard", DVCDashboard),
            },
          ],
        },
        {
          path: "/matron/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/matron/dashboard", MatronDashboard),
            },
          ],
        },
        {
          path: "/warden/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/warden/dashboard", WardenDashboard),
            },
          ],
        },
        {
          path: "/librarian/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/librarian/dashboard", LibrarianDashboard),
            },
          ],
        },
        {
          path: "/bursar/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/bursar/dashboard", BursarDashboard),
            },
          ],
        },
        {
          path: "/alumni/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/alumni/dashboard", AlumniDashboard),
            },
          ],
        },
        {
          path: "/sports/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/sports/dashboard", SportsCoachDashboard),
            },
          ],
        },
        {
          path: "/lab/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/lab/dashboard", LabTechnicianDashboard),
            },
          ],
        },
        {
          path: "/transport/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/transport/dashboard", TransportOfficerDashboard),
            },
          ],
        },
        {
          path: "/procurement/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/procurement/dashboard", ProcurementDashboard),
            },
          ],
        },
        {
          path: "/maintenance/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/maintenance/dashboard", MaintenanceDashboard),
            },
          ],
        },
        {
          path: "/catering/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/catering/dashboard", CateringDashboard),
            },
          ],
        },
        {
          path: "/it/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/it/dashboard", ITSupportDashboard),
            },
          ],
        },
        {
          path: "/stores/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/stores/dashboard", StoresDashboard),
            },
          ],
        },

        // LMS Routes
        {
          path: "/lms/forums",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/lms/forums", DiscussionForums),
            },
          ],
        },

        // Notification Routes
        {
          path: "/notifications",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/notifications", NotificationCenter),
            },
          ],
        },

        // Nurse Routes
        {
          path: "/nurse/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/nurse/dashboard", NurseDashboard),
            },
          ],
        },
        {
          path: "/nurse/records",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/nurse/records", NurseDashboard),
            },
          ],
        },
        {
          path: "/nurse/visits",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/nurse/visits", NurseDashboard),
            },
          ],
        },
        {
          path: "/nurse/medical-records",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/nurse/medical-records", MedicalRecords),
            },
          ],
        },
        {
          path: "/nurse/clinic-visits",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/nurse/clinic-visits", ClinicVisits),
            },
          ],
        },

        // Counselor Routes
        {
          path: "/counselor/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/counselor/dashboard", CounselorDashboard),
            },
          ],
        },
        {
          path: "/counselor/sessions",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/counselor/sessions", CounselorDashboard),
            },
          ],
        },
        {
          path: "/counselor/welfare",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/counselor/welfare", CounselorDashboard),
            },
          ],
        },

        // Owner Routes
        {
          path: "/owner/console",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/owner/console", OwnerConsole),
            },
          ],
        },
        {
          path: "/owner/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/owner/dashboard", OwnerDashboard),
            },
          ],
        },
        {
          path: "/owner/schools",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/owner/schools", OwnerSchools),
            },
          ],
        },
        {
          path: "/owner/assign-principals",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/owner/assign-principals",
                AssignPrincipals
              ),
            },
          ],
        },
        {
          path: "/owner/transfer-requests",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/owner/transfer-requests",
                TransferRequests
              ),
            },
          ],
        },
        {
          path: "/owner/billing",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/owner/billing", OwnerBilling),
            },
          ],
        },
        {
          path: "/owner/settings",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/owner/settings", OwnerSettings),
            },
          ],
        },

        // Vendor Routes
        {
          path: "/vendor",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/vendor", VendorDashboard),
            },
          ],
        },
        {
          path: "/vendor/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/vendor/dashboard", VendorDashboard),
            },
          ],
        },

        // Org Admin Routes
        {
          path: "/org",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/org", OrgAdminDashboard),
            },
          ],
        },
        {
          path: "/org/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/org/dashboard", OrgAdminDashboard),
            },
          ],
        },

        // Platform Admin Routes
        {
          path: "/platform-admin",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin",
                PlatformAdminDashboard
              ),
            },
          ],
        },
        {
          path: "/platform-admin/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/dashboard",
                PlatformAdminDashboard
              ),
            },
          ],
        },
        {
          path: "/platform-admin/tenants",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/platform-admin/tenants", Tenants),
            },
          ],
        },
        {
          path: "/platform-admin/subscriptions",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/subscriptions",
                Subscriptions
              ),
            },
          ],
        },
        {
          path: "/platform-admin/transfers",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/platform-admin/transfers", Transfers),
            },
          ],
        },
        {
          path: "/platform-admin/presets",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/platform-admin/presets", Presets),
            },
          ],
        },
        {
          path: "/platform-admin/feature-flags",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/feature-flags",
                FeatureFlags
              ),
            },
          ],
        },
        {
          path: "/platform-admin/institution-levels",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/institution-levels",
                InstitutionLevelManager
              ),
            },
          ],
        },
        {
          path: "/platform-admin/revenue",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/revenue",
                PlatformRevenueDashboard
              ),
            },
          ],
        },
        {
          path: "/platform-admin/communications",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/communications",
                EmailSmsConfiguration
              ),
            },
          ],
        },
        {
          path: "/platform-admin/database",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/database",
                DatabaseBrowser
              ),
            },
          ],
        },
        {
          path: "/platform-admin/api-keys",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/api-keys",
                ApiKeysManagement
              ),
            },
          ],
        },
        {
          path: "/platform-admin/backups",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/backups",
                BackupRestoreConsole
              ),
            },
          ],
        },
        {
          path: "/platform-admin/support",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/support",
                SupportTicketsDashboard
              ),
            },
          ],
        },
        {
          path: "/platform-admin/email-templates",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/email-templates",
                EmailTemplatesManager
              ),
            },
          ],
        },
        {
          path: "/platform-admin/tenant-analytics",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/tenant-analytics",
                TenantAnalyticsComparison
              ),
            },
          ],
        },
        {
          path: "/platform-admin/webhooks",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/webhooks",
                WebhookManager
              ),
            },
          ],
        },
        {
          path: "/platform-admin/scheduled-jobs",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/scheduled-jobs",
                ScheduledJobsManager
              ),
            },
          ],
        },
        {
          path: "/platform-admin/localization",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/localization",
                CurrencyLocalizationSettings
              ),
            },
          ],
        },
        {
          path: "/platform-admin/white-label",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/white-label",
                WhiteLabelSettings
              ),
            },
          ],
        },
        {
          path: "/platform-admin/onboarding",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/onboarding",
                OnboardingStatusTracker
              ),
            },
          ],
        },
        {
          path: "/platform-admin/churn",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/churn",
                ChurnAnalysisDashboard
              ),
            },
          ],
        },
        {
          path: "/platform-admin/quotas",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/quotas",
                UsageQuotasManager
              ),
            },
          ],
        },
        {
          path: "/platform-admin/referrals",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/referrals",
                ReferralProgramManager
              ),
            },
          ],
        },
        {
          path: "/platform-admin/geographic",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/geographic",
                GeographicMapView
              ),
            },
          ],
        },
        {
          path: "/platform-admin/bulk-operations",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/bulk-operations",
                BulkTenantOperations
              ),
            },
          ],
        },
        {
          path: "/platform-admin/env-variables",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/env-variables",
                EnvironmentVariablesManager
              ),
            },
          ],
        },
        {
          path: "/platform-admin/changelog",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/changelog",
                ChangelogManager
              ),
            },
          ],
        },
        {
          path: "/platform-admin/integrations",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/integrations",
                IntegrationStatusMonitor
              ),
            },
          ],
        },
        {
          path: "/platform-admin/deployments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/deployments",
                Deployments
              ),
            },
          ],
        },
        {
          path: "/platform-admin/audit-logs",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/platform-admin/audit-logs", AuditLogs),
            },
          ],
        },
        {
          path: "/platform-admin/activity-feed",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/activity-feed",
                LiveActivityFeed
              ),
            },
          ],
        },
        {
          path: "/platform-admin/contracts",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/contracts",
                LicenseContractManagement
              ),
            },
          ],
        },
        {
          path: "/platform-admin/gdpr",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/gdpr",
                GDPRDataExportTools
              ),
            },
          ],
        },
        {
          path: "/platform-admin/performance",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/performance",
                PerformanceMetricsDashboard
              ),
            },
          ],
        },
        {
          path: "/platform-admin/ab-testing",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/ab-testing",
                ABTestingConsole
              ),
            },
          ],
        },
        {
          path: "/platform-admin/notifications",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/notifications",
                NotificationCenter
              ),
            },
          ],
        },
        {
          path: "/platform-admin/security",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/security",
                SecurityAuditLog
              ),
            },
          ],
        },
        {
          path: "/platform-admin/reports",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/reports",
                CustomReportBuilder
              ),
            },
          ],
        },
        {
          path: "/platform-admin/crm",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/crm",
                TenantNotesCRM
              ),
            },
          ],
        },
        {
          path: "/platform-admin/invoices",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/invoices",
                InvoiceManagement
              ),
            },
          ],
        },
        {
          path: "/platform/plans",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/platform/plans", SubscriptionPlans),
            },
          ],
        },
        {
          path: "/platform-admin/plans",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/plans",
                SubscriptionPlans
              ),
            },
          ],
        },

        // Pre-Primary / Kindergarten Routes
        {
          path: "/preprimary",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/preprimary", ECDDashboard),
            },
          ],
        },
        {
          path: "/preprimary/milestones",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/preprimary/milestones", DevelopmentMilestones),
            },
          ],
        },
        {
          path: "/preprimary/meals",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/preprimary/meals", MealsNaps),
            },
          ],
        },
        {
          path: "/preprimary/daily-reports",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/preprimary/daily-reports", DailyReports),
            },
          ],
        },

        // Primary School Routes
        {
          path: "/primary",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/primary", PrimarySchoolDashboard),
            },
          ],
        },
        {
          path: "/primary/homework",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/primary/homework", HomeworkTracker),
            },
          ],
        },
        {
          path: "/primary/reading",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/primary/reading", ReadingProgram),
            },
          ],
        },

        // Junior Secondary School Routes
        {
          path: "/jss",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/jss", JSSPrincipalDashboard),
            },
          ],
        },

        // Secondary School Routes
        {
          path: "/secondary",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/secondary", SecondaryPrincipalDashboard),
            },
          ],
        },
        {
          path: "/secondary/combinations",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/secondary/combinations", SubjectCombinations),
            },
          ],
        },
        {
          path: "/secondary/university",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/secondary/university", UniversityApplications),
            },
          ],
        },
        {
          path: "/secondary/kcse",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/secondary/kcse", KCSEAnalytics),
            },
          ],
        },
        {
          path: "/secondary/careers",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/secondary/careers", CareerCounseling),
            },
          ],
        },

        // Pre-Primary Additional Routes
        {
          path: "/preprimary/toilet-training",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/preprimary/toilet-training", ToiletTraining),
            },
          ],
        },

        // Primary Additional Routes
        {
          path: "/primary/cats",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/primary/cats", CATManagement),
            },
          ],
        },
        {
          path: "/primary/prefects",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/primary/prefects", PrefectSystem),
            },
          ],
        },

        // JSS Additional Routes
        {
          path: "/jss/clubs",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/jss/clubs", ClubsManagement),
            },
          ],
        },
        {
          path: "/jss/streaming",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/jss/streaming", SubjectStreaming),
            },
          ],
        },
        {
          path: "/jss/practicals",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/jss/practicals", PracticalAssessments),
            },
          ],
        },
        {
          path: "/jss/career-exploration",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/jss/career-exploration", CareerExploration),
            },
          ],
        },
        {
          path: "/jss/bece",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/jss/bece", BECEPrep),
            },
          ],
        },

        // Pre-Primary Additional Routes
        {
          path: "/preprimary/activity-assessment",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/preprimary/activity-assessment", ActivityAssessment),
            },
          ],
        },

        // Primary Additional Routes
        {
          path: "/primary/kcpe",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/primary/kcpe", KCPEPrep),
            },
          ],
        },

        // Secondary Additional Routes
        {
          path: "/secondary/streaming",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/secondary/streaming", FormStreaming),
            },
          ],
        },
        {
          path: "/secondary/prefects",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/secondary/prefects", PrefectBoard),
            },
          ],
        },

        // Admin Routes
        {
          path: "/admin/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/dashboard", AdminDashboard),
            },
          ],
        },

        {
          path: "/analytics/advanced",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/analytics/advanced",
                AdvancedAnalytics
              ),
            },
          ],
        },
        {
          path: "/admin/users-roles",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/users-roles", UsersRoles),
            },
          ],
        },
        {
          path: "/admin/school-settings",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/admin/school-settings",
                SchoolSettings
              ),
            },
          ],
        },
        {
          path: "/admin/academic-structure",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/admin/academic-structure",
                AcademicStructure
              ),
            },
          ],
        },
        {
          path: "/admin/enrollment",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/enrollment", Enrollment),
            },
          ],
        },
        {
          path: "/admin/integrations",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/integrations", Integrations),
            },
          ],
        },
        {
          path: "/admin/communications-policies",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/admin/communications-policies",
                CommunicationsPolicies
              ),
            },
          ],
        },
        {
          path: "/admin/data-tools",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/data-tools", DataTools),
            },
          ],
        },
        {
          path: "/admin/automation",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/automation", AutomationWorkflows),
            },
          ],
        },
        {
          path: "/analytics/predictive",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/analytics/predictive", PredictiveAnalytics),
            },
          ],
        },
        {
          path: "/admin/rubrics",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/rubrics", RubricsManagement),
            },
          ],
        },
        {
          path: "/admin/webhooks",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/webhooks", WebhooksManagement),
            },
          ],
        },
        {
          path: "/admin/api-keys",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/api-keys", APIKeysManagement),
            },
          ],
        },
        {
          path: "/admin/security",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/security", SecurityDashboard),
            },
          ],
        },
        {
          path: "/security/events",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/security/events", SecurityEvents),
            },
          ],
        },
        {
          path: "/admin/error-logs",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/error-logs", ErrorLogs),
            },
          ],
        },
        {
          path: "/platform/system-health",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/platform/system-health", SystemHealthDashboard),
            },
          ],
        },
        {
          path: "/admin/communication-templates",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/communication-templates", CommunicationTemplates),
            },
          ],
        },
        {
          path: "/admin/report-templates",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/report-templates", ReportTemplates),
            },
          ],
        },
        {
          path: "/admin/payment-gateways",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/payment-gateways", PaymentGatewaySettings),
            },
          ],
        },
        {
          path: "/admin/broadcast-logs",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/broadcast-logs", BroadcastLogs),
            },
          ],
        },
        {
          path: "/admin/usage",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/usage", UsageDashboard),
            },
          ],
        },
        {
          path: "/admin/impersonation-audit",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/admin/impersonation-audit",
                ImpersonationAudit
              ),
            },
          ],
        },
        {
          path: "/admin/transport",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/transport", TransportManagement),
            },
          ],
        },
        {
          path: "/admin/disciplinary",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/disciplinary", DisciplinaryManagement),
            },
          ],
        },
        {
          path: "/admin/activities",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/activities", ActivitiesManagement),
            },
          ],
        },
        {
          path: "/admin/boarding",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/boarding", BoardingManagement),
            },
          ],
        },
        {
          path: "/admin/exams",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/exams", ExamManagement),
            },
          ],
        },
        {
          path: "/admin/assets",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/assets", AssetManagement),
            },
          ],
        },
        {
          path: "/admin/inventory",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/inventory", InventoryManagement),
            },
          ],
        },
        {
          path: "/admin/courses",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/courses", CoursesManagement),
            },
          ],
        },
        {
          path: "/admin/subjects",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/subjects", SubjectCatalog),
            },
          ],
        },
        {
          path: "/library",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/library", LibraryPage),
            },
          ],
        },
        {
          path: "/settings/sessions",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/settings/sessions", SessionManagement),
            },
          ],
        },
        {
          path: "/finance/reminders",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/reminders", FeeReminders),
            },
          ],
        },
        {
          path: "/finance/payment-analytics",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/payment-analytics", PaymentAnalytics),
            },
          ],
        },
        {
          path: "/analytics/onboarding",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/analytics/onboarding", OnboardingAnalytics),
            },
          ],
        },
        {
          path: "/admin/activity-feed",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/activity-feed", ActivityFeed),
            },
          ],
        },
        {
          path: "/admin/extra-curricular",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/extra-curricular", ExtraCurricularActivities),
            },
          ],
        },
        {
          path: "/admin/events",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/events", EventManagement),
            },
          ],
        },
        {
          path: "/hr/leave-requests",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/hr/leave-requests", StaffLeaveRequests),
            },
          ],
        },
        {
          path: "/admin/calendar",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/calendar", SchoolCalendar),
            },
          ],
        },
        {
          path: "/finance/fee-structure",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/fee-structure", FeeStructureManagement),
            },
          ],
        },
        {
          path: "/admin/guardians",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/guardians", GuardianManagement),
            },
          ],
        },
        {
          path: "/admin/academic-years",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/academic-years", AcademicYearManagement),
            },
          ],
        },
        {
          path: "/admin/grade-levels",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/grade-levels", GradeLevelManagement),
            },
          ],
        },
        {
          path: "/admin/classes",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/classes", ClassesManagement),
            },
          ],
        },
        {
          path: "/hr/leave-balance",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/hr/leave-balance", LeaveBalanceManagement),
            },
          ],
        },
        {
          path: "/admin/alumni",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/alumni", AlumniManagement),
            },
          ],
        },
        {
          path: "/admin/announcements",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/announcements", AnnouncementsManagement),
            },
          ],
        },
        {
          path: "/library/books",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/library/books", LibraryBookManagement),
            },
          ],
        },
        {
          path: "/transport/routes",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/transport/routes", TransportRouteManagement),
            },
          ],
        },
        {
          path: "/analytics/attendance-reports",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/analytics/attendance-reports", AttendanceReports),
            },
          ],
        },
        {
          path: "/admin/ai-assistant",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/ai-assistant", AIAssistant),
            },
          ],
        },
        {
          path: "/settings/accessibility",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/settings/accessibility", AccessibilitySettings),
            },
          ],
        },
        {
          path: "/admin/houses",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/houses", HousesList),
            },
          ],
        },
        {
          path: "/messaging/inbox",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/messaging/inbox", InboxMessages),
            },
          ],
        },
        {
          path: "/exam/sessions",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/exam/sessions", ExamSessionManagement),
            },
          ],
        },
        {
          path: "/finance/student-summary",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/student-summary", StudentFinancialSummary),
            },
          ],
        },
        {
          path: "/grades/report-card-generator",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/grades/report-card-generator", ReportCardGenerator),
            },
          ],
        },
        {
          path: "/grades/class-entry",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/grades/class-entry", ClassGradeEntry),
            },
          ],
        },
        {
          path: "/admin/student-import",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/student-import", StudentBulkImport),
            },
          ],
        },
        {
          path: "/library/overdue",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/library/overdue", OverdueBooks),
            },
          ],
        },
        {
          path: "/scheduling/class-timetable",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/scheduling/class-timetable", ClassTimetable),
            },
          ],
        },
        {
          path: "/library/borrowing-history",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/library/borrowing-history", BorrowingHistory),
            },
          ],
        },
        {
          path: "/admin/documents",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/documents", DocumentManager),
            },
          ],
        },
        {
          path: "/alumni/donations",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/alumni/donations", AlumniDonations),
            },
          ],
        },
        {
          path: "/lms/submissions",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/lms/submissions", AssignmentSubmissions),
            },
          ],
        },
        {
          path: "/tertiary/course-offerings",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tertiary/course-offerings", CourseOfferingsPage),
            },
          ],
        },
        {
          path: "/tvet/competency-summary",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tvet/competency-summary", CompetencySummaryPage),
            },
          ],
        },
        {
          path: "/tertiary/programs",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/tertiary/programs", ProgramCatalog),
            },
          ],
        },
        {
          path: "/hr/staff-directory",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/hr/staff-directory", StaffDirectory),
            },
          ],
        },
        {
          path: "/hr/staff-assignments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/hr/staff-assignments", StaffAssignmentsPage),
            },
          ],
        },
        {
          path: "/events/attendees",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/events/attendees", EventAttendeesPage),
            },
          ],
        },
        {
          path: "/health/medical-records",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/health/medical-records", MedicalRecordsPage),
            },
          ],
        },
        {
          path: "/boarding/dormitories",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/boarding/dormitories", DormitoryManagement),
            },
          ],
        },
        {
          path: "/communication/sms-broadcast",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/communication/sms-broadcast", SMSBroadcast),
            },
          ],
        },
        {
          path: "/admin/assets",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/assets", AssetInventory),
            },
          ],
        },
        {
          path: "/finance/billing-dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/billing-dashboard", BillingDashboard),
            },
          ],
        },
        {
          path: "/admin/audit-logs",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/audit-logs", AuditLogViewer),
            },
          ],
        },
        {
          path: "/finance/bank-accounts",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/bank-accounts", BankAccountsPage),
            },
          ],
        },
        {
          path: "/transport/fleet",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/transport/fleet", TransportFleet),
            },
          ],
        },
        {
          path: "/teacher/assignment-reminders",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/assignment-reminders", AssignmentReminderConfig),
            },
          ],
        },
        {
          path: "/admin/activities-manager",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/activities-manager", ExtraCurricularManager),
            },
          ],
        },
        {
          path: "/messaging/notifications",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/messaging/notifications", NotificationCenter),
            },
          ],
        },
        {
          path: "/health/clinic-visits",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/health/clinic-visits", ClinicVisitsPage),
            },
          ],
        },
        {
          path: "/student/counseling",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/student/counseling", CounselingWelfarePage),
            },
          ],
        },
        {
          path: "/student/stats",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/student/stats", StudentStatsDashboard),
            },
          ],
        },
        {
          path: "/admin/webhooks",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/webhooks", WebhooksManager),
            },
          ],
        },
        {
          path: "/settings/security",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/settings/security", SecuritySettingsPage),
            },
          ],
        },
        {
          path: "/finance/payment-gateways",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/payment-gateways", PaymentGatewaysPage),
            },
          ],
        },
        {
          path: "/settings/sessions",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/settings/sessions", SessionManagementPage),
            },
          ],
        },
        {
          path: "/grades/rubrics",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/grades/rubrics", RubricsManager),
            },
          ],
        },
        {
          path: "/admin/calendar-events",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/calendar-events", CalendarEventsPage),
            },
          ],
        },
        {
          path: "/finance/fee-structures",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/fee-structures", FeeStructuresPage),
            },
          ],
        },
        {
          path: "/admin/enrollments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/enrollments", EnrollmentManager),
            },
          ],
        },
        {
          path: "/finance/subscription-billing",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/subscription-billing", SubscriptionBillingPage),
            },
          ],
        },
        {
          path: "/communication/hub",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/communication/hub", CommunicationsHub),
            },
          ],
        },
        {
          path: "/teacher/courses",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/courses", TeacherCoursesPage),
            },
          ],
        },
        {
          path: "/scheduling/timetable",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/scheduling/timetable", TimetableViewer),
            },
          ],
        },
        {
          path: "/student/guardians",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/student/guardians", GuardiansManager),
            },
          ],
        },
        {
          path: "/student/disciplinary",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/student/disciplinary", DisciplinaryManager),
            },
          ],
        },
        {
          path: "/communication/announcements",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/communication/announcements", AnnouncementsPage),
            },
          ],
        },
        {
          path: "/attendance/tracker",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/attendance/tracker", AttendanceTracker),
            },
          ],
        },
        {
          path: "/alumni",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/alumni", AlumniManager),
            },
          ],
        },
        {
          path: "/admin/classes",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/classes", ClassesManager),
            },
          ],
        },
        {
          path: "/hr/leave",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/hr/leave", LeaveManagement),
            },
          ],
        },
        {
          path: "/library/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/library/dashboard", LibraryDashboard),
            },
          ],
        },
        {
          path: "/academic/grade-levels",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/academic/grade-levels", GradeLevelsManager),
            },
          ],
        },
        {
          path: "/academic/calendar",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/academic/calendar", AcademicCalendarManager),
            },
          ],
        },
        {
          path: "/settings/countries",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/settings/countries", CountriesManager),
            },
          ],
        },
        {
          path: "/admin/school-overview",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/school-overview", SchoolOverviewDashboard),
            },
          ],
        },
        {
          path: "/grades/report-cards",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/grades/report-cards", ReportCardsGenerator),
            },
          ],
        },
        {
          path: "/grades/manager",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/grades/manager", GradesManager),
            },
          ],
        },
        {
          path: "/attendance/stats",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/attendance/stats", AttendanceStatsDashboard),
            },
          ],
        },
        {
          path: "/activities/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/activities/dashboard", ActivitiesDashboard),
            },
          ],
        },
        {
          path: "/analytics/activity-feed",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/analytics/activity-feed", ActivityFeed),
            },
          ],
        },
        {
          path: "/analytics/advanced",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/analytics/advanced", AdvancedAnalyticsDashboard),
            },
          ],
        },
        {
          path: "/academic/data",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/academic/data", AcademicDataManager),
            },
          ],
        },
        {
          path: "/settings/accessibility",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/settings/accessibility", AccessibilitySettingsPage),
            },
          ],
        },
        {
          path: "/finance/airtel-money",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/airtel-money", AirtelMoneyPayments),
            },
          ],
        },
        {
          path: "/finance/mpesa",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/mpesa", MpesaPayments),
            },
          ],
        },
        {
          path: "/messaging/sms",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/messaging/sms", SMSMessagingCenter),
            },
          ],
        },
        {
          path: "/finance/pdf-generator",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/pdf-generator", PDFGenerator),
            },
          ],
        },
        {
          path: "/admin/backend-health",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/backend-health", BackendHealthDashboard),
            },
          ],
        },
        {
          path: "/health/medical-records",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/health/medical-records", MedicalRecordsManager),
            },
          ],
        },
        {
          path: "/messaging/notifications",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/messaging/notifications", NotificationsCenter),
            },
          ],
        },
        {
          path: "/admin/bulk-operations",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/bulk-operations", BulkOperationsManager),
            },
          ],
        },
        {
          path: "/finance/bank-accounts",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/bank-accounts", BankAccountsDashboard),
            },
          ],
        },
        {
          path: "/lms/assignments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/lms/assignments", AssignmentsDashboard),
            },
          ],
        },
        {
          path: "/admin/automation",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/automation", AutomationWorkflowsManager),
            },
          ],
        },
        {
          path: "/admin/guardians-manager",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/guardians-manager", AdminGuardiansManager),
            },
          ],
        },
        {
          path: "/hr/leave-management",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/hr/leave-management", LeaveManagementDashboard),
            },
          ],
        },
        {
          path: "/admin/disciplinary",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/disciplinary", DisciplinaryDashboard),
            },
          ],
        },
        {
          path: "/nurse/clinic-visits",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/nurse/clinic-visits", ClinicVisitsDashboard),
            },
          ],
        },
        {
          path: "/counselor/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/counselor/dashboard", CounselingDashboard),
            },
          ],
        },
        {
          path: "/admin/batch-operations",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/batch-operations", BatchOperationsDashboard),
            },
          ],
        },
        {
          path: "/admin/enrollments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/enrollments", EnrollmentsDashboard),
            },
          ],
        },
        {
          path: "/calendar/events",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/calendar/events", CalendarEventsManager),
            },
          ],
        },
        {
          path: "/finance/households",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/households", HouseholdsManager),
            },
          ],
        },
        {
          path: "/finance/mtn-payments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/mtn-payments", MTNMobileMoneyPayments),
            },
          ],
        },
        {
          path: "/hod/mean-scores",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/hod/mean-scores", MeanScoresDashboard),
            },
          ],
        },
        {
          path: "/org/network-analytics",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/org/network-analytics", NetworkAnalyticsDashboard),
            },
          ],
        },
        {
          path: "/security/sessions",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/security/sessions", SessionManagementDashboard),
            },
          ],
        },
        {
          path: "/analytics/predictive",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/analytics/predictive", PredictiveAnalyticsDashboard),
            },
          ],
        },
        {
          path: "/finance/payment-plans",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/payment-plans", PaymentPlansManager),
            },
          ],
        },
        {
          path: "/finance/stripe",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/stripe", StripePaymentsManager),
            },
          ],
        },
        {
          path: "/scheduling/generator",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/scheduling/generator", TimetableGeneratorPage),
            },
          ],
        },
        {
          path: "/admin/usage-tracking",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/usage-tracking", UsageTrackingDashboard),
            },
          ],
        },
        {
          path: "/admin/webhooks",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/webhooks", WebhooksDashboard),
            },
          ],
        },
        {
          path: "/messaging/whatsapp",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/messaging/whatsapp", WhatsAppMessagingPage),
            },
          ],
        },
        {
          path: "/admin/ai-tools",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/ai-tools", AIToolsPage),
            },
          ],
        },
        {
          path: "/boarding",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/boarding", BoardingDashboard),
            },
          ],
        },
        {
          path: "/messaging/broadcast-logs",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/messaging/broadcast-logs", BroadcastLogsDashboard),
            },
          ],
        },
        {
          path: "/messaging/templates",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/messaging/templates", CommunicationTemplatesManager),
            },
          ],
        },
        {
          path: "/admin/error-logs",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/error-logs", ErrorLogsDashboard),
            },
          ],
        },
        {
          path: "/security/impersonation-audit",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/security/impersonation-audit", ImpersonationAuditDashboard),
            },
          ],
        },
        {
          path: "/library",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/library", LibraryManagementPage),
            },
          ],
        },
        {
          path: "/settings/notifications",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/settings/notifications", NotificationPreferencesPage),
            },
          ],
        },
        {
          path: "/analytics/onboarding",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/analytics/onboarding", OnboardingAnalyticsDashboard),
            },
          ],
        },
        {
          path: "/reports/templates",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/reports/templates", ReportTemplatesManager),
            },
          ],
        },
        {
          path: "/security/events",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/security/events", SecurityEventsDashboard),
            },
          ],
        },
        {
          path: "/transport",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/transport", TransportDashboard),
            },
          ],
        },
        {
          path: "/admin/system-health",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/system-health", SystemHealthDashboard),
            },
          ],
        },
        {
          path: "/finance/subscription-analytics",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/subscription-analytics", SubscriptionAnalyticsDashboard),
            },
          ],
        },
        {
          path: "/grading/rubrics",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/grading/rubrics", RubricsManager),
            },
          ],
        },
        {
          path: "/resources/shared",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/resources/shared", SharedResourcesDashboard),
            },
          ],
        },
        {
          path: "/exams/tertiary",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/exams/tertiary", TertiaryExamsDashboard),
            },
          ],
        },
        {
          path: "/curriculum/subjects",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/curriculum/subjects", SubjectCatalogManager),
            },
          ],
        },
        {
          path: "/student/services",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/student/services", StudentServicesPage),
            },
          ],
        },
        {
          path: "/messaging/sms",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/messaging/sms", SMSMessagingPage),
            },
          ],
        },
        {
          path: "/staff",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/staff", StaffDashboard),
            },
          ],
        },
        {
          path: "/scheduling/timetable",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/scheduling/timetable", TimetableDashboard),
            },
          ],
        },
        {
          path: "/platform/tenants",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/platform/tenants", TenantsManager),
            },
          ],
        },
        {
          path: "/admin/system-notifications",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/system-notifications", SystemNotificationsDashboard),
            },
          ],
        },
        {
          path: "/admin/assets",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/assets", AssetsDashboard),
            },
          ],
        },
        {
          path: "/counseling",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/counseling", CounselingDashboard),
            },
          ],
        },
        {
          path: "/curriculum/materials",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/curriculum/materials", CourseMaterialsPage),
            },
          ],
        },
        {
          path: "/academic/credits",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/academic/credits", CourseCreditsPage),
            },
          ],
        },
        {
          path: "/calendar/events",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/calendar/events", CalendarEventsPage),
            },
          ],
        },
        {
          path: "/admin/audit-logs",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/audit-logs", AuditLogsDashboard),
            },
          ],
        },
        {
          path: "/admin/automation",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/automation", AutomationWorkflowsPage),
            },
          ],
        },
        {
          path: "/academic/enrollments/:classId?",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/academic/enrollments", EnrollmentsManager),
            },
          ],
        },
        {
          path: "/admin/entitlements",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/entitlements", EntitlementsPage),
            },
          ],
        },
        {
          path: "/messaging/tracking",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/messaging/tracking", DeliveryTrackingPage),
            },
          ],
        },
        {
          path: "/grading/verification",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/grading/verification", GradeVerificationPage),
            },
          ],
        },
        {
          path: "/finance/mpesa",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/mpesa", MpesaPaymentsPage),
            },
          ],
        },
        {
          path: "/messaging/channels",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/messaging/channels", MessagingChannelsPage),
            },
          ],
        },
        {
          path: "/settings/locale",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/settings/locale", LocaleSettingsPage),
            },
          ],
        },
        {
          path: "/parent/links",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/parent/links", ParentStudentLinksPage),
            },
          ],
        },
        {
          path: "/finance/billing-contact",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/billing-contact", BillingContactPage),
            },
          ],
        },
        {
          path: "/platform/pricing",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/platform/pricing", PricingTiersPage),
            },
          ],
        },
        {
          path: "/platform/subscription-plans",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/platform/subscription-plans", SubscriptionPlansManager),
            },
          ],
        },
        {
          path: "/settings/translations",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/settings/translations", TranslationsManager),
            },
          ],
        },
        {
          path: "/finance/airtel",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/airtel", AirtelPaymentsPage),
            },
          ],
        },
        {
          path: "/settings/country",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/settings/country", CountryPresetPage),
            },
          ],
        },
        {
          path: "/admin/departments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/departments", DepartmentsManager),
            },
          ],
        },
        {
          path: "/admin/data-tools",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/data-tools", DataToolsPage),
            },
          ],
        },
        {
          path: "/admin/department-presets",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/department-presets", DepartmentPresetsPage),
            },
          ],
        },
        {
          path: "/grading/scale",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/grading/scale", GradeScaleSnapshotPage),
            },
          ],
        },
        {
          path: "/admin/hod-assignments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/hod-assignments", HODAssignmentsPage),
            },
          ],
        },
        {
          path: "/admin/import",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/import", ImportWizardPage),
            },
          ],
        },
        {
          path: "/settings/validation",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/settings/validation", ValidationRulesPage),
            },
          ],
        },
        {
          path: "/analytics/usage",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/analytics/usage", UsageTrackingPage),
            },
          ],
        },
        {
          path: "/security/sessions",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/security/sessions", UserSessionsPage),
            },
          ],
        },
        {
          path: "/admin/offline-packs",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/offline-packs", OfflinePacksPage),
            },
          ],
        },
        {
          path: "/platform/principal-transfer",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/platform/principal-transfer", PrincipalTransferPage),
            },
          ],
        },
        {
          path: "/security/mfa",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/security/mfa", MFASettingsPage),
            },
          ],
        },
        {
          path: "/finance/payment-gateways",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/payment-gateways", PaymentGatewaySettingsPage),
            },
          ],
        },
        {
          path: "/admin/rate-limits",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/rate-limits", RateLimitConfiguration),
            },
          ],
        },
        {
          path: "/admin/offline-content",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/offline-content", OfflinePacksManagement),
            },
          ],
        },
        {
          path: "/messaging/conversations",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/messaging/conversations",
                ConversationsPage
              ),
            },
          ],
        },

        // Advanced Features Routes (New)
        {
          path: "/houses",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/houses", HouseManagement),
            },
          ],
        },
        {
          path: "/clinic",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/clinic", ClinicManagement),
            },
          ],
        },
        {
          path: "/staff/leave",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/staff/leave", StaffLeaveManagement),
            },
          ],
        },
        {
          path: "/exams/:id/seating",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/exams/:id/seating", ExamSeatingGenerator),
            },
          ],
        },
        {
          path: "/exams/invigilation",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/exams/invigilation", InvigilatorSchedule),
            },
          ],
        },
        {
          path: "/alumni",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/alumni", AlumniDashboard),
            },
          ],
        },
        {
          path: "/scheduling",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/scheduling", ScheduleCreator),
            },
            {
              path: "create",
              element: createRBACRoute("/scheduling/create", ScheduleCreator),
            },
            {
              path: "advanced",
              element: createRBACRoute("/scheduling/advanced", AdvancedScheduling),
            },
          ],
        },

        // Shared Routes (accessible to multiple roles)
        {
          path: "/students",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: createRBACRoute("/students", Students) },
            {
              path: ":id/details",
              element: createRBACRoute("/students/:id/details", StudentDetails),
            },
          ],
        },
        {
          path: "/staff",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: createRBACRoute("/staff", Staff) },
          ],
        },
        {
          path: "/departments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/departments", Departments),
            },
          ],
        },
        {
          path: "/settings",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: createRBACRoute("/settings", Settings) },
          ],
        },
        // Vendor Routes
        {
          path: "/vendor/transfer-requests",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/vendor/transfer-requests", PrincipalTransferRequests),
            },
          ],
        },
        // E2E Test Compatibility: Settings route aliases
        {
          path: "/admin/settings",
          element: <Navigate to="/settings" replace />,
        },
        {
          path: "/admin/settings/ai",
          element: <Navigate to="/settings" replace />,
        },
        {
          path: "/admin/settings/admission-numbers",
          element: <Navigate to="/settings" replace />,
        },
        {
          path: "/admin/settings/contracts",
          element: <Navigate to="/settings" replace />,
        },
        {
          path: "/owner/settings/subscription",
          element: <Navigate to="/owner/billing" replace />,
        },
        {
          path: "/platform-admin/settings",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: createRBACRoute("/platform-admin/settings", Settings) },
          ],
        },
        {
          path: "/reports",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: createRBACRoute("/reports", Reports) },
          ],
        },
        {
          path: "/analytics",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: createRBACRoute("/analytics", Analytics) },
          ],
        },
        {
          path: "/communication",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/communication", Communication),
            },
            {
              path: "hub",
              element: createRBACRoute("/communication/hub", CommunicationHub),
            },
          ],
        },
        {
          path: "/households",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/households", HouseholdsPage),
            },
          ],
        },
        {
          path: "/calendar",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: createRBACRoute("/calendar", Calendar) },
          ],
        },

        // Detail Routes (previously missing - migrated from dashboard.routes.tsx)
        {
          path: "/invoice/:id",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/invoice/:id", InvoiceDetail),
            },
          ],
        },
        {
          path: "/grades/assessment/:id",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/grades/assessment/:id",
                AssessmentDetail
              ),
            },
          ],
        },
      ],
    },

    {
      path: "/forbidden",
      element: (
        <PublicPageLayout>
          <Forbidden />
        </PublicPageLayout>
      ),
    },
    {
      path: "*",
      element: (
        <PublicPageLayout>
          <NotFound />
        </PublicPageLayout>
      ),
    },
  ];

  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingSpinner fullScreen />}>
        {useRoutes(routesConfig)}
      </Suspense>
    </ErrorBoundary>
  );
}
