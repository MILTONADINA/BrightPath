/**
 * Request state for the transfer screens. Online only (spec: Security, Privacy & Offline):
 * nothing is cached, persisted, queued or replayed. A read is repeated only when the user
 * asks. A mutation keeps ONE intent id for one user intent: when a request gets no usable
 * answer the same payload and the same id are frozen, so the retry cannot apply a second
 * effect, and the form stays locked until the server answers or the user discards it.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  newTransferIntentId,
  toTransferFailure,
  type TransferFailure,
} from '@/lib/api/learner-membership/transfers';

const OFFLINE_FAILURE: TransferFailure = { kind: 'offline', code: null, requestId: null, ambiguous: false };

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export type TransferLoadState<T> =
  | { status: 'loading'; data: null; failure: null }
  | { status: 'ready'; data: T; failure: null }
  | { status: 'failed'; data: null; failure: TransferFailure };

const LOADING = { status: 'loading', data: null, failure: null } as const;

/** Loads once per `key`; `reload` is the only other trigger (reconnecting triggers nothing). */
export function useTransferLoad<T>(key: string, load: () => Promise<T>) {
  const [state, setState] = useState<TransferLoadState<T>>(LOADING);
  const [attempt, setAttempt] = useState(0);
  const loadRef = useRef(load);

  // Declared first so the loader below always runs the latest closure.
  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    let current = true;
    setState(LOADING);
    if (isOffline()) {
      setState({ status: 'failed', data: null, failure: OFFLINE_FAILURE });
      return undefined;
    }
    loadRef.current().then(
      (data) => {
        if (current) setState({ status: 'ready', data, failure: null });
      },
      (error: unknown) => {
        if (current) setState({ status: 'failed', data: null, failure: toTransferFailure(error) });
      },
    );
    return () => {
      current = false;
    };
  }, [key, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  return { ...state, reload };
}

export interface TransferActionState<TResult> {
  status: 'idle' | 'sending' | 'succeeded' | 'failed';
  result: TResult | null;
  failure: TransferFailure | null;
  /** True while an unanswered request is held: inputs lock and Retry resends it unchanged. */
  locked: boolean;
}

const IDLE = { status: 'idle', result: null, failure: null, locked: false } as const;

/**
 * Sends one effectful request under one intent id.
 * - Answered refusal (a coded 4xx): nothing was applied, the next submit is a new intent.
 * - No answer, a 5xx or an unreadable answer: the payload and intent id are frozen; `submit`
 *   and `retry` resend exactly that request until the server answers.
 * - Offline: nothing is sent and nothing is queued.
 */
export function useIntentAction<TBody, TResult>(
  send: (body: TBody, intentId: string) => Promise<TResult>,
  onSuccess?: (result: TResult) => void,
) {
  const [state, setState] = useState<TransferActionState<TResult>>(IDLE);
  const held = useRef<{ body: TBody; intentId: string } | null>(null);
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
    if (isOffline()) {
      setState((previous) => ({ ...previous, status: 'failed', failure: OFFLINE_FAILURE }));
      return;
    }
    // A held request wins over new input: an edited resend could create a second effect.
    const request = held.current ?? { body, intentId: newTransferIntentId() };
    held.current = request;
    busy.current = true;
    setState((previous) => ({ ...previous, status: 'sending', failure: null }));
    try {
      const result = await sendRef.current(request.body, request.intentId);
      held.current = null;
      if (mounted.current) setState({ status: 'succeeded', result, failure: null, locked: false });
      successRef.current?.(result);
    } catch (error) {
      const failure = toTransferFailure(error);
      if (!failure.ambiguous) held.current = null;
      if (mounted.current) {
        setState({ status: 'failed', result: null, failure, locked: held.current !== null });
      }
    } finally {
      busy.current = false;
    }
  }, []);

  /** Resends the held request (same payload, same intent id). */
  const retry = useCallback(async (): Promise<void> => {
    if (held.current) await submit(held.current.body);
  }, [submit]);

  /** The user gives up the held request; a later submit is a new intent. */
  const discard = useCallback(() => {
    held.current = null;
    setState(IDLE);
  }, []);

  return { ...state, submit, retry, discard };
}
