/**
 * Parent route definitions.
 * Includes all /parent/* routes.
 */

import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

// Parent lazy imports
const ParentHome = lazyWithRetry(() => import("@/pages/parent/ParentHome"), "ParentHome");
const ParentGrades = lazyWithRetry(() => import("@/pages/parent/ChildGrades"), "ParentGrades");
const ParentAttendance = lazyWithRetry(() => import("@/pages/parent/ChildAttendance"), "ParentAttendance");
const ParentFees = lazyWithRetry(() => import("@/pages/parent/ChildFees"), "ParentFees");
const ParentMessages = lazyWithRetry(() => import("@/pages/parent/ParentMessages"), "ParentMessages");
const ParentProfile = lazyWithRetry(() => import("@/pages/parent/ParentProfile"), "ParentProfile");
const ParentalConsent = lazyWithRetry(() => import("@/pages/parent/ParentalConsentPage"), "ParentalConsent");
const ParentStudentLinksPage = lazyWithRetry(() => import("@/pages/parent/ParentStudentLinksPage"), "ParentStudentLinksPage");

export const parentRoutes: RouteObject[] = [
  rbacRoute("/parent/home", ParentHome),
  rbacRoute("/parent/dashboard", ParentHome),
  rbacRoute("/parent/child-grades", ParentGrades),
  rbacRoute("/parent/child-attendance", ParentAttendance),
  rbacRoute("/parent/child-fees", ParentFees),
  rbacRoute("/parent/messages", ParentMessages),
  rbacRoute("/parent/profile", ParentProfile),
  rbacRoute("/parent/consent", ParentalConsent),
  rbacRoute("/parent/links", ParentStudentLinksPage),
];
