import { useCallback, useRef, useState } from 'react';
import { newResearchIntentId } from '@/lib/api/university/research-examination';
import {
  mustRetrySameIntent,
  toExaminationFailure,
  type ExaminationFailure,
} from './examination-errors';

export type ExaminationSubmitStatus = 'idle' | 'submitting' | 'succeeded' | 'failed';

interface Attempt<B> {
  intentId: string;
  body: B;
}

/**
 * One idempotent mutation (US-77.6). A fresh intent id is created for each new
 * action. When the outcome is unknown (no response, a 408 or a 5xx), the form is locked
 * and only `retry` is offered: it resends the same intent and the same body, so
 * the backend returns the committed record instead of writing a second one.
 * The same content keeps its intent through a refusal, a step-up and an undone
 * edit; only a confirmed success releases it.
 */
export function useExaminationSubmit<B, R>(
  send: (intentId: string, body: B) => Promise<R>,
) {
  const [status, setStatus] = useState<ExaminationSubmitStatus>('idle');
  const [failure, setFailure] = useState<ExaminationFailure | null>(null);
  const [result, setResult] = useState<R | null>(null);
  const attempt = useRef<Attempt<B> | null>(null);
  /** One intent per content, dropped only once the server confirms it (FR-038). */
  const intents = useRef<Record<string, string>>({});
  const [locked, setLocked] = useState(false);

  const run = useCallback(
    async (current: Attempt<B>) => {
      attempt.current = current;
      setStatus('submitting');
      setFailure(null);
      try {
        const value = await send(current.intentId, current.body);
        delete intents.current[JSON.stringify(current.body)];
        attempt.current = null;
        setLocked(false);
        setResult(value);
        setStatus('succeeded');
        return value;
      } catch (error: unknown) {
        const classified = toExaminationFailure(error);
        const keep = mustRetrySameIntent(classified);
        if (!keep) attempt.current = null;
        setLocked(keep);
        setFailure(classified);
        setStatus('failed');
        return null;
      }
    },
    [send],
  );

  const submit = useCallback(
    (body: B) => {
      if (attempt.current && locked) return run(attempt.current);
      const key = JSON.stringify(body);
      intents.current[key] ??= newResearchIntentId();
      return run({ intentId: intents.current[key], body });
    },
    [locked, run],
  );

  const retry = useCallback(() => {
    if (!attempt.current) return Promise.resolve(null);
    return run(attempt.current);
  }, [run]);

  const reset = useCallback(() => {
    if (locked) return;
    setStatus('idle');
    setFailure(null);
    setResult(null);
  }, [locked]);

  return {
    status,
    failure,
    result,
    /** True while an unconfirmed attempt must be retried unchanged. */
    locked,
    submitting: status === 'submitting',
    submit,
    retry,
    reset,
  };
}
