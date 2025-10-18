/**
 * Platform admin and vendor routes
 */

import { Route } from "react-router-dom";
import { lazy } from "react";
import { RBACRoute } from "@/components/RBACRoute";

const PlatformAdminDashboard = lazy(() => import("@/pages/PlatformAdminDashboard"));
const PlatformLayout = lazy(() => import("@/pages/platform/PlatformLayout"));
const TenantDirectory = lazy(() => import("@/pages/platform/TenantDirectory"));
const FeatureFlagsManager = lazy(() => import("@/pages/platform/FeatureFlagsManager"));
const NetworkWizard = lazy(() => import("@/pages/platform/NetworkWizard"));
const NetworkManagement = lazy(() => import("@/pages/platform/NetworkManagement"));
const PlanManagement = lazy(() => import("@/pages/platform/PlanManagement"));
const SubscriptionPlans = lazy(() => import("@/pages/platform/SubscriptionPlans"));
const VendorSubscriptionManagement = lazy(() => import("@/pages/VendorSubscriptionManagement"));
const OwnerDashboard = lazy(() => import("@/pages/OwnerDashboard"));
const OwnerPolicies = lazy(() => import("@/pages/OwnerPolicies"));
const NetworkDashboard = lazy(() => import("@/pages/owner/NetworkDashboard"));
const NetworkInstitutions = lazy(() => import("@/pages/owner/NetworkInstitutions"));
const PlanSelection = lazy(() => import("@/pages/PlanSelection"));
const ResourceLibrary = lazy(() => import("@/pages/ResourceLibrary"));
const OfflinePacksPage = lazy(() => import("@/pages/OfflinePacksPage"));
const OfflinePacksManagement = lazy(() => import("@/pages/OfflinePacksManagement"));
const Examples = lazy(() => import("@/pages/Examples"));

export const platformRoutes = (
  <>
    <Route path="/platform-admin" element={<RBACRoute path="/platform-admin"><PlatformAdminDashboard /></RBACRoute>} />
    <Route path="/platform-admin/dashboard" element={<RBACRoute path="/platform-admin/dashboard"><PlatformAdminDashboard /></RBACRoute>} />
    <Route path="/platform-admin/tenants" element={<RBACRoute path="/platform-admin/tenants"><TenantDirectory /></RBACRoute>} />
    <Route path="/platform" element={<RBACRoute path="/platform"><PlatformAdminDashboard /></RBACRoute>} />
    <Route path="/platform/layout" element={<RBACRoute path="/platform/layout"><PlatformLayout /></RBACRoute>} />
    <Route path="/platform/tenants" element={<RBACRoute path="/platform/tenants"><TenantDirectory /></RBACRoute>} />
    <Route path="/platform/features" element={<RBACRoute path="/platform/features"><FeatureFlagsManager /></RBACRoute>} />
    <Route path="/platform/network-wizard" element={<RBACRoute path="/platform/network-wizard"><NetworkWizard /></RBACRoute>} />
    <Route path="/platform/networks" element={<RBACRoute path="/platform/networks"><NetworkManagement /></RBACRoute>} />
    <Route path="/platform/plans" element={<RBACRoute path="/platform/plans"><PlanManagement /></RBACRoute>} />
    <Route path="/platform/subscription-plans" element={<RBACRoute path="/platform/subscription-plans"><SubscriptionPlans /></RBACRoute>} />
    <Route path="/vendor/subscriptions" element={<RBACRoute path="/vendor/subscriptions"><VendorSubscriptionManagement /></RBACRoute>} />
    
    <Route path="/owner/policies" element={<RBACRoute path="/owner/policies"><OwnerPolicies /></RBACRoute>} />
    <Route path="/owner/network" element={<RBACRoute path="/owner/network"><NetworkDashboard /></RBACRoute>} />
    <Route path="/owner/institutions" element={<RBACRoute path="/owner/institutions"><NetworkInstitutions /></RBACRoute>} />
    <Route path="/plans" element={<PlanSelection />} />
    <Route path="/resources" element={<ResourceLibrary />} />
    <Route path="/content/offline-packs" element={<OfflinePacksPage />} />
    <Route path="/offline-packs" element={<OfflinePacksManagement />} />
    <Route path="/examples" element={<Examples />} />
  </>
);
