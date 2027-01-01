import { RouteObject } from "react-router-dom";
import { rbacRoute } from "./route-helpers";
import { identityRoutes } from "./identity.routes";
import { routesInBuild } from "./release-profile-routes";
import {
  ActivitiesDashboard, MediaPublicationReviewPage, UsageTrackingPage, ActivityFeed,
  CalendarEventsManager,
  TransportDashboard, TransportFleet, TransportRouteManagement, TransportCustodyOversight, TransportHandoverAuthorities, ClassConsentCheck, LearnerIndicatorView,
  MedicalRecordsPage, ClinicVisitsPage,
  ReportTemplatesManager,
  AlumniDonations, AlumniFunds,
  ContributionLinks, AlumniManager,
  EventAttendeesPage,
  DormitoryManagement, BoardingDashboard, BOARDING_CUSTODY_ROUTES,
  SubjectCatalogManager, CourseMaterialsPage,
  SharedResourcesDashboard,
  StaffLeaveManagement,
  HouseManagement, ClinicManagement,
  CareersApplicationIntake,
} from "./shared.routes.imports";

// Middle of sharedRoutes (split for the portal file cap); order is preserved by
// spreading it in sequence in shared.routes.tsx.
export const sharedRoutesOperations: RouteObject[] = [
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
  rbacRoute("/transport/handover-authorities", TransportHandoverAuthorities),
  rbacRoute("/consents/class-check", ClassConsentCheck),
  rbacRoute("/analytics/learner-view", LearnerIndicatorView),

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

  // Alumni: outside FIRST_SCHOOL_PORTAL_V1, absent from a release build (features 44-50).
  ...routesInBuild([
    rbacRoute("/alumni/donations", AlumniDonations),
    rbacRoute("/finance/funds", AlumniFunds),
    rbacRoute("/finance/contribution-links", ContributionLinks),
    rbacRoute("/alumni", AlumniManager),
  ]),

  // Staff
  rbacRoute("/staff/leave", StaffLeaveManagement),
];

// Remainder of sharedRoutes, spread after the feature 29 registration.
export const sharedRoutesRemainder: RouteObject[] = [
  // Careers (feature 32): deny-by-default route; the page renders only the closed state (O-32-1)
  rbacRoute("/careers/apply", CareersApplicationIntake),

  // Advanced Features
  rbacRoute("/houses", HouseManagement),
  rbacRoute("/clinic", ClinicManagement),
  ...identityRoutes, // Feature 21 (FR-007)
];
