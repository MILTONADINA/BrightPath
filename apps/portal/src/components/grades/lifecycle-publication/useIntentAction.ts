/**
 * One user intent = one stable `intent_id` (also sent as Idempotency-Key).
 *
 * - The intent id is created once per opened action and reused for every
 *   retry of an indeterminate attempt (no response, timeout, 5xx). While such
 *   a retry is pending the payload is LOCKED to the first attempt's payload,
 *   so the server can replay the first outcome instead of appending a second
 *   version.
 * - After a determinate refusal (4xx) the next submit uses a fresh intent.
 * - After success the intent is spent; `reset()` starts a new one.
 */
import { useCallback, useRef, useState } from 'react';
import { newAcademicIntentId } from '@/lib/api/academic-publication/grade-publication';
import { describeLifecycleError, type LifecycleErrorView } from './lifecycle-errors';

export interface IntentActionState<TPayload, TResult> {
  submit: (payload: TPayload) => Promise<TResult | null>;
  reset: () => void;
  pending: boolean;
  error: LifecycleErrorView | null;
  result: TResult | null;
  /** True while a retry must resend the exact first payload. */
  locked: boolean;
  intentId: string;
}

export function useIntentAction<TPayload, TResult>(
  run: (intentId: string, payload: TPayload) => Promise<TResult>,
): IntentActionState<TPayload, TResult> {
  const intentRef = useRef<string>(newAcademicIntentId());
  const lockedPayload = useRef<TPayload | null>(null);
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<LifecycleErrorView | null>(null);
  const [result, setResult] = useState<TResult | null>(null);
  const [locked, setLocked] = useState(false);

  const submit = useCallback(
    async (payload: TPayload): Promise<TResult | null> => {
      if (inFlight.current) return null;
      inFlight.current = true;
      const effective = lockedPayload.current ?? payload;
      setPending(true);
      setError(null);
      try {
        const out = await run(intentRef.current, effective);
        lockedPayload.current = null;
        setLocked(false);
        setResult(out);
        return out;
      } catch (thrown) {
        const view = describeLifecycleError(thrown);
        if (view.retrySameIntent) {
          lockedPayload.current = effective;
          setLocked(true);
        } else {
          lockedPayload.current = null;
          setLocked(false);
          intentRef.current = newAcademicIntentId();
        }
        setError(view);
        return null;
      } finally {
        inFlight.current = false;
        setPending(false);
      }
    },
    [run],
  );

  const reset = useCallback(() => {
    intentRef.current = newAcademicIntentId();
    lockedPayload.current = null;
    setLocked(false);
    setError(null);
    setResult(null);
    setPending(false);
  }, []);

  return { submit, reset, pending, error, result, locked, intentId: intentRef.current };
}
