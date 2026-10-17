import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../common/materialization-limit.helper';
import { requireAssessmentSoftDeleteSchema } from '../assessments/assessment-soft-delete.proxy';

// Grade-completeness analysis extracted from ExamsReportsService for Q-10.
// Both methods answer "for these assessments, which students/classes
// have been graded?" — `getGradeCompleteness` aggregates per
// assessment × class-section × subject; `getMissingGrades` lists the
// per-student gaps for one assessment + subject + class.

@Injectable()
export class ExamsCompletenessService {
  constructor(private prisma: PrismaService) {}

  async getGradeCompleteness(tenantId: string, termId: string) {
    // Drive from every assessment target, not from grades. LEFT JOIN keeps an
    // entirely ungraded assessment visible, and DB aggregation avoids any
    // hidden 200-row assessment page. Assessments store their parent class in
    // class_section_id; expand that target to its concrete class sections.
    const rows = await requireAssessmentSoftDeleteSchema(() =>
      this.prisma.$queryRaw<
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

  async getMissingGrades(
    tenantId: string,
    assessmentId: string,
    subjectId: string,
    classSectionId: string,
  ) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
      select: { term_id: true },
    });
    if (!assessment?.term_id) {
      throw new NotFoundException('Assessment or assessment term not found');
    }
    // FULL graded set (no take:100 sample). The old capped findMany truncated
    // the graded-student set, so a genuinely-graded student whose row fell past
    // the cap was wrongly reported as ungraded. groupBy yields EVERY distinct
    // graded student for this assessment+subject+section.
    const graded = await this.prisma.grades.groupBy({
      by: ['student_id'],
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        assessment_id: assessmentId,
        subject_id: subjectId,
        class_section_id: classSectionId,
      },
    });
    // INV-TRUTH-006 / INV-VERIFY-013: groupBy avoids grade-row duplication but
    // still returns one materialised key per student; share its ceiling with
    // the exhaustive roster scan below.
    assertMaterializationWithinLimit(
      0,
      graded.length,
      'exam missing-grade roster',
    );
    let materializedRows = graded.length;
    const gradedStudentIds = new Set(graded.map((g) => g.student_id));

    // FULL enrolled roster via id-cursor pages — a class-section can exceed 100,
    // and the prior take:100 silently dropped the tail from the missing list.
    const missing: Array<{
      student_id: string;
      student_name: string;
      admission_number: string;
    }> = [];
    const seenMissing = new Set<string>();
    let cursor: string | null = null;
    for (;;) {
      const page: Array<{
        id: string;
        student_id: string;
        students: {
          admission_number: string;
          profiles: { full_name: string | null } | null;
        } | null;
      }> = await this.prisma.student_enrollments.findMany({
        where: {
          deleted_at: null,
          tenant_id: tenantId,
          term_id: assessment.term_id,
          status: { in: ENROLLED_STATUSES },
          class_section_id: classSectionId,
        },
        select: {
          id: true,
          student_id: true,
          students: {
            select: {
              admission_number: true,
              profiles: { select: { full_name: true } },
            },
          },
        },
        orderBy: { id: 'asc' },
        take: 500,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      });
      if (!page.length) break;
      const incomingRows = materializedPageWeight(
        page,
        (row) =>
          Number(Boolean(row.students)) +
          Number(Boolean(row.students?.profiles)),
      );
      assertMaterializationWithinLimit(
        materializedRows,
        incomingRows,
        'exam missing-grade roster',
      );
      materializedRows += incomingRows;
      for (const e of page) {
        if (
          !gradedStudentIds.has(e.student_id) &&
          !seenMissing.has(e.student_id)
        ) {
          seenMissing.add(e.student_id);
          missing.push({
            student_id: e.student_id,
            student_name: e.students?.profiles?.full_name || 'Unknown',
            admission_number: e.students?.admission_number || '',
          });
        }
      }
      if (page.length < 500) break;
      cursor = page[page.length - 1].id;
    }
    return missing;
  }
}
