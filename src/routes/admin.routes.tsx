/* eslint-disable react-refresh/only-export-components */
/**
 * Admin and management routes
 */

import { RouteObject } from "react-router-dom";
import { Suspense } from "react";
import { RBACRoute } from "@/components/RBACRoute";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

// New Admin pages
const AdminDashboard = lazyWithRetry(
  () => import("@/pages/admin/AdminDashboard"),
  "AdminDashboard"
);
const UsersRoles = lazyWithRetry(
  () => import("@/pages/admin/UsersRoles"),
  "UsersRoles"
);
const SchoolSettings = lazyWithRetry(
  () => import("@/pages/admin/SchoolSettings"),
  "SchoolSettings"
);
const DataTools = lazyWithRetry(
  () => import("@/pages/admin/DataTools"),
  "DataTools"
);
const AdminIntegrations = lazyWithRetry(
  () => import("@/pages/admin/Integrations"),
  "Integrations"
);
const AcademicStructure = lazyWithRetry(
  () => import("@/pages/admin/AcademicStructure"),
  "AcademicStructure"
);
const Enrollment = lazyWithRetry(
  () => import("@/pages/admin/Enrollment"),
  "Enrollment"
);
const CommunicationsPolicies = lazyWithRetry(
  () => import("@/pages/admin/CommunicationsPolicies"),
  "CommunicationsPolicies"
);
const DataImport = lazyWithRetry(
  () => import("@/pages/admin/DataImport"),
  "DataImport"
);

// Legacy admin pages
const TenantManagement = lazyWithRetry(
  () => import("@/pages/TenantManagement"),
  "TenantManagement"
);
const SchoolAdminConsole = lazyWithRetry(
  () => import("@/pages/OwnerConsole"),
  "OwnerConsole"
);
const InstitutionManagement = lazyWithRetry(
  () => import("@/pages/InstitutionManagement"),
  "InstitutionManagement"
);
const EmailWhitelistManagement = lazyWithRetry(
  () => import("@/pages/EmailWhitelistManagement"),
  "EmailWhitelistManagement"
);
const UserInvitations = lazyWithRetry(
  () => import("@/pages/admin/UserInvitations"),
  "UserInvitations"
);
const SubjectCatalog = lazyWithRetry(
  () => import("@/pages/admin/SubjectCatalog"),
  "SubjectCatalog"
);
const BatchOperations = lazyWithRetry(
  () => import("@/pages/BatchOperations"),
  "BatchOperations"
);
const MonitoringDashboard = lazyWithRetry(
  () => import("@/pages/MonitoringDashboard"),
  "MonitoringDashboard"
);
const IntegrationsManagement = lazyWithRetry(
  () => import("@/pages/IntegrationsManagement"),
  "IntegrationsManagement"
);
const LegacyIntegrations = lazyWithRetry(
  () => import("@/pages/Integrations"),
  "Integrations"
);
const GoogleSSOSetup = lazyWithRetry(
  () => import("@/pages/integrations/GoogleSSOSetup"),
  "GoogleSSOSetup"
);
const ImpersonationAudit = lazyWithRetry(
  () => import("@/pages/admin/ImpersonationAudit"),
  "ImpersonationAudit"
);

// Additional Admin pages
const TransportManagement = lazyWithRetry(
  () => import("@/pages/admin/TransportManagement"),
  "TransportManagement"
);
const DisciplinaryManagement = lazyWithRetry(
  () => import("@/pages/admin/DisciplinaryManagement"),
  "DisciplinaryManagement"
);
const ActivitiesManagement = lazyWithRetry(
  () => import("@/pages/admin/ActivitiesManagement"),
  "ActivitiesManagement"
);
const BoardingManagement = lazyWithRetry(
  () => import("@/pages/admin/BoardingManagement"),
  "BoardingManagement"
);
const ExamManagement = lazyWithRetry(
  () => import("@/pages/admin/ExamManagement"),
  "ExamManagement"
);
const AssetManagement = lazyWithRetry(
  () => import("@/pages/admin/AssetManagement"),
  "AssetManagement"
);
const Library = lazyWithRetry(
  () => import("@/pages/Library"),
  "Library"
);
const ProgramsManagement = lazyWithRetry(
  () => import("@/pages/admin/ProgramsManagement"),
  "ProgramsManagement"
);
const ResearchProjects = lazyWithRetry(
  () => import("@/pages/admin/ResearchProjects"),
  "ResearchProjects"
);
const CSVManagement = lazyWithRetry(
  () => import("@/pages/CSVManagement"),
  "CSVManagement"
);
const OfflinePacksManagement = lazyWithRetry(
  () => import("@/pages/OfflinePacksManagement"),
  "OfflinePacksManagement"
);
const AttendanceManagement = lazyWithRetry(
  () => import("@/pages/attendance/AttendanceManagement"),
  "AttendanceManagement"
);
const CalendarManagement = lazyWithRetry(
  () => import("@/pages/calendar/CalendarManagement"),
  "CalendarManagement"
);
const LibraryManagement = lazyWithRetry(
  () => import("@/pages/library/LibraryManagement"),
  "LibraryManagement"
);
const AssessmentsManagement = lazyWithRetry(
  () => import("@/pages/assessments/AssessmentsManagement"),
  "AssessmentsManagement"
);
const IntegrationsDashboard = lazyWithRetry(
  () => import("@/pages/IntegrationsDashboard"),
  "IntegrationsDashboard"
);
const ResourceLibrary = lazyWithRetry(
  () => import("@/pages/ResourceLibrary"),
  "ResourceLibrary"
);
const StaffManagement = lazyWithRetry(
  () => import("@/pages/staff/StaffManagement"),
  "StaffManagement"
);
const PlanSelection = lazyWithRetry(
  () => import("@/pages/PlanSelection"),
  "PlanSelection"
);
const PostSignupSetup = lazyWithRetry(
  () => import("@/pages/PostSignupSetup"),
  "PostSignupSetup"
);
const OfflinePacksPage = lazyWithRetry(
  () => import("@/pages/OfflinePacksPage"),
  "OfflinePacksPage"
);

const AdminLayout = ({
  children,
  path,
}: {
  children: React.ReactNode;
  path: string;
}) => (
  <Suspense fallback={<LoadingSpinner />}>
    <RBACRoute path={path}>{children}</RBACRoute>
  </Suspense>
);

export const adminRoutes: RouteObject[] = [
  // Admin Routes
  {
    path: "/admin/dashboard",
    element: (
      <AdminLayout path="/admin/dashboard">
        <AdminDashboard />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/users-roles",
    element: (
      <AdminLayout path="/admin/users-roles">
        <UsersRoles />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/school-settings",
    element: (
      <AdminLayout path="/admin/school-settings">
        <SchoolSettings />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/academic-structure",
    element: (
      <AdminLayout path="/admin/academic-structure">
        <AcademicStructure />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/enrollment",
    element: (
      <AdminLayout path="/admin/enrollment">
        <Enrollment />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/integrations",
    element: (
      <AdminLayout path="/admin/integrations">
        <AdminIntegrations />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/communications-policies",
    element: (
      <AdminLayout path="/admin/communications-policies">
        <CommunicationsPolicies />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/data-tools",
    element: (
      <AdminLayout path="/admin/data-tools">
        <DataTools />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/data-import",
    element: (
      <AdminLayout path="/admin/data-import">
        <DataImport />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/impersonation-audit",
    element: (
      <AdminLayout path="/admin/impersonation-audit">
        <ImpersonationAudit />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/transport",
    element: (
      <AdminLayout path="/admin/transport">
        <TransportManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/disciplinary",
    element: (
      <AdminLayout path="/admin/disciplinary">
        <DisciplinaryManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/activities",
    element: (
      <AdminLayout path="/admin/activities">
        <ActivitiesManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/boarding",
    element: (
      <AdminLayout path="/admin/boarding">
        <BoardingManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/exams",
    element: (
      <AdminLayout path="/admin/exams">
        <ExamManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/assets",
    element: (
      <AdminLayout path="/admin/assets">
        <AssetManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/library",
    element: (
      <AdminLayout path="/library">
        <Library />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/programs",
    element: (
      <AdminLayout path="/admin/programs">
        <ProgramsManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/research",
    element: (
      <AdminLayout path="/admin/research">
        <ResearchProjects />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/csv-management",
    element: (
      <AdminLayout path="/admin/csv-management">
        <CSVManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/offline-packs",
    element: (
      <AdminLayout path="/admin/offline-packs">
        <OfflinePacksManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/attendance-management",
    element: (
      <AdminLayout path="/admin/attendance-management">
        <AttendanceManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/calendar-management",
    element: (
      <AdminLayout path="/admin/calendar-management">
        <CalendarManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/library-management",
    element: (
      <AdminLayout path="/admin/library-management">
        <LibraryManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/assessments",
    element: (
      <AdminLayout path="/admin/assessments">
        <AssessmentsManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/integrations-dashboard",
    element: (
      <AdminLayout path="/admin/integrations-dashboard">
        <IntegrationsDashboard />
      </AdminLayout>
    ),
  },
  {
    path: "/resources",
    element: (
      <AdminLayout path="/resources">
        <ResourceLibrary />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/staff",
    element: (
      <AdminLayout path="/admin/staff">
        <StaffManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/plan-selection",
    element: (
      <AdminLayout path="/plan-selection">
        <PlanSelection />
      </AdminLayout>
    ),
  },
  {
    path: "/setup",
    element: (
      <AdminLayout path="/setup">
        <PostSignupSetup />
      </AdminLayout>
    ),
  },
  {
    path: "/offline-packs",
    element: (
      <AdminLayout path="/offline-packs">
        <OfflinePacksPage />
      </AdminLayout>
    ),
  },

  // Legacy routes - now protected
  {
    path: "/users",
    element: (
      <AdminLayout path="/users">
        <UsersRoles />
      </AdminLayout>
    ),
  },
  {
    path: "/settings",
    element: (
      <AdminLayout path="/settings">
        <SchoolSettings />
      </AdminLayout>
    ),
  },
  {
    path: "/data-tools",
    element: (
      <AdminLayout path="/data-tools">
        <DataTools />
      </AdminLayout>
    ),
  },
  {
    path: "/integrations",
    element: (
      <AdminLayout path="/integrations">
        <AdminIntegrations />
      </AdminLayout>
    ),
  },
  {
    path: "/tenant-management",
    element: (
      <AdminLayout path="/tenant-management">
        <TenantManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/school-admin",
    element: (
      <AdminLayout path="/school-admin">
        <SchoolAdminConsole />
      </AdminLayout>
    ),
  },
  {
    path: "/institutions",
    element: (
      <AdminLayout path="/institutions">
        <InstitutionManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/email-whitelist",
    element: (
      <AdminLayout path="/email-whitelist">
        <EmailWhitelistManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/invitations",
    element: (
      <AdminLayout path="/admin/invitations">
        <UserInvitations />
      </AdminLayout>
    ),
  },
  {
    path: "/admin/subjects",
    element: (
      <AdminLayout path="/admin/subjects">
        <SubjectCatalog />
      </AdminLayout>
    ),
  },
  {
    path: "/batch-operations",
    element: (
      <AdminLayout path="/batch-operations">
        <BatchOperations />
      </AdminLayout>
    ),
  },
  {
    path: "/monitoring",
    element: (
      <AdminLayout path="/monitoring">
        <MonitoringDashboard />
      </AdminLayout>
    ),
  },
  {
    path: "/integrations-management",
    element: (
      <AdminLayout path="/integrations-management">
        <IntegrationsManagement />
      </AdminLayout>
    ),
  },
  {
    path: "/legacy-integrations",
    element: (
      <AdminLayout path="/legacy-integrations">
        <LegacyIntegrations />
      </AdminLayout>
    ),
  },
  {
    path: "/integrations/google-sso",
    element: (
      <AdminLayout path="/integrations/google-sso">
        <GoogleSSOSetup />
      </AdminLayout>
    ),
  },
];
