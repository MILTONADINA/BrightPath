/**
 * The one sender of the enrolment writes (feature 31 FR-040, INV-VERIFY-191).
 * It mints the intent id and posts it. While an outcome is unknown the intent is
 * kept, so the same request sent again is answered with the first result; a
 * committed or refused request releases it. Online-only: nothing is queued.
 */
import { useRef, useState } from 'react';
import { backendApi } from '@/lib/api/backend-api-client';
import { isSaveOutcomeUnknown, saveFailureStatus } from '@/lib/domain-persistence/save-outcome';
import { enrolmentRefusal, OUTCOME_UNKNOWN } from './enrolment-acts.strings';

export type WriteState = 'idle' | 'busy' | 'unknown';

export type WriteResult<T> = { saved: true; data: T } | { saved: false; problem: string };

export function useEnrolmentWrite<T>() {
  const kept = useRef<{ request: string; intent: string } | null>(null);
  const sending = useRef(false);
  const [state, setState] = useState<WriteState>('idle');

  /** Null when a send is already in flight. `keyed` routes require the intent as their Idempotency-Key. */
  async function send(path: string, body: Record<string, unknown>, keyed = false): Promise<WriteResult<T> | null> {
    if (sending.current) return null;
    sending.current = true;
    const request = JSON.stringify([path, body]);
    const intent = kept.current?.request === request ? kept.current.intent : crypto.randomUUID();
    kept.current = { request, intent };
    setState('busy');
    try {
      const payload = { ...body, intent_id: intent };
      const response = keyed
        ? await backendApi.post<T>(path, payload, { headers: { 'Idempotency-Key': intent } })
        : await backendApi.post<T>(path, payload);
      kept.current = null;
      setState('idle');
      return { saved: true, data: response.data };
    } catch (error) {
      if (isSaveOutcomeUnknown(error) || saveFailureStatus(error) === 429) {
        setState('unknown');
        return { saved: false, problem: OUTCOME_UNKNOWN };
      }
      kept.current = null;
      setState('idle');
      return { saved: false, problem: enrolmentRefusal(error) };
    } finally {
      sending.current = false;
    }
  }

  return { state, send };
}
