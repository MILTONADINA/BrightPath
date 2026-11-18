import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { canonicalJson } from '../attendance/attendance-intent.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';

/**
 * Shared scope, intent, audit and refusal helpers for the record kinds of
 * features/feature-31-record-boundaries.md that live under
 * backend/src/record-boundaries (US-31.4, US-31.6, US-31.7, US-31.8, FR-016).
 */

export const RECORD_BOUNDARIES_FEATURE = 'Record boundaries';

/** Lists never return more than this many rows per page. */
export const RECORD_BOUNDARY_PAGE_MAX = 100;

export type RecordBoundaryDb = Prisma.TransactionClient;

/** sha256 hex of the canonical JSON form of a value. */
export function recordDigest(value: unknown): string {
  return createHash('sha256').update(canonicalJson(value)).digest('hex');
}

/**
 * Effect-defining digest of a request: every field except the intent id, bound to
 * the operation and to the record the request targets (path parameters).
 */
export function recordIntentDigest(
  operation: string,
  dto: object,
  target: Record<string, string> = {},
): string {
  const { intent_id: _ignored, ...effect } = dto as Record<string, unknown>;
  return recordDigest({ operation, target, effect });
}

/** A replayed intent must carry the same effect; otherwise the key was reused. */
export function assertSameRecordIntent(
  stored: string | null,
  digest: string,
): void {
  if (stored !== digest) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent was already used for a different request. Start a new one.',
    );
  }
}

/** Non-disclosing: the same answer for absent, other-school and other-tenant records. */
export function recordNotFound(): DomainException {
  return new DomainException(ErrorCode.RECORD_BOUNDARY_NOT_FOUND, 'Not found');
}

/** Refuse an operation the release profile or a missing owner policy keeps off. */
export function assertOperationApproved(
  approved: boolean,
  code: ErrorCode,
  message: string,
): void {
  if (approved) return;
  throw new DomainException(code, message);
}

/**
 * True only when the caller holds a role row filed under exactly this leaf school.
 * A tenant-wide grant is ambient authority and is deliberately NOT accepted where
 * the specification asks for the authority of one named school (FR-035).
 */
export function scopeNamesLeaf(
  scope: ActorOrganizationScope,
  organizationId: string,
): boolean {
  return !scope.tenantWide && scope.organizationIds.includes(organizationId);
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

export interface RecordAuditEntry {
  tenantId: string;
  organizationId: string;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  changes: Prisma.InputJsonObject;
}

/**
 * The audit row of an official-record or money transition. It is written with the
 * caller's transaction client so the record and its audit row commit or roll back
 * together; an audit failure aborts the transition.
 */
export async function writeRecordAudit(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  entry: RecordAuditEntry,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: entry.tenantId,
      school_id: entry.organizationId,
      user_id: entry.actorId,
      action: entry.action,
      resource_type: entry.resourceType,
      resource_id: entry.resourceId,
      changes: entry.changes,
      status: 'success',
    },
  });
}

/** Fail closed with a named migration when a record table is not applied yet. */
export function withRecordSchema<T>(
  migration: string,
  work: () => Promise<T>,
): Promise<T> {
  return requireAppliedSchema(RECORD_BOUNDARIES_FEATURE, migration, work);
}

/** Exact money for the wire: a fixed two-decimal string, never a float. */
export function moneyString(value: Prisma.Decimal | string): string {
  return new Prisma.Decimal(value).toFixed(2);
}

export const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
} as const;
