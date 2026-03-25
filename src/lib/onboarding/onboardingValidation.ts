/**
 * Onboarding Validation Utilities
 * Validates that required onboarding steps are completed before allowing access
 */

import { backendApi } from "@/lib/api/backendApi";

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
    // TODO: Create backend endpoint GET /onboarding/validation?userId=...&tenantId=...
    const { data } = await backendApi.get<OnboardingValidationResult>("/onboarding/validation", {
      params: { userId, tenantId },
    });

    if (data) {
      return data;
    }

    // If no data returned, treat as incomplete
    return {
      isValid: false,
      missingRequiredSteps: ["org_basics"],
      missingRecommendedSteps: [],
      canProceed: false,
      warnings: ["Onboarding not started. Please complete setup."],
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
