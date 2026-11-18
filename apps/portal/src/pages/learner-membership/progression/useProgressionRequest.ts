/**
 * Request state for the progression screens (FR-006). Online only: nothing is cached,
 * persisted, queued or replayed, and reconnecting triggers nothing. A read runs once per
 * key and again only when the person asks.
 *
 * A write is one person's intent under one intent id (body `intent_id` and the
 * `Idempotency-Key` header). When the outcome is unknown (no answer, an unreadable answer
 * or a server fault after the request left), the exact payload and its id are held in
 * memory and the form locks: the only way forward is "Retry the same request", which sends
 * that payload under the SAME id, or "Discard". An answered refusal settles the intent, so
 * the next submit is a new intent with a new id.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  classifyProgressionError,
  isOutcomeUnknown,
  offlineFailure,
  type ProgressionFailure,
} from '../progression-errors';
import { createIntentKeeper, type IntentKeeper } from '../progression-intent';

export function isDeviceOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export type ProgressionLoadState<T> =
  | { status: 'loading'; data: null; failure: null }
  | { status: 'ready'; data: T; failure: null }
  | { status: 'failed'; data: null; failure: ProgressionFailure };

const LOADING = { status: 'loading', data: null, failure: null } as const;

/** Loads once per `key`; `reload` is the only other trigger. */
export function useProgressionLoad<T>(key: string, load: () => Promise<T>) {
  const [state, setState] = useState<ProgressionLoadState<T>>(LOADING);
  const [attempt, setAttempt] = useState(0);
  const loadRef = useRef(load);

  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    let current = true;
    setState(LOADING);
    if (isDeviceOffline()) {
      setState({ status: 'failed', data: null, failure: offlineFailure() });
      return undefined;
    }
    loadRef.current().then(
      (data) => {
        if (current) setState({ status: 'ready', data, failure: null });
      },
      (error: unknown) => {
        if (current) setState({ status: 'failed', data: null, failure: classifyProgressionError(error, { mutation: false }) });
      },
    );
    return () => {
      current = false;
    };
  }, [key, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  return { ...state, reload };
}

export interface ProgressionActionState<TResult> {
  status: 'idle' | 'sending' | 'succeeded' | 'failed';
  result: TResult | null;
  failure: ProgressionFailure | null;
  /** True while an unanswered request is held: inputs lock and Retry resends it unchanged. */
  locked: boolean;
}

const IDLE = { status: 'idle', result: null, failure: null, locked: false } as const;

/**
 * Sends one effectful request per intent. `keeper` is injectable so a test can mint
 * predictable ids; the default mints a fresh random id per new intent.
 */
export function useProgressionAction<TBody, TResult>(
  send: (body: TBody, intentId: string) => Promise<TResult>,
  onSuccess?: (result: TResult) => void,
  keeper: IntentKeeper = createIntentKeeper(),
) {
  const [state, setState] = useState<ProgressionActionState<TResult>>(IDLE);
  const keeperRef = useRef(keeper);
  const held = useRef<TBody | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);
  const sendRef = useRef(send);
  const successRef = useRef(onSuccess);

  useEffect(() => {
    sendRef.current = send;
    successRef.current = onSuccess;
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const submit = useCallback(async (body: TBody): Promise<void> => {
    if (busy.current) return;
    if (isDeviceOffline()) {
      // Nothing is sent and nothing is queued. A held request stays held.
      setState((previous) => ({ ...previous, status: 'failed', failure: offlineFailure() }));
      return;
    }
    // A held request wins over new input: an edited resend could create a second effect.
    const payload = held.current ?? body;
    const intentId = keeperRef.current.intentFor(payload);
    held.current = payload;
    busy.current = true;
    setState((previous) => ({ ...previous, status: 'sending', failure: null }));
    try {
      const result = await sendRef.current(payload, intentId);
      held.current = null;
      keeperRef.current.settle();
      if (mounted.current) setState({ status: 'succeeded', result, failure: null, locked: false });
      successRef.current?.(result);
    } catch (error) {
      const failure = classifyProgressionError(error, { mutation: true });
      if (!isOutcomeUnknown(failure)) {
        held.current = null;
        keeperRef.current.settle();
      }
      if (mounted.current) setState({ status: 'failed', result: null, failure, locked: held.current !== null });
    } finally {
      busy.current = false;
    }
  }, []);

  /** Resends the held request: same payload, same intent id. */
  const retry = useCallback(async (): Promise<void> => {
    if (held.current !== null) await submit(held.current);
  }, [submit]);

  /** The person gives up the held request; a later submit is a new intent. */
  const discard = useCallback(() => {
    held.current = null;
    keeperRef.current.settle();
    setState(IDLE);
  }, []);

  /** Clears a finished result so the form can be used again for a new intent. */
  const reset = useCallback(() => {
    if (held.current === null) setState(IDLE);
  }, []);

  return { ...state, submit, retry, discard, reset };
}
