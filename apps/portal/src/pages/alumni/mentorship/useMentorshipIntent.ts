// One intent id per user intent (features/README.md item 2; spec Failure
// Modes "Lost response on review decision").
//
// - The id is minted when the intent starts and sent as both the
//   Idempotency-Key header and the body intent_id.
// - A lost response (no HTTP answer) keeps the SAME id and the SAME input and
//   enters "checking": the only follow-up is a status check that replays the
//   identical request, which the backend answers with the original result.
//   There is no "submit again" that could mint a second intent.
// - Any definite server answer (success or a registered error) ends the
//   intent; the next attempt mints a fresh id.

import { useCallback, useRef, useState } from 'react';
import { newMentorshipIntentId } from '@/lib/api/alumni-mentorship';
import { classifyMentorshipError, type MentorshipError } from './mentorship-errors';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

export type IntentStatus = 'idle' | 'submitting' | 'checking' | 'done' | 'error';

export interface IntentOutcome<TOut> {
  result: TOut | null;
  error: MentorshipError | null;
}

export interface MentorshipIntent<TIn, TOut> {
  status: IntentStatus;
  error: MentorshipError | null;
  result: TOut | null;
  /** The id in flight (exposed for tests and diagnostics only). */
  intentId: string;
  submit: (input: TIn) => Promise<IntentOutcome<TOut>>;
  /** Replays the unconfirmed request with the same id and input. */
  checkStatus: () => Promise<IntentOutcome<TOut>>;
  reset: () => void;
}

export function useMentorshipIntent<TIn, TOut>(
  send: (input: TIn, intentId: string) => Promise<TOut>,
): MentorshipIntent<TIn, TOut> {
  const intentRef = useRef<string>(newMentorshipIntentId());
  const lastInput = useRef<TIn | null>(null);
  const [status, setStatus] = useState<IntentStatus>('idle');
  const [error, setError] = useState<MentorshipError | null>(null);
  const [result, setResult] = useState<TOut | null>(null);

  const run = useCallback(
    async (input: TIn): Promise<IntentOutcome<TOut>> => {
      setStatus('submitting');
      setError(null);
      try {
        const out = await send(input, intentRef.current);
        setResult(out);
        setStatus('done');
        intentRef.current = newMentorshipIntentId();
        lastInput.current = null;
        return { result: out, error: null };
      } catch (e) {
        const raw = classifyMentorshipError(e);
        // INV-VERIFY-191: an uncoded 408/5xx is as unconfirmed as no answer.
        const classified = raw.kind === 'unknown' && isSaveOutcomeUnknown(e) ? { ...raw, kind: 'network' as const } : raw;
        setError(classified);
        if (classified.kind === 'network') {
          // Unconfirmed: keep the id and the input for an identical replay.
          setStatus('checking');
        } else {
          setStatus('error');
          intentRef.current = newMentorshipIntentId();
          lastInput.current = null;
        }
        return { result: null, error: classified };
      }
    },
    [send],
  );

  const submit = useCallback(
    (input: TIn) => {
      if (status === 'checking' && lastInput.current !== null) {
        // Never let a changed form create a second intent while unconfirmed.
        return run(lastInput.current);
      }
      lastInput.current = input;
      return run(input);
    },
    [run, status],
  );

  const checkStatus = useCallback(() => {
    if (lastInput.current === null) return Promise.resolve({ result: null, error: null });
    return run(lastInput.current);
  }, [run]);

  /** Starts a new intent (used after the user has seen a definite answer). */
  const reset = useCallback(() => {
    intentRef.current = newMentorshipIntentId();
    lastInput.current = null;
    setStatus('idle');
    setError(null);
    setResult(null);
  }, []);

  return {
    status,
    error,
    result,
    intentId: intentRef.current,
    submit,
    checkStatus,
    reset,
  };
}
