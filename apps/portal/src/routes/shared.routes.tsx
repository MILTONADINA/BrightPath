/**
 * Shared route definitions.
 * Routes accessible to multiple roles: dashboard, settings, library,
 * communication, messaging, scheduling, grades, attendance, academic, etc.
 */

import { Suspense, lazy } from "react";
import { RouteObject } from "react-router-dom";
import { rbacRoute, createRBACRoute, RoleBasedLayout } from "./route-helpers";
import { routesInBuild } from "./release-profile-routes";
import { RosterBatchRoutePage } from "@/pages/students/roster-batch/RosterBatchRoute";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { identityRoutes } from "./identity.routes";

// All lazy-loaded page imports are centralized in shared.routes.imports.ts
import {
  DashboardPage, MonitoringDashboardDirect, MessageDetailPage,
  Students, Staff, StaffDetails, StaffDetailsEdit, Departments, Settings, Reports, Analytics,
  LibraryPage, Communication, HouseholdsPage, CommunicationHub,
  StudentDetails, Calendar, ClassesManagement,
  LibraryDashboard, LibraryCatalogue, OverdueBooks, BorrowingHistory,
  LibraryCopiesLicences, LibraryCirculationDesk, LibraryLossDamage, LibraryFinesAppeals,
  ClassTimetable, TimetableViewer, TimetableAuthoring, TimetableGeneratorPage, ScheduleCreator, AdvancedScheduling,
  AnnouncementsPage, SMSBroadcast, AnnouncementVersionsPage,
  InboxMessages, BroadcastLogsDashboard, CommunicationTemplatesManager,
  SMSMessagingCenter, WhatsAppMessagingPage, DeliveryTrackingPage, MessagingChannelsPage, ConversationsPage,
  NotificationCenter,
  ReportCardGenerator, ClassGradeEntry, RubricsManager, ReportCardsGenerator, GradesManager, AssessmentDetail,
  GradeVerificationPage, GradeScaleSnapshotPage,
  AttendanceTracker, AttendanceStatsDashboard, AttendanceSessionDetail, AttendancePolicyAdmin, ConfiguredSessionMark,
  GradeLevelsManager, AcademicCalendarManager, AcademicDataManager, CourseCreditsPage, EnrollmentsManager, WithdrawLearnerPage,
  AssessmentPolicyManager, AssessmentDefinitionForm, AssessmentDefinitionsPage,
  CountriesManager, SecuritySettingsPage, AccessibilitySettings, NotificationPreferencesPage,
  SessionManagement, LocaleSettingsPage, TranslationsManager, CountryPresetPage, ValidationRulesPage,
  PrivacySettingsPage,
  SessionManagementDashboard, MFASettingsPage, Profile, SubscriptionRequired,
  ActivitiesDashboard, MediaPublicationReviewPage, UsageTrackingPage, ActivityFeed,
  CalendarEventsManager,
  TransportDashboard, TransportFleet, TransportRouteManagement, TransportCustodyOversight,
  MedicalRecordsPage, ClinicVisitsPage,
  ReportTemplatesManager,
  AlumniDonations, AlumniManager,
  AssignmentSubmissions, AssignmentsDashboard, DiscussionForums, ForumDetail, QuizExaminerKeyView,
  EventAttendeesPage,
  DormitoryManagement, BoardingDashboard, BOARDING_CUSTODY_ROUTES,
  SubjectCatalogManager, CourseMaterialsPage,
  SharedResourcesDashboard,
  StaffLeaveManagement,
  HouseManagement, ClinicManagement,
  MarkAttendance,
  CareersApplicationIntake,
  ModerationWorkspacePage, EmergencyConsolePage, DispatchStatusPage, CommunicationPreferencesPage,
} from "./shared.routes.imports";
import { payrollRoutes } from "@/pages/staff/payroll/payroll.routes";
// Feature 73: integrations settings, also the fixed delegated-OAuth return route (OAUTH_RETURN_ROUTE).
const IntegrationsSettings = lazy(() => import("@/pages/settings/IntegrationsSettings"));

// Universal route: RoleBasedLayout + Suspense, deliberately NO RBACRoute.
const universalRoute = (path: string, Page: typeof MFASettingsPage): RouteObject => ({
  path,
  element: <RoleBasedLayout />,
  children: [{ index: true, element: <Suspense fallback={<LoadingSpinner />}><Page /></Suspense> }],
});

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
      { path: "roster-batch", element: createRBACRoute("/students/roster-batch", RosterBatchRoutePage) },
    ],
  },
  {
    path: "/staff",
    element: <RoleBasedLayout />,
    children: [
      { index: true, element: createRBACRoute("/staff", Staff) },
      { path: ":id", element: createRBACRoute("/staff/:id", StaffDetails) },
      { path: ":id/edit", element: createRBACRoute("/staff/:id/edit", StaffDetailsEdit) },
    ],
  },
  rbacRoute("/classes", ClassesManagement),
  // FR-003 / O-13-1: absent from the release build (release-profile-routes.ts).
  ...routesInBuild([rbacRoute("/departments", Departments)]),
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
  rbacRoute("/library/catalogue", LibraryCatalogue),
  rbacRoute("/library/copies-licences", LibraryCopiesLicences), rbacRoute("/library/desk", LibraryCirculationDesk),
  rbacRoute("/library/loss-damage", LibraryLossDamage), rbacRoute("/library/fines-appeals", LibraryFinesAppeals),
  rbacRoute("/library/overdue", OverdueBooks),
  rbacRoute("/library/borrowing-history", BorrowingHistory),

  // Scheduling
  rbacRoute("/scheduling/class-timetable", ClassTimetable),
  rbacRoute("/scheduling/timetable", TimetableViewer),
  rbacRoute("/scheduling/timetable-authoring", TimetableAuthoring),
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
  rbacRoute("/communication/announcement-versions", AnnouncementVersionsPage),
  // features/feature-09: emergency is a separate route, never linked from compose
  rbacRoute("/communication/moderation", ModerationWorkspacePage),
  rbacRoute("/communication/emergency", EmergencyConsolePage),
  rbacRoute("/communication/dispatches/:id", DispatchStatusPage),
  rbacRoute("/communication/preferences", CommunicationPreferencesPage),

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
  {
    path: "/lms/forums",
    element: <RoleBasedLayout />,
    children: [
      { index: true, element: createRBACRoute("/lms/forums", DiscussionForums) },
      {
        path: ":forumId",
        element: createRBACRoute("/lms/forums/:forumId", ForumDetail),
      },
    ],
  },
  rbacRoute("/lms/submissions", AssignmentSubmissions),
  rbacRoute("/lms/assignments", AssignmentsDashboard),
  // Feature 71 examiner key view: no role route grant yet (deny by default).
  rbacRoute("/lms/quiz-keys", QuizExaminerKeyView),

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
  rbacRoute("/attendance/mark/:classId", MarkAttendance),
  rbacRoute("/attendance/stats", AttendanceStatsDashboard),
  // F-010: single attendance-session view ("View session" button)
  rbacRoute("/attendance/session/:id", AttendanceSessionDetail),
  // Feature 31: policy (admin capability routes) and configured-session marking (admin + teacher)
  rbacRoute("/attendance/policy", AttendancePolicyAdmin),
  rbacRoute("/attendance/configured/mark", ConfiguredSessionMark),
  rbacRoute("/teacher/attendance/configured", ConfiguredSessionMark),

  // Academic
  rbacRoute("/academic/grade-levels", GradeLevelsManager),
  rbacRoute("/academic/calendar", AcademicCalendarManager),
  rbacRoute("/academic/data", AcademicDataManager),
  rbacRoute("/academic/credits", CourseCreditsPage),
  rbacRoute("/academic/enrollments/:enrolmentId/withdraw", WithdrawLearnerPage),
  rbacRoute("/academic/enrollments/:classId?", EnrollmentsManager),
  // BP-ASSESSMENT-POLICY-001 (publish/supersede) and BP-ASSESSMENT-DEFINE-001 (define)
  rbacRoute("/academic/assessment-policies", AssessmentPolicyManager),
  rbacRoute("/academic/assessment-definitions", AssessmentDefinitionsPage),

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
  rbacRoute("/settings/privacy", PrivacySettingsPage),
  rbacRoute("/settings/integrations", IntegrationsSettings),

  // Security
  rbacRoute("/security/sessions", SessionManagementDashboard),
  // FR-016 / O-05-2: support impersonation is absent from release 1, so
  // /security/impersonation-audit has no route entry (not merely denied).
  universalRoute("/security/mfa", MFASettingsPage),
  universalRoute("/profile", Profile),
  universalRoute("/subscription-required", SubscriptionRequired),
  // Activities
  rbacRoute("/activities/dashboard", ActivitiesDashboard),
  rbacRoute("/activities/media-publications/review/:mediaObjectId", MediaPublicationReviewPage),

  // Analytics
  rbacRoute("/analytics/activity-feed", ActivityFeed),
  rbacRoute("/analytics/usage", UsageTrackingPage),

  // Calendar
  rbacRoute("/calendar/events", CalendarEventsManager),

  // Transport
  rbacRoute("/transport", TransportDashboard),
  rbacRoute("/transport/routes", TransportRouteManagement),
  rbacRoute("/transport/fleet", TransportFleet),
  rbacRoute("/transport/custody", TransportCustodyOversight),

  // Health
  rbacRoute("/health/medical-records", MedicalRecordsPage),
  rbacRoute("/health/clinic-visits", ClinicVisitsPage),

  // Events
  rbacRoute("/events/attendees", EventAttendeesPage),

  // Boarding
  rbacRoute("/boarding/dormitories", DormitoryManagement),
  rbacRoute("/boarding", BoardingDashboard),
  ...BOARDING_CUSTODY_ROUTES.map(([path, Component]) => rbacRoute(path, Component)),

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
  ...payrollRoutes, // feature 29: always registered, gated off inside each page

  // Careers (feature 32): deny-by-default route; the page renders only the closed state (O-32-1)
  rbacRoute("/careers/apply", CareersApplicationIntake),

  // Advanced Features
  rbacRoute("/houses", HouseManagement),
  rbacRoute("/clinic", ClinicManagement),
  ...identityRoutes, // Feature 21 (FR-007)
];
