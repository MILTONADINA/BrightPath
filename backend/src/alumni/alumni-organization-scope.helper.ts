import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ActorOrganizationScope,
  assertScopeCoversOrganization,
} from '../common/organization-scope.helper';

export function requireAlumniScope(
  scope: ActorOrganizationScope | undefined,
): ActorOrganizationScope {
  if (
    !scope ||
    (!scope.tenantWide &&
      (!Array.isArray(scope.organizationIds) ||
        scope.organizationIds.length === 0))
  ) {
    throw new ForbiddenException('Alumni organization scope is required');
  }
  return scope;
}

export function alumniStudentScopeWhere(
  rawScope: ActorOrganizationScope | undefined,
): Prisma.alumniWhereInput {
  const scope = requireAlumniScope(rawScope);
  return scope.tenantWide
    ? {}
    : {
        students: {
          is: { organization_id: { in: scope.organizationIds } },
        },
      };
}

export function contributionAlumniScopeWhere(
  rawScope: ActorOrganizationScope | undefined,
): Prisma.alumni_contributionsWhereInput {
  const scope = requireAlumniScope(rawScope);
  return scope.tenantWide
    ? {}
    : { alumni: { is: alumniStudentScopeWhere(scope) } };
}

export function eventOrganizerScopeWhere(
  rawScope: ActorOrganizationScope | undefined,
): Prisma.alumni_eventsWhereInput {
  const scope = requireAlumniScope(rawScope);
  return scope.tenantWide
    ? {}
    : {
        users: {
          is: {
            staff: {
              is: {
                organization_id: { in: scope.organizationIds },
                deleted_at: null,
              },
            },
          },
        },
      };
}

/**
 * Registration counts are part of an event row, so they need the same tenant
 * and school scope as the event list itself. Prisma's service-role connection
 * bypasses RLS; filtering only the parent event would otherwise count a
 * registration belonging to another school (or a legacy cross-tenant row).
 */
export function eventRegistrationScopeWhere(
  tenantId: string,
  rawScope: ActorOrganizationScope | undefined,
): Prisma.alumni_event_registrationsWhereInput {
  const scope = requireAlumniScope(rawScope);
  return {
    tenant_id: tenantId,
    ...(scope.tenantWide
      ? {}
      : {
          alumni: {
            is: {
              tenant_id: tenantId,
              students: {
                is: { organization_id: { in: scope.organizationIds } },
              },
            },
          },
        }),
  };
}

export async function assertStudentInAlumniScope(
  prisma: Pick<PrismaService, 'students'>,
  tenantId: string,
  studentId: string,
  rawScope: ActorOrganizationScope | undefined,
): Promise<string | null> {
  const scope = requireAlumniScope(rawScope);
  if (scope.tenantWide) {
    const student = await prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found');
    return null;
  }
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  assertScopeCoversOrganization(scope, student.organization_id, 'that school');
  return student.organization_id;
}

export async function assertAlumniInScope(
  prisma: Pick<PrismaService, 'alumni'>,
  tenantId: string,
  alumniId: string,
  rawScope: ActorOrganizationScope | undefined,
): Promise<string | null> {
  const scope = requireAlumniScope(rawScope);
  if (scope.tenantWide) {
    const alumni = await prisma.alumni.findFirst({
      where: { id: alumniId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!alumni) throw new NotFoundException('Alumni not found');
    return null;
  }
  const alumni = await prisma.alumni.findFirst({
    where: { id: alumniId, tenant_id: tenantId },
    select: { students: { select: { organization_id: true } } },
  });
  if (!alumni) throw new NotFoundException('Alumni not found');
  assertScopeCoversOrganization(
    scope,
    alumni.students.organization_id,
    'that alumnus school',
  );
  return alumni.students.organization_id;
}

export async function assertEmploymentInScope(
  prisma: Pick<PrismaService, 'alumni_employment'>,
  tenantId: string,
  employmentId: string,
  rawScope: ActorOrganizationScope | undefined,
): Promise<void> {
  const employment = await prisma.alumni_employment.findFirst({
    where: {
      id: employmentId,
      alumni: { tenant_id: tenantId, ...alumniStudentScopeWhere(rawScope) },
    },
    select: { id: true },
  });
  if (!employment) throw new NotFoundException('Employment record not found');
}

export async function assertContributionInScope(
  prisma: Pick<PrismaService, 'alumni_contributions'>,
  tenantId: string,
  contributionId: string,
  rawScope: ActorOrganizationScope | undefined,
): Promise<void> {
  const contribution = await prisma.alumni_contributions.findFirst({
    where: {
      id: contributionId,
      tenant_id: tenantId,
      ...contributionAlumniScopeWhere(rawScope),
    },
    select: { id: true },
  });
  if (!contribution) throw new NotFoundException('Donation not found');
}

export async function eventOrganizationId(
  prisma: Pick<PrismaService, 'alumni_events'>,
  tenantId: string,
  eventId: string,
  rawScope: ActorOrganizationScope | undefined,
): Promise<string | null> {
  const event = await prisma.alumni_events.findFirst({
    where: {
      id: eventId,
      tenant_id: tenantId,
      ...eventOrganizerScopeWhere(rawScope),
    },
    select: {
      users: { select: { staff: { select: { organization_id: true } } } },
    },
  });
  if (!event) throw new NotFoundException('Event not found');
  return event.users?.staff?.organization_id ?? null;
}
