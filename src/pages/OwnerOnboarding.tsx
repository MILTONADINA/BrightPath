import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { OWNER_ONBOARDING_STEPS } from "@/types/onboarding";
import { OrgBasicsStep } from "@/components/onboarding/steps/OrgBasicsStep";
import { BrandingStep } from "@/components/onboarding/steps/BrandingStep";
import { GroupConfigurationStep } from "@/components/onboarding/steps/GroupConfigurationStep";
import { IntegrationsStep } from "@/components/onboarding/steps/IntegrationsStep";
import { DataImportStep } from "@/components/onboarding/steps/DataImportStep";
import { RolesInvitesStep } from "@/components/onboarding/steps/RolesInvitesStep";
import { PoliciesDefaultsStep } from "@/components/onboarding/steps/PoliciesDefaultsStep";
import { TemplatesStep } from "@/components/onboarding/steps/TemplatesStep";
import { OnboardingSuccessStep } from "@/components/onboarding/steps/OnboardingSuccessStep";
import { PlanSelectionStep } from "@/components/onboarding/PlanSelectionStep";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client.ts";
import { Loader2 } from "lucide-react";
import type { OnboardingStepProps } from "@/types/onboarding";

/**
 * Placeholder Step - Fallback for unmapped onboarding steps
 * 
 * This component is only used as a safety fallback if a step ID doesn't match
 * any of the configured steps. All steps in OWNER_ONBOARDING_STEPS should be
 * mapped to actual components. If this is ever displayed, it indicates a
 * configuration error that should be investigated.
 */
function PlaceholderStep({ onNext, onSkip }: OnboardingStepProps) {
  // Log warning if this is ever used (indicates configuration issue)
  if (typeof window !== "undefined") {
    console.warn(
      "PlaceholderStep rendered - this indicates an onboarding step was not properly mapped. " +
      "Please check OwnerOnboarding.tsx step configuration."
    );
  }

  return (
    <Card className="max-w-4xl sm:max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="text-4xl sm:text-2xl">Step Not Configured</CardTitle>
        <CardDescription className="text-lg sm:text-base">
          This step has not been properly configured. Please contact support if you see this message.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 sm:space-y-4">
        <div className="flex flex-col sm:flex-row gap-4 sm:gap-2 justify-end">
          {onSkip && (
            <Button
              variant="outline"
              onClick={() => onSkip("Step not configured")}
              className="touch-manipulation min-h-[56px] sm:min-h-[44px] w-full sm:w-auto"
            >
              Skip for Now
            </Button>
          )}
          <Button
            onClick={onNext}
            className="touch-manipulation min-h-[56px] sm:min-h-[44px] w-full sm:w-auto"
          >
            Continue
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}


// Adapt existing plan selection to new interface
function PlanStepAdapter({ onNext, onSkip }: OnboardingStepProps) {
  return (
    <div className="space-y-6 sm:space-y-4">
      <PlanSelectionStep onNext={() => onNext()} onBack={() => {}} />
      {onSkip && (
        <div className="text-center">
          <Button
            variant="ghost"
            onClick={() => onSkip("Will set up billing later")}
            className="touch-manipulation min-h-[56px] sm:min-h-[44px]"
          >
            Skip for Now
          </Button>
        </div>
      )}
    </div>
  );
}

// Configure steps with actual components
const configuredSteps = OWNER_ONBOARDING_STEPS.map((step) => {
  switch (step.id) {
    case "org_basics":
      return { ...step, component: OrgBasicsStep };
    case "branding":
      return { ...step, component: BrandingStep };
    case "group_config":
      return { ...step, component: GroupConfigurationStep };
    case "integrations":
      return { ...step, component: IntegrationsStep };
    case "import":
      return { ...step, component: DataImportStep };
    case "roles":
      return { ...step, component: RolesInvitesStep };
    case "policies":
      return { ...step, component: PoliciesDefaultsStep };
    case "templates":
      return { ...step, component: TemplatesStep };
    case "billing":
      return { ...step, component: PlanStepAdapter };
    default:
      return { ...step, component: PlaceholderStep };
  }
});

// Add success step at the end
const allSteps = [
  ...configuredSteps,
  {
    id: "success",
    name: "Complete",
    description: "You're all set!",
    skippable: false,
    component: OnboardingSuccessStep,
  },
];

export default function OwnerOnboarding() {
  const navigate = useNavigate();
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    const checkOnboardingCompletion = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          navigate("/auth");
          return;
        }

        // Check if user has already completed school admin onboarding
        const { data: existingState } = await supabase
          .from("onboarding_state")
          .select("completed_at")
          .eq("user_id", user.id)
          .eq("persona", "school_admin")
          .maybeSingle();

        if (existingState?.completed_at) {
          // Already completed, redirect to dashboard
          navigate("/dashboard", { replace: true });
          return;
        }

        setIsChecking(false);
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error checking onboarding status:", error);
        setIsChecking(false);
      }
    };

    checkOnboardingCompletion();
  }, [navigate]);

  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-12 w-12 sm:h-8 sm:w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <OnboardingFlow
      persona="school_admin"
      steps={allSteps}
      completionRoute="/dashboard"
    />
  );
}
