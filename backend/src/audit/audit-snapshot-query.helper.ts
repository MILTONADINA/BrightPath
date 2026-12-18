import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { canonicalDigest } from '../common/page-consistency.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { AuditSearchScope } from './audit-search.service';
import type { AuditSearchQueryDto } from './dto/audit-search-query.dto';

/** Snapshots expire after 15 minutes (spec NFR Retention default). */
export const AUDIT_SNAPSHOT_TTL_MS = 15 * 60 * 1000;

/** The one sort every audit search uses; part of every binding digest. */
export const AUDIT_SEARCH_ORDER: Prisma.audit_logsOrderByWithRelationInput[] = [
  { created_at: 'desc' },
  { id: 'desc' },
];
export const AUDIT_SEARCH_ORDER_DIGEST = canonicalDigest(AUDIT_SEARCH_ORDER);

/** The filter fields that define an audit search (no paging fields). */
export type AuditSearchFilters = Omit<AuditSearchQueryDto, 'after' | 'limit'>;

const FILTER_KEYS: (keyof AuditSearchFilters)[] = [
  'created_from',
  'created_to',
  'actor_id',
  'action',
  'entity_type',
  'entity_id',
  'school_id',
  'tenant_id',
];

/** Canonical filters: only known keys, undefined dropped. */
export function canonicalFilters(input: unknown): AuditSearchFilters {
  const out: Record<string, string> = {};
  if (input === null || typeof input !== 'object') return out;
  for (const key of FILTER_KEYS) {
    const value = (input as Record<string, unknown>)[key];
    if (typeof value === 'string' && value.length > 0) out[key] = value;
  }
  return out;
}

/** Scope digest: who may see which slice. A change means a typed restart. */
export function scopeDigest(scope: AuditSearchScope): string {
  return canonicalDigest({
    tenant: scope.tenantId,
    operator: scope.operator,
    schools: [...scope.schoolIds].sort(),
  });
}

/** Bound a search to the snapshot cohort: nothing created after as_of. */
export function boundToAsOf(
  where: Prisma.audit_logsWhereInput,
  asOf: Date,
): Prisma.audit_logsWhereInput {
  return { AND: [where, { created_at: { lte: asOf } }] };
}

/** The request digest that makes snapshot creation idempotent by intent. */
export function snapshotRequestDigest(
  filters: AuditSearchFilters,
  scope: AuditSearchScope,
): string {
  return canonicalDigest({
    filters: canonicalFilters(filters),
    scope: scopeDigest(scope),
    order: AUDIT_SEARCH_ORDER_DIGEST,
  });
}

/** Same code and shape as the shared IdempotencyInterceptor mismatch. */
export function intentReused(): ConflictException {
  return new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message:
      'This intent_id was already used for a different snapshot request.',
  });
}

/**
 * A create that hits @@unique(principal_id, intent_id) means the intent was
 * already spent under another scope (the scoped prior lookup cannot see that
 * row). It is the same intent-reuse outcome, never a raw unique violation.
 */
export function rethrowIntentReused(err: unknown): never {
  if ((err as { code?: string } | null)?.code === 'P2002') throw intentReused();
  throw err;
}

export function snapshotNotFound(): DomainException {
  // Same answer for a foreign, another principal's or a missing snapshot.
  return new DomainException(
    ErrorCode.RESOURCE_NOT_FOUND,
    'Snapshot not found',
  );
}

/** Metadata-only snapshot view (never the stored filters or digests). */
export function toSnapshotView(row: {
  id: string;
  scope_kind: string;
  as_of: Date;
  expires_at: Date;
  cohort_count: number;
}) {
  return {
    id: row.id,
    scope_kind: row.scope_kind,
    as_of: row.as_of.toISOString(),
    expires_at: row.expires_at.toISOString(),
    cohort_count: row.cohort_count,
  };
}
