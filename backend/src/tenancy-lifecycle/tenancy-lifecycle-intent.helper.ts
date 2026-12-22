import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** Stable digest of the semantic request bound to an intent_id. */
export function lifecycleRequestDigest(
  operation: string,
  fields: Record<string, unknown>,
): string {
  const ordered = Object.keys(fields)
    .sort()
    .map((key) => [key, fields[key] ?? null]);
  return createHash('sha256')
    .update(JSON.stringify([operation, ordered]))
    .digest('hex');
}

/**
 * A stored row for this intent is a replay: the same digest returns the stored
 * row, a different digest is a reused key and is refused (no second effect).
 */
export function replayOrRefuse<T extends { request_digest: string }>(
  stored: T | null,
  digest: string,
): T | null {
  if (!stored) return null;
  if (stored.request_digest !== digest) {
    throw new DomainException(
      ErrorCode.LIFECYCLE_INTENT_CONFLICT,
      'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    );
  }
  return stored;
}

/** Minimal writer boundary also implemented by the practice SQL transaction. */
export interface LifecycleAuditDatabase {
  audit_logs: {
    create(input: {
      data: Prisma.audit_logsUncheckedCreateInput;
    }): Promise<unknown>;
  };
}

/** Audit fact written in the same transaction as the transition (no payload). */
export async function writeLifecycleAudit(
  tx: LifecycleAuditDatabase,
  fact: {
    tenantId: string;
    actorUserId: string | null;
    action: string;
    resourceType: string;
    resourceId: string;
    changes: Prisma.InputJsonValue;
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: fact.tenantId,
      user_id: fact.actorUserId,
      action: fact.action,
      resource_type: fact.resourceType,
      resource_id: fact.resourceId,
      changes: fact.changes,
      status: 'success',
    },
  });
}

/** Unique-violation on an intent or namespace constraint (concurrent twin). */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
