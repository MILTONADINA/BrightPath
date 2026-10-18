import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SUBJECT_APPLIED_SELECT } from '../common/applied-schema-selects';
import { STAFF_IDENTITY_SELECT } from './staff-identity-select';
import {
  resolveTimetableOrganizationScope,
  timetableOrganizationWhere,
} from './timetable-organization-scope.helper';

export async function listTimetablesForActor(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
  filters?: { academicYearId?: string; isActive?: boolean; termId?: string },
) {
  const scope = await resolveTimetableOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  const where: Prisma.timetablesWhereInput = {
    tenant_id: tenantId,
    ...timetableOrganizationWhere(scope),
    ...(filters?.academicYearId
      ? { academic_year_id: filters.academicYearId }
      : {}),
    ...(filters?.isActive !== undefined ? { is_active: filters.isActive } : {}),
    ...(filters?.termId ? { term_id: filters.termId } : {}),
  };
  return prisma.timetables.findMany({
    where,
    take: 100,
    include: {
      academic_years: true,
      terms: true,
      _count: { select: { timetable_entries: true } },
    },
    orderBy: { created_at: 'desc' },
  });
}

export async function findTimetableForActor(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
) {
  const scope = await resolveTimetableOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  const timetable = await prisma.timetables.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      ...timetableOrganizationWhere(scope),
    },
    include: {
      academic_years: true,
      terms: true,
      timetable_entries: {
        include: {
          class_sections: true,
          subjects: { select: SUBJECT_APPLIED_SELECT },
          staff: { select: STAFF_IDENTITY_SELECT },
        },
        orderBy: [{ day_of_week: 'asc' }, { period_number: 'asc' }],
      },
    },
  });
  if (!timetable) throw new NotFoundException('Timetable not found');
  return timetable;
}

export async function findActiveTimetableForActor(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
) {
  const scope = await resolveTimetableOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  return prisma.timetables.findFirst({
    where: {
      tenant_id: tenantId,
      is_active: true,
      ...timetableOrganizationWhere(scope),
    },
    include: { academic_years: true, terms: true },
  });
}
