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
  const { state, isLoading, goToNextStep, skipStep, goToPreviousStep, refresh } =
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
  }, [state, steps]);

  useEffect(() => {
    if (state && state.completed_at) {
      navigate(completionRoute);
    }
  }, [state, navigate, completionRoute]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // If no state after loading, create a temporary state for users without profiles
  // The first step will create the actual tenant/profile and update the state
  if (!state) {
    // Show first step directly - it will create tenant/profile and onboarding state
    const firstStep = steps[0];
    if (!firstStep) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      );
    }

    const StepComponent = firstStep.component;

    // Create a handler that refreshes state after tenant/profile is created
    const handleFirstStepNext = async () => {
      // OrgBasicsStep creates tenant/profile and onboarding state
      // Refresh the state to load the newly created onboarding state
      await refresh();
      // State will update and component will re-render with proper state
    };

    return (
      <OnboardingLayout
        currentStep={0}
        totalSteps={steps.length}
        title={firstStep.name}
        description={firstStep.description}
        showBack={false}
        onBack={undefined}
      >
        <StepComponent
          onNext={handleFirstStepNext}
          onSkip={firstStep.skippable ? () => handleFirstStepNext() : undefined}
          onBack={undefined}
          correlationId={crypto.randomUUID()}
          stepNumber={0}
          totalSteps={steps.length}
        />
      </OnboardingLayout>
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

  const handleSaveAndContinueLater = async () => {
    if (state) {
      // Save current progress
      await refresh();
      // State is already saved via updateState in the hook
    }
  };

  return (
    <OnboardingLayout
      currentStep={state.current_step}
      totalSteps={steps.length}
      title={currentStepConfig.name}
      description={currentStepConfig.description}
      showBack={state.current_step > 0}
      onBack={goToPreviousStep}
      onSaveAndContinueLater={handleSaveAndContinueLater}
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
