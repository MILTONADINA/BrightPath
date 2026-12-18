/**
 * One idempotent contribution write attempt (feature 44).
 *
 * - The intent id is generated once per attempt and sent with the body.
 * - Offline before sending: nothing is sent, stored or queued ("connection
 *   needed"); the form stays as typed.
 * - No answer: INDETERMINATE. The exact body sent is frozen and the only way
 *   forward is `reconcile`, which replays the SAME intent and body so the
 *   server returns the original result. No fresh repeat is possible.
 * - A definite refusal wrote nothing, so the next attempt gets a new intent
 *   (a changed body under a used intent would be an intent_replay_mismatch).
 */
import { useCallback, useRef, useState } from 'react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  classifyContributionError,
  type ContributionFailure,
} from '@/lib/api/alumni-contribution-errors';
import { createContributionIntentId } from '@/lib/api/alumni-contributions';

export type SubmitPhase = 'idle' | 'submitting' | 'indeterminate' | 'succeeded';

export interface ContributionSubmit<TBody> {
  phase: SubmitPhase;
  failure: ContributionFailure | null;
  /** The body as last sent (for the conflict banner's "your version"). */
  sentBody: TBody | null;
  intentId: string;
  online: boolean;
  submit: (body: TBody) => Promise<void>;
  reconcile: () => Promise<void>;
  reset: () => void;
}

/**
 * A failed SAVE (INV-VERIFY-191): the shared classifier calls a 503
 * "unavailable" so the list can show its degraded state, but after a save an
 * uncoded or non-release 503 may follow the commit, so it is indeterminate.
 */
function classifySubmitFailure(error: unknown): ContributionFailure {
  const classified = classifyContributionError(error);
  if (classified.kind !== 'unavailable' || classified.status !== 503) return classified;
  if (classified.code !== undefined && /^RELEASE[._]/.test(classified.code)) return classified;
  return { ...classified, kind: 'indeterminate' };
}

export function useContributionSubmit<TBody extends object, TResult>(
  send: (body: TBody & { intent_id: string }) => Promise<TResult>,
  onSuccess: (result: TResult) => void,
): ContributionSubmit<TBody> {
  const online = useOnlineStatus();
  const [intentId, setIntentId] = useState(createContributionIntentId);
  const [phase, setPhase] = useState<SubmitPhase>('idle');
  const [failure, setFailure] = useState<ContributionFailure | null>(null);
  const [sentBody, setSentBody] = useState<TBody | null>(null);
  const frozen = useRef<TBody | null>(null);

  const attempt = useCallback(
    async (body: TBody) => {
      if (!online) {
        setFailure({ kind: 'offline' });
        return;
      }
      frozen.current = body;
      setSentBody(body);
      setPhase('submitting');
      setFailure(null);
      try {
        const result = await send({ ...body, intent_id: intentId });
        frozen.current = null;
        setPhase('succeeded');
        onSuccess(result);
      } catch (error: unknown) {
        const classified = classifySubmitFailure(error);
        setFailure(classified);
        if (classified.kind === 'indeterminate') {
          // Keep the frozen body and intent: only a same-intent replay is safe.
          setPhase('indeterminate');
          return;
        }
        frozen.current = null;
        setPhase('idle');
        setIntentId(createContributionIntentId());
      }
    },
    [intentId, online, onSuccess, send],
  );

  const submit = useCallback(
    async (body: TBody) => {
      if (phase === 'indeterminate' || phase === 'submitting') return;
      await attempt(body);
    },
    [attempt, phase],
  );

  const reconcile = useCallback(async () => {
    if (phase !== 'indeterminate' || !frozen.current) return;
    await attempt(frozen.current);
  }, [attempt, phase]);

  const reset = useCallback(() => {
    frozen.current = null;
    setSentBody(null);
    setPhase('idle');
    setFailure(null);
    setIntentId(createContributionIntentId());
  }, []);

  return { phase, failure, sentBody, intentId, online, submit, reconcile, reset };
}
