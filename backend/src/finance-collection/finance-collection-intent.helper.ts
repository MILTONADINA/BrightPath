import { createHash } from 'node:crypto';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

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
  const canonical = Object.keys(fields)
    .sort()
    .map((key) => [key, fields[key] ?? null]);
  return createHash('sha256')
    .update(JSON.stringify([operation, canonical]))
    .digest('hex');
}

/** Replay an already-committed intent or refuse a reused intent id. */
export function assertSameIntent(
  storedDigest: string,
  requestDigest: string,
): void {
  if (storedDigest !== requestDigest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent id was already used for a different request',
    });
  }
}

/** Separation of duties: the deciding actor is never the requesting actor. */
export function assertDistinctActor(requestedBy: string, actorId: string) {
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
 * opaque identifiers only: no amount, reason or personal data.
 */
export function writeAdjustmentAudit(
  tx: Prisma.TransactionClient,
  fact: {
    tenantId: string;
    actorId: string;
    resourceType: 'FinanceWaiver' | 'FinancePaymentDispute';
    resourceId: string;
    action: string;
  },
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: fact.tenantId,
      user_id: fact.actorId,
      action: fact.action,
      resource_type: fact.resourceType,
      resource_id: fact.resourceId,
      status: 'success',
    },
  });
}
