import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import { useOnboardingState } from "@/hooks/useOnboardingState";
import { OnboardingLayout } from "./OnboardingLayout";
import { Analytics } from "@/lib/analytics";
import type {
  OnboardingPersona,
  OnboardingStepConfig,
} from "@/types/onboarding";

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
  const {
    state,
    isLoading,
    goToNextStep,
    skipStep,
    goToPreviousStep,
    refresh,
  } = useOnboardingState({
    persona,
    totalSteps: steps.length,
  });

  // Derived state must be unconditional
  const currentStepConfig =
    state && state.current_step < steps.length
      ? steps[state.current_step]
      : null;

  useEffect(() => {
    if (state && state.current_step < steps.length && currentStepConfig) {
      Analytics.trackOnboardingStepViewed(
        currentStepConfig.id,
        state.current_step,
        state.correlation_id
      );
    }
  }, [state, steps, currentStepConfig]);

  useEffect(() => {
    if (state && state.completed_at) {
      navigate(completionRoute, { replace: true });
    }
  }, [state, navigate, completionRoute]);

  // Handle invalid step state by refreshing session and redirecting
  useEffect(() => {
    // Only redirect if state exists (not loading initial) but no config found (out of bounds)
    // AND not completed (handled by other effect)
    if (state && !currentStepConfig && !state.completed_at) {
      // Force session refresh to ensure roles/profile are updated in AuthContext
      supabase.auth.refreshSession().finally(() => {
        navigate(completionRoute);
      });
    }
  }, [state, currentStepConfig, navigate, completionRoute]);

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

  if (!currentStepConfig) {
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
