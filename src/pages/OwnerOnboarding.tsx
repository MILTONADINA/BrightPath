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
import { AcademicStructureStep } from "@/components/onboarding/steps/AcademicStructureStep";
import { OnboardingSuccessStep } from "@/components/onboarding/steps/OnboardingSuccessStep";
import { PlanSelectionStep } from "@/components/onboarding/PlanSelectionStep";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import type { OnboardingStepProps } from "@/types/onboarding";

/**
 * Error Step - Fallback for unmapped onboarding steps
 *
 * This is a safety fallback that should never be reached in production.
 * All 10 steps in OWNER_ONBOARDING_STEPS are mapped:
 * - org_basics → OrgBasicsStep
 * - branding → BrandingStep
 * - group_config → GroupConfigurationStep
 * - integrations → IntegrationsStep
 * - import → DataImportStep
 * - roles → RolesInvitesStep
 * - policies → PoliciesDefaultsStep
 * - templates → TemplatesStep
 * - billing → PlanStepAdapter
 * - academic_structure → AcademicStructureStep
 *
 * If this step is reached, it indicates a configuration error in the step mapping.
 */
function ErrorStep({ stepId }: { stepId: string }) {
  if (typeof window !== "undefined") {
    import("@/lib/production-logger")
      .then(({ prodConsole }) => {
        prodConsole.error(
          `[Onboarding] Unmapped step "${stepId}" reached. This indicates a configuration error. All steps in OWNER_ONBOARDING_STEPS should be mapped.`,
          { stepId, allSteps: OWNER_ONBOARDING_STEPS.map((s) => s.id) }
        );
      })
      .catch(() => console.error("[OwnerOnboarding] Logger import failed"));
  }

  return (
    <Card className="max-w-4xl sm:max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="text-4xl sm:text-2xl">
          Configuration Error
        </CardTitle>
        <CardDescription className="text-lg sm:text-base">
          This onboarding step has not been properly configured. Please contact
          support.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">Step ID: {stepId}</p>
        <p className="text-xs text-muted-foreground mt-2">
          All steps should be mapped. This is a fallback that should never be
          reached.
        </p>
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
    case "academic_structure":
      return { ...step, component: AcademicStructureStep };
    case "billing":
      return { ...step, component: PlanStepAdapter };
    default:
      // All steps should be mapped - this indicates a configuration error
      return { ...step, component: () => <ErrorStep stepId={step.id} /> };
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
        const {
          data: { user },
        } = await supabase.auth.getUser();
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
