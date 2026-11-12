/**
 * One logical intent per user action (BP-GLOBAL-AC-004: one `intent_id` per
 * publish/withdraw/exception), reused on every retry of that action.
 *
 * Two identities travel with a mutation:
 *  - `intentId`, the body `intent_id` the database functions dedupe on
 *    (`timetable_version_withdraw` and `exceptionByIntent` replay the original
 *    fact for the same intent);
 *  - `headerKey`, the `Idempotency-Key` the shared IdempotencyInterceptor
 *    reserves.
 *
 * Rules (see errors.ts for the classification):
 *  - success: the action is finished; the next action gets a fresh intent.
 *  - ambiguous (no response / 5xx / in progress): keep both identities and
 *    freeze the exact payload, so the retry is byte-for-byte the same request.
 *  - indeterminate interceptor claim: the header key can never execute again,
 *    so only the header key rotates; the body intent stays and the database
 *    replays the original fact if it was recorded. Payload stays frozen.
 *  - refused (definite domain refusal): nothing was recorded, the header key
 *    is spent, so both rotate and the payload is editable again.
 *  - blocked (guard refusal before the handler): nothing reserved; keep all.
 */
import { useCallback, useRef, useState } from "react";
import {
  classifyTimetableFailure,
  TIMETABLE_ERROR,
  type TimetableFailure,
} from "./errors";

export interface IntentState<P> {
  intentId: string;
  headerKey: string;
  frozen: P | null;
}

export function newIntentId(): string {
  return crypto.randomUUID();
}

export function freshIntentState<P>(): IntentState<P> {
  const id = newIntentId();
  return { intentId: id, headerKey: id, frozen: null };
}

/** Pure transition, exported for the row behaviour tests. */
export function nextIntentState<P>(
  state: IntentState<P>,
  sent: P,
  outcome: { ok: true } | { ok: false; failure: TimetableFailure },
): IntentState<P> {
  if (outcome.ok) return freshIntentState<P>();
  const { failure } = outcome;
  if (failure.kind === "ambiguous") {
    const spentKey =
      failure.code === TIMETABLE_ERROR.OUTCOME_INDETERMINATE ||
      failure.code === TIMETABLE_ERROR.COMPLETION_FAILED;
    return {
      intentId: state.intentId,
      headerKey: spentKey ? newIntentId() : state.headerKey,
      frozen: sent,
    };
  }
  if (failure.kind === "refused") return freshIntentState<P>();
  return state;
}

export interface IntentSession<P> {
  intentId: string;
  /** The payload a retry must resend unchanged, or null when the form is editable. */
  frozen: P | null;
  failure: TimetableFailure | null;
  pending: boolean;
  /** Send `payload` (or the frozen payload) under the current intent. */
  run<R>(payload: P, send: (payload: P, intentId: string, headerKey: string) => Promise<R>): Promise<R>;
  /** Start a new logical action (dialog reopened after a settled outcome). */
  reset(): void;
}

export function useIntentSession<P>(): IntentSession<P> {
  const stateRef = useRef<IntentState<P>>(freshIntentState<P>());
  const [snapshot, setSnapshot] = useState<IntentState<P>>(stateRef.current);
  const [failure, setFailure] = useState<TimetableFailure | null>(null);
  const [pending, setPending] = useState(false);

  const commit = useCallback((next: IntentState<P>) => {
    stateRef.current = next;
    setSnapshot(next);
  }, []);

  const run = useCallback(
    async <R,>(
      payload: P,
      send: (payload: P, intentId: string, headerKey: string) => Promise<R>,
    ): Promise<R> => {
      const current = stateRef.current;
      const sent = current.frozen ?? payload;
      setPending(true);
      setFailure(null);
      try {
        const result = await send(sent, current.intentId, current.headerKey);
        commit(nextIntentState(current, sent, { ok: true }));
        return result;
      } catch (error) {
        const classified = classifyTimetableFailure(error);
        commit(nextIntentState(current, sent, { ok: false, failure: classified }));
        setFailure(classified);
        throw classified;
      } finally {
        setPending(false);
      }
    },
    [commit],
  );

  const reset = useCallback(() => {
    commit(freshIntentState<P>());
    setFailure(null);
  }, [commit]);

  return {
    intentId: snapshot.intentId,
    frozen: snapshot.frozen,
    failure,
    pending,
    run,
    reset,
  };
}
