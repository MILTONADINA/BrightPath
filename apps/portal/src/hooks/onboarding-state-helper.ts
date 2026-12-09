import type { OnboardingState } from '@/lib/api/analytics';
import { prodConsole } from '@/lib/production-logger';
import { browserStore } from '@/lib/auth/durable-auth-storage';

export function getOnboardingDraft(userId: string, persona: string): OnboardingState | null {
  try {
    const raw = browserStore.onboardingDraft(userId, persona).getItem();
    return raw ? (JSON.parse(raw) as OnboardingState) : null;
  } catch (error) {
    prodConsole.error('Failed to load local draft', error);
    return null;
  }
}

export function saveOnboardingDraft(userId: string, persona: string, state: OnboardingState) {
  try {
    browserStore.onboardingDraft(userId, persona).setItem(JSON.stringify(state));
  } catch (error) {
    prodConsole.error('Failed to save local draft', error);
  }
}

function numericSteps(steps: unknown): number[] {
  if (!Array.isArray(steps)) return [];
  return steps.map((step) => Number(step)).filter((step) => Number.isInteger(step) && step >= 0);
}

/**
 * Reconciles the persisted row with the browser draft left by the former
 * no-op update client. Server identity fields always win; later incomplete
 * local progress wins only until it has been synced by the next PATCH.
 */
export function prepareOnboardingState(
  serverState: OnboardingState,
  localDraft: OnboardingState | null,
  resumeCompleted: boolean
): OnboardingState {
  const localIsAhead = isLocalDraftAhead(serverState, localDraft);
  const preferred =
    localIsAhead && localDraft
      ? {
          ...serverState,
          ...localDraft,
          id: serverState.id,
          user_id: serverState.user_id,
          tenant_id: serverState.tenant_id,
        }
      : serverState;
  const normalized = {
    ...preferred,
    completed_steps: numericSteps(preferred.completed_steps),
    skipped_steps: numericSteps(preferred.skipped_steps),
  };

  return resumeCompleted && normalized.completed_at
    ? { ...normalized, current_step: 1, completed_at: null }
    : normalized;
}

export function isLocalDraftAhead(
  serverState: OnboardingState,
  localDraft: OnboardingState | null
): boolean {
  return Boolean(
    localDraft &&
    !serverState.completed_at &&
    !localDraft.completed_at &&
    localDraft.current_step > serverState.current_step
  );
}
