/**
 * One user attempt at a boarding mutation (FR-012).
 *
 * `take()` returns the attempt's intent, creating it on first use. While the
 * last answer is "not confirmed" the same intent is returned again, so a retry
 * cannot create a second effect, and `locked` tells the form to freeze its
 * inputs (a changed payload under the same intent would be a conflict). A
 * definitive answer (success, refusal, denial) ends the attempt: the next
 * submit gets a fresh intent.
 */

import { useCallback, useRef, useState } from 'react';
import {
  classifyBoardingError,
  newIntent,
  type BoardingErrorOutcome,
  type MutationIntent,
} from '@/lib/api/boarding/intent';

export type AttemptOutcome = { kind: 'success' } | BoardingErrorOutcome;

export interface IntentAttempt {
  take: () => MutationIntent;
  succeed: () => void;
  fail: (error: unknown) => BoardingErrorOutcome;
  reset: () => void;
  outcome: AttemptOutcome | null;
  /** True while a same-intent retry is the only safe next step. */
  locked: boolean;
}

export function useIntentAttempt(): IntentAttempt {
  const intentRef = useRef<MutationIntent | null>(null);
  const [outcome, setOutcome] = useState<AttemptOutcome | null>(null);

  const take = useCallback(() => {
    if (!intentRef.current) intentRef.current = newIntent();
    return intentRef.current;
  }, []);

  const succeed = useCallback(() => {
    intentRef.current = null;
    setOutcome({ kind: 'success' });
  }, []);

  const fail = useCallback((error: unknown) => {
    const classified = classifyBoardingError(error);
    // Only a "not confirmed" answer keeps the intent for a same-intent retry.
    if (classified.kind !== 'not_confirmed') intentRef.current = null;
    setOutcome(classified);
    return classified;
  }, []);

  const reset = useCallback(() => {
    intentRef.current = null;
    setOutcome(null);
  }, []);

  return {
    take,
    succeed,
    fail,
    reset,
    outcome,
    locked: outcome?.kind === 'not_confirmed',
  };
}
