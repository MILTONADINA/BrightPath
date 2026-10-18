import { useCallback, useEffect, useRef, Suspense } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { useNavigate } from "react-router-dom";
import { refreshSession } from "@/lib/services/authService";
import { prodConsole } from "@/lib/production-logger";
import { useOnboardingState } from "@/hooks/useOnboardingState";
import { OnboardingLayout } from "./OnboardingLayout";
import { useTrackOnboardingEvent } from "@/hooks/useOnboardingAnalytics";

import type {
  OnboardingPersona,
  OnboardingStepConfig,
} from "@/types/onboarding";

interface OnboardingFlowProps {
  persona: OnboardingPersona;
  steps: OnboardingStepConfig[];
  completionRoute: string;
  resumeCompleted?: boolean;
}

export function OnboardingFlow({
  persona,
  steps,
  completionRoute,
  resumeCompleted = false,
}: OnboardingFlowProps) {
  const navigate = useNavigate();
  const {
    state,
    isLoading,
    goToNextStep,
    skipStep,
    goToPreviousStep,
    refresh,
    syncStatus,
    syncError,
    retrySync,
  } = useOnboardingState({
    persona,
    totalSteps: steps.length,
    resumeCompleted,
  });

  // Phase 6 Analytics
  const trackEventRaw = useTrackOnboardingEvent();
  const trackEvent = useCallback(
    (...args: Parameters<typeof trackEventRaw>) => {
      Promise.resolve(trackEventRaw(...args)).catch((error: unknown) => {
        prodConsole.warn('[OnboardingFlow] Failed to track onboarding event:', error);
      });
    },
    [trackEventRaw]
  );


  // Derived state must be unconditional
  const currentStepConfig =
    state && state.current_step < steps.length
      ? steps[state.current_step]
      : null;

  useEffect(() => {
    if (state && state.current_step < steps.length && currentStepConfig) {
      // Use new Phase 6 tracking
      trackEvent('step_started', currentStepConfig.id, new Date(), undefined, {
        step_index: state.current_step,
        correlation_id: state.correlation_id
      });
    }
  }, [state, steps, currentStepConfig, trackEvent]);

  useEffect(() => {
    if (state && state.completed_at) {
      trackEvent('onboarding_completed', 'success', undefined, new Date(state.completed_at), {
        correlation_id: state.correlation_id
      });
      void navigate(completionRoute, { replace: true }); // void: router navigation does not reject unhandled
    }
  }, [state, navigate, completionRoute, trackEvent]);

  // Handle invalid step state by refreshing session and redirecting
  // FIX: Use ref to prevent running multiple times (was causing infinite loop via session refresh)
  const hasRedirectedForInvalidStep = useRef(false);
  useEffect(() => {
    // Only redirect if state exists (not loading initial) but no config found (out of bounds)
    // AND not completed (handled by other effect)
    // FIX: Only run once to prevent loop
    if (state && !currentStepConfig && !state.completed_at && !hasRedirectedForInvalidStep.current) {
      hasRedirectedForInvalidStep.current = true;
      // Force session refresh to ensure roles/profile are updated in AuthContext
      refreshSession()
        .catch((error: unknown) => {
          prodConsole.error('[OnboardingFlow] Session refresh failed:', error);
        })
        .finally(() => {
          void navigate(completionRoute); // void: router navigation does not reject unhandled
        });
    }
  }, [state, currentStepConfig, navigate, completionRoute]);

  // Step actions persist through updateState, which already toasts and logs on
  // failure before rethrowing; swallow the rethrow here so it is not unhandled.
  const runAction = (action: Promise<unknown> | void) => {
    Promise.resolve(action).catch((error: unknown) => {
      prodConsole.error('[OnboardingFlow] Step action failed:', error);
    });
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }

  // If no state after loading, create a temporary state for users without profiles
  // The first step will create the actual tenant/profile and update the state
  if (!state) {
    // Show first step directly - it will create tenant/profile and onboarding state
    const firstStep = steps[0];
    if (!firstStep) {
      return (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
          <CircularProgress size={32} sx={{ color: 'primary.main' }} />
        </Box>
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
          onNext={() => { runAction(handleFirstStepNext()); }}
          onSkip={firstStep.skippable ? () => { runAction(handleFirstStepNext()); } : undefined}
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
    runAction(skipStep(reason));
  };

  const handleSaveAndContinueLater = async () => {
    if (state) {
      // Save current progress
      await refresh();
      // State is already saved via updateState in the hook

      // Navigate to dashboard (toast will be shown from OnboardingLayout)
      void navigate("/dashboard", { replace: true }); // void: router navigation does not reject unhandled
    }
  };

  return (
    <OnboardingLayout
      currentStep={state.current_step}
      totalSteps={steps.length}
      title={currentStepConfig.name}
      description={currentStepConfig.description}
      showBack={state.current_step > 0}
      onBack={() => { runAction(goToPreviousStep()); }}
      onSaveAndContinueLater={handleSaveAndContinueLater}
    >
      {syncStatus === 'failed' && (
        <Alert severity="warning" action={<Button color="inherit" size="small" onClick={() => void retrySync()}>Retry save</Button>} sx={{ mb: 2 }}>
          Progress is saved on this device but not on the server. {syncError?.message ?? ''}
        </Alert>
      )}
      <Box sx={{ minHeight: 400 }}>
        <Suspense fallback={
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: 6 }}>
            <CircularProgress size={32} sx={{ color: 'primary.main' }} />
          </Box>
        }>
          <StepComponent
            onNext={() => { runAction(goToNextStep()); }}
            onSkip={currentStepConfig.skippable ? handleSkip : undefined}
            onBack={state.current_step > 0 ? () => { runAction(goToPreviousStep()); } : undefined}
            correlationId={state.correlation_id}
            stepNumber={state.current_step}
            totalSteps={steps.length}
          />
        </Suspense>
      </Box>
    </OnboardingLayout>
  );
}
