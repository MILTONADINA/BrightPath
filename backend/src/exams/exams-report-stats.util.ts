import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  examAssessmentScopeSql,
  examLearnerScopeSql,
} from './exams-scope.helper';
import { requireAssessmentSoftDeleteSchema } from '../assessments/assessment-soft-delete.proxy';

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
// assessment's max_marks and weight. Without the weight, a one-point quiz and
// a three-point final contributed equally, so the report/PDF could classify a
// weighted 25% student as 50% (passed). Scoped by tenant + term (+ optional
// class/subject) and deleted_at IS NULL so soft-deleted grades are excluded.
export async function aggregateExamStats(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  termId: string,
  classId?: string,
  subjectId?: string,
): Promise<ExamReportStats | null> {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`g.tenant_id = ${tenantId}::uuid`,
    Prisma.sql`g.deleted_at IS NULL`,
    Prisma.sql`a.tenant_id = ${tenantId}::uuid`,
    Prisma.sql`a.term_id = ${termId}::uuid`,
    // SEC-009: an assessment's school is its class's school.
    examAssessmentScopeSql(scope),
    examLearnerScopeSql(
      scope,
      Prisma.sql`g.student_id`,
      Prisma.sql`g.tenant_id`,
    ),
  ];
  if (classId)
    conditions.push(Prisma.sql`a.class_section_id = ${classId}::uuid`);
  // The Subject filter is a subjects.id (portal sources it from the subjects
  // dropdown), and the assessment-create path stores it in assessments.subject_id
  // (course_id is left NULL) — filter on subject_id, not course_id.
  if (subjectId) conditions.push(Prisma.sql`a.subject_id = ${subjectId}::uuid`);
  const where = Prisma.join(conditions, ' AND ');
  // Roll up to ONE row per student first: a term has multiple assessments per
  // student (CAT1/CAT2/Final), so COUNT(*) over the grade⋈assessment join counted
  // (student × assessment) rows — inflating "Total Students" (and the derived
  // "Failed") by the assessments-per-student factor. per_student averages each
  // student's assessment percentages, so total_students is a true DISTINCT
  // headcount and passed/failed/passRate stay consistent (passed+failed = total).
  const rows = await requireAssessmentSoftDeleteSchema(
    () => prisma.$queryRaw<ExamStatsRow[]>`
    WITH per_grade AS (
      SELECT
        g.student_id AS student_id,
        CASE
          WHEN a.max_marks > 0
            THEN (g.marks_obtained::numeric / a.max_marks::numeric) * 100
          ELSE 0
        END AS pct,
        COALESCE(a.weight, 1)::numeric AS assessment_weight
      FROM grades g
      JOIN assessments a ON a.id = g.assessment_id AND a.deleted_at IS NULL
      WHERE ${where}
    ),
    per_student AS (
      SELECT student_id,
             CASE
               WHEN SUM(assessment_weight) > 0
                 THEN SUM(pct * assessment_weight) / SUM(assessment_weight)
               ELSE 0
             END AS avg_pct
      FROM per_grade
      GROUP BY student_id
    )
    SELECT
      COUNT(*)::int                              AS total_students,
      AVG(avg_pct)::float8                        AS average_score,
      MAX(avg_pct)::float8                        AS highest_score,
      MIN(avg_pct)::float8                        AS lowest_score,
      COUNT(*) FILTER (WHERE avg_pct >= 50)::int  AS passed
    FROM per_student
  `,
  );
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
