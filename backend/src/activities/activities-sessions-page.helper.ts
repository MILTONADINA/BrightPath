import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { SessionsQueryDto } from './dto/activities.dto';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';

export interface SessionListFilters {
  activityId?: string;
  fromDate?: Date;
  toDate?: Date;
  upcoming?: boolean;
  /** Page size, clamped to 1..100. */
  limit?: number;
  /** Keyset cursor: the `meta.nextCursor` of the previous page. */
  after?: string;
}

const SESSION_PAGE_MAX = 100;

/** Wire query -> list filters (`upcoming` is the string 'true' on the wire). */
export function sessionFiltersFromQuery(
  query: SessionsQueryDto,
): SessionListFilters {
  return {
    activityId: query.activityId,
    fromDate: query.fromDate ? new Date(query.fromDate) : undefined,
    toDate: query.toDate ? new Date(query.toDate) : undefined,
    upcoming: query.upcoming === 'true',
    limit: query.limit,
    after: query.after,
  };
}

/** Tenant + school scoped predicate for the session list. */
export async function sessionListWhere(
  prisma: PrismaService,
  tenantId: string,
  scopeWhere: Prisma.activity_sessionsWhereInput,
  filters?: SessionListFilters,
): Promise<Prisma.activity_sessionsWhereInput> {
  const where: Prisma.activity_sessionsWhereInput = {
    tenant_id: tenantId,
    ...scopeWhere,
  };
  if (filters?.activityId) where.activity_id = filters.activityId;
  // `upcoming`, `fromDate` and `toDate` intersect: the tightest lower bound
  // wins, so an explicit window can never widen `upcoming`.
  const lowerBounds: Date[] = [];
  // session_date is @db.Date: start-of-tenant-local-day INCLUDES today.
  if (filters?.upcoming)
    lowerBounds.push(await startOfTenantLocalDay(prisma, tenantId));
  if (filters?.fromDate) lowerBounds.push(filters.fromDate);
  const gte = lowerBounds.length
    ? new Date(Math.max(...lowerBounds.map((d) => d.getTime())))
    : undefined;
  if (gte || filters?.toDate) {
    where.session_date = {
      ...(gte ? { gte } : {}),
      ...(filters?.toDate ? { lte: filters.toDate } : {}),
    };
  }
  return where;
}

/**
 * Keyset page over the immutable session `id` (LIVE_KEYSET): `limit + 1` rows
 * strictly after `after`, built by the shared toIdCursorPage helper. `where`
 * already carries tenant and school scope and is used unchanged for the total,
 * so `meta.total` is the whole authorised set. Rows are ordered by id, not by
 * the mutable `session_date`; callers that display a calendar sort client-side.
 */
export async function findActivitySessionPage(
  prisma: PrismaService,
  where: Prisma.activity_sessionsWhereInput,
  filters?: Pick<SessionListFilters, 'limit' | 'after'>,
) {
  const limit = Math.min(Math.max(filters?.limit ?? 25, 1), SESSION_PAGE_MAX);
  const [rows, total] = await Promise.all([
    prisma.activity_sessions.findMany({
      where: {
        ...where,
        ...(filters?.after ? { id: { gt: filters.after } } : {}),
      },
      include: {
        extra_curricular_activities: true,
        activity_session_attendance: { orderBy: { student_id: 'asc' } },
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    }),
    prisma.activity_sessions.count({ where }),
  ]);
  return toIdCursorPage(rows, limit, total);
}
