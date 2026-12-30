import {
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { normalizeRole } from '../auth/app-roles';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { assertHodOwnsSubject } from '../grades/hod-department-guard';
import { liveAssignmentOnly } from '../teacher/teaching-assignee.helper';

export const ASSIGNMENT_READ_CAPABILITY_ROLES = [
  'admin',
  'school_admin',
  'teacher',
  'class_teacher',
  'hod',
  'hod_tvet',
  'principal',
  'deputy_principal',
  'exam_officer',
  'owner',
  'org_admin',
  'platform_admin',
  'student',
] as const;

export const ASSIGNMENT_STAFF_CAPABILITY_ROLES = [
  'admin',
  'school_admin',
  'teacher',
  'class_teacher',
  'hod',
  'hod_tvet',
  'principal',
  'deputy_principal',
  'exam_officer',
  'owner',
  'org_admin',
  'platform_admin',
] as const;

const FULL_SCHOOL_READ_ROLES = new Set([
  'admin',
  'principal',
  'deputy_principal',
  'exam_officer',
  'owner',
  'org_admin',
  'platform_admin',
]);
const TEACHING_ROLES = new Set(['teacher', 'class_teacher']);
const HOD_ROLES = new Set(['hod', 'hod_tvet']);
const MAX_SCOPE_ROWS = 1_000;

function requireBoundedScope<T>(rows: T[], label: string): T[] {
  if (rows.length > MAX_SCOPE_ROWS) {
    throw new ServiceUnavailableException(
      `${label} exceeds the safe assignment scope; narrow the organization`,
    );
  }
  return rows;
}

function normalizedRoles(roles: readonly string[] | undefined): Set<string> {
  return new Set(
    (roles ?? [])
      .map((role) => normalizeRole(role))
      .filter((role): role is NonNullable<typeof role> => role !== null),
  );
}

function organizationBranch(organizationId: string | null) {
  return organizationId
    ? { classes: { is: { organization_id: organizationId } } }
    : {};
}

/**
 * List predicate that keeps every authorizing role paired with its own school.
 * Tenant-wide rows may see classless assignments; scoped rows never can.
 */
export async function assignmentListScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  callerRoles: readonly string[],
): Promise<Prisma.lms_assignmentsWhereInput> {
  if (!userId) throw new ForbiddenException('Missing caller identity');
  const requested = normalizedRoles(callerRoles);
  const rows = roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(prisma, tenantId, userId),
    ASSIGNMENT_READ_CAPABILITY_ROLES,
  ).filter((row) => {
    const normalized = normalizeRole(row.role);
    return (
      normalized !== null && (requested.size === 0 || requested.has(normalized))
    );
  });
  const branches: Prisma.lms_assignmentsWhereInput[] = [];
  const teachingRows = rows.filter((row) => {
    const role = normalizeRole(row.role);
    return role !== null && TEACHING_ROLES.has(role);
  });
  const teachingAssignments = teachingRows.length
    ? await prisma.class_subjects.findMany({
        where: {
          tenant_id: tenantId,
          teacher_id: userId,
          ...(await liveAssignmentOnly(prisma, tenantId, userId)),
        },
        take: MAX_SCOPE_ROWS + 1,
        select: {
          subject_id: true,
          class_sections: { select: { class_id: true } },
        },
      })
    : [];
  requireBoundedScope(teachingAssignments, 'Teacher assignment scope');
  for (const row of rows) {
    const role = normalizeRole(row.role);
    if (!role) continue;
    const organizationId = row.organization_id ?? null;
    const organization = organizationBranch(organizationId);
    if (FULL_SCHOOL_READ_ROLES.has(role)) {
      branches.push(organization);
      continue;
    }
    if (TEACHING_ROLES.has(role)) {
      branches.push({
        ...organization,
        OR: [
          { created_by: userId },
          ...teachingAssignments.map((assignment) => ({
            class_id: assignment.class_sections.class_id,
            subject_id: assignment.subject_id,
          })),
        ],
      });
      continue;
    }
    if (HOD_ROLES.has(role)) {
      const subjects = await prisma.lms_assignments.findMany({
        where: { tenant_id: tenantId, ...organization },
        distinct: ['subject_id'],
        take: MAX_SCOPE_ROWS + 1,
        select: { subject_id: true },
      });
      requireBoundedScope(subjects, 'Department assignment scope');
      for (const { subject_id: subjectId } of subjects) {
        try {
          await assertHodOwnsSubject(prisma, {
            tenantId,
            userId,
            subjectId,
            roles: [role],
          });
          branches.push({ ...organization, subject_id: subjectId });
        } catch (error) {
          if (!(error instanceof ForbiddenException)) throw error;
        }
      }
      continue;
    }
    // Learner-only fall-through: same enrolment predicate as learnerOnlyReadWhere.
    // enrolledClassBranch uses an AND key, so it cannot overwrite `classes`.
    branches.push({
      ...organization,
      is_published: true,
      ...enrolledClassBranch(tenantId, userId),
    });
  }
  return { OR: branches.length ? branches : [{ id: { in: [] } }] };
}

export interface ScopedAssignmentTarget {
  id: string;
  class_id: string | null;
  subject_id: string | null;
  created_by: string | null;
  max_score: Prisma.Decimal | null;
  organizationId: string | null;
  effectiveRoles: string[];
}

/** Resolve role rows effective at a class-bearing assignment target. */
export async function resolveAssignmentEffectiveRoles(
  prisma: PrismaService,
  tenantId: string,
  classId: string | null,
  userId: string,
  callerRoles: readonly string[],
  capabilityRoles: readonly string[],
): Promise<string[]> {
  if (!userId) throw new ForbiddenException('Missing caller identity');
  const klass = classId
    ? await prisma.classes.findFirst({
        where: { id: classId, tenant_id: tenantId },
        select: { organization_id: true },
      })
    : null;
  if (classId && !klass) {
    throw new ForbiddenException('Assignment class scope cannot be resolved');
  }
  const requested = normalizedRoles(callerRoles);
  return rolesEffectiveInOrganization(
    roleRowsAuthorizingCapabilities(
      await resolveActorRoleRows(prisma, tenantId, userId),
      capabilityRoles,
    ),
    klass?.organization_id ?? null,
  )
    .map((role) => normalizeRole(role))
    .filter(
      (role): role is NonNullable<typeof role> =>
        role !== null && (requested.size === 0 || requested.has(role)),
    );
}

/** Resolve one target and the route-capability roles effective at its school. */
export async function resolveScopedAssignmentTarget(
  prisma: PrismaService,
  tenantId: string,
  assignmentId: string,
  userId: string,
  callerRoles: readonly string[],
  capabilityRoles: readonly string[] = ASSIGNMENT_READ_CAPABILITY_ROLES,
): Promise<ScopedAssignmentTarget> {
  if (!userId) throw new ForbiddenException('Missing caller identity');
  const assignment = await prisma.lms_assignments.findFirst({
    where: { id: assignmentId, tenant_id: tenantId },
    select: {
      id: true,
      class_id: true,
      subject_id: true,
      created_by: true,
      max_score: true,
      classes: { select: { organization_id: true } },
    },
  });
  if (!assignment) throw new NotFoundException('Assignment not found');
  const fallbackClass =
    assignment.class_id && !assignment.classes
      ? await prisma.classes.findFirst({
          where: { id: assignment.class_id, tenant_id: tenantId },
          select: { organization_id: true },
        })
      : null;
  if (assignment.class_id && !assignment.classes && !fallbackClass) {
    throw new ForbiddenException('Assignment class scope cannot be resolved');
  }
  const organizationId =
    assignment.classes?.organization_id ??
    fallbackClass?.organization_id ??
    null;
  const requested = normalizedRoles(callerRoles);
  const effectiveRoles = rolesEffectiveInOrganization(
    roleRowsAuthorizingCapabilities(
      await resolveActorRoleRows(prisma, tenantId, userId),
      capabilityRoles,
    ),
    organizationId,
  )
    .map((role) => normalizeRole(role))
    .filter(
      (role): role is NonNullable<typeof role> =>
        role !== null && (requested.size === 0 || requested.has(role)),
    );
  if (!effectiveRoles.length) {
    throw new ForbiddenException(
      'No role row authorizes this assignment in its school',
    );
  }
  return { ...assignment, organizationId, effectiveRoles };
}

/** Pin a second read/write to the same school-bearing assignment snapshot. */
export function scopedAssignmentIdentityWhere(
  target: Pick<ScopedAssignmentTarget, 'id' | 'class_id'>,
  tenantId: string,
): Prisma.lms_assignmentsWhereInput {
  return { id: target.id, tenant_id: tenantId, class_id: target.class_id };
}

/** The caller is enrolled (active, not deleted) in a class section of the assignment's class. */
function enrolledClassBranch(
  tenantId: string,
  userId: string,
): Prisma.lms_assignmentsWhereInput {
  // AND keeps this apart from organizationBranch's own `classes` key.
  return {
    AND: [
      {
        classes: {
          is: {
            class_sections: {
              some: {
                tenant_id: tenantId,
                student_enrollments: {
                  some: {
                    tenant_id: tenantId,
                    status: { in: ENROLLED_STATUSES },
                    deleted_at: null,
                    students: {
                      is: {
                        profile_id: userId,
                        tenant_id: tenantId,
                        deleted_at: null,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    ],
  };
}

/**
 * Single-row counterpart of the list's learner branch. Roles that read the
 * whole school, teach, or lead a department keep the identity-only predicate;
 * a caller left with only learner roles may read one published assignment of a
 * class they are enrolled in, so a by-id fetch cannot reach past the list.
 */
export function learnerOnlyReadWhere(
  tenantId: string,
  userId: string,
  effectiveRoles: readonly string[],
): Prisma.lms_assignmentsWhereInput {
  const roles = normalizedRoles(effectiveRoles);
  const broader = [...roles].some(
    (role) =>
      FULL_SCHOOL_READ_ROLES.has(role) ||
      TEACHING_ROLES.has(role) ||
      HOD_ROLES.has(role),
  );
  if (broader) return {};
  return { is_published: true, ...enrolledClassBranch(tenantId, userId) };
}
