import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertPlacementCoherence } from './enrollment-target-coherence-guard';
import { lockAndAssertBulkEnrollmentTargetsInTenant } from './enrollment-bulk-fk-guard';

/**
 * R9-02 tenant guard for the single-create / transfer enrollment paths.
 *
 * Every client-supplied FK on a new enrollment must belong to the caller's
 * tenant before we stamp the new row's own tenant_id. Prisma bypasses RLS and
 * the DB FK constraint only requires the referenced row to exist in SOME tenant,
 * so without these checks a tenant-A admin could create an in-tenant enrollment
 * (tenant A) that references tenant-B's student/section/grade/year. Enrollments
 * QueryService.findOne then joins `include:{ students, class_sections }` with no
 * tenant predicate and leaks the foreign student's PII (first/last name,
 * admission_number). Mirrors EnrollmentsBulkService.assertTargetsInTenant
 * (R7-25). Each present id is validated in parallel; a miss 404s the whole write.
 *
 * Extracted into a standalone helper (rather than inlined) to keep
 * EnrollmentsMutationsService under the 200-line service limit.
 */
export async function assertEnrollmentTargetsInTenant(
  prisma: PrismaService,
  tenantId: string,
  targets: {
    studentId?: string;
    classSectionId?: string;
    gradeLevelId?: string;
    academicYearId?: string;
  },
): Promise<void> {
  const checks: Promise<void>[] = [];
  const requireRow = (found: Promise<{ id: string } | null>, message: string) =>
    checks.push(
      found.then((row) => {
        if (!row) throw new NotFoundException(message);
      }),
    );
  const section = targets.classSectionId
    ? prisma.class_sections.findFirst({
        where: {
          id: targets.classSectionId,
          tenant_id: tenantId,
          is_active: true,
        },
        select: {
          id: true,
          grade_level_id: true,
          academic_year_id: true,
        },
      })
    : undefined;

  if (targets.studentId)
    requireRow(
      prisma.students.findFirst({
        where: {
          id: targets.studentId,
          tenant_id: tenantId,
          deleted_at: null,
        },
        select: { id: true },
      }),
      'Student not found',
    );
  if (section) requireRow(section, 'Class section not found');
  if (targets.gradeLevelId)
    requireRow(
      prisma.grade_levels.findFirst({
        where: { id: targets.gradeLevelId, tenant_id: tenantId },
        select: { id: true },
      }),
      'Grade level not found',
    );
  if (targets.academicYearId)
    requireRow(
      prisma.academic_years.findFirst({
        where: { id: targets.academicYearId, tenant_id: tenantId },
        select: { id: true },
      }),
      'Academic year not found',
    );

  await Promise.all(checks);
  const foundSection = await section;
  if (foundSection && targets.classSectionId) {
    assertPlacementCoherence(
      [foundSection],
      [
        {
          classSectionId: targets.classSectionId,
          gradeLevelId: targets.gradeLevelId,
          academicYearId: targets.academicYearId,
        },
      ],
    );
  }
}

/** Authoritative in-transaction target check used immediately before insert. */
export function lockAndAssertEnrollmentTargetsInTenant(
  tx: Prisma.TransactionClient,
  tenantId: string,
  targets: {
    studentId?: string;
    classSectionId?: string;
    gradeLevelId?: string;
    academicYearId?: string;
  },
) {
  return lockAndAssertBulkEnrollmentTargetsInTenant(tx, tenantId, {
    studentIds: targets.studentId ? [targets.studentId] : [],
    classSectionIds: targets.classSectionId ? [targets.classSectionId] : [],
    gradeLevelIds: targets.gradeLevelId ? [targets.gradeLevelId] : [],
    academicYearIds: targets.academicYearId ? [targets.academicYearId] : [],
    placements: targets.classSectionId
      ? [
          {
            classSectionId: targets.classSectionId,
            gradeLevelId: targets.gradeLevelId,
            academicYearId: targets.academicYearId,
          },
        ]
      : [],
  });
}
