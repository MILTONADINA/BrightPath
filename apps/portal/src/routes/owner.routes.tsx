/**
 * Owner and organization route definitions.
 * Includes /owner/*, /org/* routes.
 */

import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

// Owner lazy imports
const OwnerConsole = lazyWithRetry(() => import("@/pages/owner/NetworkDashboard"), "OwnerConsole");
const OwnerDashboard = lazyWithRetry(() => import("@/pages/owner/OwnerDashboard"), "OwnerDashboard");
const OwnerSchools = lazyWithRetry(() => import("@/pages/owner/SchoolsDirectory"), "OwnerSchools");
const OwnerSchoolDetail = lazyWithRetry(() => import("@/pages/owner/OwnerSchoolDetail"), "OwnerSchoolDetail");
const SchoolTopologySettings = lazyWithRetry(() => import("@/pages/tenancy-lifecycle/SchoolTopologySettingsPage"), "SchoolTopologySettings");
const SchoolInstitutionType = lazyWithRetry(() => import("@/pages/tenancy-lifecycle/organization/SchoolInstitutionTypePage"), "SchoolInstitutionType");
const TenantAddress = lazyWithRetry(() => import("@/pages/tenancy-lifecycle/organization/TenantClaimsPage").then(m => ({ default: m.AddressPage })), "TenantAddress");
const TenantDomain = lazyWithRetry(() => import("@/pages/tenancy-lifecycle/organization/TenantClaimsPage").then(m => ({ default: m.DomainPage })), "TenantDomain");
const ServiceHistory = lazyWithRetry(() => import("@/pages/tenancy-lifecycle/organization/OwnerServicePage").then(m => ({ default: m.ServiceHistoryPage })), "ServiceHistory");
const CancelService = lazyWithRetry(() => import("@/pages/tenancy-lifecycle/organization/OwnerServicePage").then(m => ({ default: m.CancelServicePage })), "CancelService");
const AssignPrincipals = lazyWithRetry(() => import("@/pages/owner/AssignPrincipals"), "AssignPrincipals");
const TransferRequests = lazyWithRetry(() => import("@/pages/owner/TransferRequests"), "TransferRequests");
const OwnerBilling = lazyWithRetry(() => import("@/pages/owner/OrganizationBilling"), "OwnerBilling");
const OwnerSettings = lazyWithRetry(() => import("@/pages/owner/OrganizationSettings"), "OwnerSettings");

// Org Admin
const OrgAdminDashboard = lazyWithRetry(() => import("@/pages/org/OrgAdminDashboard"), "OrgAdminDashboard");
const NetworkAnalyticsDashboard = lazyWithRetry(() => import("@/pages/org/NetworkAnalyticsDashboard"), "NetworkAnalyticsDashboard");

// Feature 62 institution model (presentation only; the backend decides access)
const InstitutionSetupPage = lazyWithRetry(() => import("@/pages/organization/institutions/InstitutionSetupPage"), "InstitutionSetupPage");
const NetworkReportsPage = lazyWithRetry(() => import("@/pages/organization/network/NetworkReportsPage"), "NetworkReportsPage");
const StaffAssignmentsPage = lazyWithRetry(() => import("@/pages/organization/network/StaffAssignmentsPage"), "StaffAssignmentsPage");
const MerchantBindingsPage = lazyWithRetry(() => import("@/pages/organization/network/MerchantBindingsPage"), "MerchantBindingsPage");

export const ownerRoutes: RouteObject[] = [
  // Owner Routes
  rbacRoute("/owner/console", OwnerConsole),
  rbacRoute("/owner/dashboard", OwnerDashboard),
  rbacRoute("/owner/schools", OwnerSchools),
  rbacRoute("/owner/schools/topology", SchoolTopologySettings),
  rbacRoute("/owner/schools/institution-type", SchoolInstitutionType),
  rbacRoute("/owner/schools/:schoolId", OwnerSchoolDetail),
  rbacRoute("/owner/assign-principals", AssignPrincipals),
  rbacRoute("/owner/transfer-requests", TransferRequests),
  rbacRoute("/owner/billing", OwnerBilling),
  rbacRoute("/owner/settings/domain", TenantAddress),
  rbacRoute("/owner/settings/custom-domain", TenantDomain),
  rbacRoute("/owner/settings/lifecycle", ServiceHistory),
  rbacRoute("/owner/settings/cancellation", CancelService),
  rbacRoute("/owner/settings", OwnerSettings),

  // Org Admin Routes
  rbacRoute("/org", OrgAdminDashboard),
  rbacRoute("/org/dashboard", OrgAdminDashboard),
  rbacRoute("/org/network-analytics", NetworkAnalyticsDashboard),

  // Feature 62 institution model routes (no sidebar entry until the profile admits them)
  rbacRoute("/organization/institutions", InstitutionSetupPage),
  rbacRoute("/organization/network/reports", NetworkReportsPage),
  rbacRoute("/organization/network/staff-assignments", StaffAssignmentsPage),
  rbacRoute("/organization/network/merchant-bindings", MerchantBindingsPage),
];
