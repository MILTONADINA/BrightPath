/**
 * Head of Department (HOD) route definitions.
 * Includes all /hod/* routes.
 */

import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

// HOD lazy imports
const HODDashboard = lazyWithRetry(() => import("@/pages/hod/HODDashboardNew"), "HODDashboard");
const DepartmentCourses = lazyWithRetry(() => import("@/pages/hod/DepartmentCourses"), "DepartmentCourses");
const DepartmentGrades = lazyWithRetry(() => import("@/pages/hod/DepartmentGrades"), "DepartmentGrades");
const DepartmentCommunications = lazyWithRetry(() => import("@/pages/hod/DepartmentCommunications"), "DepartmentCommunications");
const MeanScoresDashboard = lazyWithRetry(() => import("@/pages/hod/MeanScoresDashboard"), "MeanScoresDashboard");
const DepartmentStaff = lazyWithRetry(() => import("@/pages/hod/DepartmentStaff"), "DepartmentStaff");
const DepartmentDelegations = lazyWithRetry(() => import("@/pages/hod/DepartmentDelegations"), "DepartmentDelegations");

export const hodRoutes: RouteObject[] = [
  rbacRoute("/hod/dashboard", HODDashboard),
  rbacRoute("/hod/department-courses", DepartmentCourses),
  rbacRoute("/hod/department-grades", DepartmentGrades),
  rbacRoute("/hod/department-communications", DepartmentCommunications),
  rbacRoute("/hod/mean-scores", MeanScoresDashboard),
  rbacRoute("/hod/department-staff", DepartmentStaff),
  rbacRoute("/hod/delegations", DepartmentDelegations),
];
