/**
 * Step indicator derivation: Enter rows (0) -> Validate (1) -> Commit (2) ->
 * Review outcomes (3). Derived only from the server batch state plus the
 * client phase, so a reload lands on the same step.
 */
import { useMemo } from 'react';
import type { LearnerBatchState } from '@/lib/api/learner-batches';
import type { RosterBatchPhase } from './useRosterBatchFlow';

export function rosterStepOf(state: LearnerBatchState | undefined, phase: RosterBatchPhase): number {
  if (!state) return phase === 'validating' ? 1 : 0;
  if (state === 'validated') return phase === 'committing' ? 2 : 1;
  if (state === 'processing') return 2;
  return 3;
}

export function useRosterStep(state: LearnerBatchState | undefined, phase: RosterBatchPhase): number {
  return useMemo(() => rosterStepOf(state, phase), [phase, state]);
}
