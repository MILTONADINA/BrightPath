/**
 * Governed policy screens. RBACRoute is presentation only: the backend admits
 * each call by its stored grant or named-approver record.
 */
import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

const AdmissionsPolicies = lazyWithRetry(
  () => import("@/pages/governed-policies/AdmissionsPoliciesPage"),
  "AdmissionsPolicies",
);
const LegalHolds = lazyWithRetry(
  () => import("@/pages/governed-policies/LegalHoldsPage"),
  "LegalHolds",
);
const JurisdictionProfiles = lazyWithRetry(
  () => import("@/pages/governed-policies/JurisdictionProfilesPage"),
  "JurisdictionProfiles",
);
const ProfileCells = lazyWithRetry(
  () => import("@/pages/governed-policies/ProfileCellsPage"),
  "ProfileCells",
);

export const governedPolicyRoutes: RouteObject[] = [
  rbacRoute("/admin/admissions-policies", AdmissionsPolicies),
  rbacRoute("/admin/legal-holds", LegalHolds),
  rbacRoute("/platform-admin/jurisdiction-profiles", JurisdictionProfiles),
  rbacRoute("/platform-admin/profile-cells", ProfileCells),
];
