import type { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  encodeCreatedAtCursor,
} from '../common/keyset-pagination.helper';
import {
  exportOrganizationWhere,
  exportRequestScope,
  exportTenantOf,
  toExportJobView,
  type ExportJobView,
} from './export-lifecycle-common.helper';

export interface ExportListPage {
  data: ExportJobView[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}

/**
 * FR-001 / US-52.1: the caller's own export jobs. Tenant, requester and the
 * caller's school scope are part of the `where` that `take` reads from, so
 * rows outside that scope never enter the page. Keyset pagination only: no
 * total is returned, so no page size can be mistaken for a cohort total.
 */
export async function listOwnExports(
  prisma: PrismaService,
  userId: string,
  input: { limit: number; after?: string },
): Promise<ExportListPage> {
  const tenantId = await exportTenantOf(prisma, userId);
  const scope = await exportRequestScope(prisma, tenantId, userId);
  const cursor = decodeCreatedAtCursor(input.after);
  const rows = await prisma.export_jobs.findMany({
    where: {
      tenant_id: tenantId,
      requester_id: userId,
      ...exportOrganizationWhere(scope),
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take: input.limit + 1,
    ...createdAtCursorArgs(cursor),
  });
  const hasMore = rows.length > input.limit;
  const page = hasMore ? rows.slice(0, input.limit) : rows;
  return {
    data: page.map(toExportJobView),
    meta: {
      limit: input.limit,
      hasMore,
      nextCursor:
        hasMore && page.length > 0
          ? encodeCreatedAtCursor(page[page.length - 1])
          : null,
    },
  };
}
