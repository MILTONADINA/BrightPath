/**
 * One user intent = one stable `intent_id` (also sent as `Idempotency-Key`).
 *
 * - The id is generated once, the first time the user submits a given body.
 * - A retry after a lost response, a 408 or a 5xx with no known refusal code
 *   (INV-VERIFY-191) reuses the SAME id and the SAME body, so the backend
 *   replays the original outcome instead of creating a second effect.
 * - While an attempt is unconfirmed, a different body is refused until the user
 *   retries or discards it, so an edit can never silently become a duplicate.
 * - After a confirmed success or a definitive refusal the next submit is a new intent.
 * - Submits are single-flight: a second click while one is in flight is ignored.
 */
import { useCallback, useRef, useState } from 'react';
import { classifyAdmissionsError, type AdmissionsErrorInfo } from './admissions-errors';
import { ADMISSIONS_MESSAGES } from './admissions-messages';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

export type AdmissionsIntentStatus = 'idle' | 'submitting' | 'succeeded' | 'unconfirmed' | 'failed';

export interface AdmissionsIntentState<R> {
  status: AdmissionsIntentStatus;
  result: R | null;
  error: AdmissionsErrorInfo | null;
  intentId: string | null;
}

function newIntentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback keeps the id unique per device session; the server still binds it to actor and scope.
  return `intent-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** A save failure: a known refusal stays a refusal; an unknown 408/5xx is ambiguous. */
function classifySaveFailure(error: unknown): AdmissionsErrorInfo {
  const info = classifyAdmissionsError(error);
  if (info.kind !== 'failed' || !isSaveOutcomeUnknown(error)) return info;
  return { kind: 'ambiguous', code: info.code, message: ADMISSIONS_MESSAGES.notConfirmed };
}

const sameBody = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function useAdmissionsIntent<B, R>(send: (intentId: string, body: B) => Promise<R>) {
  const [state, setState] = useState<AdmissionsIntentState<R>>({
    status: 'idle', result: null, error: null, intentId: null,
  });
  const intent = useRef<{ id: string; body: B } | null>(null);
  const inFlight = useRef(false);

  const run = useCallback(
    async (id: string, body: B): Promise<R | null> => {
      inFlight.current = true;
      setState({ status: 'submitting', result: null, error: null, intentId: id });
      try {
        const result = await send(id, body);
        intent.current = null; // confirmed: the next submit is a new intent
        setState({ status: 'succeeded', result, error: null, intentId: id });
        return result;
      } catch (error) {
        const info = classifySaveFailure(error);
        // Only an ambiguous failure keeps the intent for a same-id retry.
        if (info.kind !== 'ambiguous') intent.current = null;
        setState({
          status: info.kind === 'ambiguous' ? 'unconfirmed' : 'failed',
          result: null, error: info, intentId: id,
        });
        return null;
      } finally {
        inFlight.current = false;
      }
    },
    [send],
  );

  const submit = useCallback(
    async (body: B): Promise<R | null> => {
      if (inFlight.current) return null;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setState((s) => ({
          ...s, status: 'failed',
          error: { kind: 'failed', code: null, message: ADMISSIONS_MESSAGES.onlineOnly },
        }));
        return null;
      }
      const pending = intent.current;
      if (pending && !sameBody(pending.body, body)) {
        setState((s) => ({
          ...s, status: 'unconfirmed',
          error: { kind: 'ambiguous', code: null, message: ADMISSIONS_MESSAGES.unconfirmedPending },
        }));
        return null;
      }
      const current = pending ?? { id: newIntentId(), body };
      intent.current = current;
      return run(current.id, current.body);
    },
    [run],
  );

  /** Retry the unconfirmed attempt with its original id and body. */
  const retry = useCallback(async (): Promise<R | null> => {
    const pending = intent.current;
    if (!pending || inFlight.current) return null;
    return run(pending.id, pending.body);
  }, [run]);

  /** Drop the unconfirmed attempt; the user accepts that it may have been saved. */
  const discard = useCallback(() => {
    intent.current = null;
    setState({ status: 'idle', result: null, error: null, intentId: null });
  }, []);

  return { ...state, submit, retry, discard, busy: state.status === 'submitting' };
}
