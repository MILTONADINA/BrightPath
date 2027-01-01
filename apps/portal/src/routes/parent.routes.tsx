/**
 * Parent route definitions.
 * Includes all /parent/* routes.
 *
 * Feature 21 FR-005 / X-01: the whole guardian surface is ABSENT from
 * FIRST_SCHOOL_PORTAL_V1, so this list is filtered through the release profile
 * (release-profile-routes.ts): a release build registers no /parent/* route and
 * no navigation entry points at one. Development and test builds keep the
 * screens so they stay verifiable against the backend.
 *
 * Feature-01 FR-014 / matrix step 7: the child-grades screen stays absent until
 * Q-06 decides whether a guardian may see publication — it carries no
 * navigation entry, and `ParentGrades` (the older screen with the same view) is
 * not mounted at all.
 */

import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";
import { routesInBuild } from "./release-profile-routes";

// Parent lazy imports
const ParentHome = lazyWithRetry(() => import("@/pages/parent/ParentHome"), "ParentHome");
const ParentGrades = lazyWithRetry(() => import("@/pages/parent/ChildGrades"), "ParentGrades");
const ParentAttendance = lazyWithRetry(() => import("@/pages/parent/ChildAttendance"), "ParentAttendance");
const ParentFees = lazyWithRetry(() => import("@/pages/parent/ChildFees"), "ParentFees");
const ParentMessages = lazyWithRetry(() => import("@/pages/parent/ParentMessages"), "ParentMessages");
const ParentProfile = lazyWithRetry(() => import("@/pages/parent/ParentProfile"), "ParentProfile");
const ParentalConsent = lazyWithRetry(() => import("@/pages/parent/ParentalConsentPage"), "ParentalConsent");
const DietLimitsPage = lazyWithRetry(() => import("@/pages/parent/DietLimitsPage"), "DietLimitsPage");
const ParentStudentLinksPage = lazyWithRetry(() => import("@/pages/parent/ParentStudentLinksPage"), "ParentStudentLinksPage");

export const parentRoutes: RouteObject[] = routesInBuild([
  rbacRoute("/parent/home", ParentHome),
  rbacRoute("/parent/dashboard", ParentHome),
  rbacRoute("/parent/child-grades", ParentGrades),
  rbacRoute("/parent/child-attendance", ParentAttendance),
  rbacRoute("/parent/child-fees", ParentFees),
  rbacRoute("/parent/messages", ParentMessages),
  rbacRoute("/parent/profile", ParentProfile),
  rbacRoute("/parent/consent", ParentalConsent),
  rbacRoute("/parent/links", ParentStudentLinksPage),
  rbacRoute("/parent/diet-limits", DietLimitsPage),
]);
