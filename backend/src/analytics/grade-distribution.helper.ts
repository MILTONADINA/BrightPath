import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  calculateLetterGrade,
  loadGradeRangesByOrganization,
} from '../grades/grades-scale.helper';
import {
  AnalyticsAccessContext,
  analyticsOrganizationSql,
} from './analytics-access-scope.helper';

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
 * SQL groups rows that HAVE a stored letter by that letter, and rows that do
 * not by their percentage, which TypeScript then letters through
 * `calculateLetterGrade(pct, ranges)`.
 *
 * The percentage is grouped EXACTLY, not floored. An earlier version floored to
 * a whole percent on the stated grounds that "grade bands are defined with
 * integer bounds" — which nothing enforces: GradeScaleItemDto/GradeScaleBandDto
 * validate min_score/max_score with @IsNumber + @Min(0) + @Max(100) and no
 * @IsInt, the portal's scale editor writes `Number(e.target.value)` with no
 * step, and `grades.percentage` is `Decimal(5,2)` — two stored decimals. A band
 * bound of 79.5 therefore put every 79.6 into the band BELOW, and the chart
 * disagreed with the student's own stats page, which letters the exact value.
 * `percentage` is Decimal(5,2), so the distinct-value count is bounded anyway.
 */

export interface GradeDistributionRow {
  grade: string;
  count: number;
}

interface RawBucket {
  letter: string | null;
  /** `@db.Decimal` serialises to a STRING; Number() at the use site. */
  pct_bucket: string | number | null;
  /** The grade row's school leaf (null = tenant-wide or unassigned). */
  organization_id: string | null;
  count: number;
}

export async function computeGradeDistribution(
  prisma: PrismaService,
  tenantId: string,
  filters?: { subjectId?: string; classId?: string },
  context?: AnalyticsAccessContext,
): Promise<GradeDistributionRow[]> {
  const subjectFilter = filters?.subjectId
    ? Prisma.sql`AND subject_id = ${filters.subjectId}::uuid`
    : Prisma.empty;
  const classFilter = filters?.classId
    ? Prisma.sql`AND class_section_id = ${filters.classId}::uuid`
    : Prisma.empty;
  const organizationFilter = context
    ? analyticsOrganizationSql(context.organizationScope, 's.organization_id')
    : Prisma.empty;

  const rows = await prisma.$queryRaw<RawBucket[]>(Prisma.sql`
      SELECT CASE
               WHEN btrim(coalesce(letter_grade, '')) <> ''
                 THEN upper(btrim(letter_grade))
               ELSE NULL
             END AS letter,
             CASE
               WHEN btrim(coalesce(letter_grade, '')) <> '' THEN NULL
               ELSE coalesce(percentage, 0)
             END AS pct_bucket,
             g.organization_id AS organization_id,
             COUNT(*)::int AS count
      FROM grades g
      JOIN students s ON s.id = g.student_id AND s.tenant_id = g.tenant_id
      WHERE g.tenant_id = ${tenantId}::uuid AND g.deleted_at IS NULL
        ${subjectFilter} ${classFilter}
        ${organizationFilter}
      GROUP BY 1, 2, 3
    `);
  // Each grade is banded by ITS OWN school's scale (ADR-006,
  // CTO-GRADE-SCALE-SCOPE-001): one scale per distinct school on the chart.
  const ranges = await loadGradeRangesByOrganization(
    prisma,
    tenantId,
    rows.map((row) => row.organization_id ?? null),
  );

  const totals = new Map<string, number>();
  for (const row of rows) {
    // BOTH branches are normalised the same way. SQL upper-cases the stored
    // letter, so a tenant with bands `Pass`/`Fail` got `PASS` from lettered
    // rows and `Pass` from computed ones — two bars for one band, the count
    // split between them, neither matching GRADE_ORDER. Same convention as
    // grades-scale.helper's own `(letter ?? grade ?? '').trim().toUpperCase()`.
    const grade = (
      row.letter ??
      calculateLetterGrade(
        Number(row.pct_bucket ?? 0),
        ranges.get(row.organization_id ?? null) ?? null,
      )
    )
      .trim()
      .toUpperCase();
    totals.set(grade, (totals.get(grade) ?? 0) + (Number(row.count) || 0));
  }
  return [...totals].map(([grade, count]) => ({ grade, count }));
}
