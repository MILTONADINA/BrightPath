import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface ExamStatsRow {
  total_students: bigint | number | null;
  average_score: number | string | null;
  highest_score: number | string | null;
  lowest_score: number | string | null;
  passed: bigint | number | null;
}

export interface ExamReportStats {
  totalStudents: number;
  averageScore: number;
  highestScore: number;
  lowestScore: number;
  passRate: number;
  passed: number;
  failed: number;
}

// Aggregate exam stats over the FULL grade set in SQL — no fetch-and-slice, so
// analytics no longer collapse on an arbitrary 100-row truncation. The
// percentage is normalised per-assessment by joining grades to their
// assessment's max_marks (which varies per assessment), matching the prior JS
// semantics: `max_marks > 0 ? (marks_obtained / max_marks) * 100 : 0`, with a
// pass threshold of >= 50. Scoped by tenant + term (+ optional class/subject)
// and deleted_at IS NULL so soft-deleted grades are excluded.
export async function aggregateExamStats(
  prisma: PrismaService,
  tenantId: string,
  termId: string,
  classId?: string,
  subjectId?: string,
): Promise<ExamReportStats | null> {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`g.tenant_id = ${tenantId}::uuid`,
    Prisma.sql`g.deleted_at IS NULL`,
    Prisma.sql`a.tenant_id = ${tenantId}::uuid`,
    Prisma.sql`a.term_id = ${termId}::uuid`,
  ];
  if (classId)
    conditions.push(Prisma.sql`a.class_section_id = ${classId}::uuid`);
  // The Subject filter is a subjects.id (portal sources it from the subjects
  // dropdown), and the assessment-create path stores it in assessments.subject_id
  // (course_id is left NULL) — filter on subject_id, not course_id.
  if (subjectId) conditions.push(Prisma.sql`a.subject_id = ${subjectId}::uuid`);
  const where = Prisma.join(conditions, ' AND ');
  const rows = await prisma.$queryRaw<ExamStatsRow[]>`
    WITH normalised AS (
      SELECT
        CASE
          WHEN a.max_marks > 0
            THEN (g.marks_obtained::numeric / a.max_marks::numeric) * 100
          ELSE 0
        END AS pct
      FROM grades g
      JOIN assessments a ON a.id = g.assessment_id
      WHERE ${where}
    )
    SELECT
      COUNT(*)::int                          AS total_students,
      AVG(pct)::float8                        AS average_score,
      MAX(pct)::float8                        AS highest_score,
      MIN(pct)::float8                        AS lowest_score,
      COUNT(*) FILTER (WHERE pct >= 50)::int  AS passed
    FROM normalised
  `;
  const row = rows[0];
  const totalStudents = Number(row?.total_students ?? 0);
  if (totalStudents === 0) return null;
  const passed = Number(row?.passed ?? 0);
  const r1 = (n: number) => Math.round(n * 10) / 10;
  return {
    totalStudents,
    averageScore: r1(Number(row?.average_score ?? 0)),
    highestScore: r1(Number(row?.highest_score ?? 0)),
    lowestScore: r1(Number(row?.lowest_score ?? 0)),
    passRate: Math.round((passed / totalStudents) * 100),
    passed,
    failed: totalStudents - passed,
  };
}
