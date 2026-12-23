import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { normalizeRole } from '../auth/app-roles';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
  scopeCoversOrganization,
  scopeFromRoleRows,
  type ActorOrganizationScope,
  type ActorRoleRow,
} from '../common/organization-scope.helper';
import {
  GUARDIAN_PATH_PROJECTION,
  learnerPathAllowed,
  narrowLearnersForPath,
} from '../identity/learner-relationship-path-narrowing.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  sectionsOfSchools,
  teachingSchoolsOf,
} from '../teacher/teaching-assignee.helper';

export interface GradeReadCaller {
  userId: string;
  roles?: string[];
}

const LEADERSHIP_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'deputy_principal',
  'deputy_academics',
  'director_of_studies',
  'exam_officer',
  'hod',
  'hod_tvet',
];
const TEACHING_ROLES = [
  'teacher',
  'class_teacher',
  'lecturer',
  'professor',
  'associate_professor',
  'senior_lecturer',
  'assistant_lecturer',
  'tutorial_assistant',
];
const LEARNER_ROLES = ['parent', 'student'];

function normalized(roles: readonly string[]): string[] {
  return roles
    .map((role) => normalizeRole(role) ?? role.toLowerCase())
    .filter((role, index, all) => all.indexOf(role) === index);
}

function requestedRolesAtOrganization(
  rows: readonly ActorRoleRow[],
  callerRoles: readonly string[],
  organizationId: string | null,
): string[] {
  const requested = new Set(normalized(callerRoles));
  return normalized(rolesEffectiveInOrganization(rows, organizationId)).filter(
    (role) => requested.has(role),
  );
}

function includesAny(roles: readonly string[], allowed: readonly string[]) {
  return roles.some((role) => allowed.includes(role));
}

async function hasTeachingRelationship(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  userId: string,
): Promise<boolean> {
  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: [{ user_id: userId }, { profile_id: userId }],
    },
    select: { id: true },
  });
  // FR-001: every way of teaching a learner counts only in these schools.
  const schools = await teachingSchoolsOf(prisma, tenantId, userId);
  const live = sectionsOfSchools(schools);
  const relation = await prisma.student_enrollments.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      deleted_at: null,
      status: { in: ENROLLED_STATUSES },
      OR: [
        ...(staff
          ? [
              { class_sections: { class_teacher_id: staff.id, AND: [live] } },
              {
                class_sections: {
                  classes: { class_teacher_id: staff.id },
                  AND: [live],
                },
              },
              {
                class_sections: {
                  AND: [live],
                  timetable_entries: {
                    some: { tenant_id: tenantId, teacher_id: staff.id },
                  },
                },
              },
            ]
          : []),
        {
          class_sections: {
            class_subjects: {
              some: {
                tenant_id: tenantId,
                teacher_id: userId,
                AND: [{ class_sections: live }],
              },
            },
          },
        },
        {
          class_sections: {
            classes: {
              organization_id: { in: schools },
              subject_assignments: {
                some: {
                  tenant_id: tenantId,
                  teacher_user_id: userId,
                  is_active: { not: false },
                },
              },
            },
          },
        },
      ],
    },
    select: { id: true },
  });
  return relation !== null;
}

/**
 * Bind one student-grade read to the caller's same-row school capability and,
 * for teachers, to a server-observed class/subject relationship.
 *
 * Returns the student's school leaf so the caller can predicate the grade ROW
 * on it as well (FR-016), instead of trusting the relationship alone.
 */
export async function assertStudentGradeAccessScoped(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  caller: GradeReadCaller,
): Promise<{ organizationId: string | null }> {
  if (!tenantId || !caller.userId || !caller.roles?.length) {
    throw new ForbiddenException('Missing grade-read authority');
  }
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { id: true, profile_id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');

  const roleRows = await resolveActorRoleRows(prisma, tenantId, caller.userId);
  const effective = requestedRolesAtOrganization(
    roleRows,
    caller.roles,
    student.organization_id,
  );
  if (!effective.length) {
    throw new NotFoundException('Student not found');
  }
  const allowed = { organizationId: student.organization_id };
  if (includesAny(effective, LEADERSHIP_ROLES)) return allowed;

  if (includesAny(effective, LEARNER_ROLES)) {
    if (student.profile_id === caller.userId) return allowed;
    const guardian = await prisma.guardians.findFirst({
      where: {
        tenant_id: tenantId,
        user_id: caller.userId,
        student_guardians: {
          some: { tenant_id: tenantId, student_id: studentId },
        },
      },
      select: { id: true },
    });
    // FR-012/FR-017/FR-018: with identity.relationships ON, a guardian link
    // also needs a live guardian-purpose relationship for THIS learner.
    if (
      guardian &&
      (await learnerPathAllowed(
        prisma,
        tenantId,
        student.organization_id ? [student.organization_id] : [],
        caller.userId,
        studentId,
        GUARDIAN_PATH_PROJECTION,
      ))
    ) {
      return allowed;
    }
  }

  if (
    includesAny(effective, TEACHING_ROLES) &&
    (await hasTeachingRelationship(prisma, tenantId, studentId, caller.userId))
  ) {
    return allowed;
  }
  throw new ForbiddenException(
    'You can only read grades for students you teach or are linked to',
  );
}

/** The boolean-shaped compatibility surface for callers that need no leaf. */
export async function assertStudentGradeAccess(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  caller: GradeReadCaller,
): Promise<void> {
  await assertStudentGradeAccessScoped(prisma, tenantId, studentId, caller);
}

/**
 * FR-016 (ADR-006): the school predicate on the grade ROW's own leaf. A row
 * stamped with another school is never returned to this caller, even inside
 * the same tenant. A NULL (unresolved legacy) leaf is not a wildcard.
 */
function organizationGradeWhere(
  scope: ActorOrganizationScope,
): Prisma.gradesWhereInput {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

/**
 * School predicate on the related STUDENT's leaf, for reads that scope a
 * student relation (program enrolments, transcript requests) rather than the
 * grade row itself.
 */
function organizationStudentWhere(
  scope: ActorOrganizationScope,
): Prisma.gradesWhereInput {
  return scope.tenantWide
    ? {}
    : { students: { organization_id: { in: scope.organizationIds } } };
}

async function teachingGradeWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  scope: ActorOrganizationScope,
): Promise<Prisma.gradesWhereInput[]> {
  const organizationWhere = scope.tenantWide
    ? {}
    : { classes: { organization_id: { in: scope.organizationIds } } };
  // FR-001: every way of teaching a learner counts only in these schools.
  const live = sectionsOfSchools(
    await teachingSchoolsOf(prisma, tenantId, userId),
  );
  const assignments = await prisma.class_subjects.findMany({
    // prisma-scan-allow-unbounded: authorization needs the caller's complete
    // teaching relation set; truncation would hide later legitimate classes.
    where: {
      tenant_id: tenantId,
      teacher_id: userId,
      AND: [{ class_sections: live }],
      class_sections: organizationWhere,
    },
    select: { class_section_id: true, subject_id: true },
  });
  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: [{ user_id: userId }, { profile_id: userId }],
    },
    select: { id: true },
  });
  const classSections = staff
    ? await prisma.class_sections.findMany({
        // prisma-scan-allow-unbounded: complete class-teacher authority set.
        where: {
          tenant_id: tenantId,
          ...organizationWhere,
          AND: [live],
          OR: [
            { class_teacher_id: staff.id },
            { classes: { class_teacher_id: staff.id } },
          ],
        },
        select: { id: true },
      })
    : [];
  const timetable = staff
    ? await prisma.timetable_entries.findMany({
        // prisma-scan-allow-unbounded: complete timetable authority set.
        where: {
          tenant_id: tenantId,
          teacher_id: staff.id,
          class_sections: organizationWhere,
          AND: [{ class_sections: live }],
        },
        select: { class_section_id: true, subject_id: true },
      })
    : [];
  return [
    ...assignments.map((row) => ({
      class_section_id: row.class_section_id,
      subject_id: row.subject_id,
    })),
    ...timetable.map((row) => ({
      class_section_id: row.class_section_id,
      subject_id: row.subject_id,
    })),
    ...classSections.map((row) => ({ class_section_id: row.id })),
  ];
}

/**
 * Students a learner is linked to in this tenant: a student's own profile, or a
 * guardian link. Mirrors the relation assertStudentGradeAccess decides by.
 */
async function linkedLearnerStudentIds(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<string[]> {
  const own = await prisma.students.findMany({
    // prisma-scan-allow-unbounded: authorization needs the caller's complete linked-student set.
    where: { tenant_id: tenantId, profile_id: userId, deleted_at: null },
    select: { id: true },
  });
  const guardians = await prisma.guardians.findMany({
    // prisma-scan-allow-unbounded: authorization needs the caller's complete guardian set.
    where: { tenant_id: tenantId, user_id: userId },
    select: { id: true },
  });
  const links = await prisma.student_guardians.findMany({
    // prisma-scan-allow-unbounded: authorization needs the complete guardian link set.
    where: {
      tenant_id: tenantId,
      guardian_id: { in: guardians.map((g) => g.id) },
    },
    select: { student_id: true },
  });
  // FR-012: guardian-derived learners only; the caller's own rows are not.
  const guardianDerived = await narrowLearnersForPath(
    prisma,
    tenantId,
    undefined,
    userId,
    [...new Set(links.map((l) => l.student_id))],
    GUARDIAN_PATH_PROJECTION,
  );
  return [...new Set([...own.map((s) => s.id), ...guardianDerived])];
}

/**
 * Staff role rows only: a guardian or student row is decided by its
 * relationship, so it can never widen a staff school scope (INV-TENANCY-013).
 */
async function staffGradeOrganizationScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  purpose: 'read' | 'write',
): Promise<ActorOrganizationScope> {
  const staffRows = (
    await resolveActorRoleRows(prisma, tenantId, userId)
  ).filter(
    (row) =>
      !LEARNER_ROLES.includes(
        normalizeRole(row.role) ?? row.role.toLowerCase(),
      ),
  );
  if (!staffRows.length) {
    throw new ForbiddenException(
      purpose === 'read'
        ? 'No staff role authorizes this school-scoped grade read'
        : 'No staff role authorizes this school-scoped grade write',
    );
  }
  return scopeFromRoleRows(staffRows);
}

/**
 * School predicate for a staff grade read keyed by a student id (INV-TENANCY-013,
 * ADR-006 leaf scope). Only staff role rows contribute: a guardian or student row
 * is decided by its relationship, so it can never widen a staff school scope.
 */
export async function gradeStaffSchoolWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<Prisma.gradesWhereInput> {
  return organizationStudentWhere(
    await staffGradeOrganizationScope(prisma, tenantId, userId, 'read'),
  );
}

/**
 * The same staff school scope as a predicate on the STUDENT row itself, for a
 * by-id read keyed by a student id (INV-TENANCY-013): spread into a
 * `students.findFirst` so a sibling school's learner is the same 404 as a
 * missing one.
 */
export async function gradeStaffStudentWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<Prisma.studentsWhereInput> {
  const scope = await staffGradeOrganizationScope(
    prisma,
    tenantId,
    userId,
    'read',
  );
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

/**
 * FR-016: the same staff school scope, pinned to the grade ROW's leaf. Used by
 * update/delete/publish so a write authorized for school A cannot reach a row
 * stamped school B inside the same tenant.
 */
export async function gradeRowSchoolWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<Prisma.gradesWhereInput> {
  return organizationGradeWhere(
    await staffGradeOrganizationScope(prisma, tenantId, userId, 'write'),
  );
}

/** Organization- and relationship-scoped predicate for grade list/aggregate reads. */
export async function gradeReadScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  caller: GradeReadCaller,
): Promise<Prisma.gradesWhereInput> {
  if (!tenantId || !caller.userId || !caller.roles?.length) {
    throw new ForbiddenException('Missing grade-read authority');
  }
  const rows = await resolveActorRoleRows(prisma, tenantId, caller.userId);
  const allowed: Prisma.gradesWhereInput[] = [];
  const leadershipRows = roleRowsAuthorizingCapabilities(
    rows,
    caller.roles.filter((role) =>
      LEADERSHIP_ROLES.includes(normalizeRole(role) ?? role.toLowerCase()),
    ),
  );
  if (leadershipRows.length) {
    const scope = scopeFromRoleRows(leadershipRows);
    if (scope.tenantWide) return { tenant_id: tenantId };
    allowed.push(organizationGradeWhere(scope));
  }

  const teachingRows = roleRowsAuthorizingCapabilities(
    rows,
    caller.roles.filter((role) =>
      TEACHING_ROLES.includes(normalizeRole(role) ?? role.toLowerCase()),
    ),
  );
  if (teachingRows.length) {
    allowed.push(
      ...(await teachingGradeWhere(
        prisma,
        tenantId,
        caller.userId,
        scopeFromRoleRows(teachingRows),
      )),
    );
  }

  // A guardian or self caller is decided by that relationship (INV-TENANCY-013),
  // never by an unscoped branch: an empty `{}` here matched every tenant grade.
  if (
    includesAny(normalized(caller.roles), LEARNER_ROLES) &&
    roleRowsAuthorizingCapabilities(rows, LEARNER_ROLES).length > 0
  ) {
    allowed.push({
      student_id: {
        in: await linkedLearnerStudentIds(prisma, tenantId, caller.userId),
      },
    });
  }
  return {
    tenant_id: tenantId,
    OR: allowed.length ? allowed : [{ id: { in: [] } }],
  };
}

/** True when the caller's route-authorizing rows cover one target school. */
export async function gradeCallerCoversOrganization(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string | null,
  caller: GradeReadCaller,
): Promise<boolean> {
  const rows = roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(prisma, tenantId, caller.userId),
    caller.roles ?? [],
  );
  return scopeCoversOrganization(scopeFromRoleRows(rows), organizationId);
}
