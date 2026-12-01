import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  AuditSearchScope,
  AUDIT_SEARCH_SELECT,
} from './audit-search.service';
import {
  compoundKeysetPage,
  inKeysetOrder,
  prismaWhereSql,
  type CompoundBinding,
  type CompoundKeysetRow,
} from '../common/compound-keyset-page.helper';

/** Filter columns buildAuditSearchWhere can set; anything else refuses. */
const AUDIT_COLUMNS = [
  'tenant_id',
  'school_id',
  'resource_type',
  'user_id',
  'action',
  'resource_id',
  'created_at',
] as const;

/** Binding for GET /audit-logs: endpoint, full filter set and authority partition. */
export function auditSearchBinding(
  scope: AuditSearchScope,
  where: Prisma.audit_logsWhereInput,
): CompoundBinding {
  return {
    endpoint: 'GET /audit-logs',
    keyKind: 'timestamp-id',
    tenantId: scope.tenantId ?? 'CONTROL_PLANE',
    schoolIds: scope.operator ? null : scope.schoolIds,
    filter: {
      where,
      operator: scope.operator,
      order: 'created_at:desc,id:desc',
    },
  };
}

/**
 * One LIVE_KEYSET page of audit metadata, `created_at DESC, id DESC`. The seek
 * runs in PostgreSQL on the exact microsecond value; the page rows are then
 * hydrated through Prisma by id, in keyset order.
 */
export async function auditSearchKeysetPage(
  prisma: PrismaService,
  input: {
    where: Prisma.audit_logsWhereInput;
    binding: CompoundBinding;
    after: string | undefined;
    limit: number;
    select: typeof AUDIT_SEARCH_SELECT;
  },
) {
  const page = await compoundKeysetPage(
    (sql) => prisma.$queryRaw<CompoundKeysetRow[]>(sql),
    {
      binding: input.binding,
      after: input.after,
      limit: input.limit,
      from: Prisma.sql`public.audit_logs t`,
      where: prismaWhereSql(input.where, AUDIT_COLUMNS),
      sortColumn: Prisma.sql`t.created_at`,
    },
  );
  const [hydrated, total] = await Promise.all([
    prisma.audit_logs.findMany({
      where: { id: { in: page.rows.map((row) => row.id) } },
      select: input.select,
    }),
    prisma.audit_logs.count({ where: input.where }),
  ]);
  return {
    data: inKeysetOrder(page.rows, hydrated),
    total,
    hasMore: page.hasMore,
    nextCursor: page.nextCursor,
  };
}
