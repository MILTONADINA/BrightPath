import type { Prisma } from '@prisma/client';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

export const STUDENT_MATERIAL_VISIBILITY = ['students_only', 'public'] as const;

const MATERIAL_STAFF_ROLES = new Set<AppRole>([
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.HOD,
  APP_ROLES.TEACHER,
]);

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
    where: {
      tenant_id: tenantId,
      student_id: { in: studentIds },
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
    },
    select: { class_sections: { select: { class_id: true } } },
    take: 1000,
  });
  return [
    ...new Set(
      enrollments.flatMap((row) =>
        row.class_sections?.class_id ? [row.class_sections.class_id] : [],
      ),
    ),
  ];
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

  let studentIds: string[] = [];
  if (roles.includes(APP_ROLES.STUDENT)) {
    const student = await prisma.students.findFirst({
      where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (student) studentIds = [student.id];
  } else if (roles.includes(APP_ROLES.PARENT)) {
    const links = await prisma.student_guardians.findMany({
      where: {
        tenant_id: tenantId,
        guardians: { user_id: userId, tenant_id: tenantId },
        students: { tenant_id: tenantId, deleted_at: null },
      },
      select: { student_id: true },
      take: 100,
    });
    studentIds = [...new Set(links.map((link) => link.student_id))];
  }
  return enrolledClassIds(prisma, tenantId, studentIds);
}

/** Predicate used by progress writes so a tenant UUID alone never grants access. */
export async function studentAccessibleMaterialWhere(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  materialId: string,
): Promise<Prisma.course_materialsWhereInput | null> {
  const classIds = await enrolledClassIds(prisma, tenantId, [studentId]);
  if (classIds.length === 0) return null;
  return {
    id: materialId,
    tenant_id: tenantId,
    class_id: { in: classIds },
    visibility: { in: [...STUDENT_MATERIAL_VISIBILITY] },
  };
}
