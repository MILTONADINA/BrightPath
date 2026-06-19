import { PrismaService } from '../prisma/prisma.service';

// Grade range entry from the grading_systems.grade_ranges JSON field
export interface GradeRange {
  letter?: string;
  grade?: string;
  minScore?: number;
  maxScore?: number;
}

/**
 * Map a percentage to a letter grade. Uses the tenant's configured grade_ranges
 * when supplied, otherwise the default A–F ladder. Extracted from
 * GradesCrudService (which keeps thin delegating wrappers) to stay within the
 * 200-line service limit; behaviour is identical to the inlined version.
 */
export function calculateLetterGrade(
  percentage: number,
  gradeRanges?: GradeRange[] | null,
): string {
  if (gradeRanges && Array.isArray(gradeRanges) && gradeRanges.length > 0) {
    const sorted = [...gradeRanges].sort(
      (a, b) => (b.minScore ?? 0) - (a.minScore ?? 0),
    );
    for (const range of sorted) {
      if (percentage >= (range.minScore ?? 0))
        return range.letter ?? range.grade ?? 'N/A';
    }
    const lowest = sorted[sorted.length - 1];
    return lowest?.letter ?? lowest?.grade ?? 'F';
  }
  if (percentage >= 90) return 'A';
  if (percentage >= 80) return 'B';
  if (percentage >= 70) return 'C';
  if (percentage >= 60) return 'D';
  if (percentage >= 50) return 'E';
  return 'F';
}

/** Load the tenant's active default grade ranges (falls back to any active). */
export async function loadGradeRanges(
  prisma: PrismaService,
  tenantId: string,
): Promise<GradeRange[] | null> {
  const gradingSystem = await prisma.grading_systems.findFirst({
    where: { tenant_id: tenantId, is_active: true, is_default: true },
  });
  const system =
    gradingSystem ??
    (await prisma.grading_systems.findFirst({
      where: { tenant_id: tenantId, is_active: true },
    }));
  if (!system?.grade_ranges) return null;
  const ranges = system.grade_ranges as unknown;
  if (Array.isArray(ranges)) return ranges as GradeRange[];
  return null;
}
