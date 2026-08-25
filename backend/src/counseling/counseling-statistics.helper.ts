import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { counselingSessionScopeWhere } from './counseling-organization-scope.helper';

/** Aggregate only sessions whose authoritative student school is in scope. */
export async function getScopedCounselingStatistics(
  prisma: PrismaService,
  tenantId: string,
  counselorId: string | undefined,
  actorScope: ActorOrganizationScope | undefined,
) {
  const where = counselingSessionScopeWhere(tenantId, actorScope);
  if (counselorId) where.counselor_id = counselorId;
  const rows = await prisma.counseling_sessions.findMany({
    // prisma-scan-allow-unbounded: school-scoped aggregate must visit every
    // matching session to derive byType/completed/upcoming.
    where,
    select: { session_type: true, status: true, session_date: true },
  });
  const today = await resolveTenantLocalDate(prisma, tenantId);
  const byType: Record<string, number> = {};
  let completedSessions = 0;
  let upcoming = 0;
  for (const row of rows) {
    const key = row.session_type?.trim() || 'unspecified';
    byType[key] = (byType[key] ?? 0) + 1;
    if (row.status === 'completed') completedSessions += 1;
    if (
      row.status === 'scheduled' &&
      row.session_date.toISOString().slice(0, 10) >= today
    ) {
      upcoming += 1;
    }
  }
  return { totalSessions: rows.length, completedSessions, byType, upcoming };
}
