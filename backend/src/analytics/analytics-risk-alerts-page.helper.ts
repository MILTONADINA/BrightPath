import { PrismaService } from '../prisma/prisma.service';
import { createdAtCursorArgs } from '../common/keyset-pagination.helper';
import { assertScopedUuidPaginationAnchor } from '../common/scoped-pagination-anchor.helper';
import type { AnalyticsAccessContext } from './analytics-access-scope.helper';
import { scopedRiskStudentNames } from './analytics-risk-scope.helper';
import { statusWhere } from './analytics-risk.util';
import {
  keysetPage,
  keysetWindow,
  type KeysetPageMeta,
} from './analytics-keyset-page.helper';

type RiskAlertRow = Awaited<
  ReturnType<PrismaService['risk_alerts']['findMany']>
>[number];

export interface RiskAlertWindow {
  rows: RiskAlertRow[];
  names: Map<string, string>;
  meta: KeysetPageMeta;
}

/**
 * The authority predicate for risk alerts: tenant and, for a school-scoped
 * actor, the student's organization. The cursor-anchor lookup uses exactly
 * this, so an out-of-scope cursor fails like a malformed one. It omits the
 * status/severity filters on purpose: Prisma positions a cursor by its row
 * whatever the page filter, so an alert acknowledged while the caller pages the
 * "new" list must still resume the walk rather than fail.
 */
function riskAlertAuthorityWhere(
  tenantId: string,
  context?: AnalyticsAccessContext,
) {
  return {
    tenant_id: tenantId,
    ...(context && !context.organizationScope.tenantWide
      ? {
          students: {
            organization_id: { in: context.organizationScope.organizationIds },
          },
        }
      : {}),
  };
}

/**
 * One keyset page of tenant risk alerts whose student the actor may see (same
 * tenant; a school-scoped actor is limited to their organizations). Scope is
 * part of the single page query, so every returned row is visible and the
 * cursor names the last returned row. Names are resolved for returned rows only.
 */
export async function listScopedRiskAlertWindow(
  prisma: PrismaService,
  tenantId: string,
  filters: { status?: string; severity?: string },
  context?: AnalyticsAccessContext,
  query?: { limit?: number; after?: string },
): Promise<RiskAlertWindow> {
  const { limit, cursor, take } = keysetWindow(query);
  const authority = riskAlertAuthorityWhere(tenantId, context);
  const where = {
    ...authority,
    ...statusWhere(filters.status),
    ...(filters.severity ? { severity: filters.severity } : {}),
  };
  await assertScopedUuidPaginationAnchor(cursor, (id) =>
    prisma.risk_alerts.findFirst({
      where: { ...authority, id },
      select: { id: true },
    }),
  );
  const batch = await prisma.risk_alerts.findMany({
    where,
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    take,
    ...createdAtCursorArgs(cursor),
  });
  const page = keysetPage(batch, limit, (row) => row);
  const names = await scopedRiskStudentNames(
    prisma,
    tenantId,
    page.data.map((r) => r.student_id),
    context,
  );
  return { rows: page.data, names, meta: page.meta };
}
