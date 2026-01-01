/**
 * Platform admin and vendor routes
 */

import { Route } from "react-router-dom";
import { lazy } from "react";
import { RBACRoute } from "@/components/RBACRoute";

const PlatformDashboard = lazy(() => import("@/pages/platform/PlatformDashboard"));
const TenantsDirectory = lazy(() => import("@/pages/platform/TenantsDirectory"));
const PlatformSubscriptions = lazy(() => import("@/pages/platform/PlatformSubscriptions"));
const PlatformTransfers = lazy(() => import("@/pages/platform/PlatformTransfers"));
const CountryPresets = lazy(() => import("@/pages/platform/CountryPresets"));
const PlatformFeatureFlags = lazy(() => import("@/pages/platform/FeatureFlagsManager"));
const PlatformDeployments = lazy(() => import("@/pages/platform/PlatformDeployments"));
const PlatformAuditLogs = lazy(() => import("@/pages/platform/PlatformAuditLogs"));
const RateLimitConfiguration = lazy(() => import("@/pages/platform/RateLimitConfiguration"));
const MaintenanceMode = lazy(() => import("@/pages/platform/MaintenanceMode"));
const GlobalAnnouncements = lazy(() => import("@/pages/platform/GlobalAnnouncements"));
const PlatformPaymentSettingsPage = lazy(() => import("@/pages/platform/PlatformPaymentSettings"));
const NetworkManagement = lazy(() => import("@/pages/platform/NetworkManagement"));
const NetworkWizard = lazy(() => import("@/pages/platform/NetworkWizard"));
const PlanManagement = lazy(() => import("@/pages/platform/PlanManagement"));
const TenantDirectory = lazy(() => import("@/pages/platform/TenantDirectory"));
const VendorSubscriptionManagement = lazy(() => import("@/pages/VendorSubscriptionManagement"));

export const platformRoutes = (
  <>
    <Route path="/platform-admin" element={<RBACRoute path="/platform-admin"><PlatformDashboard /></RBACRoute>} />
    <Route path="/platform-admin/dashboard" element={<RBACRoute path="/platform-admin/dashboard"><PlatformDashboard /></RBACRoute>} />
    <Route path="/platform-admin/tenants" element={<RBACRoute path="/platform-admin/tenants"><TenantsDirectory /></RBACRoute>} />
    <Route path="/platform-admin/subscriptions" element={<RBACRoute path="/platform-admin/subscriptions"><PlatformSubscriptions /></RBACRoute>} />
    <Route path="/platform-admin/transfers" element={<RBACRoute path="/platform-admin/transfers"><PlatformTransfers /></RBACRoute>} />
    <Route path="/platform-admin/presets" element={<RBACRoute path="/platform-admin/presets"><CountryPresets /></RBACRoute>} />
    <Route path="/platform-admin/feature-flags" element={<RBACRoute path="/platform-admin/feature-flags"><PlatformFeatureFlags /></RBACRoute>} />
    <Route path="/platform-admin/deployments" element={<RBACRoute path="/platform-admin/deployments"><PlatformDeployments /></RBACRoute>} />
    <Route path="/platform-admin/audit-logs" element={<RBACRoute path="/platform-admin/audit-logs"><PlatformAuditLogs /></RBACRoute>} />
    <Route path="/platform-admin/rate-limits" element={<RBACRoute path="/platform-admin/rate-limits"><RateLimitConfiguration /></RBACRoute>} />
    <Route path="/platform-admin/maintenance" element={<RBACRoute path="/platform-admin/maintenance"><MaintenanceMode /></RBACRoute>} />
    <Route path="/platform-admin/announcements" element={<RBACRoute path="/platform-admin/announcements"><GlobalAnnouncements /></RBACRoute>} />
    <Route path="/platform-admin/payment-settings" element={<RBACRoute path="/platform-admin/payment-settings"><PlatformPaymentSettingsPage /></RBACRoute>} />
    <Route path="/platform-admin/network" element={<RBACRoute path="/platform-admin/network"><NetworkManagement /></RBACRoute>} />
    <Route path="/platform-admin/network-wizard" element={<RBACRoute path="/platform-admin/network-wizard"><NetworkWizard /></RBACRoute>} />
    <Route path="/platform-admin/plans" element={<RBACRoute path="/platform-admin/plans"><PlanManagement /></RBACRoute>} />
    <Route path="/platform-admin/tenant-directory" element={<RBACRoute path="/platform-admin/tenant-directory"><TenantDirectory /></RBACRoute>} />
    <Route path="/platform-admin/vendor-subscriptions" element={<RBACRoute path="/platform-admin/vendor-subscriptions"><VendorSubscriptionManagement /></RBACRoute>} />
  </>
);
