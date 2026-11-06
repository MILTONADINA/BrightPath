import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  encodeCreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertScopedUuidPaginationAnchor } from '../common/scoped-pagination-anchor.helper';
import type { AnalyticsAccessContext } from './analytics-access-scope.helper';
import { scopedRiskStudentNames } from './analytics-risk-scope.helper';
import { statusWhere } from './analytics-risk.util';
import {
  keysetWindow,
  type KeysetPageMeta,
} from './analytics-keyset-page.helper';

/** Batches fetched per request, bounding work when the actor sees few alerts. */
const MAX_ROUNDS = 5;

type RiskAlertRow = Awaited<
  ReturnType<PrismaService['risk_alerts']['findMany']>
>[number];

export interface RiskAlertWindow {
  rows: RiskAlertRow[];
  names: Map<string, string>;
  meta: KeysetPageMeta;
}

/**
 * One keyset page of tenant risk alerts whose student the actor may see (same
 * tenant; a school-scoped actor is limited to their organizations). Visibility
 * is resolved per fetched batch, so `limit` rows come back whenever that many
 * visible rows exist within MAX_ROUNDS batches. Otherwise the short page's
 * cursor names the last row returned (or examined), never an unexamined row.
 */
export async function listScopedRiskAlertWindow(
  prisma: PrismaService,
  tenantId: string,
  filters: { status?: string; severity?: string },
  context?: AnalyticsAccessContext,
  query?: { limit?: number; after?: string },
): Promise<RiskAlertWindow> {
  const { limit, cursor, take } = keysetWindow(query);
  await assertScopedUuidPaginationAnchor(cursor, (id) =>
    prisma.risk_alerts.findFirst({
      where: { tenant_id: tenantId, id },
      select: { id: true },
    }),
  );
  const where = {
    tenant_id: tenantId,
    ...statusWhere(filters.status),
    ...(filters.severity ? { severity: filters.severity } : {}),
  };
  const rows: RiskAlertRow[] = [];
  const names = new Map<string, string>();
  let position = createdAtCursorArgs(cursor);
  let examined: RiskAlertRow | undefined;
  const toWindow = (
    hasMore: boolean,
    resume?: RiskAlertRow,
  ): RiskAlertWindow => ({
    rows,
    names,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore && resume ? encodeCreatedAtCursor(resume) : null,
    },
  });

  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const batch = await prisma.risk_alerts.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take,
      ...position,
    });
    const batchNames = await scopedRiskStudentNames(
      prisma,
      tenantId,
      batch.map((r) => r.student_id),
      context,
    );
    batchNames.forEach((name, id) => names.set(id, name));
    for (const row of batch) {
      examined = row;
      const visible =
        !context ||
        context.organizationScope.tenantWide ||
        batchNames.has(row.student_id);
      if (!visible) continue;
      if (rows.length === limit) return toWindow(true, rows[limit - 1]);
      rows.push(row);
    }
    if (batch.length < take) return toWindow(false);
    position = { cursor: { id: batch[batch.length - 1].id }, skip: 1 };
  }
  return toWindow(true, rows[rows.length - 1] ?? examined);
}
