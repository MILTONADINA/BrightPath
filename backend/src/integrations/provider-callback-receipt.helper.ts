/**
 * Feature 55 FR-004 / FR-005 - pure receipt decisions.
 *
 * The receipt is the durable fact committed BEFORE the acknowledgement. These
 * functions decide, from the existing receipt (if any) and the verified
 * delivery, what the single transaction must do:
 * - new event                 -> insert RECEIVED receipt (no effect in V1);
 * - same event, same bytes    -> DUPLICATE: acknowledge with retained result;
 * - same event, other bytes   -> CONFLICT: record reconciliation, never apply;
 * - byte-identical redelivery of an already-seen signed delivery when the
 *   contract says redeliveries re-sign -> replay: deny (no durable change).
 */
import type { ProviderOperationContract } from './provider-callback-contract.helper';
import type { ProviderCallbackKey } from './provider-callback-verifier.helper';

export const PROVIDER_CALLBACK_RECEIPT_STATES = [
  'RECEIVED',
  'APPLIED',
  'DUPLICATE',
  'CONFLICT',
  'RECONCILED',
  'REJECTED_LATE',
] as const;
export type ProviderCallbackReceiptState =
  (typeof PROVIDER_CALLBACK_RECEIPT_STATES)[number];

/** States an operator may record; reconciliation never applies an effect. */
export const PROVIDER_CALLBACK_RECONCILE_OUTCOMES = [
  'RECONCILED',
  'REJECTED_LATE',
] as const;
export type ProviderCallbackReconcileOutcome =
  (typeof PROVIDER_CALLBACK_RECONCILE_OUTCOMES)[number];

/** Bounded list of delivery nonces retained per receipt. */
export const MAX_RETAINED_DELIVERY_NONCES = 16;

export interface ExistingReceiptFacts {
  rawBodySha256: string;
  deliveryNonces: readonly string[];
}

export type ReceiptDecision =
  | { kind: 'insert' }
  | { kind: 'duplicate' }
  | { kind: 'conflict' }
  | { kind: 'replay' };

export function decideReceipt(
  contract: ProviderOperationContract,
  existing: ExistingReceiptFacts | null,
  delivery: { rawBodySha256: string; deliveryNonceSha256: string },
): ReceiptDecision {
  if (!existing) return { kind: 'insert' };
  if (
    contract.redeliveryResigns &&
    existing.deliveryNonces.includes(delivery.deliveryNonceSha256)
  ) {
    return { kind: 'replay' };
  }
  return existing.rawBodySha256 === delivery.rawBodySha256
    ? { kind: 'duplicate' }
    : { kind: 'conflict' };
}

export function appendDeliveryNonce(
  nonces: readonly string[],
  nonce: string,
): string[] {
  return [...nonces, nonce].slice(-MAX_RETAINED_DELIVERY_NONCES);
}

const SAFE_SCALAR = /^[A-Za-z0-9_.:\- ]{0,64}$/;

/**
 * Retained result: only the contract's allowlisted top-level scalar fields,
 * each bounded and character-restricted, so payer names, phone numbers,
 * emails and free text are never retained. An unparsable body retains `{}`.
 */
export function retainedResultFrom(
  contract: ProviderOperationContract,
  rawBody: Buffer,
): Record<string, string | number | boolean> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return {};
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const out: Record<string, string | number | boolean> = {};
  for (const field of contract.retainedResultFields) {
    const value = (parsed as Record<string, unknown>)[field];
    if (
      typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value))
    ) {
      out[field] = value;
    } else if (
      typeof value === 'string' &&
      SAFE_SCALAR.test(value) &&
      !value.includes('@')
    ) {
      out[field] = value;
    }
  }
  return out;
}

/** Provider-appropriate acknowledgement body (same shape new or duplicate). */
export function acknowledgementBody(
  state: ProviderCallbackReceiptState,
  retained: unknown,
): { received: true; state: ProviderCallbackReceiptState; result: unknown } {
  return { received: true, state, result: retained ?? {} };
}

/**
 * Key custody port. Secrets live with the provider adapter, never in this
 * module, the database or logs. The default adapter holds NO keys, so every
 * callback is rejected until a reviewed adapter is bound (no live keys).
 */
export interface ProviderCallbackKeyPort {
  resolveKeys(
    providerOperation: string,
    providerAccountRef: string,
    environment: string,
    keyRefs: readonly string[],
  ): Promise<readonly ProviderCallbackKey[]>;
}

export const PROVIDER_CALLBACK_KEY_PORT = Symbol('PROVIDER_CALLBACK_KEY_PORT');

export class NoProviderCallbackKeys implements ProviderCallbackKeyPort {
  resolveKeys(): Promise<readonly ProviderCallbackKey[]> {
    return Promise.resolve([]);
  }
}

/**
 * Release-profile admission port for callback operations. The default admits
 * nothing (no signed profile exists; ADR-007 Proposed).
 */
export interface ProviderCallbackProfilePort {
  admits(providerOperation: string, contractVersion: number): boolean;
}

export const PROVIDER_CALLBACK_PROFILE_PORT = Symbol(
  'PROVIDER_CALLBACK_PROFILE_PORT',
);

export class NoProviderCallbackProfile implements ProviderCallbackProfilePort {
  admits(): boolean {
    return false;
  }
}
