/* eslint-disable react-refresh/only-export-components */
/**
 * Admin and management routes
 */

import { RouteObject } from "react-router-dom";
import { lazy, Suspense } from "react";
import { RBACRoute } from "@/components/RBACRoute";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

// New Admin pages
const AdminDashboard = lazy(() => import("@/pages/admin/AdminDashboard"));
const UsersRoles = lazy(() => import("@/pages/admin/UsersRoles"));
const SchoolSettings = lazy(() => import("@/pages/admin/SchoolSettings"));
const DataTools = lazy(() => import("@/pages/admin/DataTools"));
const AdminIntegrations = lazy(() => import("@/pages/admin/Integrations"));
const AcademicStructure = lazy(() => import("@/pages/admin/AcademicStructure"));
const Enrollment = lazy(() => import("@/pages/admin/Enrollment"));
const CommunicationsPolicies = lazy(() => import("@/pages/admin/CommunicationsPolicies"));

// Legacy admin pages
const TenantManagement = lazy(() => import("@/pages/TenantManagement"));
const SchoolAdminConsole = lazy(() => import("@/pages/OwnerConsole"));
const InstitutionManagement = lazy(() => import("@/pages/InstitutionManagement"));
const EmailWhitelistManagement = lazy(() => import("@/pages/EmailWhitelistManagement"));
const UserInvitations = lazy(() => import("@/pages/admin/UserInvitations"));
const SubjectCatalog = lazy(() => import("@/pages/admin/SubjectCatalog"));
const BatchOperations = lazy(() => import("@/pages/BatchOperations"));
const MonitoringDashboard = lazy(() => import("@/pages/MonitoringDashboard"));
const IntegrationsManagement = lazy(() => import("@/pages/IntegrationsManagement"));
const LegacyIntegrations = lazy(() => import("@/pages/Integrations"));
const GoogleSSOSetup = lazy(() => import("@/pages/integrations/GoogleSSOSetup"));

// eslint-disable-next-line react-refresh/only-export-components
const AdminLayout = ({ children, path }: { children: React.ReactNode, path: string }) => (
  <Suspense fallback={<LoadingSpinner />}>
    <RBACRoute path={path}>{children}</RBACRoute>
  </Suspense>
);

export const adminRoutes: RouteObject[] = [
  // Admin Routes
  { path: "/admin/dashboard", element: <AdminLayout path="/admin/dashboard"><AdminDashboard /></AdminLayout> },
  { path: "/admin/users-roles", element: <AdminLayout path="/admin/users-roles"><UsersRoles /></AdminLayout> },
  { path: "/admin/school-settings", element: <AdminLayout path="/admin/school-settings"><SchoolSettings /></AdminLayout> },
  { path: "/admin/academic-structure", element: <AdminLayout path="/admin/academic-structure"><AcademicStructure /></AdminLayout> },
  { path: "/admin/enrollment", element: <AdminLayout path="/admin/enrollment"><Enrollment /></AdminLayout> },
  { path: "/admin/integrations", element: <AdminLayout path="/admin/integrations"><AdminIntegrations /></AdminLayout> },
  { path: "/admin/communications-policies", element: <AdminLayout path="/admin/communications-policies"><CommunicationsPolicies /></AdminLayout> },
  { path: "/admin/data-tools", element: <AdminLayout path="/admin/data-tools"><DataTools /></AdminLayout> },

  // Legacy routes - now protected
  { path: "/users", element: <AdminLayout path="/users"><UsersRoles /></AdminLayout> },
  { path: "/settings", element: <AdminLayout path="/settings"><SchoolSettings /></AdminLayout> },
  { path: "/data-tools", element: <AdminLayout path="/data-tools"><DataTools /></AdminLayout> },
  { path: "/integrations", element: <AdminLayout path="/integrations"><AdminIntegrations /></AdminLayout> },
  { path: "/tenant-management", element: <AdminLayout path="/tenant-management"><TenantManagement /></AdminLayout> },
  { path: "/school-admin", element: <AdminLayout path="/school-admin"><SchoolAdminConsole /></AdminLayout> },
  { path: "/institutions", element: <AdminLayout path="/institutions"><InstitutionManagement /></AdminLayout> },
  { path: "/email-whitelist", element: <AdminLayout path="/email-whitelist"><EmailWhitelistManagement /></AdminLayout> },
  { path: "/admin/invitations", element: <AdminLayout path="/admin/invitations"><UserInvitations /></AdminLayout> },
  { path: "/admin/subjects", element: <AdminLayout path="/admin/subjects"><SubjectCatalog /></AdminLayout> },
  { path: "/batch-operations", element: <AdminLayout path="/batch-operations"><BatchOperations /></AdminLayout> },
  { path: "/monitoring", element: <AdminLayout path="/monitoring"><MonitoringDashboard /></AdminLayout> },
  { path: "/integrations-management", element: <AdminLayout path="/integrations-management"><IntegrationsManagement /></AdminLayout> },
  { path: "/legacy-integrations", element: <AdminLayout path="/legacy-integrations"><LegacyIntegrations /></AdminLayout> },
  { path: "/integrations/google-sso", element: <AdminLayout path="/integrations/google-sso"><GoogleSSOSetup /></AdminLayout> },
];
