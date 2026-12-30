/**
 * Shared client contract for the Feature 07 clinical action screens
 * (US-07.5 emergency, US-07.6 screening, US-07.7 referral, US-07.8 billing).
 *
 * - Every mutation goes through the portal backend API client only (never
 *   Supabase) and sends an `Idempotency-Key` header plus a stable body
 *   `intent_id` (FR-011). The key equals the intent id, so a retry of a lost
 *   response replays exactly the same effect.
 * - Errors are told apart by the envelope `code`, never by HTTP status
 *   (features/README.md convention). A request with no usable response may
 *   have landed, so it is "not confirmed" and may only be replayed unchanged.
 *
 * Integrator note: this file sits under pages/clinical/emergency/ only because
 * of the write-scope of the group that wrote it; it is shared by all four
 * clinical action screens and may move to src/lib/clinical/.
 */
import { useCallback, useState } from 'react';
import { backendApi } from '@/lib/api/backendApi';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

/** Codes meaning the active release profile does not admit the operation. */
export const RELEASE_UNAVAILABLE_CODES: readonly string[] = [
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
];

/** Codes that mean the server answered without a confirmed outcome. */
const UNCONFIRMED_CODES: readonly string[] = [
  'INTERNAL_SERVER_ERROR',
  'BAD_GATEWAY',
  'SERVICE_UNAVAILABLE',
  'GATEWAY_TIMEOUT',
  'UNKNOWN_ERROR',
];

export type ClinicalErrorKind =
  | 'release_unavailable'
  | 'not_confirmed'
  | 'refused'
  | 'denied'
  | 'not_found'
  | 'conflict'
  | 'invalid'
  | 'rate_limited'
  | 'failed';

export interface ClinicalError {
  kind: ClinicalErrorKind;
  /** Envelope code, shown only as a support reference. */
  code: string | null;
}

/** Reads the canonical `{ error: { code } }` envelope, or a guard's top-level `code`. */
export function errorCodeOf(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;
  const response = (error as { response?: { data?: unknown } }).response;
  const data = response?.data;
  if (typeof data !== 'object' || data === null) return null;
  const envelope = (data as { error?: unknown }).error;
  if (typeof envelope === 'object' && envelope !== null) {
    const code = (envelope as { code?: unknown }).code;
    if (typeof code === 'string' && code.trim() !== '') return code;
  }
  const top = (data as { code?: unknown }).code;
  return typeof top === 'string' && top.trim() !== '' ? top : null;
}

function hasResponse(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { response?: unknown }).response === 'object' &&
    (error as { response?: unknown }).response !== null
  );
}

/**
 * Classifies a failed clinical mutation by its code. `refusalCodes` are the
 * screen's own typed refusals (for example `ITEM_NOT_APPROVED`).
 */
export function classifyClinicalError(
  error: unknown,
  refusalCodes: readonly string[] = [],
): ClinicalError {
  const code = errorCodeOf(error);
  if (!hasResponse(error) || code === null) {
    // No response or no envelope (timeout, offline, gateway page): it may have landed.
    return { kind: 'not_confirmed', code };
  }
  if (RELEASE_UNAVAILABLE_CODES.includes(code)) {
    return { kind: 'release_unavailable', code };
  }
  if (refusalCodes.includes(code)) return { kind: 'refused', code };
  if (UNCONFIRMED_CODES.includes(code)) return { kind: 'not_confirmed', code };
  switch (code) {
    // RolesGuard role refusal (OPERATION.NOT_PERMITTED, registered code, BP-ERROR-CONTRACT-001).
    case 'FORBIDDEN':
    case 'OPERATION.NOT_PERMITTED':
    case 'UNAUTHORIZED':
      return { kind: 'denied', code };
    case 'NOT_FOUND':
      return { kind: 'not_found', code };
    case 'CONFLICT':
      return { kind: 'conflict', code };
    case 'VALIDATION.FAILED':
    case 'BAD_REQUEST':
    case 'UNPROCESSABLE_ENTITY':
      return { kind: 'invalid', code };
    case 'TOO_MANY_REQUESTS':
      return { kind: 'rate_limited', code };
    default:
      // INV-VERIFY-191: a 408 or a 5xx with an unregistered code may have landed.
      return { kind: isSaveOutcomeUnknown(error) ? 'not_confirmed' : 'failed', code };
  }
}

/** True when the failure left no effect, so the draft may be edited and re-sent. */
export function isDefinitiveFailure(err: ClinicalError): boolean {
  return err.kind !== 'not_confirmed';
}

/** POST with the Idempotency-Key bound to the body intent id. */
export async function postClinicalIntent<T>(
  path: string,
  body: { intent_id: string } & Record<string, unknown>,
): Promise<T> {
  const { data } = await backendApi.post<T>(path, body, {
    headers: { 'Idempotency-Key': body.intent_id },
  });
  return data;
}

/** PATCH with the Idempotency-Key bound to the body intent id. */
export async function patchClinicalIntent<T>(
  path: string,
  body: { intent_id: string } & Record<string, unknown>,
): Promise<T> {
  const { data } = await backendApi.patch<T>(path, body, {
    headers: { 'Idempotency-Key': body.intent_id },
  });
  return data;
}

export function newIntentId(): string {
  return crypto.randomUUID();
}

/**
 * One stable intent per draft. `renew` starts a new draft intent; it is called
 * only after a confirmed outcome or a definitive refusal, never after a lost
 * response (the same intent must be replayed then).
 */
export function useStableIntent(): { intentId: string; renew: () => void } {
  const [intentId, setIntentId] = useState<string>(() => newIntentId());
  const renew = useCallback(() => setIntentId(newIntentId()), []);
  return { intentId, renew };
}

/**
 * Intent lifecycle for one clinical form: after a lost response the payload is
 * locked and only "retry the same request" is offered; a definitive refusal
 * or a confirmed outcome renews the intent for the next draft.
 */
export function useIntentFlow<P>(refusalCodes: readonly string[] = []) {
  const intent = useStableIntent();
  const [error, setError] = useState<ClinicalError | null>(null);
  const [locked, setLocked] = useState<P | null>(null);
  const [releaseBlocked, setReleaseBlocked] = useState(false);
  const { renew } = intent;

  const succeeded = useCallback(() => {
    setError(null);
    setLocked(null);
    renew();
  }, [renew]);

  const failed = useCallback(
    (err: unknown, payload: P): ClinicalError => {
      const classified = classifyClinicalError(err, refusalCodes);
      setError(classified);
      if (classified.kind === 'not_confirmed') {
        setLocked(payload);
        return classified;
      }
      setLocked(null);
      renew();
      if (classified.kind === 'release_unavailable') setReleaseBlocked(true);
      return classified;
    },
    [refusalCodes, renew],
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    intentId: intent.intentId,
    error,
    locked,
    releaseBlocked,
    succeeded,
    failed,
    clearError,
  };
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value.trim());
}

/** Registry-backed picker source. `available: false` keeps the operation disabled. */
export interface RegistrySource<T> {
  options: readonly T[];
  available: boolean;
}
