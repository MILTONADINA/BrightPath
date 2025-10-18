/**
 * Platform admin and vendor routes
 */

import { Route } from "react-router-dom";
import { lazy } from "react";
import { RBACRoute } from "@/components/RBACRoute";

const PlatformAdminDashboard = lazy(() => import("@/pages/PlatformAdminDashboard"));
const TenantsDirectory = lazy(() => import("@/pages/platform/TenantsDirectory"));
const PlatformSubscriptions = lazy(() => import("@/pages/platform/PlatformSubscriptions"));
const PlatformTransfers = lazy(() => import("@/pages/platform/PlatformTransfers"));
const CountryPresets = lazy(() => import("@/pages/platform/CountryPresets"));
const PlatformFeatureFlags = lazy(() => import("@/pages/platform/PlatformFeatureFlags"));
const PlatformDeployments = lazy(() => import("@/pages/platform/PlatformDeployments"));
const PlatformAuditLogs = lazy(() => import("@/pages/platform/PlatformAuditLogs"));

export const platformRoutes = (
  <>
    <Route path="/platform-admin" element={<RBACRoute path="/platform-admin"><PlatformAdminDashboard /></RBACRoute>} />
    <Route path="/platform-admin/dashboard" element={<RBACRoute path="/platform-admin/dashboard"><PlatformAdminDashboard /></RBACRoute>} />
    <Route path="/platform-admin/tenants" element={<RBACRoute path="/platform-admin/tenants"><TenantsDirectory /></RBACRoute>} />
    <Route path="/platform-admin/subscriptions" element={<RBACRoute path="/platform-admin/subscriptions"><PlatformSubscriptions /></RBACRoute>} />
    <Route path="/platform-admin/transfers" element={<RBACRoute path="/platform-admin/transfers"><PlatformTransfers /></RBACRoute>} />
    <Route path="/platform-admin/presets" element={<RBACRoute path="/platform-admin/presets"><CountryPresets /></RBACRoute>} />
    <Route path="/platform-admin/feature-flags" element={<RBACRoute path="/platform-admin/feature-flags"><PlatformFeatureFlags /></RBACRoute>} />
    <Route path="/platform-admin/deployments" element={<RBACRoute path="/platform-admin/deployments"><PlatformDeployments /></RBACRoute>} />
    <Route path="/platform-admin/audit-logs" element={<RBACRoute path="/platform-admin/audit-logs"><PlatformAuditLogs /></RBACRoute>} />
  </>
);
