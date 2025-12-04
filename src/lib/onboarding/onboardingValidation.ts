/**
 * Onboarding Validation Utilities
 * Validates that required onboarding steps are completed before allowing access
 */

import { supabase } from "@/integrations/supabase/client";

/**
 * Required onboarding steps per spec Section 5.2
 * Steps marked as required cannot be skipped
 */
export const REQUIRED_ONBOARDING_STEPS = [
  "org_basics",        // Step 1: Organization Basics (Required)
  "academic_setup",    // Step 3: Academic Setup (Strongly Recommended - treat as required)
] as const;

/**
 * Optional but recommended steps
 */
export const RECOMMENDED_ONBOARDING_STEPS = [
  "branding",              // Step 2: Branding (Optional)
  "plan_billing",          // Step 4: Plan & Billing (Optional for Free)
  "payment_integrations",  // Step 5: Payment Integrations (Optional but important)
  "communication_integrations", // Step 6: Communication Integrations (Optional)
  "data_import",           // Step 7: Bulk Data Import (Optional)
  "roles_invites",        // Step 8: Roles & Invitations (Optional)
  "policies_defaults",    // Step 9: Policies & Defaults (Optional)
  "templates",            // Step 10: Communication Templates (Optional)
] as const;

export interface OnboardingValidationResult {
  isValid: boolean;
  missingRequiredSteps: string[];
  missingRecommendedSteps: string[];
  canProceed: boolean;
  warnings: string[];
}

/**
 * Validate onboarding completion
 * Returns whether required steps are completed and if user can proceed to main app
 */
export async function validateOnboardingCompletion(
  userId: string,
  tenantId?: string
): Promise<OnboardingValidationResult> {
  try {
    // Get onboarding state
    const { data: onboardingState, error } = await supabase
      .from("onboarding_state")
      .select("completed_steps, skipped_steps, persona")
      .eq("user_id", userId)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error && error.code !== 'PGRST116') {
      throw error;
    }

    // If no onboarding state exists, check if tenant has basic setup
    if (!onboardingState) {
      if (!tenantId) {
        return {
          isValid: false,
          missingRequiredSteps: ["org_basics"],
          missingRecommendedSteps: [],
          canProceed: false,
          warnings: ["Onboarding not started. Please complete setup."],
        };
      }

      // Check if tenant has basic data (school, academic year, etc.)
      const { data: school } = await supabase
        .from("schools")
        .select("id")
        .eq("tenant_id", tenantId)
        .limit(1)
        .maybeSingle();

      const { data: academicYear } = await supabase
        .from("academic_years")
        .select("id")
        .eq("tenant_id", tenantId)
        .limit(1)
        .maybeSingle();

      if (!school || !academicYear) {
        return {
          isValid: false,
          missingRequiredSteps: ["org_basics", "academic_setup"],
          missingRecommendedSteps: [],
          canProceed: false,
          warnings: ["Basic setup incomplete. Please complete organization and academic setup."],
        };
      }

      // If tenant has basic data, allow proceed but warn
      return {
        isValid: true,
        missingRequiredSteps: [],
        missingRecommendedSteps: [],
        canProceed: true,
        warnings: ["Onboarding not tracked. Consider completing setup wizard."],
      };
    }

    const completedSteps = onboardingState.completed_steps || [];
    const skippedSteps = (onboardingState.skipped_steps as string[]) || [];

    // Check required steps
    const missingRequired = REQUIRED_ONBOARDING_STEPS.filter(
      step => !completedSteps.includes(step) && !skippedSteps.includes(step)
    );

    // Check recommended steps
    const missingRecommended = RECOMMENDED_ONBOARDING_STEPS.filter(
      step => !completedSteps.includes(step) && !skippedSteps.includes(step)
    );

    // Can proceed if all required steps are completed
    const canProceed = missingRequired.length === 0;

    const warnings: string[] = [];
    if (missingRecommended.length > 0) {
      warnings.push(
        `Recommended steps not completed: ${missingRecommended.join(", ")}. Consider completing these for full functionality.`
      );
    }

    return {
      isValid: canProceed,
      missingRequiredSteps: missingRequired,
      missingRecommendedSteps: missingRecommended,
      canProceed,
      warnings,
    };
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Error validating onboarding:", error);

    // On error, allow proceed but warn
    return {
      isValid: false,
      missingRequiredSteps: [],
      missingRecommendedSteps: [],
      canProceed: true, // Don't block on validation errors
      warnings: ["Could not validate onboarding completion. Please ensure setup is complete."],
    };
  }
}

/**
 * Check if a specific step is required
 */
export function isStepRequired(stepId: string): boolean {
  return REQUIRED_ONBOARDING_STEPS.includes(stepId as typeof REQUIRED_ONBOARDING_STEPS[number]);
}

/**
 * Check if a specific step is recommended
 */
export function isStepRecommended(stepId: string): boolean {
  return RECOMMENDED_ONBOARDING_STEPS.includes(stepId as typeof RECOMMENDED_ONBOARDING_STEPS[number]);
}

