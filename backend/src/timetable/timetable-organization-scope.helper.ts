import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ActorOrganizationScope,
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

/** Fail-closed actor used only by legacy direct callers that omit auth context. */
export const MISSING_TIMETABLE_ACTOR = '00000000-0000-0000-0000-000000000000';

export function timetableOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.timetablesWhereInput {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

export function timetableEntryOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.timetable_entriesWhereInput {
  return scope.tenantWide
    ? {}
    : { timetables: { organization_id: { in: scope.organizationIds } } };
}

export async function resolveTimetableOrganizationScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
) {
  return resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
}

export async function resolveTimetableTargetOrganization(
  prisma: PrismaService,
  timetableId: string,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
): Promise<string> {
  const [scope, timetable] = await Promise.all([
    resolveTimetableOrganizationScope(
      prisma,
      tenantId,
      actorUserId,
      capabilityRoles,
    ),
    prisma.timetables.findFirst({
      where: { id: timetableId, tenant_id: tenantId },
      select: { organization_id: true },
    }),
  ]);
  if (!timetable) throw new NotFoundException('Timetable not found');
  assertScopeCoversOrganization(
    scope,
    timetable.organization_id,
    'this timetable school',
  );
  return timetable.organization_id;
}

export function classSectionOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.class_sectionsWhereInput {
  if (scope.tenantWide) return {};
  return {
    OR: [
      { classes: { organization_id: { in: scope.organizationIds } } },
      { programs: { organization_id: { in: scope.organizationIds } } },
    ],
  };
}

export function subjectOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.subjectsWhereInput {
  if (scope.tenantWide) return {};
  return {
    OR: [
      { department_id: null },
      { departments: { organization_id: { in: scope.organizationIds } } },
    ],
  };
}
