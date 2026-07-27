import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertPlacementCoherence,
  RequestedPlacement,
} from './enrollment-target-coherence-guard';

/**
 * R7-25 / R18-04 / R18-05: batched tenant guard for the bulk + promotion
 * enrollment paths.
 *
 * Every client-supplied FK on the new enrollment rows (student_id,
 * class_section_id, grade_level_id, academic_year_id) must belong to the
 * caller's tenant before we stamp the rows' own tenant_id. Prisma bypasses RLS
 * and the DB FK constraint only requires the row to exist in SOME tenant, so
 * without these checks a tenant-A admin can create in-tenant enrollments that
 * reference ANOTHER tenant's student/section/grade/year.
 *
 * The student leak is the worst (R18-04, HIGH): EnrollmentsQueryService.findOne
 * joins `include:{ students }` with NO tenant predicate, so a foreign student_id
 * leaks that student's PII (first/last name, admission_number) via
 * GET /enrollments/:id. The academic_year_id gap (R18-05, LOW) is an FK/reporting
 * desync with no PII join. Mirrors the single-create
 * assertEnrollmentTargetsInTenant.
 *
 * Each id set is de-duplicated and validated in one bounded findMany; a miss
 * 404s the whole batch. Lives in its own file so the bulk/promotion services
 * stay under the backend god-file line limit.
 */
export async function assertBulkEnrollmentTargetsInTenant(
  prisma: PrismaService,
  tenantId: string,
  targets: {
    studentIds?: string[];
    classSectionIds?: string[];
    gradeLevelIds?: string[];
    academicYearIds?: string[];
    placements?: RequestedPlacement[];
  },
): Promise<void> {
  await assertSet(
    () =>
      prisma.students.findMany({
        where: {
          id: { in: uniq(targets.studentIds) },
          tenant_id: tenantId,
          deleted_at: null,
        },
        select: { id: true },
        take: uniq(targets.studentIds).length,
      }),
    uniq(targets.studentIds),
    'Target student not found',
  );
  const sectionIds = uniq(targets.classSectionIds);
  const sections =
    sectionIds.length === 0
      ? []
      : await prisma.class_sections.findMany({
          where: { id: { in: sectionIds }, tenant_id: tenantId },
          select: {
            id: true,
            grade_level_id: true,
            academic_year_id: true,
          },
          take: sectionIds.length,
        });
  if (sections.length !== sectionIds.length) {
    throw new NotFoundException('Target class section not found');
  }
  assertPlacementCoherence(sections, targets.placements ?? []);
  await assertSet(
    () =>
      prisma.grade_levels.findMany({
        where: { id: { in: uniq(targets.gradeLevelIds) }, tenant_id: tenantId },
        select: { id: true },
        take: uniq(targets.gradeLevelIds).length,
      }),
    uniq(targets.gradeLevelIds),
    'Target grade level not found',
  );
  await assertSet(
    () =>
      prisma.academic_years.findMany({
        where: {
          id: { in: uniq(targets.academicYearIds) },
          tenant_id: tenantId,
        },
        select: { id: true },
        take: uniq(targets.academicYearIds).length,
      }),
    uniq(targets.academicYearIds),
    'Target academic year not found',
  );
}

function uniq(ids?: string[]): string[] {
  return [...new Set((ids ?? []).filter(Boolean))];
}

async function assertSet(
  query: () => Promise<{ id: string }[]>,
  ids: string[],
  message: string,
): Promise<void> {
  if (ids.length === 0) return;
  const found = await query();
  if (found.length !== ids.length) throw new NotFoundException(message);
}
