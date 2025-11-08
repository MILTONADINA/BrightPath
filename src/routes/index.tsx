/**
 * Main routing configuration
 * Delegates to sub-routers for better organization
 */

import { useRoutes, RouteObject } from "react-router-dom";
import { Suspense, lazy } from "react";
import { OnboardingGuard } from "@/components/auth/OnboardingGuard";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RoleBasedLayout } from "@/components/layout/RoleBasedLayout";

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
const AcceptInvite = lazy(() => import("@/pages/AcceptInvite"));
const AcceptInvitation = lazy(() => import("@/pages/AcceptInvitation"));
const SchoolAdminSignup = lazy(() => import("@/pages/SchoolAdminSignup"));
const ResumeSignup = lazy(() => import("@/pages/ResumeSignup"));
const ResetPassword = lazy(() => import("@/pages/ResetPassword"));

// Import CommandMenu at route level to avoid Dialog Portal errors
import { CommandMenu } from "@/components/navigation/CommandMenu";

// Layout wrapper that includes main, OnboardingGuard, and CommandMenu
function PageLayout({ children }: { children: React.ReactNode }) {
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

export function AppRoutes() {
  const routesConfig: RouteObject[] = [
    // Public routes
    { path: "/", element: <PageLayout><Index /></PageLayout> },
    { path: "/auth", element: <PageLayout><Auth /></PageLayout> },
    { path: "/about", element: <PageLayout><Suspense fallback={<LoadingSpinner />}><About /></Suspense></PageLayout> },
    { path: "/privacy", element: <PageLayout><Suspense fallback={<LoadingSpinner />}><Privacy /></Suspense></PageLayout> },
    { path: "/terms", element: <PageLayout><Suspense fallback={<LoadingSpinner />}><Terms /></Suspense></PageLayout> },
    { path: "/security-info", element: <PageLayout><Suspense fallback={<LoadingSpinner />}><SecurityPage /></Suspense></PageLayout> },
    { path: "/accept-invitation", element: <PageLayout><Suspense fallback={<LoadingSpinner />}><AcceptInvitation /></Suspense></PageLayout> },
    { path: "/accept-invite", element: <PageLayout><Suspense fallback={<LoadingSpinner />}><AcceptInvite /></Suspense></PageLayout> },
    { path: "/school-admin/signup", element: <PageLayout><Suspense fallback={<LoadingSpinner />}><SchoolAdminSignup /></Suspense></PageLayout> },
    { path: "/resume-signup", element: <PageLayout><Suspense fallback={<LoadingSpinner />}><ResumeSignup /></Suspense></PageLayout> },
    { path: "/reset-password", element: <PageLayout><Suspense fallback={<LoadingSpinner />}><ResetPassword /></Suspense></PageLayout> },
    { path: "*", element: <PageLayout><NotFound /></PageLayout> },
  ];

  return <ErrorBoundary>{useRoutes(routesConfig)}</ErrorBoundary>;
}
