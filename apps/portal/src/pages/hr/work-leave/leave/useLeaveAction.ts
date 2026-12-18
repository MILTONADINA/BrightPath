/**
 * One leave mutation with a client intent that survives a lost response.
 *
 * - A fresh intent is minted for each new action (or when the payload changes,
 *   because the server binds the intent to the request digest).
 * - After a definitive answer (success or a coded refusal) the intent is
 *   dropped, so the next attempt is a new action.
 * - After an indeterminate failure (no response, a 408 or a 5xx without a
 *   known code, INV-VERIFY-191) the intent is kept, so "Try again" replays
 *   the same intent and can never create a second record.
 */
import { useCallback, useRef, useState } from 'react';
import { classifyLeaveError, newIntentId, type LeaveErrorKind } from '@/lib/api/work-leave/leave';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

/** A known coded refusal stays a refusal; an uncoded 408/5xx after a save is unknown. */
function classifySaveFailure(error: unknown): LeaveErrorKind {
  const kind = classifyLeaveError(error);
  return kind === 'error' && isSaveOutcomeUnknown(error) ? 'indeterminate' : kind;
}

export interface LeaveActionState {
  busy: boolean;
  errorKind: LeaveErrorKind | null;
}

export function useLeaveAction() {
  const pending = useRef<{ key: string; intentId: string } | null>(null);
  const [state, setState] = useState<LeaveActionState>({ busy: false, errorKind: null });

  const run = useCallback(
    async <T>(key: string, call: (intentId: string) => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; kind: LeaveErrorKind }> => {
      if (!pending.current || pending.current.key !== key) {
        pending.current = { key, intentId: newIntentId() };
      }
      const { intentId } = pending.current;
      setState({ busy: true, errorKind: null });
      try {
        const value = await call(intentId);
        pending.current = null;
        setState({ busy: false, errorKind: null });
        return { ok: true, value };
      } catch (error) {
        const kind = classifySaveFailure(error);
        if (kind !== 'indeterminate') pending.current = null;
        setState({ busy: false, errorKind: kind });
        return { ok: false, kind };
      }
    },
    [],
  );

  const clear = useCallback(() => setState((s) => ({ ...s, errorKind: null })), []);

  return { ...state, run, clear };
}
