import { NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import { callerCursor } from '../common/keyset-pagination.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assigneesCountingAt,
  liveStaffWhere,
} from '../teacher/teaching-assignee.helper';
import type {
  AssignableTeacherPageDto,
  AssignableTeacherQueryDto,
} from './dto/assignable-teachers.dto';
import { classSectionOrganizationWhere } from './timetable-organization-scope.helper';

/** A school with more staff or grant rows than this is refused, never cut. */
const CANDIDATE_BOUND = 2000;

/** The school the write would use for this section, inside the granted ones. */
async function sectionSchool(
  prisma: PrismaService,
  tenantId: string,
  classId: string,
  scope: ActorOrganizationScope,
): Promise<string> {
  const section =
    scope.tenantWide || scope.organizationIds.length > 0
      ? await prisma.class_sections.findFirst({
          where: {
            id: classId,
            tenant_id: tenantId,
            ...classSectionOrganizationWhere(scope),
          },
          select: {
            classes: { select: { organization_id: true } },
            programs: { select: { organization_id: true } },
          },
        })
      : null;
  const school =
    section?.classes?.organization_id ?? section?.programs?.organization_id;
  if (!school) throw new NotFoundException('Class section not found');
  return school;
}

/**
 * Feature 31 FR-001 (PROVISIONAL): whom POST assign-teacher would accept at the
 * section's school. Candidates are the school's live staff and its grant
 * holders; `assigneesCountingAt` (the write's rule, with the staff record veto)
 * decides which of them are listed.
 */
export async function listAssignableTeachers(
  prisma: PrismaService,
  tenantId: string,
  query: AssignableTeacherQueryDto,
  scope: ActorOrganizationScope,
): Promise<AssignableTeacherPageDto> {
  const school = await sectionSchool(prisma, tenantId, query.classId, scope);
  const live = await liveStaffWhere(prisma, tenantId);
  const [staff, grants] = await Promise.all([
    prisma.staff.findMany({
      where: { tenant_id: tenantId, organization_id: school, ...live },
      select: { id: true, user_id: true, profile_id: true },
      take: CANDIDATE_BOUND + 1,
    }),
    prisma.access_grants.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: school,
        scope_kind: 'SCHOOL',
        status: 'ACTIVE',
      },
      select: { principal_id: true },
      distinct: ['principal_id'],
      take: CANDIDATE_BOUND + 1,
    }),
  ]);
  if (staff.length > CANDIDATE_BOUND || grants.length > CANDIDATE_BOUND) {
    throw new PayloadTooLargeException(
      `The school exceeds the ${CANDIDATE_BOUND}-candidate ceiling`,
    );
  }
  const staffIds = new Map<string, string>();
  for (const row of staff) {
    const userId = row.user_id ?? row.profile_id;
    if (userId) staffIds.set(userId, row.id);
  }
  const eligible = await assigneesCountingAt(prisma, tenantId, school, [
    ...staffIds.keys(),
    ...grants.map((row) => row.principal_id),
  ]);
  const where = { tenant_id: tenantId, id: { in: [...eligible] } };
  const limit = Math.min(Number(query.limit ?? 25), 100);
  const [rows, total] = await Promise.all([
    prisma.profiles.findMany({
      where,
      orderBy: { id: 'asc' },
      take: limit + 1,
      ...(query.after
        ? {
            cursor: callerCursor(query.after, undefined, [], 'refuse'),
            skip: 1,
          }
        : {}),
      select: { id: true, full_name: true },
    }),
    prisma.profiles.count({ where }),
  ]);
  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit).map((row) => ({
    user_id: row.id,
    staff_id: staffIds.get(row.id) ?? null,
    display_name: row.full_name ?? '',
  }));
  return {
    pagination: 'LIVE_KEYSET',
    data,
    meta: {
      total,
      limit,
      hasMore,
      nextCursor: hasMore ? (data.at(-1)?.user_id ?? null) : null,
    },
  };
}
