import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { APPLIED_ACTIVITY_SESSION_SELECT } from './activities-applied-session-select.helper';
import {
  activityScopeWhere,
  resolveActivitiesScope,
} from './activities-scope.helper';

/** Activity detail, visible only inside the caller's school scope (INV-TENANCY-002). */
export async function findScopedActivity(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
) {
  const scope = await resolveActivitiesScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  const activity = await prisma.extra_curricular_activities.findFirst({
    where: { id, tenant_id: tenantId, ...activityScopeWhere(scope) },
    include: {
      activity_participation: {
        where: {
          tenant_id: tenantId,
          status: 'active',
          students: { tenant_id: tenantId },
        },
        // PII clamp: participant list renders name/admission only — never
        // date_of_birth/national_id/guardian_*/address (STUDENT-reachable).
        include: { students: { select: STUDENT_IDENTITY_SELECT } },
      },
      activity_sessions: {
        select: APPLIED_ACTIVITY_SESSION_SELECT,
        where: { tenant_id: tenantId },
        orderBy: { session_date: 'desc' },
        take: 10,
      },
    },
  });
  if (!activity) throw new NotFoundException('Activity not found');
  return activity;
}

/** A coordinator must be live staff of the activity's own school. */
export async function assertCoordinatorInSchool(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  coordinatorId: string,
): Promise<void> {
  const staff = await prisma.staff.findFirst({
    where: {
      id: coordinatorId,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!staff) throw new NotFoundException('Coordinator not found');
}
