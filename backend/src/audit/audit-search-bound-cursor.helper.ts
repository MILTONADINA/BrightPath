import { ForbiddenException } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import {
  decodeListCursorId,
  encodeListCursor,
  type ListCursorBinding,
} from '../common/bound-list-cursor.helper';
import {
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type {
  AuditSearchCaller,
  AuditSearchScope,
} from './audit-search.service';
import type { AuditSearchQueryDto } from './dto/audit-search-query.dto';
import {
  canonicalDigest,
  decodeBoundCursor,
  type CursorBinding,
} from '../common/page-consistency.helper';
import { purposeDigest } from '../common/purpose-keys.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { scopeDigest } from './audit-snapshot-query.helper';

function boundFilters(
  query: AuditSearchQueryDto,
  school: string | null,
  principal: string | null,
) {
  const { after: _after, limit: _limit, ...filters } = query;
  for (const key of ['created_from', 'created_to'] as const) {
    if (filters[key]) filters[key] = new Date(filters[key]).toISOString();
  }
  return {
    ...filters,
    school_id: school ?? filters.school_id,
    principal,
    lane: school ? 'SCHOOL' : 'PLATFORM_CONTROL_PLANE',
    order: ['created_at:desc', 'id:desc'],
    position: 'first-unseen:inclusive',
  };
}

/** G4.2 / API-PAGE-AC-001: authority comes from the current scoped predicate. */
export function schoolAuditSearchBinding(
  caller: AuditSearchCaller,
  query: AuditSearchQueryDto,
  where: Prisma.audit_logsWhereInput,
): ListCursorBinding & { keyKind: 'id' } {
  if (
    caller.operator ||
    !caller.tenantId ||
    where.tenant_id !== caller.tenantId ||
    typeof where.school_id !== 'string'
  ) {
    throw new ForbiddenException('Tenant and school context are required');
  }
  return {
    endpoint: 'GET /audit-logs',
    keyKind: 'id',
    tenantId: caller.tenantId,
    schoolIds: [where.school_id],
    // An implicit school and the same explicit selector are equivalent.
    filter: boundFilters(query, where.school_id, caller.actorId ?? null),
  };
}

/** Same school binding as /audit-logs, with the canonical operation and mode. */
export function canonicalAuditSearchBinding(
  caller: AuditSearchCaller & { principalId: string },
  query: AuditSearchQueryDto,
  scope: AuditSearchScope,
  where: Prisma.audit_logsWhereInput,
  consistency: 'LIVE_KEYSET' | 'SNAPSHOT',
  snapshotId?: string,
  snapshotDigest?: string,
): CursorBinding {
  const school = scope.operator
    ? null
    : schoolAuditSearchBinding(
        { ...caller, actorId: caller.principalId },
        query,
        where,
      );
  return {
    principalId: caller.principalId,
    tenantId: scope.tenantId,
    consistency,
    ...(snapshotId ? { snapshotId } : {}),
    queryDigest: canonicalDigest({
      endpoint: 'GET /audit/search',
      filter: school?.filter ?? boundFilters(query, null, caller.principalId),
      requestedSchool: query.school_id ?? school?.schoolIds?.[0] ?? null,
      scope: scopeDigest(scope),
      snapshotDigest,
    }),
  };
}

export function invalidAuditSearchCursor(): DomainException {
  return new DomainException(
    ErrorCode.PAGE_CURSOR_INVALID,
    'This page cursor is not valid for this query. Run the query again.',
  );
}

/** Authenticate the entire v4 position/binding/expiry, not just its digest. */
export function signAuditSearchCursor(payload: string): string {
  return `a1.${payload}.${purposeDigest('LIST_CURSOR', ['audit/search:a1', payload], 'base64url')}`;
}

export function decodeAuditSearchCursor(
  cursor: string | undefined,
  binding: CursorBinding,
  now: number,
): string | null {
  if (cursor === undefined || cursor === '') return null;
  if (
    cursor.length > 2048 ||
    !/^a1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(cursor)
  ) {
    throw invalidAuditSearchCursor();
  }
  const [, payload, tag] = cursor.split('.');
  const expected = signAuditSearchCursor(payload).split('.')[2];
  if (!timingSafeEqual(Buffer.from(tag), Buffer.from(expected)))
    throw invalidAuditSearchCursor();
  return decodeBoundCursor(payload, binding, now);
}

export function auditSearchContinuation(
  caller: AuditSearchCaller,
  query: AuditSearchQueryDto,
  where: Prisma.audit_logsWhereInput,
) {
  // The closed cross-tenant operator lane is deliberately not a school list.
  // Preserve its existing continuation; do not fabricate a tenant partition.
  if (caller.operator) {
    return { cursor: decodeCreatedAtCursor(query.after), toPage: toCursorPage };
  }
  const binding = schoolAuditSearchBinding(caller, query, where);
  // Authenticate BEFORE either audit_logs.findMany or audit_logs.count.
  // No legacy fallback: unsigned continuations must restart explicitly.
  const id = decodeListCursorId(query.after, binding);
  return {
    cursor: id ? { id, inclusive: true as const } : null,
    toPage<T extends { id: string; created_at: Date | string | null }>(
      rows: T[],
      limit: number,
      total: number,
    ) {
      const page = toCursorPage(rows, limit, total);
      // Bind the first UNRETURNED id, never a JS-millisecond timestamp or the
      // last returned row. Prisma recovers exact timestamptz(6) ordering.
      page.meta.nextCursor =
        rows.length > limit ? encodeListCursor(rows[limit].id, binding) : null;
      return page;
    },
  };
}
