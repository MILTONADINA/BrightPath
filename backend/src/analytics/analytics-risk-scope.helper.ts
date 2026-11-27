import { PrismaService } from '../prisma/prisma.service';
import type { AnalyticsAccessContext } from './analytics-access-scope.helper';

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
