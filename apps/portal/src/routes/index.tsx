/**
 * Main routing configuration.
 * Composes route modules from domain-specific files.
 */

import React, { lazy, Suspense } from "react";
import { useLocation, useRoutes, RouteObject } from "react-router-dom";
import { OnboardingGuard } from "@/components/auth/OnboardingGuard";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { CommandMenu } from "@/components/navigation/CommandMenu";
import { useAuth } from "@/contexts/AuthContext";
import { useRouteRelease } from "@/hooks/useReleaseAdmission";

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
import { hodRoutes } from "./hod.routes";
import { supportRoutes, nurseRoutes, counselorRoutes } from "./support.routes";
import { sharedRoutes } from "./shared.routes";
import { vendorRoutes } from "./vendor.routes";

// INV-AUTHZ-034: loaded only when a release guard has something to render.
const ReleaseRouteState = lazy(() => import("@/components/release/ReleaseRouteState"));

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
  // INV-AUTHZ-034: these authenticated pages (setup and onboarding) sit outside
  // ProtectedRoute, so they need the same release guard. `inactive` unless this
  // build enables profile-driven navigation.
  const release = useRouteRelease(useLocation().pathname);

  if (release.kind === 'loading') return <LoadingSpinner fullScreen />;
  if (release.kind === 'denied' || release.kind === 'error') {
    return (
      <Suspense fallback={<LoadingSpinner fullScreen />}>
        <ReleaseRouteState release={release} withLayout={false} />
      </Suspense>
    );
  }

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
    ...teacherRoutes,
    ...principalRoutes,
    ...financeRoutes,
    ...parentRoutes,
    ...studentRoutes,
    ...adminRoutes,
    ...platformRoutes,
    ...ownerRoutes,
    ...examRoutes,
    ...hodRoutes,
    ...supportRoutes,
    ...vendorRoutes,
  ];

  const routesConfig: RouteObject[] = [
    // Public routes (auth, onboarding, etc.)
    ...nonErrorPublicRoutes,

    // Protected routes
    {
      path: "/",
      element: <ProtectedRoute />,
      children: protectedChildren,
    },

    // Error pages (must be last)
    ...errorRoutes,
  ];

  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingSpinner fullScreen />}>
        {useRoutes(routesConfig)}
      </Suspense>
    </ErrorBoundary>
  );
}
