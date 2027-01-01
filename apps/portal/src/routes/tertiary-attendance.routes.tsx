/**
 * Feature 86 tertiary attendance decisions (staff only).
 * The route is deny-by-default: RBACRoute admits it only for roles whose
 * capability route list names /portal/tertiary/attendance (none today; the
 * integrator adds staff roles per wiring.md). The backend still authorises
 * every operation with its own capability grant.
 */

import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { RouteObject } from "react-router-dom";
import { rbacRoute } from "./route-helpers";

export const TERTIARY_ATTENDANCE_DECISIONS_PATH = "/portal/tertiary/attendance/decisions";

const TertiaryAttendanceDecisionsPage = lazyWithRetry(
  () => import("@/pages/tertiary-attendance/TertiaryAttendanceDecisionsPage"),
  "TertiaryAttendanceDecisionsPage",
);

// J148, J149: pending operations, on no release list.
const AttendanceRulesPage = lazyWithRetry(
  () => import("@/pages/tertiary-attendance/rules/AttendanceRulesPage"),
  "AttendanceRulesPage",
);
const EngagementDefinitionsPage = lazyWithRetry(
  () => import("@/pages/tertiary-attendance/rules/EngagementDefinitionsPage"),
  "EngagementDefinitionsPage",
);

export const tertiaryAttendanceRoutes: RouteObject[] = [
  rbacRoute(TERTIARY_ATTENDANCE_DECISIONS_PATH, TertiaryAttendanceDecisionsPage),
  rbacRoute("/tertiary/attendance-rules", AttendanceRulesPage),
  rbacRoute("/tertiary/engagement-definitions", EngagementDefinitionsPage),
];
