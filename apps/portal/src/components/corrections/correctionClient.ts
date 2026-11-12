/**
 * Feature 41 FR-008: POST /{aggregate}/{id}/corrections through backendApi.
 *
 * - `Idempotency-Key` header plus body `intent_id` (cross-spec convention 3);
 *   both are created once per attempt and reused on any repeat of it.
 * - The body is the domain payload with `intent_id` and `reason` set last,
 *   so a payload can never override them.
 * - Outcomes are classified by registered `code` only (outcomeFromResponse):
 *   409 RECORD.VERSION.CONFLICT -> conflict; OUTCOME.STATE.INDETERMINATE or a
 *   transport failure -> indeterminate (no repeat); an unknown failure is
 *   fail-closed with no repeat.
 */
import {
  outcomeFromCode,
  outcomeFromResponse,
} from '@/components/states/view-state';
import {
  responseLikeFromError,
  responseLikeFromSuccess,
} from '@/components/navigation/capability-projection/responseFromError';
import type { CorrectionRequest, CorrectionSubmitResult } from './correction.types';

export interface CorrectionHttp {
  post(
    url: string,
    data?: unknown,
    config?: { headers?: Record<string, string> },
  ): Promise<{ data: unknown }>;
}

const AGGREGATE_PATH = /^[a-z][a-z0-9-]*(\/[a-z][a-z0-9-]*)*$/;

/** The correction route, or null when the aggregate path or id is unsafe. */
export function correctionPath(aggregatePath: string, recordId: string): string | null {
  const aggregate = aggregatePath.replace(/^\/+|\/+$/g, '');
  if (!AGGREGATE_PATH.test(aggregate)) return null;
  if (recordId.trim().length === 0) return null;
  return `/${aggregate}/${encodeURIComponent(recordId)}/corrections`;
}

/** A fresh opaque id (intent id or idempotency key). */
export function newOpaqueId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  if (c && typeof c.getRandomValues === 'function') {
    const bytes = c.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  throw new Error('No cryptographic random source for an intent id');
}

export function correctionBody(request: CorrectionRequest): Record<string, unknown> {
  return { ...request.payload, intent_id: request.intentId, reason: request.reason.trim() };
}

function errorBody(error: unknown): unknown {
  if (typeof error !== 'object' || error === null) return undefined;
  const response = (error as { response?: { data?: unknown } }).response;
  return response?.data;
}

export async function submitCorrection(
  http: CorrectionHttp,
  request: CorrectionRequest,
): Promise<CorrectionSubmitResult> {
  const path = correctionPath(request.aggregatePath, request.recordId);
  if (!path || request.reason.trim().length === 0) {
    // Never sent: fail closed without offering a repeat.
    return { outcome: outcomeFromCode(null, 'mutation'), body: undefined };
  }
  try {
    const res = await http.post(path, correctionBody(request), {
      headers: { 'Idempotency-Key': request.idempotencyKey },
    });
    return { outcome: outcomeFromResponse(responseLikeFromSuccess(res.data), 'mutation'), body: res.data };
  } catch (error) {
    return {
      outcome: outcomeFromResponse(responseLikeFromError(error), 'mutation'),
      body: errorBody(error),
    };
  }
}
