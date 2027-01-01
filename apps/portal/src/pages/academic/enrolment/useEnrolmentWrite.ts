/**
 * The one sender of the enrolment writes (feature 31 FR-040, INV-VERIFY-191).
 * It mints the intent id and posts it. One content keeps one intent until it is
 * saved: through a second-factor step, a refusal, a lost answer and an edit that
 * is undone, so the same request sent again can never be done twice. A saved
 * request releases its intent. Online-only: nothing is queued.
 */
import { useRef, useState } from 'react';
import { backendApi } from '@/lib/api/backend-api-client';
import { isSaveOutcomeUnknown, saveFailureStatus } from '@/lib/domain-persistence/save-outcome';
import { enrolmentRefusal, OUTCOME_UNKNOWN } from './enrolment-acts.strings';

export type WriteState = 'idle' | 'busy' | 'unknown';

export type WriteResult<T> = { saved: true; data: T } | { saved: false; problem: string };

export function useEnrolmentWrite<T>() {
  const kept = useRef(new Map<string, string>());
  const sending = useRef(false);
  const [state, setState] = useState<WriteState>('idle');

  /** Null when a send is already in flight. `keyed` routes require the intent as their Idempotency-Key. */
  async function send(path: string, body: Record<string, unknown>, keyed = false): Promise<WriteResult<T> | null> {
    if (sending.current) return null;
    sending.current = true;
    const request = JSON.stringify([path, body]);
    const intent = kept.current.get(request) ?? crypto.randomUUID();
    kept.current.set(request, intent);
    setState('busy');
    try {
      const payload = { ...body, intent_id: intent };
      const response = keyed
        ? await backendApi.post<T>(path, payload, { headers: { 'Idempotency-Key': intent } })
        : await backendApi.post<T>(path, payload);
      kept.current.delete(request);
      setState('idle');
      return { saved: true, data: response.data };
    } catch (error) {
      if (isSaveOutcomeUnknown(error) || saveFailureStatus(error) === 429) {
        setState('unknown');
        return { saved: false, problem: OUTCOME_UNKNOWN };
      }
      setState('idle');
      return { saved: false, problem: enrolmentRefusal(error) };
    } finally {
      sending.current = false;
    }
  }

  return { state, send };
}
