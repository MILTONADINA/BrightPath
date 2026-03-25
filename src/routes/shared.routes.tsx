/**
 * Shared route definitions.
 * Routes accessible to multiple roles: dashboard, settings, library,
 * communication, messaging, scheduling, grades, attendance, academic, etc.
 */

import { Suspense } from "react";
import { RouteObject } from "react-router-dom";
import { rbacRoute, createRBACRoute, RoleBasedLayout } from "./route-helpers";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

// Dashboard & monitoring
const DashboardPage = lazyWithRetry(() => import("@/pages/Dashboard"), "DashboardPage");
import MonitoringDashboardDirect from "@/pages/MonitoringDashboard";
const MessageDetailPage = lazyWithRetry(() => import("@/components/communication/MessageDetailPage").then(module => ({ default: module.MessageDetailPage })), "MessageDetailPage");

// Shared pages
const Students = lazyWithRetry(() => import("@/pages/Students"), "Students");
const Staff = lazyWithRetry(() => import("@/pages/Staff"), "Staff");
const Departments = lazyWithRetry(() => import("@/pages/Departments"), "Departments");
const Settings = lazyWithRetry(() => import("@/pages/Settings"), "Settings");
const Reports = lazyWithRetry(() => import("@/pages/Reports"), "Reports");
const Analytics = lazyWithRetry(() => import("@/pages/Analytics"), "Analytics");
const LibraryPage = lazyWithRetry(() => import("@/pages/Library"), "LibraryPage");
const Communication = lazyWithRetry(() => import("@/pages/Communication"), "Communication");
const HouseholdsPage = lazyWithRetry(() => import("@/pages/HouseholdsPage"), "HouseholdsPage");
const CommunicationHub = lazyWithRetry(() => import("@/pages/CommunicationHub"), "CommunicationHub");
const StudentDetails = lazyWithRetry(() => import("@/pages/StudentDetails"), "StudentDetails");
const Calendar = lazyWithRetry(() => import("@/pages/Calendar"), "Calendar");
const ClassesManagement = lazyWithRetry(() => import("@/pages/admin/ClassesManagement"), "ClassesManagement");

// Library
const LibraryDashboard = lazyWithRetry(() => import("@/pages/library/LibraryDashboard"), "LibraryDashboard");
const OverdueBooks = lazyWithRetry(() => import("@/pages/library/OverdueBooks"), "OverdueBooks");
const BorrowingHistory = lazyWithRetry(() => import("@/pages/library/BorrowingHistory"), "BorrowingHistory");

// Scheduling
const ClassTimetable = lazyWithRetry(() => import("@/pages/scheduling/ClassTimetable"), "ClassTimetable");
const TimetableViewer = lazyWithRetry(() => import("@/pages/scheduling/TimetableViewer"), "TimetableViewer");
const TimetableGeneratorPage = lazyWithRetry(() => import("@/pages/scheduling/TimetableGeneratorPage"), "TimetableGeneratorPage");
const ScheduleCreator = lazyWithRetry(() => import("@/pages/scheduling/ScheduleCreator"), "ScheduleCreator");
const AdvancedScheduling = lazyWithRetry(() => import("@/pages/scheduling/AdvancedScheduling"), "AdvancedScheduling");

// Communication
const AnnouncementsPage = lazyWithRetry(() => import("@/pages/communication/AnnouncementsPage"), "AnnouncementsPage");
const _CommunicationsHub = lazyWithRetry(() => import("@/pages/communication/CommunicationsHub"), "CommunicationsHub");
const SMSBroadcast = lazyWithRetry(() => import("@/pages/communication/SMSBroadcast"), "SMSBroadcast");

// Messaging
const InboxMessages = lazyWithRetry(() => import("@/pages/messaging/InboxMessages"), "InboxMessages");
const BroadcastLogsDashboard = lazyWithRetry(() => import("@/pages/messaging/BroadcastLogsDashboard"), "BroadcastLogsDashboard");
const CommunicationTemplatesManager = lazyWithRetry(() => import("@/pages/messaging/CommunicationTemplatesManager"), "CommunicationTemplatesManager");
const SMSMessagingCenter = lazyWithRetry(() => import("@/pages/messaging/SMSMessagingCenter"), "SMSMessagingCenter");
const _SMSMessagingPage = lazyWithRetry(() => import("@/pages/messaging/SMSMessagingPage"), "SMSMessagingPage");
const WhatsAppMessagingPage = lazyWithRetry(() => import("@/pages/messaging/WhatsAppMessagingPage"), "WhatsAppMessagingPage");
const DeliveryTrackingPage = lazyWithRetry(() => import("@/pages/messaging/DeliveryTrackingPage"), "DeliveryTrackingPage");
const MessagingChannelsPage = lazyWithRetry(() => import("@/pages/messaging/MessagingChannelsPage"), "MessagingChannelsPage");
const ConversationsPage = lazyWithRetry(() => import("@/pages/messaging/ConversationsPage"), "ConversationsPage");

// Notifications
const NotificationCenter = lazyWithRetry(() => import("@/pages/platform/NotificationCenter"), "NotificationCenter");

// Grades
const ReportCardGenerator = lazyWithRetry(() => import("@/pages/grades/ReportCardGenerator"), "ReportCardGenerator");
const ClassGradeEntry = lazyWithRetry(() => import("@/pages/grades/GradeEntry"), "ClassGradeEntry");
const RubricsManager = lazyWithRetry(() => import("@/pages/grades/RubricsManager"), "RubricsManager");
const ReportCardsGenerator = lazyWithRetry(() => import("@/pages/grades/ReportCardsGenerator"), "ReportCardsGenerator");
const GradesManager = lazyWithRetry(() => import("@/pages/grades/GradesManager"), "GradesManager");
const AssessmentDetail = lazyWithRetry(() => import("@/pages/grades/AssessmentDetail"), "AssessmentDetail");

// Grading
const GradeVerificationPage = lazyWithRetry(() => import("@/pages/grading/GradeVerificationPage"), "GradeVerificationPage");
const GradeScaleSnapshotPage = lazyWithRetry(() => import("@/pages/grading/GradeScaleSnapshotPage"), "GradeScaleSnapshotPage");

// Attendance
const AttendanceTracker = lazyWithRetry(() => import("@/pages/attendance/AttendanceTracker"), "AttendanceTracker");
const AttendanceStatsDashboard = lazyWithRetry(() => import("@/pages/attendance/AttendanceStatsDashboard"), "AttendanceStatsDashboard");

// Academic
const GradeLevelsManager = lazyWithRetry(() => import("@/pages/academic/GradeLevelsManager"), "GradeLevelsManager");
const AcademicCalendarManager = lazyWithRetry(() => import("@/pages/academic/AcademicCalendarManager"), "AcademicCalendarManager");
const AcademicDataManager = lazyWithRetry(() => import("@/pages/academic/AcademicDataManager"), "AcademicDataManager");
const CourseCreditsPage = lazyWithRetry(() => import("@/pages/academic/CourseCreditsPage"), "CourseCreditsPage");
const EnrollmentsManager = lazyWithRetry(() => import("@/pages/academic/EnrollmentsManager"), "EnrollmentsManager");

// Settings
const CountriesManager = lazyWithRetry(() => import("@/pages/settings/CountriesManager"), "CountriesManager");
const SecuritySettingsPage = lazyWithRetry(() => import("@/pages/settings/SecuritySettingsPage"), "SecuritySettingsPage");
const AccessibilitySettings = lazyWithRetry(() => import("@/pages/settings/AccessibilitySettings"), "AccessibilitySettings");
const NotificationPreferencesPage = lazyWithRetry(() => import("@/pages/settings/NotificationPreferencesPage"), "NotificationPreferencesPage");
const SessionManagement = lazyWithRetry(() => import("@/pages/settings/SessionManagement"), "SessionManagement");
const LocaleSettingsPage = lazyWithRetry(() => import("@/pages/settings/LocaleSettingsPage"), "LocaleSettingsPage");
const TranslationsManager = lazyWithRetry(() => import("@/pages/settings/TranslationsManager"), "TranslationsManager");
const CountryPresetPage = lazyWithRetry(() => import("@/pages/settings/CountryPresetPage"), "CountryPresetPage");
const ValidationRulesPage = lazyWithRetry(() => import("@/pages/settings/ValidationRulesPage"), "ValidationRulesPage");

// Security
const SessionManagementDashboard = lazyWithRetry(() => import("@/pages/security/SessionManagementDashboard"), "SessionManagementDashboard");
const ImpersonationAuditDashboard = lazyWithRetry(() => import("@/pages/security/ImpersonationAuditDashboard"), "ImpersonationAuditDashboard");
const MFASettingsPage = lazyWithRetry(() => import("@/pages/security/MFASettingsPage"), "MFASettingsPage");

// Activities
const ActivitiesDashboard = lazyWithRetry(() => import("@/pages/activities/ActivitiesDashboard"), "ActivitiesDashboard");
const UsageTrackingPage = lazyWithRetry(() => import("@/pages/analytics/UsageTrackingPage"), "UsageTrackingPage");
const ActivityFeed = lazyWithRetry(() => import("@/pages/admin/ActivityFeed"), "ActivityFeed");

// Calendar
const CalendarEventsManager = lazyWithRetry(() => import("@/pages/calendar/CalendarEventsManager"), "CalendarEventsManager");

// Transport
const TransportDashboard = lazyWithRetry(() => import("@/pages/transport/TransportDashboard"), "TransportDashboard");
const TransportFleet = lazyWithRetry(() => import("@/pages/transport/TransportFleet"), "TransportFleet");
const TransportRouteManagement = lazyWithRetry(() => import("@/pages/transport/TransportRouteManagement"), "TransportRouteManagement");

// Health
const MedicalRecordsPage = lazyWithRetry(() => import("@/pages/health/MedicalRecordsPage"), "MedicalRecordsPage");
const ClinicVisitsPage = lazyWithRetry(() => import("@/pages/health/ClinicVisitsPage"), "ClinicVisitsPage");

// Reports
const ReportTemplatesManager = lazyWithRetry(() => import("@/pages/reports/ReportTemplatesManager"), "ReportTemplatesManager");

// Alumni
const AlumniDonations = lazyWithRetry(() => import("@/pages/alumni/AlumniDonations"), "AlumniDonations");
const AlumniManager = lazyWithRetry(() => import("@/pages/alumni/AlumniManager"), "AlumniManager");

// LMS
const AssignmentSubmissions = lazyWithRetry(() => import("@/pages/lms/AssignmentSubmissions"), "AssignmentSubmissions");
const AssignmentsDashboard = lazyWithRetry(() => import("@/pages/lms/AssignmentsDashboard"), "AssignmentsDashboard");
const DiscussionForums = lazyWithRetry(() => import("@/pages/lms/DiscussionForums"), "DiscussionForums");

// Events
const EventAttendeesPage = lazyWithRetry(() => import("@/pages/events/EventAttendeesPage"), "EventAttendeesPage");

// Boarding
const DormitoryManagement = lazyWithRetry(() => import("@/pages/boarding/DormitoryManagement"), "DormitoryManagement");
const BoardingDashboard = lazyWithRetry(() => import("@/pages/boarding/BoardingDashboard"), "BoardingDashboard");

// Curriculum
const SubjectCatalogManager = lazyWithRetry(() => import("@/pages/curriculum/SubjectCatalogManager"), "SubjectCatalogManager");
const CourseMaterialsPage = lazyWithRetry(() => import("@/pages/curriculum/CourseMaterialsPage"), "CourseMaterialsPage");

// Resources
const SharedResourcesDashboard = lazyWithRetry(() => import("@/pages/resources/SharedResourcesDashboard"), "SharedResourcesDashboard");

// Staff
const StaffLeaveManagement = lazyWithRetry(() => import("@/pages/staff/LeaveManagement").then(module => ({ default: module.StaffLeaveManagementPage })), "StaffLeaveManagement");

// Advanced Features
const HouseManagement = lazyWithRetry(() => import("@/components/house/HouseManagement").then(module => ({ default: module.HouseManagementPage })), "HouseManagement");
const ClinicManagement = lazyWithRetry(() => import("@/components/health/ClinicManagement").then(module => ({ default: module.ClinicManagementPage })), "ClinicManagement");

export const sharedRoutes: RouteObject[] = [
  // Monitoring & Dashboard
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

  // Shared entity routes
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
  rbacRoute("/staff", Staff),
  rbacRoute("/classes", ClassesManagement),
  rbacRoute("/departments", Departments),
  rbacRoute("/settings", Settings),
  rbacRoute("/reports", Reports),
  rbacRoute("/analytics", Analytics),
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
  rbacRoute("/households", HouseholdsPage),
  rbacRoute("/calendar", Calendar),

  // Library
  rbacRoute("/library", LibraryPage),
  rbacRoute("/library/dashboard", LibraryDashboard),
  rbacRoute("/library/overdue", OverdueBooks),
  rbacRoute("/library/borrowing-history", BorrowingHistory),

  // Scheduling
  rbacRoute("/scheduling/class-timetable", ClassTimetable),
  rbacRoute("/scheduling/timetable", TimetableViewer),
  rbacRoute("/scheduling/generator", TimetableGeneratorPage),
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

  // Communication
  rbacRoute("/communication/announcements", AnnouncementsPage),
  rbacRoute("/communication/sms-broadcast", SMSBroadcast),

  // Messaging
  rbacRoute("/messaging/inbox", InboxMessages),
  rbacRoute("/messaging/notifications", NotificationCenter),
  rbacRoute("/messaging/sms", SMSMessagingCenter),
  rbacRoute("/messaging/whatsapp", WhatsAppMessagingPage),
  rbacRoute("/messaging/broadcast-logs", BroadcastLogsDashboard),
  rbacRoute("/messaging/templates", CommunicationTemplatesManager),
  rbacRoute("/messaging/tracking", DeliveryTrackingPage),
  rbacRoute("/messaging/channels", MessagingChannelsPage),
  rbacRoute("/messaging/conversations", ConversationsPage),

  // Notifications
  rbacRoute("/notifications", NotificationCenter),

  // LMS Routes
  rbacRoute("/lms/forums", DiscussionForums),
  rbacRoute("/lms/submissions", AssignmentSubmissions),
  rbacRoute("/lms/assignments", AssignmentsDashboard),

  // Grades
  rbacRoute("/grades/report-card-generator", ReportCardGenerator),
  rbacRoute("/grades/class-entry", ClassGradeEntry),
  rbacRoute("/grades/rubrics", RubricsManager),
  rbacRoute("/grades/report-cards", ReportCardsGenerator),
  rbacRoute("/grades/manager", GradesManager),
  rbacRoute("/grades/assessment/:id", AssessmentDetail),

  // Grading
  rbacRoute("/grading/rubrics", RubricsManager),
  rbacRoute("/grading/verification", GradeVerificationPage),
  rbacRoute("/grading/scale", GradeScaleSnapshotPage),

  // Attendance
  rbacRoute("/attendance/tracker", AttendanceTracker),
  rbacRoute("/attendance/stats", AttendanceStatsDashboard),

  // Academic
  rbacRoute("/academic/grade-levels", GradeLevelsManager),
  rbacRoute("/academic/calendar", AcademicCalendarManager),
  rbacRoute("/academic/data", AcademicDataManager),
  rbacRoute("/academic/credits", CourseCreditsPage),
  rbacRoute("/academic/enrollments/:classId?", EnrollmentsManager),

  // Settings
  rbacRoute("/settings/sessions", SessionManagement),
  rbacRoute("/settings/security", SecuritySettingsPage),
  rbacRoute("/settings/accessibility", AccessibilitySettings),
  rbacRoute("/settings/countries", CountriesManager),
  rbacRoute("/settings/notifications", NotificationPreferencesPage),
  rbacRoute("/settings/locale", LocaleSettingsPage),
  rbacRoute("/settings/translations", TranslationsManager),
  rbacRoute("/settings/country", CountryPresetPage),
  rbacRoute("/settings/validation", ValidationRulesPage),

  // Security
  rbacRoute("/security/sessions", SessionManagementDashboard),
  rbacRoute("/security/impersonation-audit", ImpersonationAuditDashboard),
  rbacRoute("/security/mfa", MFASettingsPage),

  // Activities
  rbacRoute("/activities/dashboard", ActivitiesDashboard),

  // Analytics
  rbacRoute("/analytics/activity-feed", ActivityFeed),
  rbacRoute("/analytics/usage", UsageTrackingPage),

  // Calendar
  rbacRoute("/calendar/events", CalendarEventsManager),

  // Transport
  rbacRoute("/transport", TransportDashboard),
  rbacRoute("/transport/routes", TransportRouteManagement),
  rbacRoute("/transport/fleet", TransportFleet),

  // Health
  rbacRoute("/health/medical-records", MedicalRecordsPage),
  rbacRoute("/health/clinic-visits", ClinicVisitsPage),

  // Events
  rbacRoute("/events/attendees", EventAttendeesPage),

  // Boarding
  rbacRoute("/boarding/dormitories", DormitoryManagement),
  rbacRoute("/boarding", BoardingDashboard),

  // Curriculum
  rbacRoute("/curriculum/subjects", SubjectCatalogManager),
  rbacRoute("/curriculum/materials", CourseMaterialsPage),

  // Resources
  rbacRoute("/resources/shared", SharedResourcesDashboard),

  // Reports
  rbacRoute("/reports/templates", ReportTemplatesManager),

  // Alumni
  rbacRoute("/alumni/donations", AlumniDonations),
  rbacRoute("/alumni", AlumniManager),

  // Staff
  rbacRoute("/staff/leave", StaffLeaveManagement),

  // Advanced Features
  rbacRoute("/houses", HouseManagement),
  rbacRoute("/clinic", ClinicManagement),
];
