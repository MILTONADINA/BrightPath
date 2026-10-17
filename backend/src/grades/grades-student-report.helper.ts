import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAssessmentSoftDeleteSchema } from '../assessments/assessment-soft-delete.proxy';

/**
 * DB-side aggregation for the per-student grade card / subject-performance
 * reports. These figures cover a student's FULL grade history, so they must be
 * computed over the whole set — never a capped, unordered page (the previous
 * `findMany({ take: 1000 })` biased/dropped everything past the first 1000).
 */

// SQL mirror of the former JS `pct`: prefer the stored percentage, else
// marks_obtained/max_marks*100 when max_marks>0, else 0. `grades.percentage` is
// a generated column (= marks/max*100) that is NULL only when max_marks=0, so
// COALESCE + the CASE reproduce the exact per-row value the JS helper used.
const PCT = Prisma.sql`COALESCE(g.percentage, CASE WHEN g.max_marks > 0 THEN (g.marks_obtained / g.max_marks) * 100 ELSE 0 END)`;

export interface GradeCardRow {
  subject_id: string;
  name: string | null;
  avg_pct: number | null;
}

/** Per-subject mean of pct over the FULL set (no row cap), grouped DB-side. */
export function queryGradeCardAverages(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  learnerOnly = false,
) {
  return requireAssessmentSoftDeleteSchema(() =>
    prisma.$queryRaw<GradeCardRow[]>(Prisma.sql`
    SELECT g.subject_id AS subject_id,
           COALESCE(s.name, 'Subject') AS name,
           AVG(${PCT}) AS avg_pct
    FROM grades g
    -- Prisma uses service_role (which bypasses RLS), so the tenant predicate
    -- must be repeated on every relation in this reporting query.  A subject
    -- id is globally unique today, but that is not an isolation guarantee.
    LEFT JOIN subjects s
      ON s.id = g.subject_id
     AND s.tenant_id = ${tenantId}::uuid
    WHERE g.tenant_id = ${tenantId}::uuid
      AND g.deleted_at IS NULL
      AND g.student_id = ${studentId}::uuid
      AND EXISTS (
        SELECT 1 FROM assessments a
        WHERE a.id = g.assessment_id
          AND a.tenant_id = g.tenant_id
          AND a.deleted_at IS NULL
      )
      AND ${
        learnerOnly
          ? Prisma.sql`(
        g.verified_at IS NOT NULL OR EXISTS (
          SELECT 1 FROM assessments a
          WHERE a.id = g.assessment_id
            AND a.tenant_id = g.tenant_id
            AND a.deleted_at IS NULL
            AND a.status = 'released'
        )
      )`
          : Prisma.sql`TRUE`
      }
    GROUP BY g.subject_id, s.name
  `),
  );
}

export interface SubjectTermCell {
  subject_id: string;
  term_id: string;
  class_section_id: string;
  name: string | null;
  sum_pct: number | null;
  n: bigint | number;
}

/**
 * Per-(subject, term, section) pct SUM + COUNT over the FULL set (no row cap).
 * Returning the sum + count (rather than only an average) lets the caller
 * reconstruct both the per-term slot averages and the row-weighted per-subject
 * overall exactly, matching the prior in-JS `avg(all)` semantics.
 */
export function querySubjectTermCells(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  learnerOnly = false,
) {
  return requireAssessmentSoftDeleteSchema(() =>
    prisma.$queryRaw<SubjectTermCell[]>(Prisma.sql`
    SELECT g.subject_id AS subject_id,
           g.term_id AS term_id,
           g.class_section_id AS class_section_id,
           COALESCE(s.name, 'Subject') AS name,
           SUM(${PCT}) AS sum_pct,
           COUNT(*) AS n
    FROM grades g
    LEFT JOIN subjects s
      ON s.id = g.subject_id
     AND s.tenant_id = ${tenantId}::uuid
    WHERE g.tenant_id = ${tenantId}::uuid
      AND g.deleted_at IS NULL
      AND g.student_id = ${studentId}::uuid
      AND EXISTS (
        SELECT 1 FROM assessments a
        WHERE a.id = g.assessment_id
          AND a.tenant_id = g.tenant_id
          AND a.deleted_at IS NULL
      )
      AND ${
        learnerOnly
          ? Prisma.sql`(
        g.verified_at IS NOT NULL OR EXISTS (
          SELECT 1 FROM assessments a
          WHERE a.id = g.assessment_id
            AND a.tenant_id = g.tenant_id
            AND a.deleted_at IS NULL
            AND a.status = 'released'
        )
      )`
          : Prisma.sql`TRUE`
      }
    GROUP BY g.subject_id, g.term_id, g.class_section_id, s.name
  `),
  );
}
