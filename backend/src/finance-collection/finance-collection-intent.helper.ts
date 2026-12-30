import type { AuditLogWithFactTx } from '../audit/integrity/audit-legacy-with-fact.helper';
import { ConflictException, HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { canonicalSemanticDigest } from './contracts/semantic-digest.helper';
import { appendAuditFact } from '../audit/integrity/audit-fact-writer.helper';
import { userMutationFact } from '../audit/integrity/user-mutation-fact.helper';

/** Exact two-place decimal money string; never a float (FR-009). */
export const FINANCE_EXACT_MONEY_PATTERN = /^(0|[1-9]\d{0,12})\.\d{2}$/;
/** ISO 4217 alphabetic code; no compiled-in default currency is applied. */
export const FINANCE_CURRENCY_PATTERN = /^[A-Z]{3}$/;

export function exactMoney(value: string): Prisma.Decimal {
  if (!FINANCE_EXACT_MONEY_PATTERN.test(value)) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Amount must be an exact decimal string with two places',
    );
  }
  const amount = new Prisma.Decimal(value);
  if (amount.lte(0)) {
    throw new DomainException(
      ErrorCode.PAYMENT_INVALID_AMOUNT,
      'Amount must be greater than zero',
    );
  }
  return amount;
}

/**
 * Semantic digest of the authorized request (FR-003). A retry with the same
 * intent id and digest replays the committed effect; the same intent id with a
 * different digest is a conflict, never a second effect.
 */
export function semanticDigest(
  operation: string,
  fields: Record<string, string | null | undefined>,
): string {
  // Byte-identical to the original flat encoding (contracts/semantic-digest).
  return canonicalSemanticDigest(operation, fields);
}

export const IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST =
  'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST';

/** Replay an already-committed intent or refuse a reused intent id. */
export function assertSameIntent(
  storedDigest: string | null | undefined,
  requestDigest: string,
): void {
  // A stored row without a digest cannot prove it is the same request: refuse.
  if (!storedDigest || storedDigest !== requestDigest) {
    throw new ConflictException({
      code: IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      message: 'This intent id was already used for a different request',
    });
  }
}

/**
 * FR-003: the outcome class of one intent. Only an explicitly committed state
 * is success; an explicitly refused state is a refusal; anything else
 * (reserved, pending, indeterminate, null, a state this code does not know)
 * is indeterminate and is never reported as success.
 */
export type FinanceIntentOutcome = 'COMMITTED' | 'REFUSED' | 'INDETERMINATE';

export function classifyIntentOutcome(
  state: string | null | undefined,
  states: {
    committed: readonly string[];
    refused?: readonly string[];
  },
): FinanceIntentOutcome {
  if (typeof state !== 'string' || state.length === 0) return 'INDETERMINATE';
  if (states.committed.includes(state)) return 'COMMITTED';
  if (states.refused?.includes(state)) return 'REFUSED';
  return 'INDETERMINATE';
}

/** The response body of an outcome the server cannot yet prove. */
export interface FinanceIndeterminateOutcome {
  state: 'indeterminate';
  committed: false;
  intent_id: string;
  effect_id: string | null;
  /** The only safe next step: retry this same intent, or reconcile. */
  next: 'RETRY_SAME_INTENT' | 'RECONCILE';
}

export function indeterminateOutcome(
  intentId: string,
  effectId: string | null,
  next: FinanceIndeterminateOutcome['next'] = 'RETRY_SAME_INTENT',
): FinanceIndeterminateOutcome {
  return {
    state: 'indeterminate',
    committed: false,
    intent_id: intentId,
    effect_id: effectId,
    next,
  };
}

/**
 * Replay decision for an intent already seen (FR-003). Same digest: the
 * stored effect is returned (or its indeterminate outcome when the stored
 * state is not conclusive). Different digest: refused with
 * IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST. Never a second effect.
 */
export function replayIntent<T>(
  stored: {
    semantic_digest: string | null;
    state?: string | null;
    effect_id?: string | null;
  },
  requestDigest: string,
  args: {
    intentId: string;
    committed: readonly string[];
    refused?: readonly string[];
    present: () => T;
  },
): T | FinanceIndeterminateOutcome {
  assertSameIntent(stored.semantic_digest, requestDigest);
  if (stored.state === undefined) return args.present();
  const outcome = classifyIntentOutcome(stored.state, args);
  if (outcome === 'INDETERMINATE') {
    return indeterminateOutcome(
      args.intentId,
      stored.effect_id ?? null,
      'RECONCILE',
    );
  }
  return args.present();
}

/**
 * Runs one effect whose commit may be unknowable (a provider call, a
 * connection lost after COMMIT was sent). A known refusal (an HttpException,
 * raised before any effect) is rethrown unchanged. Any other failure means the
 * effect may have happened, so it is reported as indeterminate under the same
 * intent, never as success and never as a clean failure that invites a new
 * intent.
 */
export async function runWithUnknownOutcome<T>(
  intentId: string,
  effectId: string | null,
  effect: () => Promise<T>,
  onUnknown?: (error: unknown) => void,
): Promise<T | FinanceIndeterminateOutcome> {
  try {
    return await effect();
  } catch (error) {
    if (error instanceof HttpException) throw error;
    onUnknown?.(error);
    return indeterminateOutcome(
      intentId,
      effectId,
      effectId ? 'RECONCILE' : 'RETRY_SAME_INTENT',
    );
  }
}

export function isIndeterminateOutcome(
  value: unknown,
): value is FinanceIndeterminateOutcome {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { state?: unknown }).state === 'indeterminate' &&
    (value as { committed?: unknown }).committed === false
  );
}

/**
 * Separation of duties: the deciding actor is never the requesting actor. The
 * requester column is nullable, so an unrecorded requester cannot be proven
 * distinct and the decision is refused (fail closed).
 */
export function assertDistinctActor(
  requestedBy: string | null | undefined,
  actorId: string,
) {
  if (!requestedBy) {
    throw new DomainException(
      ErrorCode.FINANCE_SEPARATION_OF_DUTIES,
      'The requester of this adjustment is not recorded and cannot be decided',
    );
  }
  if (requestedBy === actorId) {
    throw new DomainException(
      ErrorCode.FINANCE_SEPARATION_OF_DUTIES,
      'The requester of this adjustment cannot also decide it',
    );
  }
}

/** One currency per comparison; currencies are never summed or converted. */
export function assertSameCurrency(
  expected: string | null | undefined,
  actual: string,
): void {
  if (!expected || expected !== actual) {
    throw new DomainException(
      ErrorCode.FINANCE_CURRENCY_MISMATCH,
      'The currency does not match the source record',
    );
  }
}

export function assertWithinHeadroom(
  headroom: Prisma.Decimal,
  amount: Prisma.Decimal,
): void {
  if (amount.gt(headroom)) {
    throw new DomainException(
      ErrorCode.FINANCE_HEADROOM_EXCEEDED,
      'The amount exceeds the remaining headroom of the source record',
    );
  }
}

/**
 * Audit fact written on the effect's own transaction (FR-004). It carries
 * opaque identifiers only: no amount, reason or personal data. Beside the
 * legacy row it appends the chained MUTATION fact for `operation` in the same
 * transaction (feature 15 FR-002/FR-003), so a failed fact fails the effect.
 */
export async function writeAdjustmentAudit(
  tx: AuditLogWithFactTx,
  fact: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    resourceType: 'FinanceWaiver' | 'FinancePaymentDispute';
    resourceId: string;
    action: string;
    operation: string;
    intentId: string;
  },
) {
  const row = await tx.audit_logs.create({
    data: {
      tenant_id: fact.tenantId,
      user_id: fact.actorId,
      action: fact.action,
      resource_type: fact.resourceType,
      resource_id: fact.resourceId,
      status: 'success',
    },
  });
  await appendAuditFact(
    tx,
    userMutationFact({
      tenantId: fact.tenantId,
      organizationId: fact.organizationId,
      operation: fact.operation,
      actorId: fact.actorId,
      intentId: fact.intentId,
      targetRef: `${fact.resourceType}:${fact.resourceId}`,
    }),
  );
  return row;
}
