/**
 * Admissions staff routes (feature 04 Screen Requirements). Mounted under the
 * root ProtectedRoute; each page is wrapped by RBACRoute, a presentation-only
 * check. The backend authorizes every call: a RELEASE.OPERATION.DISABLED 404 or
 * a capability/scope refusal renders the page's denied state.
 *
 * Deny by default: no role's route allowlist includes `/admissions` until the
 * owner decides OWNER-GRANT-001, so these routes stay unreachable from default
 * navigation while the operations are disabled. Applicant/guardian-facing screens
 * and the public marketing contact page belong to a later profile (LB-08).
 */
import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

const ApplicationsQueue = lazyWithRetry(() => import("@/pages/admissions/ApplicationsQueue"), "ApplicationsQueue");
const ReviewAndDecision = lazyWithRetry(() => import("@/pages/admissions/ReviewAndDecision"), "ReviewAndDecision");
const CapacityAndOffers = lazyWithRetry(() => import("@/pages/admissions/CapacityAndOffers"), "CapacityAndOffers");
const CorrectionWithdrawalAppeal = lazyWithRetry(
  () => import("@/pages/admissions/CorrectionWithdrawalAppeal"),
  "CorrectionWithdrawalAppeal",
);
const LeadInbox = lazyWithRetry(() => import("@/pages/admissions/LeadInbox"), "LeadInbox");

export const ADMISSIONS_ROUTE_ROOT = "/admissions";

export const admissionsRoutes: RouteObject[] = [
  rbacRoute("/admissions/applications", ApplicationsQueue),
  rbacRoute("/admissions/applications/:id/review", ReviewAndDecision),
  rbacRoute("/admissions/applications/:id/offers", CapacityAndOffers),
  rbacRoute("/admissions/applications/:id/changes", CorrectionWithdrawalAppeal),
  rbacRoute("/admissions/leads", LeadInbox),
];
