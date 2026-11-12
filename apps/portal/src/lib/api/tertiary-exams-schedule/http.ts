/**
 * Feature 87 scheduling screens: transport helpers.
 *
 * Every call goes through the shared `backendApi` client (NestJS only). Errors
 * are normalised into `ScheduleApiError` so screens can discriminate by the
 * envelope `code` (never by HTTP status alone) and always show the request
 * correlation id the backend echoes in `x-request-id`.
 */
import { backendApi } from '../backendApi';

/** Coarse UI category; the envelope code stays available for exact handling. */
export type ScheduleErrorKind =
  | 'denied' // 401/403/404: non-disclosing (no existence leak)
  | 'disabled' // release profile does not admit the operation
  | 'conflict' // 409: stale reference, version conflict, seat taken, ...
  | 'invalid' // 400/422: request refused by validation
  | 'rate_limited' // 429
  | 'offline' // no network response at all
  | 'server'; // anything else

const DISABLED_CODES = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
]);

export class ScheduleApiError extends Error {
  readonly kind: ScheduleErrorKind;
  readonly code: string;
  readonly status: number | null;
  readonly correlationId: string | null;

  constructor(
    kind: ScheduleErrorKind,
    code: string,
    message: string,
    status: number | null,
    correlationId: string | null,
  ) {
    super(message);
    this.name = 'ScheduleApiError';
    this.kind = kind;
    this.code = code;
    this.status = status;
    this.correlationId = correlationId;
  }
}

interface ErrorLike {
  response?: {
    status?: number;
    data?: unknown;
    headers?: Record<string, unknown>;
  };
}

function readEnvelope(data: unknown): { code?: string; message?: string } {
  if (typeof data !== 'object' || data === null) return {};
  const inner = (data as { error?: unknown }).error;
  if (typeof inner === 'object' && inner !== null) {
    const { code, message } = inner as { code?: unknown; message?: unknown };
    return {
      code: typeof code === 'string' ? code : undefined,
      message: typeof message === 'string' ? message : undefined,
    };
  }
  return {};
}

export function toScheduleApiError(error: unknown): ScheduleApiError {
  if (error instanceof ScheduleApiError) return error;
  const response = (error as ErrorLike)?.response;
  if (!response) {
    return new ScheduleApiError(
      'offline',
      'NETWORK.UNAVAILABLE',
      'The server could not be reached. This screen needs a connection.',
      null,
      null,
    );
  }
  const status = response.status ?? null;
  const header = response.headers?.['x-request-id'];
  const correlationId = typeof header === 'string' ? header : null;
  const envelope = readEnvelope(response.data);
  const code = envelope.code ?? `HTTP_${status ?? 'UNKNOWN'}`;
  let kind: ScheduleErrorKind = 'server';
  if (DISABLED_CODES.has(code)) kind = 'disabled';
  else if (status === 401 || status === 403 || status === 404) kind = 'denied';
  else if (status === 409) kind = 'conflict';
  else if (status === 400 || status === 422) kind = 'invalid';
  else if (status === 429) kind = 'rate_limited';
  // Denied responses never surface the server message: it could disclose
  // whether a protected record exists.
  const message =
    kind === 'denied'
      ? 'Not available to you.'
      : (envelope.message ?? 'The request failed.');
  return new ScheduleApiError(kind, code, message, status, correlationId);
}

/** Unwraps either a bare payload or the `{ success, data }` envelope. */
export function unwrap<T>(payload: unknown): T {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'success' in payload &&
    'data' in payload
  ) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

/** A fresh client intent identity for one user-initiated mutation. */
export function newIntentId(): string {
  return crypto.randomUUID();
}

export async function getJson<T>(
  url: string,
  params?: Record<string, string | undefined>,
): Promise<T> {
  try {
    const { data } = await backendApi.get(url, { params });
    return unwrap<T>(data);
  } catch (error) {
    throw toScheduleApiError(error);
  }
}

/**
 * POST an effectful mutation. The body carries `intent_id`; the same value is
 * sent as `Idempotency-Key` for the shared IdempotencyInterceptor. Callers keep
 * the intent id for a retry of the same user action so a replay deduplicates.
 */
export async function postIntent<T>(
  url: string,
  intentId: string,
  body: Record<string, unknown> = {},
): Promise<T> {
  try {
    const { data } = await backendApi.post(
      url,
      { ...body, intent_id: intentId },
      { headers: { 'Idempotency-Key': intentId } },
    );
    return unwrap<T>(data);
  } catch (error) {
    throw toScheduleApiError(error);
  }
}

export function asArray<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  const nested = (payload as { data?: unknown } | null)?.data;
  return Array.isArray(nested) ? (nested as T[]) : [];
}
