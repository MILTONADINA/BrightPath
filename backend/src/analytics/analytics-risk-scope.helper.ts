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
 *
 * The cursor anchor is checked for tenant and organization visibility only,
 * not for the status/severity filter: the anchor is a position, so an alert
 * whose status changed (or whose student was soft-deleted) between pages still
 * resumes the walk instead of failing it with a 400. A short page's cursor
 * names the last row returned, never an unexamined row the actor may not see.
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
  const orgScope =
    context && !context.organizationScope.tenantWide
      ? { organization_id: { in: context.organizationScope.organizationIds } }
      : {};
  await assertScopedUuidPaginationAnchor(
    cursor,
    async (id) => {
      const alert = await prisma.risk_alerts.findFirst({
        where: { tenant_id: tenantId, id },
        select: { id: true, student_id: true },
      });
      if (!alert) return null;
      // A resume-after cursor (no `inclusive`) is issued by this helper after
      // examined rows the actor may not see, so it proves tenant membership
      // only; a first-unseen cursor must name a row the actor can see.
      if (!cursor?.inclusive) return { id: alert.id };
      const student = await prisma.students.findFirst({
        where: { tenant_id: tenantId, id: alert.student_id, ...orgScope },
        select: { id: true },
      });
      return student ? { id: alert.id } : null;
    },
    'Invalid pagination cursor',
  );
  const items: Array<{
    row: Awaited<ReturnType<typeof prisma.risk_alerts.findMany>>[number];
    name: string;
  }> = [];
  let position = createdAtCursorArgs(cursor);
  let resume: { id: string; created_at: Date | null } | undefined;
  let lastExamined: (typeof items)[number]['row'] | undefined;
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
    lastExamined = examined.at(-1) ?? lastExamined;
    // No examined rows means nothing to resolve: skip the lookup entirely.
    const students =
      examined.length === 0
        ? []
        : await prisma.students.findMany({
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
  // Round cap reached with rows still unexamined: short page. The cursor
  // resumes after the last returned row (or, for an empty page, the last
  // examined row) so it never names an unexamined row.
  return {
    items,
    limit,
    next: resume,
    after: items.at(-1)?.row ?? lastExamined,
  };
}
