import type { Prisma } from '@prisma/client';
import type { SupersededYear } from './membership-facts.helper';

/**
 * The legacy rows the membership store owns: by academic year, and for a year
 * owned only by ended memberships, only the rows recorded before the end.
 */
export function supersededClauses(
  superseded: readonly SupersededYear[],
): Prisma.student_enrollmentsWhereInput[] {
  const byYear = new Map<string, string[]>();
  const ended: Prisma.student_enrollmentsWhereInput[] = [];
  for (const { learnerId, academicYearId, endedAt } of superseded) {
    if (endedAt) {
      ended.push({
        academic_year_id: academicYearId,
        student_id: learnerId,
        created_at: { lte: endedAt },
      });
      continue;
    }
    const list = byYear.get(academicYearId) ?? [];
    list.push(learnerId);
    byYear.set(academicYearId, list);
  }
  return [
    ...[...byYear.entries()].map(([academic_year_id, learnerIds]) => ({
      academic_year_id,
      student_id: { in: learnerIds },
    })),
    ...ended,
  ];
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
