/**
 * Lazy-loaded page imports for shared routes.
 * Extracted from shared.routes.tsx to keep it under 300 lines.
 */

import { lazy } from "react";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

// Dashboard & monitoring
export const DashboardPage = lazyWithRetry(() => import("@/pages/Dashboard"), "DashboardPage");
export const MonitoringDashboardDirect = lazyWithRetry(
  () => import("@/pages/MonitoringDashboard"),
  "MonitoringDashboard"
);
export const MessageDetailPage = lazyWithRetry(() => import("@/components/communication/MessageDetailPage").then(module => ({ default: module.MessageDetailPage })), "MessageDetailPage");

// Shared pages
export const Students = lazyWithRetry(() => import("@/pages/Students"), "Students");
export const Staff = lazyWithRetry(() => import("@/pages/Staff"), "Staff");
export const StaffDetails = lazyWithRetry(() => import("@/pages/staff/StaffDetails"), "StaffDetails");
export const StaffDetailsEdit = lazyWithRetry(() => import("@/pages/staff/StaffDetailsEdit"), "StaffDetailsEdit");
export const Departments = lazyWithRetry(() => import("@/pages/Departments"), "Departments");
export const Settings = lazyWithRetry(() => import("@/pages/Settings"), "Settings");
export const Reports = lazyWithRetry(() => import("@/pages/Reports"), "Reports");
export const Analytics = lazyWithRetry(() => import("@/pages/Analytics"), "Analytics");
export const LibraryPage = lazyWithRetry(() => import("@/pages/Library"), "LibraryPage");
export const Communication = lazyWithRetry(() => import("@/pages/Communication"), "Communication");
export const HouseholdsPage = lazyWithRetry(() => import("@/pages/HouseholdsPage"), "HouseholdsPage");
export const CommunicationHub = lazyWithRetry(() => import("@/pages/CommunicationHub"), "CommunicationHub");
export const StudentDetails = lazyWithRetry(() => import("@/pages/StudentDetails"), "StudentDetails");
export const Calendar = lazyWithRetry(() => import("@/pages/Calendar"), "Calendar");
export const ClassesManagement = lazyWithRetry(() => import("@/pages/admin/ClassesManagement"), "ClassesManagement");

// Library
export const LibraryDashboard = lazyWithRetry(() => import("@/pages/library/LibraryDashboard"), "LibraryDashboard");
export const LibraryCatalogue = lazyWithRetry(() => import("@/pages/library/LibraryCatalogue"), "LibraryCatalogue");
export const LibraryCopiesLicences = lazyWithRetry(() => import("@/pages/library/LibraryCopiesLicences"), "LibraryCopiesLicences");
export const LibraryCirculationDesk = lazyWithRetry(() => import("@/pages/library/LibraryCirculationDesk"), "LibraryCirculationDesk");
export const LibraryLossDamage = lazyWithRetry(() => import("@/pages/library/LibraryLossDamage"), "LibraryLossDamage");
export const LibraryFinesAppeals = lazyWithRetry(() => import("@/pages/library/LibraryFinesAppeals"), "LibraryFinesAppeals");
export const OverdueBooks = lazyWithRetry(() => import("@/pages/library/OverdueBooks"), "OverdueBooks");
export const BorrowingHistory = lazyWithRetry(() => import("@/pages/library/BorrowingHistory"), "BorrowingHistory");

// Scheduling
export const ClassTimetable = lazyWithRetry(() => import("@/pages/scheduling/ClassTimetable"), "ClassTimetable");
export const TimetableViewer = lazyWithRetry(() => import("@/pages/scheduling/TimetableViewer"), "TimetableViewer");
// Feature 89 draft/publication authoring (presentation only; backend capability + ReleaseAdmissionGuard stay authoritative).
export const TimetableAuthoring = lazyWithRetry(() => import("@/pages/Timetable"), "TimetableAuthoring");
export const TimetableGeneratorPage = lazyWithRetry(() => import("@/pages/scheduling/TimetableGeneratorPage"), "TimetableGeneratorPage");
export const ScheduleCreator = lazyWithRetry(() => import("@/pages/scheduling/ScheduleCreator"), "ScheduleCreator");
export const AdvancedScheduling = lazyWithRetry(() => import("@/pages/scheduling/AdvancedScheduling"), "AdvancedScheduling");

// Communication
export const AnnouncementsPage = lazyWithRetry(() => import("@/pages/communication/AnnouncementsPage"), "AnnouncementsPage");
export const SMSBroadcast = lazyWithRetry(() => import("@/pages/communication/SMSBroadcast"), "SMSBroadcast");
export const AnnouncementVersionsPage = lazyWithRetry(() => import("@/pages/communication/versions/AnnouncementVersionsPage"), "AnnouncementVersionsPage");
export const SchoolAudiencesPage = lazyWithRetry(() => import("@/pages/communication/school-lifecycle/SchoolAudiencesPage"), "SchoolAudiencesPage");
export const RecipientLinksPage = lazyWithRetry(() => import("@/pages/communication/school-lifecycle/RecipientLinksPage"), "RecipientLinksPage");
export const SchoolQuietHoursPage = lazyWithRetry(() => import("@/pages/communication/school-lifecycle/SchoolQuietHoursPage"), "SchoolQuietHoursPage");

// Messaging
export const InboxMessages = lazyWithRetry(() => import("@/pages/messaging/InboxMessages"), "InboxMessages");
export const BroadcastLogsDashboard = lazyWithRetry(() => import("@/pages/messaging/BroadcastLogsDashboard"), "BroadcastLogsDashboard");
export const CommunicationTemplatesManager = lazyWithRetry(() => import("@/pages/messaging/CommunicationTemplatesManager"), "CommunicationTemplatesManager");
export const SMSMessagingCenter = lazyWithRetry(() => import("@/pages/messaging/SMSMessagingCenter"), "SMSMessagingCenter");
export const WhatsAppMessagingPage = lazyWithRetry(() => import("@/pages/messaging/WhatsAppMessagingPage"), "WhatsAppMessagingPage");
export const DeliveryTrackingPage = lazyWithRetry(() => import("@/pages/messaging/DeliveryTrackingPage"), "DeliveryTrackingPage");
export const MessagingChannelsPage = lazyWithRetry(() => import("@/pages/messaging/MessagingChannelsPage"), "MessagingChannelsPage");
export const ConversationsPage = lazyWithRetry(() => import("@/pages/messaging/ConversationsPage"), "ConversationsPage");

// Notifications
export const NotificationCenter = lazyWithRetry(() => import("@/pages/notifications/NotificationCenter"), "NotificationCenter");

// Grades
export const ReportCardGenerator = lazyWithRetry(() => import("@/pages/grades/ReportCardGenerator"), "ReportCardGenerator");
export const ClassGradeEntry = lazyWithRetry(() => import("@/pages/grades/GradeEntry"), "ClassGradeEntry");
export const RubricsManager = lazyWithRetry(() => import("@/pages/grades/RubricsManager"), "RubricsManager");
export const ReportCardsGenerator = lazyWithRetry(() => import("@/pages/grades/ReportCardsGenerator"), "ReportCardsGenerator");
export const GradesManager = lazyWithRetry(() => import("@/pages/grades/GradesManager"), "GradesManager");
export const AssessmentDetail = lazyWithRetry(() => import("@/pages/grades/AssessmentDetail"), "AssessmentDetail");

// Grading
export const GradeVerificationPage = lazyWithRetry(() => import("@/pages/grading/GradeVerificationPage"), "GradeVerificationPage");
export const GradeScaleSnapshotPage = lazyWithRetry(() => import("@/pages/grading/GradeScaleSnapshotPage"), "GradeScaleSnapshotPage");

// Attendance
export const AttendanceTracker = lazyWithRetry(() => import("@/pages/attendance/AttendanceTracker"), "AttendanceTracker");
export const AttendanceStatsDashboard = lazyWithRetry(() => import("@/pages/attendance/AttendanceStatsDashboard"), "AttendanceStatsDashboard");
export const AttendanceSessionDetail = lazyWithRetry(() => import("@/pages/attendance/AttendanceSessionDetail"), "AttendanceSessionDetail");
export const AttendancePolicyAdmin = lazyWithRetry(() => import("@/pages/attendance/AttendancePolicyAdmin"), "AttendancePolicyAdmin");
export const AttendanceCorrections = lazyWithRetry(() => import("@/pages/attendance/AttendanceCorrections"), "AttendanceCorrections");
export const AttendanceCorrectionApprovals = lazyWithRetry(() => import("@/pages/attendance/AttendanceCorrectionApprovals"), "AttendanceCorrectionApprovals");
export const ConfiguredSessionMark = lazyWithRetry(() => import("@/pages/attendance/ConfiguredSessionMark"), "ConfiguredSessionMark");
export const MarkAttendance = lazyWithRetry(() => import("@/pages/MarkAttendance"), "MarkAttendance");

// Academic
export const GradeLevelsManager = lazyWithRetry(() => import("@/pages/academic/GradeLevelsManager"), "GradeLevelsManager");
export const AcademicCalendarManager = lazyWithRetry(() => import("@/pages/academic/AcademicCalendarManager"), "AcademicCalendarManager");
export const AcademicDataManager = lazyWithRetry(() => import("@/pages/academic/AcademicDataManager"), "AcademicDataManager");
export const CourseCreditsPage = lazyWithRetry(() => import("@/pages/academic/CourseCreditsPage"), "CourseCreditsPage");
export const EnrollmentsManager = lazyWithRetry(() => import("@/pages/academic/EnrollmentsManager"), "EnrollmentsManager");
export const WithdrawLearnerPage = lazyWithRetry(() => import("@/pages/enrolment-exit/WithdrawLearnerPage"), "WithdrawLearnerPage");
export const AssessmentPolicyManager = lazyWithRetry(() => import("@/pages/academic/AssessmentPolicyManager"), "AssessmentPolicyManager");
export const AssessmentDefinitionForm = lazyWithRetry(() => import("@/pages/academic/AssessmentDefinitionForm"), "AssessmentDefinitionForm");
export const AssessmentDefinitionsPage = lazyWithRetry(() => import("@/pages/academic/AssessmentDefinitionsPage"), "AssessmentDefinitionsPage");

// Settings
export const CountriesManager = lazyWithRetry(() => import("@/pages/settings/CountriesManager"), "CountriesManager");
export const SecuritySettingsPage = lazyWithRetry(() => import("@/pages/settings/SecuritySettingsPage"), "SecuritySettingsPage");
export const AccessibilitySettings = lazyWithRetry(() => import("@/pages/settings/AccessibilitySettings"), "AccessibilitySettings");
export const NotificationPreferencesPage = lazyWithRetry(() => import("@/pages/settings/NotificationPreferencesPage"), "NotificationPreferencesPage");
export const SessionManagement = lazyWithRetry(() => import("@/pages/settings/SessionManagement"), "SessionManagement");
export const LocaleSettingsPage = lazyWithRetry(() => import("@/pages/settings/LocaleSettingsPage"), "LocaleSettingsPage");
export const TranslationsManager = lazyWithRetry(() => import("@/pages/settings/TranslationsManager"), "TranslationsManager");
export const CountryPresetPage = lazyWithRetry(() => import("@/pages/settings/CountryPresetPage"), "CountryPresetPage");
export const ValidationRulesPage = lazyWithRetry(() => import("@/pages/settings/ValidationRulesPage"), "ValidationRulesPage");
export const PrivacySettingsPage = lazyWithRetry(() => import("@/pages/settings/PrivacySettingsPage"), "PrivacySettingsPage");

// Security
export const SessionManagementDashboard = lazyWithRetry(() => import("@/pages/security/SessionManagementDashboard"), "SessionManagementDashboard");
export const ImpersonationAuditDashboard = lazyWithRetry(() => import("@/pages/security/ImpersonationAuditDashboard"), "ImpersonationAuditDashboard");
export const RetainedReportsPage = lazyWithRetry(() => import("@/pages/reports/RetainedReportsPage"), "RetainedReportsPage");
export const RetentionRulePage = lazyWithRetry(() => import("@/pages/reports/RetentionRulePage"), "RetentionRulePage");
export const MFASettingsPage = lazyWithRetry(() => import("@/pages/security/MFASettingsPage"), "MFASettingsPage");

// Activities
export const ActivitiesDashboard = lazyWithRetry(() => import("@/pages/activities/ActivitiesDashboard"), "ActivitiesDashboard");
export const MediaPublicationReviewPage = lazyWithRetry(() => import("@/pages/activities/MediaPublicationReviewPage"), "MediaPublicationReviewPage");
export const UsageTrackingPage = lazyWithRetry(() => import("@/pages/analytics/UsageTrackingPage"), "UsageTrackingPage");
export const ActivityFeed = lazyWithRetry(() => import("@/pages/admin/ActivityFeed"), "ActivityFeed");

// Calendar
export const CalendarEventsManager = lazyWithRetry(() => import("@/pages/calendar/CalendarEventsManager"), "CalendarEventsManager");

// Transport
export const TransportDashboard = lazyWithRetry(() => import("@/pages/transport/TransportDashboard"), "TransportDashboard");
export const TransportFleet = lazyWithRetry(() => import("@/pages/transport/TransportFleet"), "TransportFleet");
export const TransportRouteManagement = lazyWithRetry(() => import("@/pages/transport/TransportRouteManagement"), "TransportRouteManagement");
export const TransportHandoverAuthorities = lazyWithRetry(() => import("@/pages/transport/TransportHandoverAuthorities"), "TransportHandoverAuthorities");
export const TransportCustodyOversight = lazyWithRetry(() => import("@/pages/transport/TransportCustodyOversight"), "TransportCustodyOversight");

// Health
export const MedicalRecordsPage = lazyWithRetry(() => import("@/pages/health/MedicalRecordsPage"), "MedicalRecordsPage");
export const ClinicVisitsPage = lazyWithRetry(() => import("@/pages/health/ClinicVisitsPage"), "ClinicVisitsPage");

// Reports
export const ReportTemplatesManager = lazyWithRetry(() => import("@/pages/reports/ReportTemplatesManager"), "ReportTemplatesManager");

// Alumni
export const AlumniDonations = lazyWithRetry(() => import("@/pages/alumni/AlumniDonations"), "AlumniDonations");
export const ContributionLinks = lazyWithRetry(() => import("@/pages/alumni/ContributionLinks"), "ContributionLinks");
export const AlumniFunds = lazyWithRetry(() => import("@/pages/alumni/AlumniFunds"), "AlumniFunds");
export const AlumniManager = lazyWithRetry(() => import("@/pages/alumni/AlumniManager"), "AlumniManager");

// LMS
export const AssignmentSubmissions = lazyWithRetry(() => import("@/pages/lms/AssignmentSubmissions"), "AssignmentSubmissions");
export const AssignmentsDashboard = lazyWithRetry(() => import("@/pages/lms/AssignmentsDashboard"), "AssignmentsDashboard");
export const DiscussionForums = lazyWithRetry(() => import("@/pages/lms/DiscussionForums"), "DiscussionForums");
export const ForumDetail = lazyWithRetry(() => import("@/pages/lms/ForumDetail"), "ForumDetail");
export const QuizExaminerKeyView = lazyWithRetry(() => import("@/pages/lms/QuizExaminerKeyView"), "QuizExaminerKeyView");

// Events
export const EventAttendeesPage = lazyWithRetry(() => import("@/pages/events/EventAttendeesPage"), "EventAttendeesPage");

// Boarding
export const DormitoryManagement = lazyWithRetry(() => import("@/pages/boarding/DormitoryManagement"), "DormitoryManagement");
export const BoardingDashboard = lazyWithRetry(() => import("@/pages/boarding/BoardingDashboard"), "BoardingDashboard");
// Boarding custody (feature 06): dashboard, placement, occupancy, roll call,
// leave, transitions, reconciliation, welfare. Welfare is its own restricted
// route; no other boarding screen links to it.
export const DormitoryCustodyDashboard = lazyWithRetry(() => import("@/pages/boarding/DormitoryCustodyDashboard"), "DormitoryCustodyDashboard");
export const BoardingPlacementPage = lazyWithRetry(() => import("@/pages/boarding/PlacementPage"), "BoardingPlacementPage");
export const BoardingOccupancyPage = lazyWithRetry(() => import("@/pages/boarding/OccupancyPage"), "BoardingOccupancyPage");
export const BoardingRollCallPage = lazyWithRetry(() => import("@/pages/boarding/RollCallPage"), "BoardingRollCallPage");
export const BoardingLeaveDecisionPage = lazyWithRetry(() => import("@/pages/boarding/LeaveDecisionPage"), "BoardingLeaveDecisionPage");
export const BoardingCustodyTransitionsPage = lazyWithRetry(() => import("@/pages/boarding/CustodyTransitionsPage"), "BoardingCustodyTransitionsPage");
export const BoardingReconciliationPage = lazyWithRetry(() => import("@/pages/boarding/ReconciliationPage"), "BoardingReconciliationPage");
export const BoardingWelfarePage = lazyWithRetry(() => import("@/pages/boarding/WelfarePage"), "BoardingWelfarePage");
/** [path, page] pairs registered through rbacRoute in shared.routes.tsx. */
export const BOARDING_CUSTODY_ROUTES = [
  ["/boarding/dormitories/:id/dashboard", DormitoryCustodyDashboard],
  ["/boarding/placements", BoardingPlacementPage],
  ["/boarding/occupancy", BoardingOccupancyPage],
  ["/boarding/roll-call", BoardingRollCallPage],
  ["/boarding/leave", BoardingLeaveDecisionPage],
  ["/boarding/transitions", BoardingCustodyTransitionsPage],
  ["/boarding/reconciliation", BoardingReconciliationPage],
  ["/boarding/welfare", BoardingWelfarePage],
] as const;

// Curriculum
export const SubjectCatalogManager = lazyWithRetry(() => import("@/pages/curriculum/SubjectCatalogManager"), "SubjectCatalogManager");
export const CourseMaterialsPage = lazyWithRetry(() => import("@/pages/curriculum/CourseMaterialsPage"), "CourseMaterialsPage");

// Resources
export const SharedResourcesDashboard = lazyWithRetry(() => import("@/pages/resources/SharedResourcesDashboard"), "SharedResourcesDashboard");

// Staff
// Feature 43: the legacy staff leave screen is retired; /staff/leave renders
// the policy-versioned self-service page (no removed approve/reject/deny route).
export const StaffLeaveManagement = lazyWithRetry(() => import("@/pages/hr/work-leave/leave/MyLeavePage"), "StaffLeaveManagement");

// Careers (feature 32, O-32-1): closed-state applicant shell only; performs no submission
export const CareersApplicationIntake = lazyWithRetry(() => import("@/pages/careers/ApplicationIntake"), "CareersApplicationIntake");

// Advanced Features
export const HouseManagement = lazyWithRetry(() => import("@/components/house/HouseManagement").then(module => ({ default: module.HouseManagementPage })), "HouseManagement");
export const ClinicManagement = lazyWithRetry(() => import("@/components/health/ClinicManagement").then(module => ({ default: module.ClinicManagementPage })), "ClinicManagement");
export const Profile = lazyWithRetry(() => import("@/pages/Profile"), "Profile");
export const SubscriptionRequired = lazyWithRetry(() => import("@/pages/SubscriptionRequired"), "SubscriptionRequired");

// features/feature-09 (US-09.2 to US-09.4): communication-safety staff screens
export const ModerationWorkspacePage = lazyWithRetry(() => import("@/pages/communication/moderation/ModerationWorkspacePage"), "ModerationWorkspacePage");
export const EmergencyConsolePage = lazyWithRetry(() => import("@/pages/communication/emergency/EmergencyConsolePage"), "EmergencyConsolePage");
export const DispatchStatusPage = lazyWithRetry(() => import("@/pages/communication/dispatch/DispatchStatusPage"), "DispatchStatusPage");
export const CommunicationPreferencesPage = lazyWithRetry(() => import("@/pages/communication/preferences/CommunicationPreferencesPage"), "CommunicationPreferencesPage");

// Feature 73: integrations settings, also the fixed delegated-OAuth return route (OAUTH_RETURN_ROUTE).
export const IntegrationsSettings = lazy(() => import("@/pages/settings/IntegrationsSettings"));
// BP-LEARNER-ONBOARD-001 (list A row 50): single-learner onboarding.
export const LearnerOnboardPage = lazy(() => import("@/pages/students/learner-onboard/LearnerOnboardPage"));
