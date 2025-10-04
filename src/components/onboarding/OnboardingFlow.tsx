import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useOnboardingState } from "@/hooks/useOnboardingState";
import { OnboardingLayout } from "./OnboardingLayout";
import { Analytics } from "@/lib/analytics";
import type { OnboardingPersona, OnboardingStepConfig } from "@/types/onboarding";

interface OnboardingFlowProps {
  persona: OnboardingPersona;
  steps: OnboardingStepConfig[];
  completionRoute: string;
}

export function OnboardingFlow({
  persona,
  steps,
  completionRoute,
}: OnboardingFlowProps) {
  const navigate = useNavigate();
  const { state, isLoading, goToNextStep, skipStep, goToPreviousStep } =
    useOnboardingState({
      persona,
      totalSteps: steps.length,
    });

  useEffect(() => {
    if (state && state.current_step < steps.length) {
      Analytics.trackOnboardingStepViewed(
        steps[state.current_step].id,
        state.current_step,
        state.correlation_id
      );
    }
  }, [state?.current_step]);

  useEffect(() => {
    if (state && state.completed_at) {
      navigate(completionRoute);
    }
  }, [state?.completed_at, navigate, completionRoute]);

  if (isLoading || !state) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const currentStepConfig = steps[state.current_step];
  if (!currentStepConfig) {
    navigate(completionRoute);
    return null;
  }

  const StepComponent = currentStepConfig.component;

  const handleSkip = (reason: string) => {
    skipStep(reason);
  };

  return (
    <OnboardingLayout
      currentStep={state.current_step}
      totalSteps={steps.length}
      title={currentStepConfig.name}
      description={currentStepConfig.description}
      showBack={state.current_step > 0}
      onBack={goToPreviousStep}
    >
      <StepComponent
        onNext={goToNextStep}
        onSkip={currentStepConfig.skippable ? handleSkip : undefined}
        onBack={state.current_step > 0 ? goToPreviousStep : undefined}
        correlationId={state.correlation_id}
        stepNumber={state.current_step}
        totalSteps={steps.length}
      />
    </OnboardingLayout>
  );
}
