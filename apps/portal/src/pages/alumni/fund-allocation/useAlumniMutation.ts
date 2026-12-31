// One connected-only, idempotent mutation with an explicit indeterminate state.
//
// - The Idempotency-Key header and body intent_id are minted once per user
//   decision and kept while the outcome is unknown, so "Check status" re-sends
//   the IDENTICAL request (the backend replays the committed result).
// - A definitive answer (success or a coded refusal) retires the identity; the
//   next submit is a new decision with a new identity.
// - Offline submits are refused before sending; nothing is saved locally.

import { useCallback, useRef, useState } from 'react';
import {
  classifyAlumniOecError,
  newAlumniMutationIdentity,
  type AlumniMutationIdentity,
  type AlumniOecOutcome,
} from '@/lib/api/alumni-onboarding';

export type AlumniMutationState<R> =
  | { phase: 'idle' }
  | { phase: 'sending' }
  | { phase: 'done'; result: R }
  | { phase: 'failed'; outcome: AlumniOecOutcome };

export interface AlumniMutation<P, R> {
  state: AlumniMutationState<R>;
  /** Last payload sent; shown beside a conflict so both versions are visible. */
  lastPayload: P | null;
  submit: (payload: P) => Promise<void>;
  /** Only legal while indeterminate: re-send the same payload and identity. */
  reconcile: () => Promise<void>;
  reset: () => void;
}

export function useAlumniMutation<P, R>(
  send: (payload: P, identity: AlumniMutationIdentity) => Promise<R>,
  isOnline: () => boolean = () => (typeof navigator === 'undefined' ? true : navigator.onLine),
): AlumniMutation<P, R> {
  const [state, setState] = useState<AlumniMutationState<R>>({ phase: 'idle' });
  const [lastPayload, setLastPayload] = useState<P | null>(null);
  const identityRef = useRef<AlumniMutationIdentity | null>(null);
  const stepRetry = useRef<{ payload: P; identity: AlumniMutationIdentity } | null>(null);
  const payloadRef = useRef<P | null>(null);
  const inFlight = useRef(false);

  const run = useCallback(
    async (payload: P, identity: AlumniMutationIdentity, fresh: boolean) => {
      if (inFlight.current) return;
      if (!isOnline()) {
        if (fresh) {
          // Never sent, so nothing is pending and the identity can be retired.
          identityRef.current = null;
          setState({ phase: 'failed', outcome: { kind: 'offline' } });
        } else {
          // A reconcile while offline leaves the earlier outcome unknown.
          setState({ phase: 'failed', outcome: { kind: 'indeterminate' } });
        }
        return;
      }
      inFlight.current = true;
      setState({ phase: 'sending' });
      try {
        const result = await send(payload, identity);
        identityRef.current = null;
        setState({ phase: 'done', result });
      } catch (error) {
        let outcome = classifyAlumniOecError(error);
        // An offline failure after a request may already have been sent once
        // is still an unknown outcome, never a fresh "nothing happened".
        if (!fresh && outcome.kind === 'offline') outcome = { kind: 'indeterminate' };
        if (outcome.kind === 'rejected' && outcome.code === 'SECURITY.STEP_UP.REQUIRED') {
          stepRetry.current = { payload, identity };
        }
        // Keep the identity only while the server outcome is unknown.
        if (outcome.kind !== 'indeterminate') identityRef.current = null;
        setState({ phase: 'failed', outcome });
      } finally {
        inFlight.current = false;
      }
    },
    [send, isOnline],
  );

  const submit = useCallback(
    async (payload: P) => {
      if (identityRef.current) return; // an unknown outcome must be reconciled first
      // Step-up is pre-effect. Only an unchanged decision reuses its key.
      const retry = stepRetry.current;
      stepRetry.current = null;
      const identity = retry && JSON.stringify(retry.payload) === JSON.stringify(payload)
        ? retry.identity : newAlumniMutationIdentity();
      identityRef.current = identity;
      payloadRef.current = payload;
      setLastPayload(payload);
      await run(payload, identity, true);
    },
    [run],
  );

  const reconcile = useCallback(async () => {
    const identity = identityRef.current;
    const payload = payloadRef.current;
    if (!identity || payload === null) return;
    await run(payload, identity, false);
  }, [run]);

  const reset = useCallback(() => {
    if (identityRef.current) return; // never drop an unknown outcome silently
    stepRetry.current = null;
    payloadRef.current = null;
    setLastPayload(null);
    setState({ phase: 'idle' });
  }, []);

  return { state, lastPayload, submit, reconcile, reset };
}
