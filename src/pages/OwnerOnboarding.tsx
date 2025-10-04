import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { OWNER_ONBOARDING_STEPS } from "@/types/onboarding";

// Temporarily use existing components until we build all the new ones
import { CountrySelectionStep } from "@/components/onboarding/CountrySelectionStep";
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

// Adapt existing country selection to new interface
function CountryStepAdapter({ onNext }: OnboardingStepProps) {
  return <CountrySelectionStep onNext={() => onNext()} />;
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
      return { ...step, component: CountryStepAdapter };
    case "billing":
      return { ...step, component: PlanStepAdapter };
    default:
      return { ...step, component: PlaceholderStep };
  }
});

export default function OwnerOnboarding() {
  return (
    <OnboardingFlow
      persona="owner"
      steps={configuredSteps}
      completionRoute="/owner"
    />
  );
}
