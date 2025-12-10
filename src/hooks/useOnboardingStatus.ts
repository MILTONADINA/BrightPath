import React, { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { OnboardingPersona } from "@/types/onboarding";

interface OnboardingStatus {
  isLoading: boolean;
  isComplete: boolean;
  persona: OnboardingPersona | null;
  shouldRedirect: boolean;
  redirectPath: string | null;
}

export function useOnboardingStatus() {
  const { user } = useAuth();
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
      // Use maybeSingle() instead of single() to handle case where profile doesn't exist
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("tenant_id, school_id")
        .eq("id", user!.id)
        .maybeSingle();

      // If RLS blocks profile access or other error (not just "no rows"), log and allow access
      if (profileError) {
        // PGRST116 means "no rows found" - this is expected for new users, not an error
        // 42P01 means "relation does not exist" - also expected during initial setup
        if (profileError.code === "PGRST116" || profileError.code === "42P01") {
          // No profile exists - they need onboarding
          setStatus({
            isLoading: false,
            isComplete: false,
            persona: "school_admin",
            shouldRedirect: true,
            redirectPath: "/onboarding/school-admin",
          });
          return;
        }

        // Real error (RLS, network, etc.) - log but don't block
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error fetching profile in onboarding check:", {
          code: profileError.code,
          message: profileError.message,
          details: profileError.details,
          hint: profileError.hint,
        });
        // For 500 errors, assume user needs onboarding (safer than blocking)
        setStatus({
          isLoading: false,
          isComplete: false, // Changed to false to allow onboarding
          persona: "school_admin",
          shouldRedirect: true,
          redirectPath: "/onboarding/school-admin",
        });
        return;
      }

      // If no profile, they need onboarding
      if (!profile) {
        setStatus({
          isLoading: false,
          isComplete: false,
          persona: "school_admin",
          shouldRedirect: true,
          redirectPath: "/onboarding/school-admin",
        });
        return;
      }

      // Check for incomplete onboarding state
      const { data: onboardingState } = await supabase
        .from("onboarding_state")
        .select(
          "id, user_id, tenant_id, persona, current_step, total_steps, completed_steps, skipped_steps, correlation_id, metadata, started_at, completed_at, last_updated_at, created_at"
        )
        .eq("user_id", user!.id)
        .is("completed_at", null)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (onboardingState) {
        // They have incomplete onboarding - redirect to appropriate flow
        const redirectPath =
          onboardingState.persona === "school_admin"
            ? "/onboarding/school-admin"
            : "/onboarding/user";

        setStatus({
          isLoading: false,
          isComplete: false,
          persona: onboardingState.persona as OnboardingPersona,
          shouldRedirect: true,
          redirectPath,
        });
        return;
      }

      // Check if they have completed onboarding
      const { data: completedOnboarding } = await supabase
        .from("onboarding_state")
        .select("*")
        .eq("user_id", user!.id)
        .not("completed_at", "is", null)
        .order("completed_at", { ascending: false })
        .limit(1)
        .maybeSingle();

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
        persona: (completedOnboarding?.persona as OnboardingPersona) || null,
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
      });
    }
  }, [user]);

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

    checkOnboardingStatus();
  }, [user, checkOnboardingStatus]);

  return status;
}
