/**
 * Feature 75 payment-operations read API and page-state helpers (portal).
 *
 * Reads only: GET /finance/operations (keyset, at most 100 per page). Every
 * provider operation is DISABLED in release 1 (O-19-3), so this module has no
 * initiation, approval, reconcile or retry call and no enable flag. Status is
 * always the backend record; the browser never talks to a provider.
 */
import axios from 'axios';
import { backendApi } from '@/lib/api/backend-api-client';

export const PAYMENT_OPERATIONS_PAGE_SIZE = 25;
export const PAYMENT_OPERATIONS_MAX_PAGE_SIZE = 100;

export const OPERATION_TYPES = ['MANDATE', 'PAYOUT', 'PROMPT', 'TOKENIZE'] as const;
export type PaymentOperationType = (typeof OPERATION_TYPES)[number];

export const OPERATION_STATES = [
  'REQUESTED',
  'AWAITING_PROVIDER',
  'INDETERMINATE',
  'SUCCEEDED',
  'FAILED',
  'REVOKED',
] as const;
export type PaymentOperationState = (typeof OPERATION_STATES)[number];

/** Wire shape of ProviderOperationViewDto (backend/src/finance/dto). */
export interface PaymentOperation {
  id: string;
  intent_id: string;
  operation: PaymentOperationType;
  organization_id: string;
  state: PaymentOperationState;
  effect_id: string | null;
  provider_reference: string | null;
  amount_minor: string | null;
  currency: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentOperationsPage {
  items: PaymentOperation[];
  next_cursor: string | null;
}

export const OPERATION_TYPE_LABELS: Readonly<Record<PaymentOperationType, string>> = {
  MANDATE: 'Recurring mandate',
  PAYOUT: 'Payout',
  PROMPT: 'Mobile payment prompt',
  TOKENIZE: 'Card tokenization',
};

/** Unknown outcome: never actionable until the backend reconciles it. */
export function isUnknownOutcome(state: PaymentOperationState): boolean {
  return state === 'INDETERMINATE';
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isOperation(value: unknown): value is PaymentOperation {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' && UUID.test(value.id) &&
    typeof value.intent_id === 'string' &&
    (OPERATION_TYPES as readonly unknown[]).includes(value.operation) &&
    typeof value.organization_id === 'string' &&
    (OPERATION_STATES as readonly unknown[]).includes(value.state) &&
    isNullableString(value.effect_id) &&
    isNullableString(value.provider_reference) &&
    // Money must arrive as a string (INV-MONEY-002); a JSON number is rejected.
    isNullableString(value.amount_minor) &&
    isNullableString(value.currency) &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string'
  );
}

export class PaymentOperationsShapeError extends Error {
  constructor() {
    super('The server returned an unexpected payment-operations response');
    this.name = 'PaymentOperationsShapeError';
  }
}

/** Validate the wire page; an item from another school is a shape error. */
export function assertOperationsPage(
  body: unknown,
  organizationId: string,
): PaymentOperationsPage {
  if (!isRecord(body) || !Array.isArray(body.items) || !isNullableString(body.next_cursor)) {
    throw new PaymentOperationsShapeError();
  }
  if (body.items.length > PAYMENT_OPERATIONS_MAX_PAGE_SIZE) throw new PaymentOperationsShapeError();
  const items = body.items.map((item) => {
    if (!isOperation(item) || item.organization_id !== organizationId) {
      throw new PaymentOperationsShapeError();
    }
    return item;
  });
  if (body.next_cursor !== null && !UUID.test(body.next_cursor)) throw new PaymentOperationsShapeError();
  return { items, next_cursor: body.next_cursor };
}

export function clampPageSize(limit: number): number {
  if (!Number.isInteger(limit) || limit < 1) return PAYMENT_OPERATIONS_PAGE_SIZE;
  return Math.min(limit, PAYMENT_OPERATIONS_MAX_PAGE_SIZE);
}

export async function fetchPaymentOperationsPage(
  organizationId: string,
  cursor: string | null,
  limit: number = PAYMENT_OPERATIONS_PAGE_SIZE,
): Promise<PaymentOperationsPage> {
  const params: Record<string, string | number> = {
    organization_id: organizationId,
    limit: clampPageSize(limit),
  };
  if (cursor) params.cursor = cursor;
  const response = await backendApi.get<unknown>('/finance/operations', { params });
  return assertOperationsPage(response.data, organizationId);
}

// ---------------------------------------------------------------------------
// Failure classification. Clients discriminate by error CODE (features
// README cross-spec convention 6); HTTP status is only a fail-closed fallback
// for a 403 that carries no recognised code.
// ---------------------------------------------------------------------------

export const DISABLED_OPERATION_CODES: readonly string[] = [
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
];

export const DENIED_CODES: readonly string[] = [
  'FORBIDDEN',
  'PROVIDER.OPERATION.NOT_ADMITTED',
  'PROVIDER.ACCOUNT.MISMATCH',
];

export type PaymentOperationsFailure =
  | { kind: 'disabled' }
  | { kind: 'denied' }
  | { kind: 'error'; correlationId: string | null };

function errorCodeOf(data: unknown): string | null {
  if (!isRecord(data)) return null;
  if (isRecord(data.error) && typeof data.error.code === 'string') return data.error.code;
  return typeof data.code === 'string' ? data.code : null;
}

function correlationIdOf(headers: unknown): string | null {
  if (!isRecord(headers)) return null;
  const getter = (headers as { get?: unknown }).get;
  const raw = typeof getter === 'function'
    ? (getter as (name: string) => unknown).call(headers, 'x-request-id')
    : headers['x-request-id'];
  return typeof raw === 'string' && raw.length > 0 ? raw : null;
}

export function classifyPaymentOperationsError(error: unknown): PaymentOperationsFailure {
  if (!axios.isAxiosError(error) || !error.response) {
    return { kind: 'error', correlationId: null };
  }
  const code = errorCodeOf(error.response.data);
  if (code !== null && DISABLED_OPERATION_CODES.includes(code)) return { kind: 'disabled' };
  if (code !== null && DENIED_CODES.includes(code)) return { kind: 'denied' };
  if (error.response.status === 403) return { kind: 'denied' };
  return { kind: 'error', correlationId: correlationIdOf(error.response.headers) };
}
