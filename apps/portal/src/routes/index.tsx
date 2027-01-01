/**
 * Main routing configuration.
 * Composes route modules from domain-specific files.
 */

import React, { Suspense } from "react";
import { useRoutes, RouteObject } from "react-router-dom";
import { OnboardingGuard } from "@/components/auth/OnboardingGuard";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { CommandMenu } from "@/components/navigation/CommandMenu";
import { useAuth } from "@/contexts/AuthContext";

// Route modules
import { getPublicRoutes } from "./public.routes";
import { teacherRoutes } from "./teacher.routes";
import { principalRoutes } from "./principal.routes";
import { financeRoutes } from "./finance.routes";
import { parentRoutes } from "./parent.routes";
import { studentRoutes } from "./student.routes";
import { adminRoutes } from "./admin.routes";
import { platformRoutes } from "./platform.routes";
import { ownerRoutes } from "./owner.routes";
import { examRoutes } from "./exam.routes";
import { tertiaryAttendanceRoutes } from "./tertiary-attendance.routes";
import { researchGovernanceRoutes } from "./research-governance.routes";
import { academicProgrammeRoutes } from "./academic-programme.routes";
import { hodRoutes } from "./hod.routes";
import { supportRoutes, nurseRoutes, counselorRoutes } from "./support.routes";
import { sharedRoutes } from "./shared.routes";
import { vendorRoutes } from "./vendor.routes";
import { localePolicyRoutes } from "./locale-policy.routes";
import { academicVersionRoutes } from "./academic-versions.routes";
import { recordScreenRoutes } from "./record-screens.routes";
import { cohortExportRoutes } from "./exports.routes";
import { admissionsRoutes } from "./admissions.routes";
import { identityPublicRoutes } from "./identity.routes";
import { routePaths, routesInBuild } from './release-profile-routes';
import { ClosedScreenGate } from './ClosedScreenGate';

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
  // FIX: Force re-mount of OnboardingGuard when user changes to ensure fresh state
  const { user } = useAuth();

  return (
    <>
      <CommandMenu />
      <OnboardingGuard key={user?.id}>
        <main id="main-content" tabIndex={-1}>
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
      </OnboardingGuard>
    </>
  );
}

export function AppRoutes() {
  const publicRoutes = getPublicRoutes({
    publicLayout: PublicPageLayout,
    protectedLayout: ProtectedPageLayout,
  });

  // Extract public error pages (forbidden, not-found) -- they must be at the end
  const errorRoutes = publicRoutes.filter(
    (r) => r.path === "/forbidden" || r.path === "*"
  );
  const nonErrorPublicRoutes = publicRoutes.filter(
    (r) => r.path !== "/forbidden" && r.path !== "*"
  );

  const protectedChildren: RouteObject[] = [
    // Spread the nurse/counselor routes (existing separate modules)
    ...nurseRoutes,
    ...counselorRoutes,

    // Domain route modules
    ...sharedRoutes,
    ...localePolicyRoutes,
    ...academicVersionRoutes,
    ...recordScreenRoutes,
    ...teacherRoutes,
    ...principalRoutes,
    ...financeRoutes,
    ...parentRoutes,
    ...studentRoutes,
    ...adminRoutes,
    ...platformRoutes,
    ...ownerRoutes,
    ...examRoutes,
    ...tertiaryAttendanceRoutes,
    ...academicProgrammeRoutes,
  ...researchGovernanceRoutes,
    ...hodRoutes,
    ...supportRoutes,
    ...vendorRoutes,
    // Feature 52: empty unless the cohort-export build gate is open (OFF in V1)
    ...cohortExportRoutes(),
    // Admissions staff screens (feature 04); presentation-gated, backend-authorized
    ...admissionsRoutes,
  ];

  // Screens that need a session: the guarded tree and the public list's protected-layout pages.
  const sessionPaths = routePaths([
    { path: "/", children: protectedChildren },
    ...nonErrorPublicRoutes.filter(
      (r) => React.isValidElement(r.element) && r.element.type === ProtectedPageLayout
    ),
  ]);
  const gatedErrorRoutes = errorRoutes.map((r) =>
    r.path === "*"
      ? { ...r, element: <ClosedScreenGate sessionPaths={sessionPaths} notFound={r.element} /> }
      : r
  );

  const routesConfig: RouteObject[] = [
    // Public routes (auth, onboarding, etc.)
    ...nonErrorPublicRoutes,
    // Invitation acceptance ceremony (feature 96 O-96-3): reachable without a session
    ...identityPublicRoutes,

    // Protected routes
    {
      path: "/",
      element: <ProtectedRoute />,
      children: protectedChildren,
    },

    // Error pages (must be last)
    ...gatedErrorRoutes,
  ];

  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingSpinner fullScreen />}>
        {useRoutes(routesInBuild(routesConfig))}
      </Suspense>
    </ErrorBoundary>
  );
}
