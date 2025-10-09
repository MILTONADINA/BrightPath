import { OnboardingFlow } from "@/components/onboarding/OnboardingFlow";
import { END_USER_ONBOARDING_STEPS } from "@/types/onboarding";
import { ActivationStep } from "@/components/onboarding/steps/user/ActivationStep";
import { IdentityStep } from "@/components/onboarding/steps/user/IdentityStep";
import { ProfileStep } from "@/components/onboarding/steps/user/ProfileStep";
import { PreferencesStep } from "@/components/onboarding/steps/user/PreferencesStep";
import { TourStep } from "@/components/onboarding/steps/user/TourStep";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { OnboardingStepProps } from "@/types/onboarding";

function ConsentStep({ onNext }: OnboardingStepProps) {
  return (
    <Card className="max-w-md mx-auto">
      <CardHeader>
        <CardTitle>Accept Policies</CardTitle>
        <CardDescription>Review and accept terms to continue</CardDescription>
      </CardHeader>
      <CardContent>
        <Button onClick={onNext} className="w-full">Accept & Continue</Button>
      </CardContent>
    </Card>
  );
}

const configuredSteps = END_USER_ONBOARDING_STEPS.map((step) => {
  switch (step.id) {
    case "activation": return { ...step, component: ActivationStep };
    case "identity": return { ...step, component: IdentityStep };
    case "profile": return { ...step, component: ProfileStep };
    case "consent": return { ...step, component: ConsentStep };
    case "preferences": return { ...step, component: PreferencesStep };
    case "tour": return { ...step, component: TourStep };
    default: return { ...step, component: ConsentStep };
  }
});

export default function EndUserOnboarding() {
  return (
    <OnboardingFlow
      persona="end_user"
      steps={configuredSteps}
      completionRoute="/dashboard"
    />
  );
}
