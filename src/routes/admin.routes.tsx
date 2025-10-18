/**
 * Admin and management routes
 */

import { Route } from "react-router-dom";
import { lazy } from "react";
import { RBACRoute } from "@/components/RBACRoute";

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

export const adminRoutes = (
  <>
    {/* New Admin Routes */}
    <Route path="/admin/dashboard" element={<RBACRoute path="/admin/dashboard"><AdminDashboard /></RBACRoute>} />
    <Route path="/admin/users-roles" element={<RBACRoute path="/admin/users-roles"><UsersRoles /></RBACRoute>} />
    <Route path="/admin/school-settings" element={<RBACRoute path="/admin/school-settings"><SchoolSettings /></RBACRoute>} />
    <Route path="/admin/academic-structure" element={<RBACRoute path="/admin/academic-structure"><AcademicStructure /></RBACRoute>} />
    <Route path="/admin/enrollment" element={<RBACRoute path="/admin/enrollment"><Enrollment /></RBACRoute>} />
    <Route path="/admin/integrations" element={<RBACRoute path="/admin/integrations"><AdminIntegrations /></RBACRoute>} />
    <Route path="/admin/communications-policies" element={<RBACRoute path="/admin/communications-policies"><CommunicationsPolicies /></RBACRoute>} />
    <Route path="/admin/data-tools" element={<RBACRoute path="/admin/data-tools"><DataTools /></RBACRoute>} />
    
    {/* Legacy shortcuts */}
    <Route path="/users" element={<UsersRoles />} />
    <Route path="/settings" element={<SchoolSettings />} />
    <Route path="/data-tools" element={<DataTools />} />
    <Route path="/integrations" element={<AdminIntegrations />} />
    
    {/* Legacy routes */}
    <Route path="/tenant-management" element={<RBACRoute path="/tenant-management"><TenantManagement /></RBACRoute>} />
    <Route path="/school-admin" element={<RBACRoute path="/school-admin"><SchoolAdminConsole /></RBACRoute>} />
    <Route path="/institutions" element={<RBACRoute path="/institutions"><InstitutionManagement /></RBACRoute>} />
    <Route path="/email-whitelist" element={<RBACRoute path="/email-whitelist"><EmailWhitelistManagement /></RBACRoute>} />
    <Route path="/admin/invitations" element={<RBACRoute path="/admin/invitations"><UserInvitations /></RBACRoute>} />
    <Route path="/admin/subjects" element={<RBACRoute path="/admin/subjects"><SubjectCatalog /></RBACRoute>} />
    <Route path="/batch-operations" element={<RBACRoute path="/batch-operations"><BatchOperations /></RBACRoute>} />
    <Route path="/monitoring" element={<RBACRoute path="/monitoring"><MonitoringDashboard /></RBACRoute>} />
    <Route path="/integrations-management" element={<RBACRoute path="/integrations-management"><IntegrationsManagement /></RBACRoute>} />
    <Route path="/legacy-integrations" element={<LegacyIntegrations />} />
    <Route path="/integrations/google-sso" element={<GoogleSSOSetup />} />
  </>
);
