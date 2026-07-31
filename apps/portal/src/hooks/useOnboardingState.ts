import { useState, useEffect, useCallback } from "react";
import * as analyticsApi from "@/lib/api/analytics";
import * as authApi from "@/lib/api/auth";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import { prodConsole } from "@/lib/production-logger";
import type { OnboardingPersona } from "@/types/onboarding";
import { isLocalDraftAhead, prepareOnboardingState } from "./onboarding-state-helper";

// Re-export types from API
export type { OnboardingState } from "@/lib/api/analytics";
type OnboardingState = analyticsApi.OnboardingState;

interface UseOnboardingStateOptions {
  persona: OnboardingPersona;
  totalSteps: number;
  resumeCompleted?: boolean;
}

// Helper to handle local storage drafts
const getDraftKey = (userId: string, persona: string) => `onboarding_draft_${userId}_${persona}`;

const getDraftState = (userId: string, persona: string): OnboardingState | null => {
  try {
    const raw = localStorage.getItem(getDraftKey(userId, persona));
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    prodConsole.error("Failed to load local draft", e);
    return null;
  }
};

const saveDraftState = (userId: string, persona: string, state: OnboardingState) => {
  try {
    localStorage.setItem(getDraftKey(userId, persona), JSON.stringify(state));
  } catch (e) {
    prodConsole.error("Failed to save local draft", e);
  }
};

export function useOnboardingState({ persona, totalSteps, resumeCompleted = false }: UseOnboardingStateOptions) {
  const [state, setState] = useState<OnboardingState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [stepStartTime, setStepStartTime] = useState<number>(Date.now());
  const { toast } = useToast();

  const loadOnboardingState = useCallback(async (isMountedRef?: { current: boolean }) => {
    try {
      const user = await authApi.getCurrentUser();
      if (!user) throw new Error("Not authenticated");

      // Try loading local draft first for immediate UI (stale-while-revalidate pattern)
      const isHeadless = typeof navigator !== 'undefined' && /HeadlessChrome/.test(navigator.userAgent);
      const localDraft = getDraftState(user.id, persona);
      
      if (!isHeadless && localDraft && (!isMountedRef || isMountedRef.current)) {
         setState(prepareOnboardingState(localDraft, null, resumeCompleted));
      }

      const profile = await authApi.fetchUserProfile(user.id);

      // Check for existing onboarding state
      let existingState: OnboardingState | null = null;
      try {
        existingState = await analyticsApi.fetchOnboardingState(user.id, persona);
      } catch (fetchError) {
        // If network error and we have local draft, we are good
        if (!isHeadless && localDraft) {
          prodConsole.warn("Network error fetching state, using local draft:", fetchError);
          if (!isMountedRef || isMountedRef.current) setIsLoading(false);
          return;
        }
        throw fetchError;
      }

      if (existingState) {
        const preparedState = prepareOnboardingState(
          existingState,
          isHeadless ? null : localDraft,
          resumeCompleted,
        );
        if (!isMountedRef || isMountedRef.current) {
          setState(preparedState);
          
          // Update local draft to match server
          saveDraftState(user.id, persona, preparedState);
        }
        if (!isHeadless && isLocalDraftAhead(existingState, localDraft)) {
          await analyticsApi.updateOnboardingState(existingState.id, preparedState);
        }
        
        const hoursSinceStart = (Date.now() - new Date(existingState.started_at).getTime()) / (1000 * 60 * 60);
        Analytics.trackOnboardingResumed(preparedState.current_step.toString(), hoursSinceStart, preparedState.correlation_id);

        if (!isMountedRef || isMountedRef.current) setIsLoading(false);
        return;
      }

      // No onboarding state exists
      if (!profile) {
         if (!isMountedRef || isMountedRef.current) setIsLoading(false);
         return;
      }

      // Create new state
      const correlationId = crypto.randomUUID();
      const newState = {
        user_id: user.id,
        tenant_id: profile.tenant_id,
        persona,
        current_step: resumeCompleted && profile.tenant_id ? 1 : 0,
        total_steps: totalSteps,
        completed_steps: resumeCompleted && profile.tenant_id ? [0] : [],
        skipped_steps: [],
        correlation_id: correlationId,
        metadata: {},
      };

      // Try insert
      let createdState: OnboardingState | null = null;
      try {
        createdState = await analyticsApi.createOnboardingState(newState);
      } catch (err) {
        const isDuplicate = (err as { code?: string; message?: string })?.code === "23505" || 
          String((err as { message?: string })?.message || "").includes("duplicate key value");
        if (isDuplicate) {
          createdState = await analyticsApi.getOnboardingStateViaEdgeFunction(newState.user_id, newState.persona);
        } else {
          prodConsole.warn("Failed to create server state, using local temporary state", err);
          createdState = { ...newState, id: "temp-local-id" } as OnboardingState;
        }
      }

      if (createdState) {
        if (!isMountedRef || isMountedRef.current) {
          setState(createdState);
          saveDraftState(user.id, persona, createdState);
        }
        await Analytics.trackOnboardingStarted(persona, correlationId, "direct");
      }

    } catch (error) {
      if (!isMountedRef || isMountedRef.current) {
        const user = await authApi.getCurrentUser();
        if (user && getDraftState(user.id, persona)) {
          prodConsole.warn("Suppressed load error due to local draft presence");
        } else {
          prodConsole.error("Failed to load onboarding state:", error);
          toast({ title: "Error", description: "Failed to load onboarding progress", variant: "destructive" });
        }
      }
    } finally {
      if (!isMountedRef || isMountedRef.current) setIsLoading(false);
    }
  }, [persona, totalSteps, resumeCompleted, toast]);

  // Load effect
  useEffect(() => {
    const isMountedRef = { current: true };
    loadOnboardingState(isMountedRef);
    return () => { isMountedRef.current = false; };
  }, [loadOnboardingState, persona, totalSteps]);

  const updateState = async (updates: Partial<OnboardingState>) => {
    if (!state) return;

    // Optimistic Update
    const updatedState = { ...state, ...updates };
    setState(updatedState);
    saveDraftState(state.user_id, state.persona, updatedState);

    try {
      // The backend scopes this write by the authenticated user, not the local
      // placeholder id, so a temporary first-step state can still be synced.
      await analyticsApi.updateOnboardingState(state.id, updates);
    } catch (err: unknown) {
      prodConsole.error("DEBUG: Onboarding State Sync Exception:", err);
    }
  };

  const goToNextStep = async () => {
    if (!state) return;

    const currentStepId = `step_${state.current_step}`;
    const durationMs = Date.now() - stepStartTime;

    await Analytics.trackOnboardingStepCompleted(
      currentStepId,
      durationMs,
      0,
      state.correlation_id
    );

    const nextStep = state.current_step + 1;
    const completedSteps = [...state.completed_steps, state.current_step];

    await updateState({
      current_step: nextStep,
      completed_steps: completedSteps,
      completed_at: nextStep >= totalSteps ? new Date().toISOString() : null,
    });

    if (nextStep >= totalSteps) {
      const totalDuration = Date.now() - new Date(state.started_at).getTime();
      await Analytics.trackOnboardingCompleted(
        totalDuration,
        state.skipped_steps.length,
        state.correlation_id
      );
    } else {
      await Analytics.trackOnboardingStepViewed(
        `step_${nextStep}`,
        nextStep,
        state.correlation_id
      );
    }

    setStepStartTime(Date.now());
  };

  const skipStep = async (reason: string) => {
    if (!state) return;

    const currentStepId = `step_${state.current_step}`;

    await Analytics.trackOnboardingStepSkipped(
      currentStepId,
      reason,
      state.correlation_id
    );

    const skippedSteps: number[] = [
      ...state.skipped_steps,
      state.current_step,
    ];

    const nextStep = state.current_step + 1;

    await updateState({
      current_step: nextStep,
      skipped_steps: skippedSteps,
      completed_at: nextStep >= totalSteps ? new Date().toISOString() : null,
    });

    if (nextStep < totalSteps) {
      await Analytics.trackOnboardingStepViewed(
        `step_${nextStep}`,
        nextStep,
        state.correlation_id
      );
    }

    setStepStartTime(Date.now());
  };

  const goToPreviousStep = async () => {
    if (!state || state.current_step === 0) return;

    const previousStep = state.current_step - 1;

    await updateState({
      current_step: previousStep,
    });

    await Analytics.trackOnboardingStepViewed(
      `step_${previousStep}`,
      previousStep,
      state.correlation_id
    );

    setStepStartTime(Date.now());
  };

  const saveMetadata = async (metadata: Record<string, unknown>) => {
    if (!state) return;

    await updateState({
      metadata: { ...state.metadata, ...metadata },
    });
  };

  return {
    state,
    isLoading,
    goToNextStep,
    skipStep,
    goToPreviousStep,
    saveMetadata,
    refresh: loadOnboardingState,
  };
}
