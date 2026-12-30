import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  grantsAt,
  type SchoolCapabilityGrant,
} from '../auth/role-grants/school-capability-grants.helper';
import { loadEffectiveTeachingAssignments } from '../teacher/teacher-effective-assignment.helper';
import {
  ATTENDANCE_CLASS_SCOPE_UNRESOLVED,
  ATTENDANCE_SCHOOL_SCOPE_DENIED,
} from './attendance-class-ownership.helper';

export const ATTENDANCE_COHORT_NOT_ASSIGNED =
  'You can only take attendance for a class you are assigned to';

/**
 * OWNER-GRANT-001 cohort authority for the configured attendance layer.
 *
 * The cohort (classes.id) is loaded inside the request tenant; its school must
 * be one where the caller holds a current role grant for the route capability
 * (SchoolCapabilityGuard computed those grants from the grant store). A
 * school-administrator grant there (only BP-ATTENDANCE-PROJECTION-001 in the
 * catalogue) covers every cohort of that school. A TEACHER grant covers only a
 * cohort the teacher is assigned to now: the homeroom teacher of the class or
 * of one of its sections, or a live teaching assignment (class_subjects or the
 * effective timetable, the same relationship the grades workflow uses).
 * Returns the cohort's school; every query carries tenant AND school.
 */
export async function resolveGrantedAttendanceCohort(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  cohortId: string,
  grants: readonly SchoolCapabilityGrant[],
): Promise<string> {
  const cohort = await prisma.classes.findFirst({
    where: { id: cohortId, tenant_id: tenantId },
    select: { organization_id: true, class_teacher_id: true },
  });
  if (!cohort) throw new ForbiddenException(ATTENDANCE_CLASS_SCOPE_UNRESOLVED);
  const organizationId = cohort.organization_id;
  const here = grantsAt(grants, organizationId);
  if (here.length === 0)
    throw new ForbiddenException(ATTENDANCE_SCHOOL_SCOPE_DENIED);
  if (here.some((g) => g.role !== 'teacher')) return organizationId;
  if (
    await teacherAssignedToCohort(
      prisma,
      actorId,
      tenantId,
      organizationId,
      cohortId,
      cohort.class_teacher_id,
    )
  ) {
    return organizationId;
  }
  throw new ForbiddenException(ATTENDANCE_COHORT_NOT_ASSIGNED);
}

async function teacherAssignedToCohort(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  organizationId: string,
  cohortId: string,
  homeroomStaffId: string | null,
): Promise<boolean> {
  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: [{ user_id: actorId }, { profile_id: actorId }],
    },
    select: { id: true },
  });
  if (staff && homeroomStaffId === staff.id) return true;
  if (staff) {
    const section = await prisma.class_sections.findFirst({
      where: {
        class_id: cohortId,
        tenant_id: tenantId,
        class_teacher_id: staff.id,
      },
      select: { id: true },
    });
    if (section) return true;
  }
  const assignments = await loadEffectiveTeachingAssignments(
    prisma,
    tenantId,
    actorId,
    {
      tenantWide: false,
      organizationIds: [organizationId],
    },
  );
  return assignments.some((a) => a.parentClassId === cohortId);
}

const COHORT_PAGE = 100;

/**
 * Every row of an id-keyset read. The set is an authorization boundary, so it
 * is read in bounded pages to its end and never cut short.
 */
async function everyCohortPage<T extends { id: string }>(
  read: (after: { id?: { gt: string } }) => Promise<T[]>,
): Promise<T[]> {
  const rows: T[] = [];
  let page = await read({});
  rows.push(...page);
  while (page.length === COHORT_PAGE) {
    page = await read({ id: { gt: page[page.length - 1].id } });
    rows.push(...page);
  }
  return rows;
}

/**
 * The set form of teacherAssignedToCohort: every class id in the granted
 * schools' reach that the teacher is assigned to now (homeroom of the class or
 * of a section, or a live teaching assignment), resolved once per request. The
 * caller still predicates tenant and school on the classes it reads.
 */
export async function loadTeacherAssignedCohortIds(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  organizationIds: readonly string[],
): Promise<string[]> {
  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: [{ user_id: actorId }, { profile_id: actorId }],
    },
    select: { id: true },
  });
  const homerooms = staff
    ? await everyCohortPage((after) =>
        prisma.classes.findMany({
          where: {
            tenant_id: tenantId,
            organization_id: { in: [...organizationIds] },
            class_teacher_id: staff.id,
            ...after,
          },
          select: { id: true },
          orderBy: { id: 'asc' },
          take: COHORT_PAGE,
        }),
      )
    : [];
  const sections = staff
    ? await everyCohortPage((after) =>
        prisma.class_sections.findMany({
          where: {
            tenant_id: tenantId,
            class_teacher_id: staff.id,
            ...after,
          },
          select: { id: true, class_id: true },
          orderBy: { id: 'asc' },
          take: COHORT_PAGE,
        }),
      )
    : [];
  const assignments = await loadEffectiveTeachingAssignments(
    prisma,
    tenantId,
    actorId,
    { tenantWide: false, organizationIds: [...organizationIds] },
  );
  const ids = [
    ...homerooms.map((row) => row.id),
    ...sections.map((row) => row.class_id),
    ...assignments.map((row) => row.parentClassId),
  ];
  return [...new Set(ids.filter((id): id is string => !!id))];
}
