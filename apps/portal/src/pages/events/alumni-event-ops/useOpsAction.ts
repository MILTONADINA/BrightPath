/**
 * One event-operation attempt with a stable intent.
 *
 * - submit() mints a fresh intent for a NEW logical change.
 * - An indeterminate answer (no envelope code: transport/gateway failure)
 *   HOLDS the intent and its exact input; submit() is then refused and only
 *   reconcile() is offered, which resends the same intent so the server
 *   replays the committed fact (no blind repeat, spec States: indeterminate).
 * - Any classified answer releases the intent, except a success the caller
 *   marks unsettled through holdOnSuccess (reconcile then resends it).
 * - A RELEASE.OPERATION.DISABLED answer is reported through onDisabled so the
 *   caller can render the action absent instead of as an error.
 */
import { useCallback, useRef, useState } from 'react';

import {
  AlumniEventOpsError,
  classifyAlumniEventOpsError,
  newAlumniEventOpsIntent,
} from '@/lib/api/alumni-event-ops';

export type OpsState<T> =
  | { phase: 'idle' }
  | { phase: 'pending' }
  | { phase: 'done'; result: T }
  | { phase: 'failed'; error: AlumniEventOpsError };

interface HeldAttempt<I> {
  input: I;
  intentId: string;
}

export interface OpsAction<I, T> {
  state: OpsState<T>;
  isPending: boolean;
  isIndeterminate: boolean;
  submit: (input: I) => Promise<void>;
  reconcile: () => Promise<void>;
  reset: () => void;
}

export function useOpsAction<I, T>(
  run: (input: I, intentId: string) => Promise<T>,
  onDisabled?: () => void,
  holdOnSuccess?: (result: T) => boolean,
): OpsAction<I, T> {
  const [state, setState] = useState<OpsState<T>>({ phase: 'idle' });
  const held = useRef<HeldAttempt<I> | null>(null);
  const inFlight = useRef(false);
  const indeterminate = useRef(false);

  const execute = useCallback(
    async (attempt: HeldAttempt<I>) => {
      if (inFlight.current) return;
      inFlight.current = true;
      held.current = attempt;
      setState({ phase: 'pending' });
      try {
        const result = await run(attempt.input, attempt.intentId);
        // A committed-but-unsettled effect (e.g. delivery PENDING) keeps its
        // intent so reconcile() resends the SAME request.
        held.current = holdOnSuccess?.(result) ? attempt : null;
        indeterminate.current = false;
        setState({ phase: 'done', result });
      } catch (thrown: unknown) {
        const error = classifyAlumniEventOpsError(thrown);
        indeterminate.current = error.kind === 'indeterminate';
        if (!indeterminate.current) held.current = null;
        if (error.kind === 'disabled') onDisabled?.();
        setState({ phase: 'failed', error });
      } finally {
        inFlight.current = false;
      }
    },
    [run, onDisabled, holdOnSuccess],
  );

  const submit = useCallback(
    async (input: I) => {
      // A held (indeterminate or unsettled) attempt must be reconciled, never replaced.
      if (held.current) return;
      await execute({ input, intentId: newAlumniEventOpsIntent() });
    },
    [execute],
  );

  const reconcile = useCallback(async () => {
    if (held.current) await execute(held.current);
  }, [execute]);

  const reset = useCallback(() => {
    if (held.current || inFlight.current) return;
    setState({ phase: 'idle' });
  }, []);

  return {
    state,
    isPending: state.phase === 'pending',
    isIndeterminate: state.phase === 'failed' && state.error.kind === 'indeterminate',
    submit,
    reconcile,
    reset,
  };
}
