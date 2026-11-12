/**
 * Feature 43 (Staff Work, Time and Leave) portal routes.
 *
 * Each route is RBAC-wrapped: RBACRoute admits a path only when a role
 * capability entry owns it, and no role entry names /hr/work-leave today, so
 * these screens stay unreachable until the release profile admits them (the
 * feature is disabled in FIRST_SCHOOL_PORTAL_V1). The backend still authorizes
 * every call. The legacy /hr/leave* routes are untouched.
 *
 * The time day-view (/hr/work-leave/time) and capture-settings
 * (/hr/work-leave/capture-settings) screens have no page yet, so they are not
 * registered (deny by default) until those pages land.
 */
import type { RouteObject } from "react-router-dom";
import { rbacRoute } from "./route-helpers";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

const MyLeavePage = lazyWithRetry(() => import("@/pages/hr/work-leave/leave/MyLeavePage"), "WorkLeaveMyLeavePage");
const ManagerLeaveQueuePage = lazyWithRetry(
  () => import("@/pages/hr/work-leave/leave/ManagerLeaveQueuePage"),
  "WorkLeaveManagerLeaveQueuePage",
);
const TimesheetApprovalPage = lazyWithRetry(
  () => import("@/pages/hr/work-leave/assessments/TimesheetApprovalPage"),
  "WorkLeaveTimesheetApprovalPage",
);
const AssessmentsPage = lazyWithRetry(
  () => import("@/pages/hr/work-leave/assessments/AssessmentsPage"),
  "WorkLeaveAssessmentsPage",
);

export const WORK_LEAVE_ROUTE_PATHS = {
  myLeave: "/hr/work-leave/leave",
  leaveQueue: "/hr/work-leave/leave/queue",
  timesheets: "/hr/work-leave/timesheets",
  assessments: "/hr/work-leave/assessments",
} as const;

export const workLeaveRoutes: RouteObject[] = [
  rbacRoute(WORK_LEAVE_ROUTE_PATHS.myLeave, MyLeavePage),
  rbacRoute(WORK_LEAVE_ROUTE_PATHS.leaveQueue, ManagerLeaveQueuePage),
  rbacRoute(WORK_LEAVE_ROUTE_PATHS.timesheets, TimesheetApprovalPage),
  rbacRoute(WORK_LEAVE_ROUTE_PATHS.assessments, AssessmentsPage),
];
