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
import type { OnboardingStepProps } from "@/types/onboarding";

// Placeholder components for steps not yet implemented
function PlaceholderStep({ onNext, onSkip }: OnboardingStepProps) {
  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Coming Soon</CardTitle>
        <CardDescription>
          This step is under construction. Skip for now to continue.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2 justify-end">
          {onSkip && (
            <Button variant="outline" onClick={() => onSkip("Feature under development")}>
              Skip for Now
            </Button>
          )}
          <Button onClick={onNext}>Continue</Button>
        </div>
      </CardContent>
    </Card>
  );
}


// Adapt existing plan selection to new interface
function PlanStepAdapter({ onNext, onSkip }: OnboardingStepProps) {
  return (
    <div className="space-y-4">
      <PlanSelectionStep onNext={() => onNext()} onBack={() => {}} />
      {onSkip && (
        <div className="text-center">
          <Button
            variant="ghost"
            onClick={() => onSkip("Will set up billing later")}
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
  return (
    <OnboardingFlow
      persona="school_admin"
      steps={allSteps}
      completionRoute="/dashboard"
    />
  );
}
