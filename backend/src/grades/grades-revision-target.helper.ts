import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  gradeRolesEffectiveAtTarget,
  organizationFromSection,
} from './grades-write-organization.guard';

/**
 * Loads one grade for the revision path WITHOUT the live-only filter, so a
 * withdrawn grade's history stays readable. Tenant-scoped; the school
 * (organizationId) is derived from the grade's class section or programme.
 */
export async function loadRevisionGrade(
  prisma: PrismaService,
  gradeId: string,
  tenantId: string,
) {
  const grade = await prisma.grades.findFirst({
    where: { id: gradeId, tenant_id: tenantId },
    select: {
      id: true,
      assessment_id: true,
      marks_obtained: true,
      max_marks: true,
      letter_grade: true,
      remarks: true,
      verified_at: true,
      deleted_at: true,
      updated_at: true,
      entered_by: true,
      class_sections: {
        select: {
          classes: { select: { organization_id: true } },
          programs: { select: { organization_id: true } },
        },
      },
    },
  });
  if (!grade) return null;
  return {
    ...grade,
    organizationId: organizationFromSection(grade.class_sections),
  };
}

export type RevisionGrade = NonNullable<
  Awaited<ReturnType<typeof loadRevisionGrade>>
>;

export function notFoundGrade(gradeId: string): NotFoundException {
  return new NotFoundException(`Grade ${gradeId} not found`);
}

/**
 * Throw unless the caller holds one of `requiredRoles` through a role row that
 * is effective in the grade's school (gradeRolesEffectiveAtTarget reads the
 * database role rows, not the claimed JWT roles). Role rows scoped to another
 * school grant nothing here, which is the cross-school denial.
 */
export async function requireRoleInGradeSchool(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  requiredRoles: readonly string[],
  organizationId: string | null,
): Promise<void> {
  await gradeRolesEffectiveAtTarget(
    prisma,
    tenantId,
    userId,
    requiredRoles,
    organizationId,
  );
}
