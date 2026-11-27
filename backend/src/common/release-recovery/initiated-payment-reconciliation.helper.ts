/**
 * FR-007 / US-11.3 (`BP-BLUEPRINT-0386-R02-AC-001`).
 *
 * When operation metadata is removed or a profile is revoked/suspended (or the
 * control plane is unavailable) during an initiated payment, every new business
 * effect is denied. Only a narrowly authorized reconciliation of an EXISTING
 * initiated payment is allowed (ADR-007 s.9): it is identified by an existing
 * payment id and intent id, belongs to the same tenant and school, was admitted
 * before the fence, and may only observe or record the one factual outcome. It
 * never initiates a charge, message, export or grant and never mints an
 * effect id. The reconciliation operation ids come from the catalogue (LB-09,
 * not yet assigned), so the default allowlist is empty and everything is denied.
 * Pure and NON-ACTIVATING; money is never touched here.
 */
import { isNonEmptyString, parseInstant } from './release-recovery.types';

export type ProfileAuthorityCondition =
  | 'ACTIVE'
  | 'OPERATION_METADATA_REMOVED'
  | 'PROFILE_REVOKED'
  | 'PROFILE_SUSPENDED'
  | 'CONTROL_PLANE_UNAVAILABLE';

/** The only actions a reconciliation may take; none creates a new effect. */
export const RECONCILIATION_ACTIONS = Object.freeze([
  'AUTHENTICATE_LATE_CALLBACK',
  'QUERY_PROVIDER_STATUS',
  'RECORD_FACTUAL_OUTCOME',
  'RELEASE_OR_RETAIN_RESERVATION',
  'NOTIFY_INCIDENT_PATH',
] as const);
export type ReconciliationAction = (typeof RECONCILIATION_ACTIONS)[number];

export type PaymentRecoveryRequest =
  | { readonly kind: 'NEW_BUSINESS_EFFECT'; readonly operation_id: string }
  | {
      readonly kind: 'RECONCILE_INITIATED_PAYMENT';
      readonly operation_id: string;
      readonly payment_id: string;
      readonly intent_id: string;
      readonly tenant_id: string;
      readonly school_id: string;
      readonly action: ReconciliationAction;
    };

/** The existing payment as read by the caller with tenant AND school predicates. */
export interface ExistingInitiatedPayment {
  readonly payment_id: string;
  readonly intent_id: string;
  readonly tenant_id: string;
  readonly school_id: string;
  readonly status:
    'INITIATED' | 'PENDING_PROVIDER' | 'SETTLED' | 'FAILED' | 'CANCELLED';
  /** Durable admission instant of the original effect. */
  readonly admitted_at: string;
}

export interface PaymentRecoveryContext {
  readonly condition: ProfileAuthorityCondition;
  /** Instant the suspension/revocation fence was committed. */
  readonly fence_at: string | null;
  readonly existing_payment: ExistingInitiatedPayment | null;
  /** Catalogued reconciliation operation ids; empty until LB-09 assigns them. */
  readonly authorized_reconciliation_operation_ids?: readonly string[];
}

export type PaymentRecoveryRefusal =
  | 'REQUEST_MALFORMED'
  | 'NEW_BUSINESS_EFFECT_DENIED'
  | 'RECONCILIATION_OPERATION_NOT_AUTHORIZED'
  | 'RECONCILIATION_ACTION_NOT_ALLOWED'
  | 'PAYMENT_NOT_FOUND'
  | 'PAYMENT_IDENTITY_MISMATCH'
  | 'PAYMENT_SCOPE_MISMATCH'
  | 'PAYMENT_ALREADY_FINAL'
  | 'FENCE_UNKNOWN'
  | 'PAYMENT_ADMITTED_AFTER_FENCE';

export type PaymentRecoveryDecision =
  | { readonly outcome: 'DEFER_TO_ORDINARY_ADMISSION' }
  | { readonly outcome: 'DENIED'; readonly refusal: PaymentRecoveryRefusal }
  | {
      readonly outcome: 'RECONCILIATION_ALLOWED';
      readonly payment_id: string;
      readonly intent_id: string;
      readonly action: ReconciliationAction;
      readonly creates_new_effect: false;
      readonly new_effect_id: null;
    };

const OPEN_STATUSES = new Set(['INITIATED', 'PENDING_PROVIDER']);

function deny(refusal: PaymentRecoveryRefusal): PaymentRecoveryDecision {
  return Object.freeze({ outcome: 'DENIED' as const, refusal });
}

export function decideInitiatedPaymentRecovery(
  request: PaymentRecoveryRequest,
  context: PaymentRecoveryContext,
): PaymentRecoveryDecision {
  if (!request || !context || !isNonEmptyString(request.operation_id)) {
    return deny('REQUEST_MALFORMED');
  }
  // While authority is healthy this helper decides nothing; ordinary
  // per-operation admission (features 15/53) does.
  if (context.condition === 'ACTIVE') {
    return Object.freeze({ outcome: 'DEFER_TO_ORDINARY_ADMISSION' as const });
  }
  if (request.kind !== 'RECONCILE_INITIATED_PAYMENT') {
    return deny('NEW_BUSINESS_EFFECT_DENIED');
  }
  if (
    !isNonEmptyString(request.payment_id) ||
    !isNonEmptyString(request.intent_id) ||
    !isNonEmptyString(request.tenant_id) ||
    !isNonEmptyString(request.school_id)
  ) {
    return deny('REQUEST_MALFORMED');
  }
  const allowlist = context.authorized_reconciliation_operation_ids ?? [];
  if (!allowlist.includes(request.operation_id)) {
    return deny('RECONCILIATION_OPERATION_NOT_AUTHORIZED');
  }
  if (!(RECONCILIATION_ACTIONS as readonly string[]).includes(request.action)) {
    return deny('RECONCILIATION_ACTION_NOT_ALLOWED');
  }

  const payment = context.existing_payment;
  if (!payment) return deny('PAYMENT_NOT_FOUND');
  if (
    payment.payment_id !== request.payment_id ||
    payment.intent_id !== request.intent_id
  ) {
    return deny('PAYMENT_IDENTITY_MISMATCH');
  }
  if (
    payment.tenant_id !== request.tenant_id ||
    payment.school_id !== request.school_id
  ) {
    return deny('PAYMENT_SCOPE_MISMATCH');
  }
  if (!OPEN_STATUSES.has(payment.status)) return deny('PAYMENT_ALREADY_FINAL');

  const fence = parseInstant(context.fence_at);
  const admitted = parseInstant(payment.admitted_at);
  if (fence === null || admitted === null) return deny('FENCE_UNKNOWN');
  if (admitted >= fence) return deny('PAYMENT_ADMITTED_AFTER_FENCE');

  return Object.freeze({
    outcome: 'RECONCILIATION_ALLOWED' as const,
    payment_id: payment.payment_id,
    intent_id: payment.intent_id,
    action: request.action,
    creates_new_effect: false as const,
    new_effect_id: null,
  });
}
