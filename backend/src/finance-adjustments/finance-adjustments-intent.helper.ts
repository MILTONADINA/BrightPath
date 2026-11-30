import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';

/**
 * FR-003 durable idempotency for ZERO_OR_ONE operations.
 *
 * Every fact row stores its `intent_id` (unique per tenant) and the semantic
 * digest of (catalogue operation, tenant, school, actor, canonical body). A
 * retry with the same intent and digest returns the committed fact unchanged;
 * the same intent with a different digest is refused with 409 and can never
 * overwrite the committed record (BP-BLUEPRINT-0258-R01-AC-001 replay clause).
 */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.keys(value as Record<string, unknown>)
      .filter((k) => k !== 'intent_id')
      .sort()
      .reduce<Record<string, unknown>>((acc, k) => {
        acc[k] = canonical((value as Record<string, unknown>)[k]);
        return acc;
      }, {});
  }
  return value;
}

export function semanticDigest(
  principal: FinanceAdjustmentsPrincipal,
  body: unknown,
  subject = '',
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        principal.operationId,
        principal.tenantId,
        principal.organizationId,
        principal.actorId,
        subject,
        canonical(body),
      ]),
    )
    .digest('hex');
}

/** Compare a previously committed fact's digest with the retry's digest. */
export function assertReplayMatches(
  committed: { request_digest: string },
  digest: string,
): void {
  if (committed.request_digest !== digest) {
    throw new DomainException(
      ErrorCode.FINANCE_INTENT_REUSED,
      'This intent was already used for a different request',
    );
  }
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * Run `commit`; when it loses a unique race (same intent or same reference
 * committed concurrently) re-read the winner and replay it, or refuse.
 */
export async function commitOnce<T extends { request_digest: string }>(
  digest: string,
  findExisting: () => Promise<T | null>,
  commit: () => Promise<T>,
  conflictCode: ErrorCode = ErrorCode.FINANCE_REFERENCE_CONFLICT,
): Promise<{ fact: T; replayed: boolean }> {
  const prior = await findExisting();
  if (prior) {
    assertReplayMatches(prior, digest);
    return { fact: prior, replayed: true };
  }
  try {
    return { fact: await commit(), replayed: false };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const winner = await findExisting();
    if (winner) {
      assertReplayMatches(winner, digest);
      return { fact: winner, replayed: true };
    }
    throw new DomainException(
      conflictCode,
      'A conflicting fact already exists',
    );
  }
}

/** FR-004: one audit fact in the same transaction, opaque identifiers only. */
export async function writeFinanceAdjustmentsAudit(
  tx: Prisma.TransactionClient,
  principal: FinanceAdjustmentsPrincipal,
  action: string,
  resourceType: string,
  resourceId: string,
  intentId: string,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: principal.tenantId,
      user_id: principal.actorId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      status: 'success',
      changes: {
        operation_id: principal.operationId,
        intent_id: intentId,
        organization_id: principal.organizationId,
      },
    },
  });
}

/**
 * A read that discloses finance-derived data to a non-finance actor (a referral
 * recipient or a sponsor): one audit fact per disclosure, opaque identifiers
 * only. A read has no intent id, so none is recorded.
 */
export async function writeFinanceAdjustmentsReadAudit(
  db: Prisma.TransactionClient,
  principal: FinanceAdjustmentsPrincipal,
  action: string,
  resourceType: string,
  resourceId: string,
): Promise<void> {
  await db.audit_logs.create({
    data: {
      tenant_id: principal.tenantId,
      user_id: principal.actorId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      status: 'success',
      changes: {
        operation_id: principal.operationId,
        organization_id: principal.organizationId,
      },
    },
  });
}

/**
 * The same read audit for a page: one fact per disclosed resource (the
 * module's one-fact-per-disclosure convention), in one statement so the page
 * is audited whole or the call fails. "Who read X, when" holds for every id.
 */
export async function writeFinanceAdjustmentsReadAudits(
  db: Prisma.TransactionClient,
  principal: FinanceAdjustmentsPrincipal,
  action: string,
  resourceType: string,
  resourceIds: readonly string[],
): Promise<void> {
  if (resourceIds.length === 0) return;
  await db.audit_logs.createMany({
    data: resourceIds.map((resourceId) => ({
      tenant_id: principal.tenantId,
      user_id: principal.actorId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      status: 'success',
      changes: {
        operation_id: principal.operationId,
        organization_id: principal.organizationId,
      },
    })),
  });
}
