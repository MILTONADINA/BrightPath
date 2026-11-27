import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';

export async function assertActivityStudentScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  studentId: string,
  activityId: string,
  capabilityRoles: readonly string[],
) {
  const [student, activity] = await Promise.all([
    prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true, organization_id: true },
    }),
    prisma.extra_curricular_activities.findFirst({
      where: { id: activityId, tenant_id: tenantId },
      select: { id: true, organization_id: true, max_members: true },
    }),
  ]);
  if (!student) throw new NotFoundException('Student not found');
  if (!activity) throw new NotFoundException('Activity not found');
  if (student.organization_id !== activity.organization_id) {
    throw new BadRequestException(
      'Student and activity must belong to the same school',
    );
  }
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    capabilityRoles,
  );
  assertScopeCoversOrganization(
    scope,
    activity.organization_id,
    'the activity school',
  );
  return activity;
}

export async function assertParticipationScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  participationId: string,
  capabilityRoles: readonly string[],
) {
  const participation = await prisma.activity_participation.findFirst({
    where: { id: participationId, tenant_id: tenantId },
    select: {
      id: true,
      status: true,
      activity_id: true,
      students: { select: { organization_id: true } },
      extra_curricular_activities: { select: { organization_id: true } },
    },
  });
  if (!participation)
    throw new NotFoundException('Participation record not found');
  const organizationId =
    participation.extra_curricular_activities.organization_id;
  if (participation.students.organization_id !== organizationId) {
    throw new BadRequestException('Participation crosses school boundaries');
  }
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    capabilityRoles,
  );
  assertScopeCoversOrganization(scope, organizationId, 'the activity school');
  return participation;
}

export async function participationOrganizationWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  capabilityRoles: readonly string[],
): Promise<Prisma.activity_participationWhereInput> {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    capabilityRoles,
  );
  return scope.tenantWide
    ? {}
    : {
        extra_curricular_activities: {
          organization_id: { in: scope.organizationIds },
        },
        students: { organization_id: { in: scope.organizationIds } },
      };
}

export async function assertActivityStudentReadScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  studentId: string,
  capabilityRoles: readonly string[],
): Promise<void> {
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    capabilityRoles,
  );
  assertScopeCoversOrganization(
    scope,
    student.organization_id,
    'the student school',
  );
}
