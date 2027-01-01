import { useCallback, useRef, useState } from 'react';
import { newRecruitmentIntent } from '@/lib/api/recruitment';
import { stepUpFromError } from '@/lib/bff/bff-transport';
import { isSecondFactorRequired } from '@/lib/web-session/step-up-broker';

/**
 * One stable intent id per user action. The id is reused for every retry of the
 * same action (a lost response replays the first outcome) and replaced only
 * after the backend has answered with a definite result, so an ambiguous
 * failure can never mint a second publication, decision, offer or conversion.
 */
export function useRecruitmentIntent() {
  const intents = useRef(new Map<string, string>());

  const intentFor = useCallback((action: string): string => {
    const existing = intents.current.get(action);
    if (existing) return existing;
    const created = newRecruitmentIntent();
    intents.current.set(action, created);
    return created;
  }, []);

  const settle = useCallback((action: string) => {
    intents.current.delete(action);
  }, []);

  return { intentFor, settle };
}

export type RecruitmentIntents = ReturnType<typeof useRecruitmentIntent>;

/**
 * True when the server answered with a definite refusal, so a new intent is safe.
 * No response, a timeout, a rate limit or a 5xx is ambiguous: the intent is kept.
 */
export function isDefiniteRefusal(error: unknown): boolean {
  // A step-up challenge is not a result: the same act is sent again under the same intent.
  if (isSecondFactorRequired(error) || stepUpFromError(error)) return false;
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  return status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429;
}

/**
 * Runs one recruitment mutation under its stable intent, tracks busy and the
 * last error, and refreshes recruitment reads after a definite outcome.
 */
export function useRecruitmentAction(
  onSettled?: () => Promise<unknown> | void,
  shared?: RecruitmentIntents,
) {
  const own = useRecruitmentIntent();
  const { intentFor, settle } = shared ?? own;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  const run = useCallback(
    async <T,>(action: string, operation: (intentId: string) => Promise<T>): Promise<T | undefined> => {
      setError(null);
      setBusy(action);
      try {
        const result = await operation(intentFor(action));
        settle(action);
        await onSettled?.();
        return result;
      } catch (failure) {
        if (isDefiniteRefusal(failure)) settle(action);
        setError(failure);
        return undefined;
      } finally {
        setBusy(null);
      }
    },
    [intentFor, settle, onSettled],
  );

  return { run, busy, error, clearError: () => setError(null) };
}
