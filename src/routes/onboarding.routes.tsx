/**
 * Onboarding and setup routes
 */

import { Route } from "react-router-dom";
import { lazy } from "react";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import OwnerOnboarding from "@/pages/OwnerOnboarding";
import EndUserOnboarding from "@/pages/EndUserOnboarding";

const OnboardingWelcome = lazy(() => import("@/pages/onboarding/Welcome"));
const StandaloneSchool = lazy(() => import("@/pages/onboarding/StandaloneSchool"));
const GroupOrganization = lazy(() => import("@/pages/onboarding/GroupOrganization"));
const GroupSchools = lazy(() => import("@/pages/onboarding/GroupSchools"));
const AcceptInvite = lazy(() => import("@/pages/AcceptInvite"));

export const onboardingRoutes = (
  <>
    <Route path="/onboarding/welcome" element={<OnboardingWelcome />} />
    <Route path="/onboarding/standalone/school" element={<StandaloneSchool />} />
    <Route path="/onboarding/group/organization" element={<GroupOrganization />} />
    <Route path="/onboarding/group/schools" element={<GroupSchools />} />
    <Route 
      path="/onboarding/school-admin" 
      element={
        <ErrorBoundary>
          <ProtectedRoute>
            <OwnerOnboarding />
          </ProtectedRoute>
        </ErrorBoundary>
      } 
    />
    <Route path="/onboarding/user" element={<EndUserOnboarding />} />
    <Route path="/accept-invite" element={<AcceptInvite />} />
  </>
);
