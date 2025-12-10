/**
 * Main routing configuration
 * Delegates to sub-routers for better organization
 */

import { useRoutes, RouteObject, Navigate } from "react-router-dom";
import { Suspense, lazy } from "react";
import { OnboardingGuard } from "@/components/auth/OnboardingGuard";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

// Public routes
import Index from "@/pages/Index";
import Auth from "@/pages/Auth";
import NotFound from "@/pages/NotFound";
import Forbidden from "@/pages/Forbidden";
// import { publicRoutes } from "./public.routes"; // Not needed with useRoutes

// Lazy-loaded public pages
const About = lazy(() => import("@/pages/About"));
const Privacy = lazy(() => import("@/pages/Privacy"));
const Terms = lazy(() => import("@/pages/Terms"));
const SecurityPage = lazy(() => import("@/pages/Security"));
const Contact = lazy(() => import("@/pages/Contact"));
const AcceptInvitation = lazy(() => import("@/pages/AcceptInvitation"));
const SchoolAdminSignup = lazy(() => import("@/pages/SchoolAdminSignup"));
const ResumeSignup = lazy(() => import("@/pages/ResumeSignup"));
const ResetPassword = lazy(() => import("@/pages/ResetPassword"));
const DashboardPage = lazy(() => import("@/pages/Dashboard"));
const OwnerOnboarding = lazy(() => import("@/pages/OwnerOnboarding"));
const OnboardingWelcome = lazy(() => import("@/pages/onboarding/Welcome"));
const StandaloneSchool = lazy(
  () => import("@/pages/onboarding/StandaloneSchool")
);
const GroupOrganization = lazy(
  () => import("@/pages/onboarding/GroupOrganization")
);
const GroupSchools = lazy(() => import("@/pages/onboarding/GroupSchools"));
const HelpPage = lazy(() => import("@/pages/Help"));
const MessageDetailPage = lazy(
  () => import("@/components/communication/MessageDetailPage")
);

// Role-specific lazy-loaded pages
// Teacher
const TeacherHome = lazy(() => import("@/pages/teacher/TeacherHome"));
const MyClasses = lazy(() => import("@/pages/teacher/MyClasses"));
const TeacherAttendance = lazy(
  () => import("@/pages/teacher/TeacherAttendance")
);
const TeacherAssessments = lazy(
  () => import("@/pages/teacher/TeacherAssessments")
);
const GradeEntry = lazy(() => import("@/pages/teacher/GradeEntry"));
const Materials = lazy(() => import("@/pages/teacher/Materials"));
const TeacherTimetable = lazy(() => import("@/pages/teacher/TeacherTimetable"));
const TeacherMessages = lazy(() => import("@/pages/teacher/TeacherMessages"));
const TeacherAnalytics = lazy(() => import("@/pages/teacher/TeacherAnalytics"));

// Principal
const PrincipalDashboard = lazy(
  () => import("@/pages/principal/PrincipalDashboard")
);
const Approvals = lazy(() => import("@/pages/principal/Approvals"));
const GradeRelease = lazy(() => import("@/pages/principal/GradeRelease"));
const Broadcast = lazy(() => import("@/pages/principal/Broadcast"));
const PrincipalReports = lazy(
  () => import("@/pages/principal/PrincipalReports")
);
const HODAuditTool = lazy(() => import("@/pages/principal/HODAuditTool"));

// Finance
const FinanceDashboard = lazy(() => import("@/pages/finance/FinanceDashboard"));
const FeeProfiles = lazy(() => import("@/pages/finance/FeeProfiles"));
const InvoicesPage = lazy(() => import("@/pages/finance/FinanceInvoices"));
const PaymentsReceipts = lazy(() => import("@/pages/finance/PaymentsReceipts"));
const Reconciliation = lazy(() => import("@/pages/finance/Reconciliation"));
const FinanceReports = lazy(() => import("@/pages/finance/FinanceReports"));

// Parent
const ParentHome = lazy(() => import("@/pages/parent/ParentHome"));
const ParentGrades = lazy(() => import("@/pages/parent/ChildGrades"));
const ParentAttendance = lazy(() => import("@/pages/parent/ChildAttendance"));
const ParentFees = lazy(() => import("@/pages/parent/ChildFees"));
const ParentMessages = lazy(() => import("@/pages/parent/ParentMessages"));
const ParentProfile = lazy(() => import("@/pages/parent/ParentProfile"));
const ParentalConsent = lazy(
  () => import("@/pages/parent/ParentalConsentPage")
);

// Student
const StudentHome = lazy(() => import("@/pages/student/StudentHome"));
const StudentGrades = lazy(() => import("@/pages/student/StudentGrades"));
const StudentAttendance = lazy(
  () => import("@/pages/student/StudentAttendance")
);
const StudentTimetable = lazy(() => import("@/pages/student/StudentTimetable"));
const StudentMaterials = lazy(() => import("@/pages/student/StudentMaterials"));
const StudentFees = lazy(() => import("@/pages/student/StudentFees"));
const StudentAnnouncements = lazy(
  () => import("@/pages/student/StudentAnnouncements")
);

// Exam Officer
const ExamDashboard = lazy(() => import("@/pages/exam/ExamDashboard"));
const AssessmentsManager = lazy(
  () => import("@/pages/exam/AssessmentsManager")
);
const Completeness = lazy(() => import("@/pages/exam/CompletenessCheck"));
const ExamTimetable = lazy(() => import("@/pages/exam/ExamTimetable"));
const ExamReports = lazy(() => import("@/pages/exam/ExamReports"));

// HOD
const HODDashboard = lazy(() => import("@/pages/hod/HODDashboardNew"));
const DepartmentCourses = lazy(() => import("@/pages/hod/DepartmentCourses"));
const DepartmentGrades = lazy(() => import("@/pages/hod/DepartmentGrades"));
const DepartmentCommunications = lazy(
  () => import("@/pages/hod/DepartmentCommunications")
);

// Owner
const OwnerConsole = lazy(() => import("@/pages/owner/NetworkDashboard"));
const OwnerDashboard = lazy(() => import("@/pages/owner/OwnerDashboard"));
const OwnerSchools = lazy(() => import("@/pages/owner/SchoolsDirectory"));
const AssignPrincipals = lazy(() => import("@/pages/owner/AssignPrincipals"));
const TransferRequests = lazy(() => import("@/pages/owner/TransferRequests"));
const OwnerBilling = lazy(() => import("@/pages/owner/OrganizationBilling"));
const OwnerSettings = lazy(() => import("@/pages/owner/OrganizationSettings"));

// Platform Admin
const PlatformAdminDashboard = lazy(
  () => import("@/pages/platform/PlatformDashboard")
);
const Tenants = lazy(() => import("@/pages/platform/TenantsDirectory"));
const Subscriptions = lazy(
  () => import("@/pages/platform/PlatformSubscriptions")
);
const Transfers = lazy(() => import("@/pages/platform/PlatformTransfers"));
const Presets = lazy(() => import("@/pages/platform/CountryPresets"));
const FeatureFlags = lazy(
  () => import("@/pages/platform/PlatformFeatureFlags")
);
const Deployments = lazy(() => import("@/pages/platform/PlatformDeployments"));
const AuditLogs = lazy(() => import("@/pages/platform/PlatformAuditLogs"));

// Admin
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
const AcademicStructure = lazyWithRetry(
  () => import("@/pages/admin/AcademicStructure"),
  "AcademicStructure"
);
const Enrollment = lazyWithRetry(
  () => import("@/pages/admin/Enrollment"),
  "Enrollment"
);
const Integrations = lazyWithRetry(
  () => import("@/pages/admin/Integrations"),
  "Integrations"
);
const CommunicationsPolicies = lazyWithRetry(
  () => import("@/pages/admin/CommunicationsPolicies"),
  "CommunicationsPolicies"
);
const DataTools = lazyWithRetry(
  () => import("@/pages/admin/DataTools"),
  "DataTools"
);
const ImpersonationAudit = lazy(
  () => import("@/pages/admin/ImpersonationAudit")
);
const SessionManagement = lazy(
  () => import("@/pages/settings/SessionManagement")
);
const FeeReminders = lazy(() => import("@/pages/finance/FeeRemindersPage"));
const ConversationsPage = lazy(
  () => import("@/pages/messaging/ConversationsPage")
);

// Shared pages (accessible to multiple roles)
const Students = lazy(() => import("@/pages/Students"));
const Staff = lazy(() => import("@/pages/Staff"));
const Departments = lazy(() => import("@/pages/Departments"));
const Settings = lazy(() => import("@/pages/Settings"));
const Reports = lazy(() => import("@/pages/Reports"));
const Analytics = lazy(() => import("@/pages/Analytics"));
const Communication = lazy(() => import("@/pages/Communication"));
const Calendar = lazy(() => import("@/pages/Calendar"));
const SubscriptionPlans = lazy(
  () => import("@/pages/platform/SubscriptionPlans")
);

// Import CommandMenu at route level to avoid Dialog Portal errors
import { CommandMenu } from "@/components/navigation/CommandMenu";
import { RBACRoute } from "@/components/RBACRoute";

// Layout wrapper for public pages
function PublicPageLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CommandMenu />
      <main id="main-content" tabIndex={-1}>
        <ErrorBoundary>{children}</ErrorBoundary>
      </main>
    </>
  );
}

// Layout wrapper that includes main, OnboardingGuard, and CommandMenu
function ProtectedPageLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CommandMenu />
      <OnboardingGuard>
        <main id="main-content" tabIndex={-1}>
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
      </OnboardingGuard>
    </>
  );
}

// Helper function to create RBAC-protected route elements
function createRBACRoute(
  path: string,
  Component: React.LazyExoticComponent<() => JSX.Element>
) {
  return (
    <RBACRoute path={path}>
      <Suspense fallback={<LoadingSpinner />}>
        <Component />
      </Suspense>
    </RBACRoute>
  );
}

export function AppRoutes() {
  const routesConfig: RouteObject[] = [
    // Public routes
    {
      path: "/",
      element: (
        <PublicPageLayout>
          <Index />
        </PublicPageLayout>
      ),
    },
    {
      path: "/auth",
      element: (
        <PublicPageLayout>
          <Auth />
        </PublicPageLayout>
      ),
    },
    // Route aliases for signup/signin (redirect to /auth for backwards compatibility)
    { path: "/signup", element: <Navigate to="/auth" replace /> },
    { path: "/signin", element: <Navigate to="/auth" replace /> },
    {
      path: "/about",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <About />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/contact",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <Contact />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/privacy",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <Privacy />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/terms",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <Terms />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/security-info",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <SecurityPage />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/accept-invitation",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <AcceptInvitation />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/school-admin/signup",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <SchoolAdminSignup />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/resume-signup",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <ResumeSignup />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/reset-password",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <ResetPassword />
          </Suspense>
        </PublicPageLayout>
      ),
    },

    // Onboarding routes (protected but accessible during onboarding)
    {
      path: "/onboarding/school-admin",
      element: (
        <ProtectedPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <OwnerOnboarding />
          </Suspense>
        </ProtectedPageLayout>
      ),
    },
    {
      path: "/onboarding/welcome",
      element: (
        <ProtectedPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <OnboardingWelcome />
          </Suspense>
        </ProtectedPageLayout>
      ),
    },
    {
      path: "/onboarding/standalone/school",
      element: (
        <ProtectedPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <StandaloneSchool />
          </Suspense>
        </ProtectedPageLayout>
      ),
    },
    {
      path: "/onboarding/group/organization",
      element: (
        <ProtectedPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <GroupOrganization />
          </Suspense>
        </ProtectedPageLayout>
      ),
    },
    {
      path: "/onboarding/group/schools",
      element: (
        <ProtectedPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <GroupSchools />
          </Suspense>
        </ProtectedPageLayout>
      ),
    },

    // Protected Routes
    {
      path: "/",
      element: <ProtectedRoute />,
      children: [
        {
          path: "/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: (
                <Suspense fallback={<LoadingSpinner />}>
                  <DashboardPage />
                </Suspense>
              ),
            },
          ],
        },
        {
          path: "/help",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: (
                <Suspense fallback={<LoadingSpinner />}>
                  <HelpPage />
                </Suspense>
              ),
            },
          ],
        },
        {
          path: "/messages/:messageId",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: (
                <Suspense fallback={<LoadingSpinner />}>
                  <MessageDetailPage />
                </Suspense>
              ),
            },
          ],
        },

        // Teacher Routes
        {
          path: "/teacher/home",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/home", TeacherHome),
            },
          ],
        },
        {
          path: "/teacher/my-classes",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/my-classes", MyClasses),
            },
          ],
        },
        {
          path: "/teacher/attendance",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/teacher/attendance",
                TeacherAttendance
              ),
            },
          ],
        },
        {
          path: "/teacher/assessments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/teacher/assessments",
                TeacherAssessments
              ),
            },
          ],
        },
        {
          path: "/teacher/grade-entry",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/grade-entry", GradeEntry),
            },
          ],
        },
        {
          path: "/teacher/materials",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/materials", Materials),
            },
          ],
        },
        {
          path: "/teacher/timetable",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/timetable", TeacherTimetable),
            },
          ],
        },
        {
          path: "/teacher/messages",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/messages", TeacherMessages),
            },
          ],
        },
        {
          path: "/teacher/analytics",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/teacher/analytics", TeacherAnalytics),
            },
          ],
        },

        // Principal Routes
        {
          path: "/principal/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/principal/dashboard",
                PrincipalDashboard
              ),
            },
          ],
        },
        {
          path: "/principal/approvals",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/principal/approvals", Approvals),
            },
          ],
        },
        {
          path: "/principal/grade-release",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/principal/grade-release",
                GradeRelease
              ),
            },
          ],
        },
        {
          path: "/principal/broadcast",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/principal/broadcast", Broadcast),
            },
          ],
        },
        {
          path: "/principal/reports",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/principal/reports", PrincipalReports),
            },
          ],
        },
        {
          path: "/principal/hod-audit",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/principal/hod-audit", HODAuditTool),
            },
          ],
        },

        // Finance Routes
        {
          path: "/finance/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/dashboard", FinanceDashboard),
            },
          ],
        },
        {
          path: "/finance/fee-profiles",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/fee-profiles", FeeProfiles),
            },
          ],
        },
        {
          path: "/finance/invoices",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/invoices", InvoicesPage),
            },
          ],
        },
        {
          path: "/finance/payments-receipts",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/finance/payments-receipts",
                PaymentsReceipts
              ),
            },
          ],
        },
        {
          path: "/finance/payments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/payments", PaymentsReceipts),
            },
          ],
        },
        {
          path: "/finance/reconciliation",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/finance/reconciliation",
                Reconciliation
              ),
            },
          ],
        },
        {
          path: "/finance/reports",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/reports", FinanceReports),
            },
          ],
        },
        {
          path: "/finance/analytics",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/analytics", Analytics),
            },
          ],
        },

        // Parent Routes
        {
          path: "/parent/home",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/parent/home", ParentHome),
            },
          ],
        },
        {
          path: "/parent/child-grades",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/parent/child-grades", ParentGrades),
            },
          ],
        },
        {
          path: "/parent/child-attendance",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/parent/child-attendance",
                ParentAttendance
              ),
            },
          ],
        },
        {
          path: "/parent/child-fees",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/parent/child-fees", ParentFees),
            },
          ],
        },
        {
          path: "/parent/messages",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/parent/messages", ParentMessages),
            },
          ],
        },
        {
          path: "/parent/profile",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/parent/profile", ParentProfile),
            },
          ],
        },
        {
          path: "/parent/consent",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/parent/consent", ParentalConsent),
            },
          ],
        },

        // Student Routes
        {
          path: "/student/home",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/student/home", StudentHome),
            },
          ],
        },
        {
          path: "/student/grades",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/student/grades", StudentGrades),
            },
          ],
        },
        {
          path: "/student/attendance",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/student/attendance",
                StudentAttendance
              ),
            },
          ],
        },
        {
          path: "/student/timetable",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/student/timetable", StudentTimetable),
            },
          ],
        },
        {
          path: "/student/materials",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/student/materials", StudentMaterials),
            },
          ],
        },
        {
          path: "/student/fees",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/student/fees", StudentFees),
            },
          ],
        },
        {
          path: "/student/announcements",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/student/announcements",
                StudentAnnouncements
              ),
            },
          ],
        },

        // Exam Officer Routes
        {
          path: "/exam/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/exam/dashboard", ExamDashboard),
            },
          ],
        },
        {
          path: "/exam/assessments-manager",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/exam/assessments-manager",
                AssessmentsManager
              ),
            },
          ],
        },
        {
          path: "/exam/completeness",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/exam/completeness", Completeness),
            },
          ],
        },
        {
          path: "/exam/timetable",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/exam/timetable", ExamTimetable),
            },
          ],
        },
        {
          path: "/exam/reports",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/exam/reports", ExamReports),
            },
          ],
        },

        // HOD Routes
        {
          path: "/hod/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/hod/dashboard", HODDashboard),
            },
          ],
        },
        {
          path: "/hod/department-courses",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/hod/department-courses",
                DepartmentCourses
              ),
            },
          ],
        },
        {
          path: "/hod/department-grades",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/hod/department-grades",
                DepartmentGrades
              ),
            },
          ],
        },
        {
          path: "/hod/department-communications",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/hod/department-communications",
                DepartmentCommunications
              ),
            },
          ],
        },

        // Owner Routes
        {
          path: "/owner/console",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/owner/console", OwnerConsole),
            },
          ],
        },
        {
          path: "/owner/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/owner/dashboard", OwnerDashboard),
            },
          ],
        },
        {
          path: "/owner/schools",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/owner/schools", OwnerSchools),
            },
          ],
        },
        {
          path: "/owner/assign-principals",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/owner/assign-principals",
                AssignPrincipals
              ),
            },
          ],
        },
        {
          path: "/owner/transfer-requests",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/owner/transfer-requests",
                TransferRequests
              ),
            },
          ],
        },
        {
          path: "/owner/billing",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/owner/billing", OwnerBilling),
            },
          ],
        },
        {
          path: "/owner/settings",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/owner/settings", OwnerSettings),
            },
          ],
        },

        // Platform Admin Routes
        {
          path: "/platform-admin",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin",
                PlatformAdminDashboard
              ),
            },
          ],
        },
        {
          path: "/platform-admin/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/dashboard",
                PlatformAdminDashboard
              ),
            },
          ],
        },
        {
          path: "/platform-admin/tenants",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/platform-admin/tenants", Tenants),
            },
          ],
        },
        {
          path: "/platform-admin/subscriptions",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/subscriptions",
                Subscriptions
              ),
            },
          ],
        },
        {
          path: "/platform-admin/transfers",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/platform-admin/transfers", Transfers),
            },
          ],
        },
        {
          path: "/platform-admin/presets",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/platform-admin/presets", Presets),
            },
          ],
        },
        {
          path: "/platform-admin/feature-flags",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/feature-flags",
                FeatureFlags
              ),
            },
          ],
        },
        {
          path: "/platform-admin/deployments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/deployments",
                Deployments
              ),
            },
          ],
        },
        {
          path: "/platform-admin/audit-logs",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/platform-admin/audit-logs", AuditLogs),
            },
          ],
        },
        {
          path: "/platform/plans",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/platform/plans", SubscriptionPlans),
            },
          ],
        },
        {
          path: "/platform-admin/plans",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/platform-admin/plans",
                SubscriptionPlans
              ),
            },
          ],
        },

        // Admin Routes
        {
          path: "/admin/dashboard",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/dashboard", AdminDashboard),
            },
          ],
        },
        {
          path: "/admin/users-roles",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/users-roles", UsersRoles),
            },
          ],
        },
        {
          path: "/admin/school-settings",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/admin/school-settings",
                SchoolSettings
              ),
            },
          ],
        },
        {
          path: "/admin/academic-structure",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/admin/academic-structure",
                AcademicStructure
              ),
            },
          ],
        },
        {
          path: "/admin/enrollment",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/enrollment", Enrollment),
            },
          ],
        },
        {
          path: "/admin/integrations",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/integrations", Integrations),
            },
          ],
        },
        {
          path: "/admin/communications-policies",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/admin/communications-policies",
                CommunicationsPolicies
              ),
            },
          ],
        },
        {
          path: "/admin/data-tools",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/admin/data-tools", DataTools),
            },
          ],
        },
        {
          path: "/admin/impersonation-audit",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/admin/impersonation-audit",
                ImpersonationAudit
              ),
            },
          ],
        },
        {
          path: "/settings/sessions",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/settings/sessions", SessionManagement),
            },
          ],
        },
        {
          path: "/finance/reminders",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/finance/reminders", FeeReminders),
            },
          ],
        },
        {
          path: "/messaging/conversations",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute(
                "/messaging/conversations",
                ConversationsPage
              ),
            },
          ],
        },

        // Shared Routes (accessible to multiple roles)
        {
          path: "/students",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: createRBACRoute("/students", Students) },
          ],
        },
        {
          path: "/staff",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: createRBACRoute("/staff", Staff) },
          ],
        },
        {
          path: "/departments",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/departments", Departments),
            },
          ],
        },
        {
          path: "/settings",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: createRBACRoute("/settings", Settings) },
          ],
        },
        {
          path: "/reports",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: createRBACRoute("/reports", Reports) },
          ],
        },
        {
          path: "/analytics",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: createRBACRoute("/analytics", Analytics) },
          ],
        },
        {
          path: "/communication",
          element: <RoleBasedLayout />,
          children: [
            {
              index: true,
              element: createRBACRoute("/communication", Communication),
            },
          ],
        },
        {
          path: "/calendar",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: createRBACRoute("/calendar", Calendar) },
          ],
        },
      ],
    },

    {
      path: "/forbidden",
      element: (
        <PublicPageLayout>
          <Forbidden />
        </PublicPageLayout>
      ),
    },
    {
      path: "*",
      element: (
        <PublicPageLayout>
          <NotFound />
        </PublicPageLayout>
      ),
    },
  ];

  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingSpinner fullScreen />}>
        {useRoutes(routesConfig)}
      </Suspense>
    </ErrorBoundary>
  );
}
