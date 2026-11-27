/**
 * Hook for showing contextual prompts when accessing features requiring skipped onboarding steps
 * Matches specification: "Contextual prompts when accessing features requiring skipped setup"
 */

import { useCallback, useMemo } from "react";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import ErrorIcon from "@mui/icons-material/Error";
import SettingsIcon from "@mui/icons-material/Settings";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useState } from "react";

interface SkippedStep {
  step: string;
  reason: string;
  skipped_at: string;
}

interface OnboardingPromptConfig {
  stepId: string;
  featureName: string;
  description: string;
  setupRoute: string;
  setupButtonLabel: string;
}

const STEP_TO_FEATURE_MAP: Record<string, OnboardingPromptConfig> = {
  integrations: {
    stepId: "integrations",
    featureName: "Payment Integrations",
    description: "You haven't configured M-Pesa yet. Would you like to do this now?",
    setupRoute: "/settings/integrations",
    setupButtonLabel: "Configure M-Pesa",
  },
  billing: {
    stepId: "billing",
    featureName: "Billing & Plans",
    description: "You haven't selected a subscription plan yet. Choose a plan to unlock all features.",
    setupRoute: "/settings/billing",
    setupButtonLabel: "Select Plan",
  },
  templates: {
    stepId: "templates",
    featureName: "Communication Templates",
    description: "You haven't set up communication templates yet. Customize your message templates for better communication.",
    setupRoute: "/settings/communication/templates",
    setupButtonLabel: "Set Up Templates",
  },
  policies: {
    stepId: "policies",
    featureName: "Policies & Defaults",
    description: "You're using system defaults. Customize grading scales, fee structures, and attendance policies.",
    setupRoute: "/settings/policies",
    setupButtonLabel: "Configure Policies",
  },
};

interface OnboardingState {
  skipped_steps: SkippedStep[] | null;
  completed_steps: string[] | null;
  current_step: string | null;
}

export function useOnboardingPrompts() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [promptOpen, setPromptOpen] = useState(false);
  const [currentPrompt, setCurrentPrompt] = useState<OnboardingPromptConfig | null>(null);

  // Get skipped steps from onboarding state via backend API
  const { data: onboardingState } = useQuery({
    queryKey: ["onboarding-state", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const response = await backendApi.get<OnboardingState>('/organization/onboarding-state');
      return response.data;
    },
    enabled: !!user?.id,
  });

  const skippedSteps = useMemo(
    () => (onboardingState?.skipped_steps as SkippedStep[]) || [],
    [onboardingState?.skipped_steps]
  );

  const checkAndPrompt = useCallback(
    (stepId: string, onComplete?: () => void) => {
      const wasSkipped = skippedSteps.some((step) => step.step === `step_${stepId}` || step.step === stepId);

      if (wasSkipped) {
        const config = STEP_TO_FEATURE_MAP[stepId];
        if (config) {
          setCurrentPrompt(config);
          setPromptOpen(true);
          return false; // Feature not configured
        }
      }

      if (onComplete) {
        onComplete();
      }
      return true; // Feature is configured
    },
    [skippedSteps]
  );

  const handleSetup = () => {
    if (currentPrompt) {
      void navigate(currentPrompt.setupRoute); // void: navigate does not reject
      setPromptOpen(false);
      setCurrentPrompt(null);
    }
  };

  const handleSkip = () => {
    setPromptOpen(false);
    setCurrentPrompt(null);
  };

  const PromptDialog = (): JSX.Element | null => {
    if (!currentPrompt) return null;

    return (
      <Dialog open={promptOpen} onOpenChange={setPromptOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <SettingsIcon sx={{ width: 20, height: 20 }} />
              {currentPrompt.featureName} Not Configured
            </DialogTitle>
            <DialogDescription>{currentPrompt.description}</DialogDescription>
          </DialogHeader>

          <Alert>
            <ErrorIcon sx={{ width: 16, height: 16 }} />
            <AlertDescription>
              This feature requires setup that was skipped during onboarding. You can configure it now or continue using the system with default settings.
            </AlertDescription>
          </Alert>

          <DialogFooter>
            <Button variant="outline" onClick={handleSkip}>
              Not Now
            </Button>
            <Button onClick={handleSetup} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {currentPrompt.setupButtonLabel}
              <ArrowForwardIcon sx={{ width: 16, height: 16 }} />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  };

  return {
    checkAndPrompt,
    PromptDialog,
    skippedSteps,
  };
}

