import { PrismaService } from '../prisma/prisma.service';
import type { AnalyticsAccessContext } from './analytics-access-scope.helper';
import { keysetWindow } from './dto/analytics-page-query.dto';
import { createdAtCursorArgs } from '../common/keyset-pagination.helper';
import { assertScopedUuidPaginationAnchor } from '../common/scoped-pagination-anchor.helper';
import { statusWhere } from './analytics-risk.util';

/** Rounds of fetch-then-filter before a short page is returned with a cursor. */
const MAX_FILTER_ROUNDS = 5;

/**
 * One keyset page of tenant-scoped risk alerts whose student is visible to the
 * actor: same tenant, not soft-deleted and, for a school-scoped actor, inside
 * the authorized organizations. Visibility is resolved per fetched batch (an
 * `id IN` list bounded by the page size, never every student of the school), so
 * `limit` rows are returned whenever that many visible rows exist within
 * MAX_FILTER_ROUNDS batches; otherwise a short page carries a cursor.
 */
export async function listVisibleRiskAlerts(
  prisma: PrismaService,
  tenantId: string,
  filters: { status?: string; severity?: string },
  context?: AnalyticsAccessContext,
  query?: { limit?: number; after?: string },
) {
  const { limit, cursor } = keysetWindow(query);
  const where = {
    tenant_id: tenantId,
    ...statusWhere(filters.status),
    ...(filters.severity ? { severity: filters.severity } : {}),
  };
  await assertScopedUuidPaginationAnchor(
    cursor,
    (id) =>
      prisma.risk_alerts.findFirst({
        where: { ...where, id },
        select: { id: true },
      }),
    'Invalid pagination cursor',
  );
  const orgScope =
    context && !context.organizationScope.tenantWide
      ? { organization_id: { in: context.organizationScope.organizationIds } }
      : {};
  const items: Array<{
    row: Awaited<ReturnType<typeof prisma.risk_alerts.findMany>>[number];
    name: string;
  }> = [];
  let position = createdAtCursorArgs(cursor);
  let resume: { id: string; created_at: Date | null } | undefined;
  for (let round = 0; round < MAX_FILTER_ROUNDS; round += 1) {
    const rows = await prisma.risk_alerts.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 2,
      ...position,
    });
    const examined = rows.slice(0, limit + 1);
    const peek = rows[limit + 1];
    resume = peek;
    const students = await prisma.students.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        id: { in: [...new Set(examined.map((r) => r.student_id))] },
        ...orgScope,
      },
      select: { id: true, first_name: true, last_name: true },
      take: examined.length,
    });
    const names = new Map(
      students.map((s) => [s.id, `${s.first_name} ${s.last_name}`.trim()]),
    );
    for (const row of examined) {
      const name = names.get(row.student_id);
      if (name === undefined) continue;
      if (items.length === limit) return { items, limit, next: row };
      items.push({ row, name });
    }
    if (!peek) return { items, limit, next: undefined };
    position = { cursor: { id: peek.id }, skip: 0 };
  }
  // Round cap reached with rows still unexamined: short page, honest cursor.
  return { items, limit, next: resume };
}
