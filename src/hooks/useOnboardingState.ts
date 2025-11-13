import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";
import { Analytics } from "@/lib/analytics";
import type { OnboardingState, OnboardingPersona, SkippedStep } from "@/types/onboarding";

interface UseOnboardingStateOptions {
  persona: OnboardingPersona;
  totalSteps: number;
}

export function useOnboardingState({ persona, totalSteps }: UseOnboardingStateOptions) {
  const [state, setState] = useState<OnboardingState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [stepStartTime, setStepStartTime] = useState<number>(Date.now());
  const { toast } = useToast();

  const loadOnboardingState = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();

      if (!profile) throw new Error("Profile not found");

      // Try to load existing state
      const { data: existingState, error: fetchError } = await supabase
        .from("onboarding_state")
        .select("id, user_id, tenant_id, persona, current_step, total_steps, completed_steps, skipped_steps, correlation_id, metadata, started_at, completed_at, last_updated_at, created_at")
        .eq("user_id", user.id)
        .eq("persona", persona)
        .maybeSingle();

      if (fetchError) throw fetchError;

      if (existingState) {
        // Resume existing onboarding
        setState({
          ...existingState,
          completed_steps: (existingState.completed_steps as number[]) || [],
          skipped_steps: (existingState.skipped_steps as SkippedStep[]) || [],
          metadata: (existingState.metadata as Record<string, unknown>) || {},
        } as OnboardingState);

        const hoursSinceStart =
          (Date.now() - new Date(existingState.started_at).getTime()) / (1000 * 60 * 60);

        await Analytics.trackOnboardingResumed(
          existingState.current_step.toString(),
          hoursSinceStart,
          existingState.correlation_id
        );
      } else {
        // Create new onboarding state
        const correlationId = crypto.randomUUID();
        const newState = {
          user_id: user.id,
          tenant_id: profile.tenant_id,
          persona,
          current_step: 0,
          total_steps: totalSteps,
          completed_steps: [],
          skipped_steps: [],
          correlation_id: correlationId,
          metadata: {},
        };

        // Try insert, handle race creating duplicate gracefully
        let createdState: OnboardingState | null = null;
        try {
          const insertResult = await supabase
            .from("onboarding_state")
            .insert(newState)
            .select()
            .single();
          if (insertResult.error) throw insertResult.error;
          createdState = insertResult.data as OnboardingState;
        } catch (err: unknown) {
          // If another process created it concurrently, load it instead of erroring
          const isDuplicate = (err as { code?: string; message?: string })?.code === "23505" || String((err as { message?: string })?.message || "").includes("duplicate key value");
          if (isDuplicate) {
            const { data: concurrentState, error: refetchErr } = await supabase
              .from("onboarding_state")
              .select("*")
              .eq("user_id", newState.user_id)
              .eq("persona", newState.persona)
              .single();
            if (refetchErr) throw refetchErr;
            createdState = concurrentState;
          } else {
            throw err;
          }
        }

        setState({
          ...createdState,
          completed_steps: (createdState.completed_steps as number[]) || [],
          skipped_steps: (createdState.skipped_steps as SkippedStep[]) || [],
          metadata: (createdState.metadata as Record<string, unknown>) || {},
        } as OnboardingState);

        await Analytics.trackOnboardingStarted(persona, correlationId, "direct");
      }
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to load onboarding state:", error);
      toast({
        title: "Error",
        description: "Failed to load onboarding progress",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [persona, toast, totalSteps]);

  // Load or create onboarding state
  useEffect(() => {
    loadOnboardingState();
  }, [loadOnboardingState]);

  const updateState = async (updates: Partial<OnboardingState>) => {
    if (!state) return;

    try {
      const { error } = await supabase
        .from("onboarding_state")
        .update(updates as Partial<OnboardingState>)
        .eq("id", state.id);

      if (error) throw error;

      setState((prev) => (prev ? { ...prev, ...updates } : null));
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to update onboarding state:", error);
      throw error;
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
    const completedSteps = [...state.completed_steps, currentStepId];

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

    const skippedSteps: SkippedStep[] = [
      ...state.skipped_steps,
      {
        step: currentStepId,
        reason,
        skipped_at: new Date().toISOString(),
      },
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
