import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import * as analyticsApi from "@/lib/api/analytics";
import * as authApi from "@/lib/api/auth";
import type { OnboardingPersona } from "@/types/onboarding";
import { prodConsole } from "@/lib/production-logger";

interface OnboardingStatus {
  isLoading: boolean;
  isComplete: boolean;
  persona: OnboardingPersona | null;
  shouldRedirect: boolean;
  redirectPath: string | null;
  error?: unknown;
}

export function useOnboardingStatus() {
  const { user } = useAuth();
  const location = useLocation();

  // CRITICAL FIX: If already on an onboarding route, don't redirect
  const isOnOnboardingRoute = location.pathname.startsWith('/onboarding') || location.pathname.startsWith('/setup-required');

  const [status, setStatus] = useState<OnboardingStatus>({
    isLoading: true,
    isComplete: false,
    persona: null,
    shouldRedirect: false,
    redirectPath: null,
  });

  const checkOnboardingStatus = React.useCallback(async () => {
    try {
      // Check if user has a profile and their roles
      let profile: { tenant_id: string | null; school_id: string | null } | null = null;
      try {
        profile = await authApi.fetchUserProfile(user!.id);
      } catch (profileError: unknown) {
        const errorWithCode = profileError as { code?: string; message?: string; details?: unknown; hint?: string };
        // PGRST116 means "no rows found" - this is expected for new users, not an error
        // 42P01 means "relation does not exist" - also expected during initial setup
        if (errorWithCode.code === "PGRST116" || errorWithCode.code === "42P01") {
          // No profile exists - they need onboarding
          setStatus({
            isLoading: false,
            isComplete: false,
            persona: "school_admin",
            shouldRedirect: !isOnOnboardingRoute,
            redirectPath: "/onboarding/school-admin",
          });
          return;
        }

        // INV-TRUTH-001: a real profile failure is not evidence that this user
        // needs onboarding. Preserve the error so the route can fail visibly.
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error fetching profile in onboarding check:", {
          code: errorWithCode.code,
          message: errorWithCode.message,
          details: errorWithCode.details,
          hint: errorWithCode.hint,
        });
        setStatus({
          isLoading: false,
          isComplete: false,
          persona: null,
          shouldRedirect: false,
          redirectPath: null,
          error: profileError,
        });
        return;
      }

      // If no profile, they need onboarding
      if (!profile) {
        setStatus({
          isLoading: false,
          isComplete: false,
          persona: "school_admin",
          shouldRedirect: !isOnOnboardingRoute,
          redirectPath: "/onboarding/school-admin",
        });
        return;
      }

      // BLUEPRINT section 4.2: Only school_owner/school_admin need onboarding
      // Teachers, parents, students are "invited" users who skip onboarding
      const roles = await analyticsApi.fetchUserRoles(user!.id);

      // Check if user has a role that requires onboarding
      const rolesNeedingOnboarding = ['school_owner', 'school_admin'];
      const needsOnboarding = roles.some(r => rolesNeedingOnboarding.includes(r));

      // If user has a role that doesn't need onboarding (teacher, parent, student)
      // they can go directly to their dashboard
      if (!needsOnboarding && roles.length > 0) {
        setStatus({
          isLoading: false,
          isComplete: true,  // Mark as complete for invited users
          persona: null,
          shouldRedirect: false,
          redirectPath: null,
        });
        return;
      }

      // If user already has a tenant_id, they signed up via the single-screen
      // flow and should NOT be forced into the onboarding wizard.
      // The SetupChecklist on the dashboard guides remaining setup.
      if (profile?.tenant_id) {
        setStatus({
          isLoading: false,
          isComplete: true,
          persona: null,
          shouldRedirect: false,
          redirectPath: null,
        });
        return;
      }

      // Check for incomplete onboarding state (only for admin/owner roles without tenant_id)
      const onboardingState = await analyticsApi.fetchIncompleteOnboardingState(user!.id);

      if (onboardingState) {
        // They have incomplete onboarding - redirect to appropriate flow
        // Map database persona values to valid onboarding routes
        const personaToRoute: Record<string, string> = {
          'school_admin': '/onboarding/school-admin',
          'school-admin': '/onboarding/school-admin',
          'end_user': '/onboarding/end-user',
          'end-user': '/onboarding/end-user',
          'user': '/onboarding/end-user',           // 'user' persona maps to end-user route
          'teacher': '/onboarding/end-user',
          'student': '/onboarding/end-user',
          'parent': '/onboarding/end-user',
          'owner': '/onboarding/school-admin',       // owners use school-admin flow
          'admin': '/onboarding/school-admin',       // admins use school-admin flow
          'platform_admin': '/onboarding/school-admin',
        };

        const persona = onboardingState.persona || 'school_admin';
        const redirectPath = personaToRoute[persona] || '/onboarding/school-admin';

        setStatus({
          isLoading: false,
          isComplete: false,
          persona: onboardingState.persona as OnboardingPersona,
          shouldRedirect: !isOnOnboardingRoute,
          redirectPath,
        });
        return;
      }

      // Check if they have completed onboarding
      const completedOnboarding = await analyticsApi.fetchCompletedOnboardingState(user!.id);

      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.info("[useOnboardingStatus] Final status determination", {
        hasProfile: !!profile,
        hasTenantId: !!profile?.tenant_id,
        completedOnboarding: !!completedOnboarding,
        shouldRedirect: false,
      });

      setStatus({
        isLoading: false,
        isComplete: !!completedOnboarding,
        persona: null,  // completedOnboarding is boolean, no persona property
        shouldRedirect: false,
        redirectPath: null,
      });
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error checking onboarding status:", error);
      setStatus({
        isLoading: false,
        isComplete: false,
        persona: null,
        shouldRedirect: false,
        redirectPath: null,
        error,
      });
    }
  }, [user, isOnOnboardingRoute]);

  // INV-TRUTH-001: a timeout is not proof onboarding is complete. End the
  // spinner with an explicit retryable error, never an invented access fact.
  useEffect(() => {
    if (!status.isLoading) return;

    const timeoutId = setTimeout(() => {
      const error = new Error('Onboarding status verification timed out');
      prodConsole.warn('[useOnboardingStatus] Timeout reached (10s)', error);
      setStatus({
        isLoading: false,
        isComplete: false,
        persona: null,
        shouldRedirect: false,
        redirectPath: null,
        error,
      });
    }, 10000); // 10 second timeout

    return () => clearTimeout(timeoutId);
  }, [status.isLoading]);

  useEffect(() => {
    if (!user) {
      setStatus({
        isLoading: false,
        isComplete: false,
        persona: null,
        shouldRedirect: false,
        redirectPath: null,
      });
      return;
    }

    void checkOnboardingStatus(); // checkOnboardingStatus catches its own errors
  }, [user, checkOnboardingStatus]);

  const refetch = React.useCallback(() => {
    setStatus((current) => ({ ...current, isLoading: true, error: undefined }));
    void checkOnboardingStatus();
  }, [checkOnboardingStatus]);

  return { ...status, refetch };
}
