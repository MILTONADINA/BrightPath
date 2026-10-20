import { PrismaService } from '../prisma/prisma.service';
import type { AnalyticsAccessContext } from './analytics-access-scope.helper';
import { pageWindow } from './dto/analytics-page-query.dto';
import { statusWhere } from './analytics-risk.util';

/**
 * One page of tenant-scoped risk alerts. A school-scoped actor's student
 * restriction is part of the query (not a post-filter) so every page is full
 * and `page`/`limit` continue over exactly the rows the actor may see.
 */
export async function listScopedRiskAlertRows(
  prisma: PrismaService,
  tenantId: string,
  filters: { status?: string; severity?: string },
  context?: AnalyticsAccessContext,
  paging?: { page?: number; limit?: number },
) {
  let studentScope = {};
  if (context && !context.organizationScope.tenantWide) {
    const students = await prisma.students.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: { in: context.organizationScope.organizationIds },
      },
      select: { id: true },
    });
    studentScope = { student_id: { in: students.map((s) => s.id) } };
  }
  return prisma.risk_alerts.findMany({
    where: {
      tenant_id: tenantId,
      ...studentScope,
      ...statusWhere(filters.status),
      ...(filters.severity ? { severity: filters.severity } : {}),
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    ...pageWindow(paging),
  });
}

/** Student display names constrained to the route-authorizing school rows. */
export async function scopedRiskStudentNames(
  prisma: PrismaService,
  tenantId: string,
  ids: string[],
  context?: AnalyticsAccessContext,
): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const rows = await prisma.students.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: [...new Set(ids)] },
      ...(context && !context.organizationScope.tenantWide
        ? {
            organization_id: {
              in: context.organizationScope.organizationIds,
            },
          }
        : {}),
    },
    select: { id: true, first_name: true, last_name: true },
    take: 1000,
  });
  return new Map(
    rows.map((row) => [row.id, `${row.first_name} ${row.last_name}`.trim()]),
  );
}
