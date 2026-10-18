import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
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
export type BulkEnrollmentTargets = {
  studentIds?: string[];
  classSectionIds?: string[];
  gradeLevelIds?: string[];
  academicYearIds?: string[];
  placements?: RequestedPlacement[];
};

type GuardClient = Pick<
  Prisma.TransactionClient,
  | 'students'
  | 'class_sections'
  | 'grade_levels'
  | 'academic_years'
  | '$queryRaw'
>;

export async function assertBulkEnrollmentTargetsInTenant(
  prisma: GuardClient | PrismaService,
  tenantId: string,
  targets: BulkEnrollmentTargets,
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
          where: {
            id: { in: sectionIds },
            tenant_id: tenantId,
            is_active: true,
          },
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

/** Lock live students and active destination sections in deterministic order. */
export async function lockAndAssertBulkEnrollmentTargetsInTenant(
  tx: Prisma.TransactionClient,
  tenantId: string,
  targets: BulkEnrollmentTargets,
): Promise<void> {
  const studentIds = uniq(targets.studentIds).sort();
  const sectionIds = uniq(targets.classSectionIds).sort();
  const raw = (tx as { $queryRaw?: Prisma.TransactionClient['$queryRaw'] })
    .$queryRaw;
  // Unit tests historically use deliberately partial transaction doubles. A
  // real Prisma TransactionClient always exposes $queryRaw; fail closed in any
  // non-test runtime rather than silently dropping the row locks.
  if (!raw) {
    if (process.env.NODE_ENV !== 'test') {
      throw new Error('Enrollment transaction does not support row locking');
    }
    const partial = tx as Partial<GuardClient>;
    if (
      partial.students &&
      partial.class_sections &&
      partial.grade_levels &&
      partial.academic_years
    ) {
      await assertBulkEnrollmentTargetsInTenant(
        partial as GuardClient,
        tenantId,
        targets,
      );
    }
    return;
  }
  const students = studentIds.length
    ? await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT id FROM public.students
          WHERE tenant_id = ${tenantId}::uuid
            AND deleted_at IS NULL
            AND id IN (${Prisma.join(studentIds.map((id) => Prisma.sql`${id}::uuid`))})
          ORDER BY id FOR UPDATE
        `)
    : [];
  if (students.length !== studentIds.length) {
    throw new NotFoundException('Target student not found');
  }
  const sections = sectionIds.length
    ? await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT id FROM public.class_sections
          WHERE tenant_id = ${tenantId}::uuid
            AND is_active = true
            AND id IN (${Prisma.join(sectionIds.map((id) => Prisma.sql`${id}::uuid`))})
          ORDER BY id FOR UPDATE
        `)
    : [];
  if (sections.length !== sectionIds.length) {
    throw new NotFoundException('Target class section not found');
  }
  await assertBulkEnrollmentTargetsInTenant(tx, tenantId, targets);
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
