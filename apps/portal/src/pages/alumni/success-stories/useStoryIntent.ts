// One intent id per user intent for the success-story editor. Same contract
// as pages/alumni/mentorship/useMentorshipIntent.ts, but classified with the
// story error codes:
// - the id is sent as both Idempotency-Key and body intent_id;
// - a lost response keeps the SAME id and input ("checking"); the only
//   follow-up is a status check that replays the identical request;
// - any definite server answer ends the intent and mints a fresh id.

import { useCallback, useRef, useState } from 'react';
import { newStoryIntentId } from '@/lib/api/alumni-success-stories';
import { classifyStoryError, type StoryError } from './story-errors';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

export type StoryIntentStatus = 'idle' | 'submitting' | 'checking' | 'done' | 'error';

export interface StoryIntentOutcome<TOut> {
  result: TOut | null;
  error: StoryError | null;
}

export interface StoryIntent<TIn, TOut> {
  status: StoryIntentStatus;
  error: StoryError | null;
  intentId: string;
  submit: (input: TIn) => Promise<StoryIntentOutcome<TOut>>;
  checkStatus: () => Promise<StoryIntentOutcome<TOut>>;
  reset: () => void;
}

export function useStoryIntent<TIn, TOut>(
  send: (input: TIn, intentId: string) => Promise<TOut>,
): StoryIntent<TIn, TOut> {
  const intentRef = useRef<string>(newStoryIntentId());
  const lastInput = useRef<TIn | null>(null);
  const [status, setStatus] = useState<StoryIntentStatus>('idle');
  const [error, setError] = useState<StoryError | null>(null);

  const run = useCallback(
    async (input: TIn): Promise<StoryIntentOutcome<TOut>> => {
      setStatus('submitting');
      setError(null);
      try {
        const out = await send(input, intentRef.current);
        setStatus('done');
        intentRef.current = newStoryIntentId();
        lastInput.current = null;
        return { result: out, error: null };
      } catch (e) {
        const raw = classifyStoryError(e);
        // INV-VERIFY-191: an uncoded 408/5xx is as unconfirmed as no answer.
        const classified = raw.kind === 'unknown' && isSaveOutcomeUnknown(e) ? { ...raw, kind: 'network' as const } : raw;
        setError(classified);
        if (classified.kind === 'network') {
          setStatus('checking');
        } else {
          setStatus('error');
          intentRef.current = newStoryIntentId();
          lastInput.current = null;
        }
        return { result: null, error: classified };
      }
    },
    [send],
  );

  const submit = useCallback(
    (input: TIn) => {
      // While unconfirmed, a changed form must never become a second intent.
      if (status === 'checking' && lastInput.current !== null) return run(lastInput.current);
      lastInput.current = input;
      return run(input);
    },
    [run, status],
  );

  const checkStatus = useCallback(() => {
    if (lastInput.current === null) return Promise.resolve({ result: null, error: null });
    return run(lastInput.current);
  }, [run]);

  const reset = useCallback(() => {
    intentRef.current = newStoryIntentId();
    lastInput.current = null;
    setStatus('idle');
    setError(null);
  }, []);

  return { status, error, intentId: intentRef.current, submit, checkStatus, reset };
}
