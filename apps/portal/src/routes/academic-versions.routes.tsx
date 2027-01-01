/**
 * Feature 31 academic structure version routes (US-31.1): school calendar
 * versions (BP-ACADEMIC-CALENDAR-001), class/cohort versions
 * (BP-ACADEMIC-COHORT-001) and staff teaching assignments
 * (BP-ACADEMIC-ASSIGNMENT-001). Gated like the other capability routes:
 * rbacRoute -> RBACRoute with exact roots in roles-admin.ts. Client gating is
 * presentation only; the backend authorizes every call.
 */
import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

const CalendarVersionsPage = lazyWithRetry(
  () => import("@/pages/academic/versions/CalendarVersionsPage"),
  "CalendarVersionsPage"
);
const CohortVersionsPage = lazyWithRetry(
  () => import("@/pages/academic/versions/CohortVersionsPage"),
  "CohortVersionsPage"
);
const StaffAssignmentsPage = lazyWithRetry(
  () => import("@/pages/academic/versions/StaffAssignmentsPage"),
  "StaffAssignmentsPage"
);

const ClassPlacementPage = lazyWithRetry(
  () => import("@/pages/academic/placement/ClassPlacementPage"),
  "ClassPlacementPage"
);

export const ACADEMIC_VERSION_PATHS = {
  calendars: "/academic/calendar-versions",
  cohorts: "/academic/cohort-versions",
  assignments: "/academic/staff-assignments",
  placement: "/academic/class-placement",
} as const;

const SubjectOptions = lazyWithRetry(
  () => import("@/pages/academic/options/SubjectOptions"),
  "SubjectOptions"
);

export const academicVersionRoutes: RouteObject[] = [
  rbacRoute("/academic/options", SubjectOptions),
  rbacRoute("/academic/selections", SubjectOptions),
  rbacRoute(ACADEMIC_VERSION_PATHS.calendars, CalendarVersionsPage),
  rbacRoute(ACADEMIC_VERSION_PATHS.cohorts, CohortVersionsPage),
  rbacRoute(ACADEMIC_VERSION_PATHS.assignments, StaffAssignmentsPage),
  rbacRoute(ACADEMIC_VERSION_PATHS.placement, ClassPlacementPage),
];
