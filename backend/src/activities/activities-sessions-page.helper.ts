import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';

export interface SessionListFilters {
  activityId?: string;
  fromDate?: Date;
  toDate?: Date;
  upcoming?: boolean;
  page?: number;
  limit?: number;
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
  if (filters?.upcoming) {
    // session_date is @db.Date: start-of-tenant-local-day INCLUDES today.
    where.session_date = {
      gte: await startOfTenantLocalDay(prisma, tenantId),
    };
  }
  if (filters?.fromDate || filters?.toDate) {
    where.session_date = {};
    if (filters?.fromDate) where.session_date.gte = filters.fromDate;
    if (filters?.toDate) where.session_date.lte = filters.toDate;
  }
  return where;
}

export async function findActivitySessionPage(
  prisma: PrismaService,
  where: Prisma.activity_sessionsWhereInput,
  page: number,
  limit: number,
) {
  const [data, total] = await Promise.all([
    prisma.activity_sessions.findMany({
      where,
      include: {
        extra_curricular_activities: true,
        activity_session_attendance: { orderBy: { student_id: 'asc' } },
      },
      orderBy: [{ session_date: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.activity_sessions.count({ where }),
  ]);

  return {
    data,
    meta: { total, page, limit, hasMore: page * limit < total },
  };
}
