import type { Prisma } from '@prisma/client';
import type { SupersededYear } from './membership-facts.helper';

/** The legacy rows the membership store owns, grouped by academic year. */
export function supersededClauses(
  superseded: readonly SupersededYear[],
): Prisma.student_enrollmentsWhereInput[] {
  const byYear = new Map<string, string[]>();
  for (const { learnerId, academicYearId } of superseded) {
    const list = byYear.get(academicYearId) ?? [];
    list.push(learnerId);
    byYear.set(academicYearId, list);
  }
  return [...byYear.entries()].map(([academic_year_id, learnerIds]) => ({
    academic_year_id,
    student_id: { in: learnerIds },
  }));
}

/**
 * A reader's own legacy predicate, minus superseded learner-years. With none,
 * the predicate is returned unchanged, so a school with no membership reads
 * exactly what it read before.
 */
export function excludingSuperseded(
  where: Prisma.student_enrollmentsWhereInput,
  superseded: readonly SupersededYear[],
): Prisma.student_enrollmentsWhereInput {
  if (superseded.length === 0) return where;
  return { AND: [where, { NOT: { OR: supersededClauses(superseded) } }] };
}
