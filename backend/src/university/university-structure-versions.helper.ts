import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { TertiaryLeafScope } from './university-tertiary-scope.helper';
import { scalarText } from '../common/scalar-text.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

/**
 * Shared primitives for feature 62 FR-016..FR-019 services: intent digests,
 * explicit version conflicts, chain locks, in-transaction audit and keyset
 * pages. Every statement that uses them already carries the tenant + leaf +
 * resource predicates from university-tertiary-scope.helper.ts.
 */

export const TERTIARY_PAGE_MAX = 100;
export const TERTIARY_PAGE_DEFAULT = 25;

const logger = new Logger('TertiaryVersions');

/** Stable digest of the semantic request an intent first carried. */
export function tertiaryIntentDigest(
  operation: string,
  scope: TertiaryLeafScope,
  payload: Record<string, unknown>,
): string {
  const canonical = JSON.stringify(
    { operation, tenant: scope.tenantId, leaf: scope.organizationId, payload },
    (_key, value: unknown) =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(
            Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
              a.localeCompare(b),
            ),
          )
        : value,
  );
  return createHash('sha256').update(canonical).digest('hex');
}

/** 409: stale base, concurrent supersession, or an already-final transition. */
export function versionConflict(
  message: string,
  details?: Record<string, unknown>,
): DomainException {
  logger.warn(JSON.stringify({ event: 'version_conflict' }));
  return new DomainException(
    ErrorCode.TERTIARY_VERSION_CONFLICT,
    message,
    details,
  );
}

/** 409: the same intent id was already used for a different request. */
export function tertiaryIntentConflict(): DomainException {
  return new DomainException(
    ErrorCode.TERTIARY_INTENT_CONFLICT,
    'This intent was already used for a different request',
  );
}

/** 422: the structure rule refuses the requested shape. */
export function structureRefusal(
  message: string,
  reason: string,
): DomainException {
  return new DomainException(ErrorCode.TERTIARY_STRUCTURE_INVALID, message, {
    reason,
  });
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/** A database CHECK or trigger refusal (SQLSTATE 23514). */
export function isCheckViolation(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2004') return true;
    if (error.code === 'P2010') return scalarText(error.meta?.code) === '23514';
  }
  const message = error instanceof Error ? error.message : '';
  return message.includes('23514') || message.includes('check constraint');
}

/**
 * Serialize writers of one version chain inside the current transaction. The
 * unique (organization_id, stable_id, version_no) and successor keys are the
 * backstop; the lock makes the loser see the new head and answer 409.
 */
export async function lockVersionChain(
  tx: Prisma.TransactionClient,
  table: string,
  organizationId: string,
  stableId: string,
): Promise<void> {
  const key = `${table}:${organizationId}:${stableId}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
}

/** Audit row written in the SAME transaction as the effect it records. */
export async function auditTertiary(
  tx: Prisma.TransactionClient,
  scope: TertiaryLeafScope,
  action: string,
  resourceType: string,
  resourceId: string,
  changes: Record<string, unknown> = {},
): Promise<void> {
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: scope.tenantId,
      user_id: scope.actorId,
      school_id: scope.organizationId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      changes: changes as Prisma.InputJsonValue,
      status: 'success',
    },
  });
}

export function boundedTertiaryLimit(limit?: number): number {
  if (!limit || !Number.isInteger(limit) || limit < 1)
    return TERTIARY_PAGE_DEFAULT;
  return Math.min(limit, TERTIARY_PAGE_MAX);
}

/** Keyset page over version_no DESC; cursor is the last version_no returned. */
export function versionPage<T extends { version_no: number }>(
  rows: T[],
  limit: number,
) {
  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit);
  return {
    data,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore ? String(data.at(-1)?.version_no ?? '') : null,
    },
  };
}

/** Keyset page over (created_at DESC, id DESC); cursor is the last id. */
export function idPage<T extends { id: string }>(rows: T[], limit: number) {
  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit);
  return {
    data,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore ? (data.at(-1)?.id ?? null) : null,
    },
  };
}
