import { Prisma } from '@prisma/client';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import { ACTIVITIES_MANAGER_ROLES } from './activities-access';

/** Compute dashboard figures only from schools authorizing the stats route. */
export async function computeScopedActivitiesStats(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
) {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    ACTIVITIES_MANAGER_ROLES,
  );
  const organization = scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
  const activityWhere: Prisma.extra_curricular_activitiesWhereInput = {
    tenant_id: tenantId,
    ...organization,
  };
  const childWhere = scope.tenantWide
    ? { tenant_id: tenantId }
    : {
        tenant_id: tenantId,
        extra_curricular_activities: {
          organization_id: { in: scope.organizationIds },
        },
      };
  const startOfToday = await startOfTenantLocalDay(prisma, tenantId);
  const values = await Promise.all([
    prisma.extra_curricular_activities.count({ where: activityWhere }),
    prisma.extra_curricular_activities.count({
      where: { ...activityWhere, status: 'active' },
    }),
    prisma.activity_participation.count({
      where: { ...childWhere, status: 'active' },
    }),
    prisma.activity_sessions.count({ where: childWhere }),
    prisma.activity_sessions.count({
      where: { ...childWhere, session_date: { gte: startOfToday } },
    }),
    prisma.houses.count({
      where: { tenant_id: tenantId, ...organization },
    }),
  ]);
  const activitiesByType = await prisma.extra_curricular_activities.groupBy({
    by: ['activity_type'],
    where: activityWhere,
    _count: true,
  });
  const [
    totalActivities,
    activeActivities,
    totalParticipation,
    totalSessions,
    upcomingSessions,
    totalHouses,
  ] = values;
  return {
    totalActivities,
    activeActivities,
    totalParticipation,
    totalSessions,
    upcomingSessions,
    totalHouses,
    activitiesByType,
  };
}
