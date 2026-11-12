import { requireActorId } from '../common/require-actor-id';
import type { Prisma } from '@prisma/client';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { LMS_MATERIAL_AUTHOR_ROLES } from './lms-access-roles';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import {
  GUARDIAN_PATH_PROJECTION,
  narrowLearnersForPath,
} from '../identity/learner-relationship-path-narrowing.helper';

export const STUDENT_MATERIAL_VISIBILITY = ['students_only', 'public'] as const;

const MATERIAL_STAFF_ROLES = new Set<AppRole>(LMS_MATERIAL_AUTHOR_ROLES);

export function hasTenantMaterialAccess(roles: AppRole[]): boolean {
  return roles.some((role) => MATERIAL_STAFF_ROLES.has(role));
}

async function enrolledClassIds(
  prisma: PrismaService,
  tenantId: string,
  studentIds: string[],
): Promise<string[]> {
  if (studentIds.length === 0) return [];
  const enrollments = await prisma.student_enrollments.findMany({
    // prisma-scan-allow-unbounded: INV-TRUTH-004 requires every active
    // enrolment before class-id filtering/de-duplication; the caller's
    // complete learner-id in-list bounds the authorization read.
    where: {
      tenant_id: tenantId,
      student_id: { in: studentIds },
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
    },
    select: { class_sections: { select: { class_id: true } } },
  });
  return [
    ...new Set(
      enrollments.flatMap((row) =>
        row.class_sections?.class_id ? [row.class_sections.class_id] : [],
      ),
    ),
  ];
}

export interface MaterialAudience {
  classIds: string[];
  courseIds: string[];
}

async function enrolledAudience(
  prisma: PrismaService,
  tenantId: string,
  studentIds: string[],
): Promise<MaterialAudience> {
  if (studentIds.length === 0) return { classIds: [], courseIds: [] };
  const [classIds, courseEnrollments] = await Promise.all([
    enrolledClassIds(prisma, tenantId, studentIds),
    prisma.student_course_enrollments.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 requires the complete
      // learner-scoped course audience before course-id de-duplication.
      where: {
        tenant_id: tenantId,
        student_id: { in: studentIds },
        status: { in: ENROLLED_STATUSES },
      },
      select: { course_id: true },
    }),
  ]);
  return {
    classIds,
    courseIds: [
      ...new Set((courseEnrollments ?? []).map((row) => row.course_id)),
    ],
  };
}

async function learnerStudentIds(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  roles: AppRole[],
): Promise<string[]> {
  if (roles.includes(APP_ROLES.STUDENT)) {
    const student = await prisma.students.findFirst({
      where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    return student ? [student.id] : [];
  }
  if (!roles.includes(APP_ROLES.PARENT)) return [];
  const links = await prisma.student_guardians.findMany({
    // prisma-scan-allow-unbounded: INV-TRUTH-004 requires every child link
    // before student-id de-duplication; one guardian identity bounds the set.
    where: {
      tenant_id: tenantId,
      guardians: { user_id: userId, tenant_id: tenantId },
      students: { tenant_id: tenantId, deleted_at: null },
    },
    select: { student_id: true },
  });
  // FR-012/FR-017: identity.relationships ON keeps only learners the parent
  // holds a live guardian-purpose relationship for; OFF: unchanged.
  return narrowLearnersForPath(
    prisma,
    tenantId,
    undefined,
    userId,
    [...new Set(links.map((link) => link.student_id))],
    GUARDIAN_PATH_PROJECTION,
  );
}

/** Null means tenant-wide staff access; an array is the learner class allowlist. */
export async function resolveMaterialClassIdsForCaller(
  prisma: PrismaService,
  userId: string | undefined,
  tenantId: string,
  roles: AppRole[],
): Promise<string[] | null> {
  if (hasTenantMaterialAccess(roles)) return null;
  if (!userId) return [];

  const studentIds = await learnerStudentIds(prisma, userId, tenantId, roles);
  return (await enrolledAudience(prisma, tenantId, studentIds)).classIds;
}

/** Resolve both secondary-class and tertiary-course learner audiences. */
export async function resolveMaterialAudienceForCaller(
  prisma: PrismaService,
  userId: string | undefined,
  tenantId: string,
  roles: AppRole[],
): Promise<MaterialAudience | null> {
  if (hasTenantMaterialAccess(roles)) return null;
  if (!userId) return { classIds: [], courseIds: [] };

  const studentIds = await learnerStudentIds(prisma, userId, tenantId, roles);
  return enrolledAudience(prisma, tenantId, studentIds);
}

export function materialAudienceWhere(
  audience: MaterialAudience,
): Prisma.course_materialsWhereInput[] {
  return [
    ...(audience.classIds.length
      ? [{ class_id: { in: audience.classIds } }]
      : []),
    ...(audience.courseIds.length
      ? [{ class_id: null, course_id: { in: audience.courseIds } }]
      : []),
  ];
}

/**
 * Access branches for a caller who may be staff in one school and a learner in
 * another. Staff authority stays paired with its own role row; the learner
 * branch remains published-only instead of being widened by an unrelated role.
 */
export async function materialAccessWhereForCaller(
  prisma: PrismaService,
  userId: string | undefined,
  tenantId: string,
  roles: AppRole[],
  staffCapabilityRoles: readonly string[] = LMS_MATERIAL_AUTHOR_ROLES,
): Promise<Prisma.course_materialsWhereInput[]> {
  const branches: Prisma.course_materialsWhereInput[] = [];
  if (hasTenantMaterialAccess(roles)) {
    const scope = await resolveActorCapabilityOrganizationScope(
      prisma,
      tenantId,
      requireActorId(userId),
      staffCapabilityRoles,
    );
    if (scope.tenantWide) return [{}];
    if (scope.organizationIds.length > 0) {
      branches.push({ organization_id: { in: scope.organizationIds } });
    }
  }
  if (
    userId &&
    (roles.includes(APP_ROLES.STUDENT) || roles.includes(APP_ROLES.PARENT))
  ) {
    const studentIds = await learnerStudentIds(prisma, userId, tenantId, roles);
    const audience = await enrolledAudience(prisma, tenantId, studentIds);
    for (const target of materialAudienceWhere(audience)) {
      branches.push({
        AND: [target, { visibility: { in: [...STUDENT_MATERIAL_VISIBILITY] } }],
      });
    }
  }
  return branches;
}

/** Predicate used by progress writes so a tenant UUID alone never grants access. */
export async function studentAccessibleMaterialWhere(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  materialId: string,
): Promise<Prisma.course_materialsWhereInput | null> {
  const audience = await enrolledAudience(prisma, tenantId, [studentId]);
  const allowed = materialAudienceWhere(audience);
  if (allowed.length === 0) return null;
  return {
    id: materialId,
    tenant_id: tenantId,
    OR: allowed,
    visibility: { in: [...STUDENT_MATERIAL_VISIBILITY] },
  };
}
