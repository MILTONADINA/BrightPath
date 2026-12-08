import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  AUDIT_SEARCH_SELECT,
  type AuditSearchScope,
} from './audit-search.service';
import {
  AUDIT_SEARCH_ORDER,
  scopeDigest,
  snapshotNotFound,
} from './audit-snapshot-query.helper';
import {
  toBoundPage,
  snapshotExpired,
} from '../common/page-consistency.helper';
import {
  signAuditSearchCursor,
  invalidAuditSearchCursor,
} from './audit-search-bound-cursor.helper';

/** Scoped snapshot lookup; cursor replay never falls back to a first page. */
export async function resolveAuditSearchSnapshot(
  prisma: PrismaService,
  scope: AuditSearchScope,
  principalId: string,
  query: { snapshot_id?: string; cursor?: string },
) {
  const snapshot = await prisma.audit_search_snapshots.findFirst({
    where: {
      id: query.snapshot_id,
      principal_id: principalId,
      tenant_id: scope.operator ? null : scope.tenantId,
    },
  });
  if (!snapshot)
    throw query.cursor ? invalidAuditSearchCursor() : snapshotNotFound();
  if (snapshot.scope_digest !== scopeDigest(scope)) {
    throw query.cursor ? invalidAuditSearchCursor() : snapshotExpired();
  }
  return snapshot;
}

/** Keep the shared page semantics, but never expose an unsigned continuation. */
export function toAuditSearchPage<T extends { id: string }>(
  ...args: Parameters<typeof toBoundPage<T>>
) {
  const page = toBoundPage(...args);
  if (page.meta.nextCursor)
    page.meta.nextCursor = signAuditSearchCursor(page.meta.nextCursor);
  return page;
}

/**
 * One keyset page of audit metadata. `take: limit + 1` detects a next page;
 * the seek id is the first unreturned row of the previous page (inclusive),
 * so deleting the last returned row cannot break the continuation.
 */
export function fetchAuditSearchRows(
  prisma: PrismaService,
  where: Prisma.audit_logsWhereInput,
  limit: number,
  seekId: string | null,
) {
  return prisma.audit_logs.findMany({
    where,
    select: AUDIT_SEARCH_SELECT,
    orderBy: AUDIT_SEARCH_ORDER,
    take: limit + 1,
    ...(seekId ? { cursor: { id: seekId }, skip: 0 } : {}),
  });
}

/** The leaf school (and its ADR-006 organization) a SCHOOL search resolved to. */
export async function resolveSnapshotLeaf(
  prisma: PrismaService,
  scope: AuditSearchScope,
  where: Prisma.audit_logsWhereInput,
): Promise<{ id: string; organization_id: string | null } | null> {
  const schoolId = typeof where.school_id === 'string' ? where.school_id : null;
  if (scope.operator || !schoolId || !scope.tenantId) return null;
  return prisma.schools.findFirst({
    where: { id: schoolId, tenant_id: scope.tenantId },
    select: { id: true, organization_id: true },
  });
}
