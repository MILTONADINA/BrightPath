/**
 * Feature 43 (Staff Work, Time and Leave) portal routes.
 *
 * Each route is RBAC-wrapped: RBACRoute admits a path only when a role
 * capability entry owns it, and no role entry names /hr/work-leave today, so
 * these screens stay unreachable until the release profile admits them (the
 * feature is disabled in FIRST_SCHOOL_PORTAL_V1). The backend still authorizes
 * every call. The legacy /hr/leave*, /hr/leave-requests and /staff/leave paths
 * now render these pages too (admin.routes.tsx, shared.routes.imports.ts).
 *
 * The time day-view (/hr/work-leave/time) and the read-only capture-settings
 * (/hr/work-leave/capture-settings) screens are registered the same way; they
 * stay unreachable until a role capability entry and the release profile
 * admit them.
 */
import type { RouteObject } from "react-router-dom";
import { rbacRoute } from "./route-helpers";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

const FeatureNotAvailablePage = lazyWithRetry(
  () => import("@/pages/employment/FeatureNotAvailablePage"),
  "FeatureNotAvailablePage",
);

export const WORK_LEAVE_ROUTE_PATHS = {
  myLeave: "/hr/work-leave/leave",
  leaveQueue: "/hr/work-leave/leave/queue",
  timesheets: "/hr/work-leave/timesheets",
  assessments: "/hr/work-leave/assessments",
  time: "/hr/work-leave/time",
  captureSettings: "/hr/work-leave/capture-settings",
} as const;

export const workLeaveRoutes: RouteObject[] = [
  rbacRoute(WORK_LEAVE_ROUTE_PATHS.myLeave, FeatureNotAvailablePage),
  rbacRoute(WORK_LEAVE_ROUTE_PATHS.leaveQueue, FeatureNotAvailablePage),
  rbacRoute(WORK_LEAVE_ROUTE_PATHS.timesheets, FeatureNotAvailablePage),
  rbacRoute(WORK_LEAVE_ROUTE_PATHS.assessments, FeatureNotAvailablePage),
  rbacRoute(WORK_LEAVE_ROUTE_PATHS.time, FeatureNotAvailablePage),
  rbacRoute(WORK_LEAVE_ROUTE_PATHS.captureSettings, FeatureNotAvailablePage),
];
