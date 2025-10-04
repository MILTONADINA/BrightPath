import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { END_USER_ONBOARDING_STEPS } from "@/types/onboarding";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { OnboardingStepProps } from "@/types/onboarding";

// Placeholder component for steps not yet implemented
function PlaceholderStep({ onNext, onSkip }: OnboardingStepProps) {
  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Coming Soon</CardTitle>
        <CardDescription>
          This step is under construction. {onSkip ? "Skip for now to continue." : "Click continue when ready."}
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

// Configure steps with placeholder components
const configuredSteps = END_USER_ONBOARDING_STEPS.map((step) => ({
  ...step,
  component: PlaceholderStep,
}));

export default function EndUserOnboarding() {
  return (
    <OnboardingFlow
      persona="end_user"
      steps={configuredSteps}
      completionRoute="/dashboard"
    />
  );
}
