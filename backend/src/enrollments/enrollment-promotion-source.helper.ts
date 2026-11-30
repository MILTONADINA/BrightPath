import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { PromotionResult } from './enrollment-promotion-partition';

/**
 * enrollments-8 (INV-TRUTH-040, INV-TENANCY-013): the declared source of a
 * batch promotion. academic_years carries NO school column (it is a tenant
 * calendar), so the year is resolved by tenant; the school is the target
 * section's school (classes.organization_id) and is predicated on the source
 * LEARNERS (students.organization_id) in the row query.
 */
export const PROMOTION_SOURCE_YEAR_REQUIRED =
  'ENROLLMENT.PROMOTION.SOURCE_YEAR_REQUIRED';

export const PROMOTION_CONFLICTED_ERROR =
  'Conflicted: not an active row of the source academic year in the target school';

type YearRow = { id: string; start_date: Date };

export type PromotionSource = { sourceYearId: string; organizationId: string };

export class PromotionSourceYearRequiredException extends BadRequestException {
  constructor(reason: 'NO_PREDECESSOR' | 'AMBIGUOUS_PREDECESSOR') {
    super({
      code: PROMOTION_SOURCE_YEAR_REQUIRED,
      reason,
      message:
        'The source academic year of this promotion cannot be determined; send sourceAcademicYearId.',
    });
  }
}

/**
 * The year with the greatest start_date strictly before the target's (both
 * @db.Date, compared as UTC-midnight instants). None, or two years sharing
 * that start date, is "cannot be determined": never a guess.
 */
export function pickPredecessorYearId(
  years: YearRow[],
  targetYearId: string,
): string {
  const target = years.find((y) => y.id === targetYearId);
  if (!target) throw new PromotionSourceYearRequiredException('NO_PREDECESSOR');
  const earlier = years.filter(
    (y) => y.start_date.getTime() < target.start_date.getTime(),
  );
  if (earlier.length === 0) {
    throw new PromotionSourceYearRequiredException('NO_PREDECESSOR');
  }
  const latest = Math.max(...earlier.map((y) => y.start_date.getTime()));
  const tied = earlier.filter((y) => y.start_date.getTime() === latest);
  if (tied.length !== 1) {
    throw new PromotionSourceYearRequiredException('AMBIGUOUS_PREDECESSOR');
  }
  return tied[0].id;
}

export async function resolvePromotionSource(
  prisma: PrismaService,
  tenantId: string,
  targetYearId: string,
  toClassSectionId: string,
  sourceAcademicYearId: string | undefined,
): Promise<PromotionSource> {
  const section = await prisma.class_sections.findFirst({
    where: { id: toClassSectionId, tenant_id: tenantId },
    select: { classes: { select: { organization_id: true } } },
  });
  // A section with no class has no school: fail closed.
  const organizationId = section?.classes?.organization_id;
  if (!organizationId) {
    throw new NotFoundException('Target class section not found');
  }
  if (sourceAcademicYearId) {
    const known = await prisma.academic_years.findFirst({
      where: { id: sourceAcademicYearId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!known) throw new NotFoundException('Source academic year not found');
    return { sourceYearId: sourceAcademicYearId, organizationId };
  }
  const years = await prisma.academic_years.findMany({
    // prisma-scan-allow-unbounded: one tenant's academic calendar (a handful
    // of rows); a cap would drop the predecessor and silently misdeclare it.
    where: { tenant_id: tenantId },
    select: { id: true, start_date: true },
  });
  return {
    sourceYearId: pickPredecessorYearId(years, targetYearId),
    organizationId,
  };
}

/**
 * Ids the scoped source read (tenant + source year + school) did not return
 * are "Not found"; those that still exist as live rows of the tenant are
 * relabelled conflicted: they sit outside the declared source and are never
 * promoted. A truly unknown id keeps "Not found".
 */
export async function reportConflicted(
  tx: Prisma.TransactionClient,
  tenantId: string,
  results: PromotionResult[],
): Promise<void> {
  const missing = results.filter((r) => r.error === 'Not found');
  if (missing.length === 0) return;
  const outside = await tx.student_enrollments.findMany({
    where: {
      id: { in: missing.map((r) => r.enrollmentId) },
      tenant_id: tenantId,
      deleted_at: null,
    },
    select: { id: true },
    take: missing.length,
  });
  const outsideIds = new Set(outside.map((r) => r.id));
  for (const result of missing) {
    if (outsideIds.has(result.enrollmentId)) {
      result.error = PROMOTION_CONFLICTED_ERROR;
    }
  }
}
