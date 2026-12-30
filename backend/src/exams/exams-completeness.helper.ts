import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  examAssessmentScopeSql,
  examLearnerScopeSql,
} from './exams-scope.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { requireAssessmentSoftDeleteSchema } from '../assessments/assessment-soft-delete.proxy';

type CompletenessReader = Pick<PrismaService, '$queryRaw'>;

/** Aggregate every live assessment target against its active enrolled roster. */
export async function getGradeCompleteness(
  prisma: CompletenessReader,
  tenantId: string,
  scope: ActorOrganizationScope,
  termId: string,
) {
  // Drive from every assessment target, not from grades. LEFT JOIN keeps an
  // entirely ungraded assessment visible, and DB aggregation avoids any
  // hidden 200-row assessment page. Assessments store their parent class in
  // class_section_id; expand that target to its concrete class sections.
  const rows = await requireAssessmentSoftDeleteSchema(() =>
    prisma.$queryRaw<
      Array<{
        assessment_id: string;
        assessment_name: string;
        assessment_type: string | null;
        class_section_id: string | null;
        subject_id: string | null;
        class_name: string | null;
        subject_name: string | null;
        total_students: number | bigint;
        graded_students: number | bigint;
      }>
    >(Prisma.sql`
    SELECT a.id AS assessment_id,
           a.name AS assessment_name,
           a.type AS assessment_type,
           cs.id AS class_section_id,
           a.subject_id AS subject_id,
           cs.name AS class_name,
           s.name AS subject_name,
           COUNT(DISTINCT se.student_id) AS total_students,
           COUNT(DISTINCT g.student_id) AS graded_students
    FROM assessments a
    LEFT JOIN class_sections cs
      ON cs.class_id = a.class_section_id AND cs.tenant_id = a.tenant_id
    LEFT JOIN subjects s
      ON s.id = a.subject_id AND s.tenant_id = a.tenant_id
    LEFT JOIN student_enrollments se
      ON se.class_section_id = cs.id
     AND se.tenant_id = a.tenant_id
     AND se.term_id = a.term_id
     AND se.deleted_at IS NULL
     AND se.status IN (${Prisma.join(ENROLLED_STATUSES)})
     AND ${examLearnerScopeSql(scope, Prisma.sql`se.student_id`, Prisma.sql`se.tenant_id`)}
    LEFT JOIN grades g
      ON g.assessment_id = a.id
     AND g.tenant_id = a.tenant_id
     AND g.class_section_id = cs.id
     AND g.subject_id IS NOT DISTINCT FROM a.subject_id
     AND g.student_id = se.student_id
     AND g.deleted_at IS NULL
    WHERE a.tenant_id = ${tenantId}::uuid
      AND a.term_id = ${termId}::uuid
      AND a.deleted_at IS NULL
      AND ${examAssessmentScopeSql(scope)}
    GROUP BY a.id, a.name, a.type, cs.id, cs.name, a.subject_id, s.name
    ORDER BY a.id, cs.id
  `),
  );
  return rows.map((row) => {
    const totalStudents = Number(row.total_students);
    const gradedStudents = Number(row.graded_students);
    return {
      assessment_id: row.assessment_id,
      assessment_name: row.assessment_name,
      assessment_type: row.assessment_type || 'unknown',
      class_section_id: row.class_section_id || '',
      class_name: row.class_name || 'Unknown',
      subject_id: row.subject_id || '',
      subject_name: row.subject_name || 'Unknown',
      total_students: totalStudents,
      graded_students: gradedStudents,
      completion_rate:
        totalStudents === 0
          ? 0
          : Math.min(100, Math.round((gradedStudents / totalStudents) * 100)),
      is_complete: totalStudents > 0 && gradedStudents >= totalStudents,
    };
  });
}
