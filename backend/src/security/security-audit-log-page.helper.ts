import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { SecurityAuditLogPageQueryDto } from './dto/security-audit-log-query.dto';
import { labelSecurityAuditRow } from '../audit/audit-read-scope.helper';
import { securityAuditSubjectWhere } from '../audit/audit-school-scope.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

export const MAX_SECURITY_AUDIT_PAGE_SIZE = 100;

function auditLogWhere(
  tenantId: string,
  query: SecurityAuditLogPageQueryDto,
): Prisma.security_audit_eventsWhereInput {
  return {
    tenant_id: tenantId,
    ...(query.resolved === undefined
      ? {}
      : { resolved: query.resolved ? true : { not: true } }),
    ...(query.severity ? { severity: query.severity } : {}),
  };
}

export async function fetchSecurityAuditLogPage(
  prisma: PrismaService,
  tenantId: string,
  query: SecurityAuditLogPageQueryDto = {},
  scope?: ActorOrganizationScope,
) {
  const limit = Math.min(
    Math.max(query.limit ?? 5, 1),
    MAX_SECURITY_AUDIT_PAGE_SIZE,
  );
  if (!tenantId) {
    return {
      data: [],
      meta: { total: 0, limit, hasMore: false, nextCursor: null },
    };
  }

  const where = {
    ...auditLogWhere(tenantId, query),
    ...(await securityAuditSubjectWhere(prisma, tenantId, scope)),
  };
  const [total, rows] = await Promise.all([
    prisma.security_audit_events.count({ where }),
    prisma.security_audit_events.findMany({
      ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: {
        id: true,
        tenant_id: true,
        event_type: true,
        description: true,
        severity: true,
        created_at: true,
        user_id: true,
        ip_address: true,
        user_agent: true,
        metadata: true,
        resolved: true,
        resolved_at: true,
        resolved_by: true,
        assertion_class: true,
      },
    }),
  ]);
  const page = toCursorPage(rows, limit, total);
  return {
    ...page,
    // FR-011/FR-013 (feature 78): CLIENT_ASSERTED rows are visibly labelled.
    data: page.data.map((row) => ({
      ...labelSecurityAuditRow(row),
      resolved: row.resolved === true,
    })),
  };
}
