import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  calculateLetterGrade,
  loadGradeRanges,
} from '../grades/grades-scale.helper';

/**
 * Grade distribution, bucketed DB-side, lettered by the ONE canonical ladder.
 *
 * The chart used to re-implement percentage→letter inside the SQL CASE with
 * DIFFERENT boundaries — `>= 80 THEN 'A'` against the canonical `>= 90` in
 * grades-scale.helper — and with no reference to the tenant's configured
 * `grade_ranges` at all. Two consequences, both live:
 *
 *  - a NULL `letter_grade` is routine (the teacher save DTO makes `grade`
 *    optional, so the highest-frequency write path leaves it unset), so the
 *    divergent fallback really was exercised; and
 *  - a school whose configured scale says A>=80 saw one distribution on this
 *    chart and another everywhere the canonical helper is used (transcripts,
 *    student stats, imports).
 *
 * SQL now groups rows that HAVE a stored letter by that letter, and rows that
 * do not by their whole-percent value — at most 101 buckets — which TypeScript
 * then letters through `calculateLetterGrade(pct, ranges)`. Grade bands are
 * defined with integer bounds, so a whole-percent bucket cannot straddle one.
 */

export interface GradeDistributionRow {
  grade: string;
  count: number;
}

interface RawBucket {
  letter: string | null;
  pct_bucket: number | null;
  count: number;
}

export async function computeGradeDistribution(
  prisma: PrismaService,
  tenantId: string,
  filters?: { subjectId?: string; classId?: string },
): Promise<GradeDistributionRow[]> {
  const subjectFilter = filters?.subjectId
    ? Prisma.sql`AND subject_id = ${filters.subjectId}::uuid`
    : Prisma.empty;
  const classFilter = filters?.classId
    ? Prisma.sql`AND class_section_id = ${filters.classId}::uuid`
    : Prisma.empty;

  const [rows, ranges] = await Promise.all([
    prisma.$queryRaw<RawBucket[]>(Prisma.sql`
      SELECT CASE
               WHEN btrim(coalesce(letter_grade, '')) <> ''
                 THEN upper(btrim(letter_grade))
               ELSE NULL
             END AS letter,
             CASE
               WHEN btrim(coalesce(letter_grade, '')) <> '' THEN NULL
               ELSE floor(coalesce(percentage, 0))::int
             END AS pct_bucket,
             COUNT(*)::int AS count
      FROM grades
      WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL
        ${subjectFilter} ${classFilter}
      GROUP BY 1, 2
    `),
    loadGradeRanges(prisma, tenantId),
  ]);

  const totals = new Map<string, number>();
  for (const row of rows) {
    const grade =
      row.letter ?? calculateLetterGrade(Number(row.pct_bucket ?? 0), ranges);
    totals.set(grade, (totals.get(grade) ?? 0) + (Number(row.count) || 0));
  }
  return [...totals].map(([grade, count]) => ({ grade, count }));
}
