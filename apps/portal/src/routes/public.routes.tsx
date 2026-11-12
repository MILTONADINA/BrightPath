/**
 * Public and authentication routes.
 * These routes do not require authentication.
 */

import React, { Suspense } from "react";
import { RouteObject, Navigate } from "react-router-dom";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

// Eagerly loaded public pages
import SessionAwareIndex from "@/pages/SessionAwareIndex";
import NotFound from "@/pages/NotFound";
import Forbidden from "@/pages/Forbidden";

// Lazy-loaded public pages
const Auth = lazyWithRetry(() => import("@/pages/Auth"), "Auth");
const Privacy = lazyWithRetry(() => import("@/pages/Privacy"), "Privacy");
const Terms = lazyWithRetry(() => import("@/pages/Terms"), "Terms");
const SecurityPage = lazyWithRetry(() => import("@/pages/Security"), "SecurityPage");
const Contact = lazyWithRetry(() => import("@/pages/Contact"), "Contact");
const AcceptInvitation = lazyWithRetry(() => import("@/pages/AcceptInvitation"), "AcceptInvitation");
const SchoolAdminSignup = lazyWithRetry(() => import("@/pages/SchoolAdminSignup"), "SchoolAdminSignup");
// NewSignupFlow removed — /signup now redirects to /school-admin/signup
const ResumeSignup = lazyWithRetry(() => import("@/pages/ResumeSignup"), "ResumeSignup");
const ResetPassword = lazyWithRetry(() => import("@/pages/ResetPassword"), "ResetPassword");
const SetupAccount = lazyWithRetry(() => import("@/pages/SetupAccount"), "SetupAccount");
const AuthCallback = lazyWithRetry(() => import("@/pages/AuthCallback"), "AuthCallback");
const MfaCeremonyPage = lazyWithRetry(() => import("@/pages/auth/MfaCeremonyPage"), "MfaCeremonyPage");
const SetupRequired = lazyWithRetry(() => import("@/pages/SetupRequired"), "SetupRequired");
const Setup = lazyWithRetry(() => import("@/pages/Setup"), "Setup");
const HelpPage = lazyWithRetry(() => import("@/pages/Help"), "HelpPage");
const OwnerOnboarding = lazyWithRetry(() => import("@/pages/OwnerOnboarding"), "OwnerOnboarding");
const EndUserOnboarding = lazyWithRetry(() => import("@/pages/EndUserOnboarding"), "EndUserOnboarding");
const OnboardingWelcome = lazyWithRetry(() => import("@/pages/onboarding/Welcome"), "OnboardingWelcome");
const StandaloneSchool = lazyWithRetry(
  () => import("@/pages/onboarding/StandaloneSchool"),
  "StandaloneSchool"
);
const GroupOrganization = lazyWithRetry(
  () => import("@/pages/onboarding/GroupOrganization"),
  "GroupOrganization"
);
const GroupSchools = lazyWithRetry(() => import("@/pages/onboarding/GroupSchools"), "GroupSchools");

interface LayoutProps {
  publicLayout: React.FC<{ children: React.ReactNode }>;
  protectedLayout: React.FC<{ children: React.ReactNode }>;
}

export function getPublicRoutes({ publicLayout: PublicPageLayout, protectedLayout: ProtectedPageLayout }: LayoutProps): RouteObject[] {
  return [
    // Public routes
    {
      path: "/",
      element: (
        <PublicPageLayout>
          <SessionAwareIndex />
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
    { path: "/signup", element: <Navigate to="/school-admin/signup" replace /> },
    { path: "/verify-email", element: <Navigate to="/school-admin/signup" replace /> },
    { path: "/signin", element: <Navigate to="/auth" replace /> },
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
      path: "/help",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <HelpPage />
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
    // Feature 42 FR-001: BFF link ceremonies (backend LINK_PATHS); public, pre-principal.
    { path: "/auth/recovery", element: <PublicPageLayout><Suspense fallback={<LoadingSpinner />}><ResetPassword /></Suspense></PublicPageLayout> },
    { path: "/auth/setup", element: <PublicPageLayout><Suspense fallback={<LoadingSpinner />}><SetupAccount /></Suspense></PublicPageLayout> },
    { path: "/auth/mfa", element: <PublicPageLayout><Suspense fallback={<LoadingSpinner />}><MfaCeremonyPage /></Suspense></PublicPageLayout> },
    {
      path: "/auth/callback",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <AuthCallback />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/setup-required",
      element: (
        <PublicPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <SetupRequired />
          </Suspense>
        </PublicPageLayout>
      ),
    },
    {
      path: "/setup",
      element: (
        <ProtectedPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <Setup />
          </Suspense>
        </ProtectedPageLayout>
      ),
    },

    // Onboarding routes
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
      path: "/onboarding/end-user",
      element: (
        <ProtectedPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <EndUserOnboarding />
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
    {
      // Wildcard catch-all — must come AFTER all specific /onboarding/* routes
      path: "/onboarding/*",
      element: (
        <ProtectedPageLayout>
          <Suspense fallback={<LoadingSpinner />}>
            <OwnerOnboarding />
          </Suspense>
        </ProtectedPageLayout>
      ),
    },

    // Error pages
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
}
