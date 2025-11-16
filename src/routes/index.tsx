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
const AcceptInvitation = lazy(() => import("@/pages/AcceptInvitation"));
const SchoolAdminSignup = lazy(() => import("@/pages/SchoolAdminSignup"));
const ResumeSignup = lazy(() => import("@/pages/ResumeSignup"));
const ResetPassword = lazy(() => import("@/pages/ResetPassword"));
const DashboardPage = lazy(() => import("@/pages/Dashboard"));
const OwnerOnboarding = lazy(() => import("@/pages/OwnerOnboarding"));
const HelpPage = lazy(() => import("@/pages/Help"));
const MessageDetailPage = lazy(() => import("@/components/communication/MessageDetailPage"));

// Import CommandMenu at route level to avoid Dialog Portal errors
import { CommandMenu } from "@/components/navigation/CommandMenu";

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

export function AppRoutes() {
  const routesConfig: RouteObject[] = [
    // Public routes
    { path: "/", element: <PublicPageLayout><Index /></PublicPageLayout> },
    { path: "/auth", element: <PublicPageLayout><Auth /></PublicPageLayout> },
    { path: "/about", element: <PublicPageLayout><Suspense fallback={<LoadingSpinner />}><About /></Suspense></PublicPageLayout> },
    { path: "/privacy", element: <PublicPageLayout><Suspense fallback={<LoadingSpinner />}><Privacy /></Suspense></PublicPageLayout> },
    { path: "/terms", element: <PublicPageLayout><Suspense fallback={<LoadingSpinner />}><Terms /></Suspense></PublicPageLayout> },
    { path: "/security-info", element: <PublicPageLayout><Suspense fallback={<LoadingSpinner />}><SecurityPage /></Suspense></PublicPageLayout> },
    { path: "/accept-invitation", element: <PublicPageLayout><Suspense fallback={<LoadingSpinner />}><AcceptInvitation /></Suspense></PublicPageLayout> },
    { path: "/school-admin/signup", element: <PublicPageLayout><Suspense fallback={<LoadingSpinner />}><SchoolAdminSignup /></Suspense></PublicPageLayout> },
    { path: "/resume-signup", element: <PublicPageLayout><Suspense fallback={<LoadingSpinner />}><ResumeSignup /></Suspense></PublicPageLayout> },
    { path: "/reset-password", element: <PublicPageLayout><Suspense fallback={<LoadingSpinner />}><ResetPassword /></Suspense></PublicPageLayout> },

    // Onboarding routes (protected but accessible during onboarding)
    { path: "/onboarding/school-admin", element: <ProtectedPageLayout><Suspense fallback={<LoadingSpinner />}><OwnerOnboarding /></Suspense></ProtectedPageLayout> },

    // Protected Routes
    {
      path: "/",
      element: <ProtectedRoute />,
      children: [
        {
          path: "/dashboard",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: <Suspense fallback={<LoadingSpinner />}><DashboardPage /></Suspense> },
          ],
        },
        {
          path: "/help",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: <Suspense fallback={<LoadingSpinner />}><HelpPage /></Suspense> },
          ],
        },
        {
          path: "/messages/:messageId",
          element: <RoleBasedLayout />,
          children: [
            { index: true, element: <Suspense fallback={<LoadingSpinner />}><MessageDetailPage /></Suspense> },
          ],
        },
        // Add other protected routes here
      ],
    },

    { path: "/forbidden", element: <PublicPageLayout><Forbidden /></PublicPageLayout> },
    { path: "*", element: <PublicPageLayout><NotFound /></PublicPageLayout> },
  ];

  return <ErrorBoundary>{useRoutes(routesConfig)}</ErrorBoundary>;
}
