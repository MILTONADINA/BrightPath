import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { fetchMissingRosterPage } from './exams-missing-roster.util';

// Grade-completeness analysis extracted from ExamsReportsService for Q-10.
// Both methods answer "for these assessments, which students/classes
// have been graded?" — `getGradeCompleteness` aggregates per
// assessment × class-section × subject; `getMissingGrades` lists the
// per-student gaps for one assessment + subject + class.

@Injectable()
export class ExamsCompletenessService {
  constructor(private prisma: PrismaService) {}

  async getGradeCompleteness(tenantId: string, termId: string) {
    const assessments = await this.prisma.assessments.findMany({
      where: { tenant_id: tenantId, term_id: termId },
      select: { id: true, name: true, type: true },
      take: 200,
    });
    if (assessments.length === 0) return [];

    // Full-set DB aggregation. The old take:500 grade page (no orderBy) and
    // take:500 tenant-wide enrolment page truncated realistic terms: they
    // undercounted graded/enrolled students and, once an enrolled class fell
    // past the cap, drove total_students onto the ||1 fallback and produced a
    // completion_rate of 3000%. graded_students is now COUNT(DISTINCT
    // student_id) per assessment × class-section × subject over ALL grades.
    const gradeGroups = await this.prisma.$queryRaw<
      Array<{
        assessment_id: string;
        class_section_id: string | null;
        subject_id: string | null;
        class_name: string | null;
        subject_name: string | null;
        graded_students: number | bigint;
      }>
    >(Prisma.sql`
      SELECT g.assessment_id AS assessment_id,
             g.class_section_id AS class_section_id,
             g.subject_id AS subject_id,
             cs.name AS class_name,
             s.name AS subject_name,
             COUNT(DISTINCT g.student_id) FILTER (
               WHERE EXISTS (
                 SELECT 1
                 FROM student_enrollments se
                 WHERE se.student_id = g.student_id
                   AND se.class_section_id = g.class_section_id
                   AND se.tenant_id = g.tenant_id
                   AND se.deleted_at IS NULL
                   AND se.status IN (${Prisma.join(ENROLLED_STATUSES)})
               )
             ) AS graded_students
      FROM grades g
      LEFT JOIN class_sections cs ON cs.id = g.class_section_id
      LEFT JOIN subjects s ON s.id = g.subject_id
      WHERE g.deleted_at IS NULL
        AND g.tenant_id = ${tenantId}::uuid
        AND g.assessment_id IN (${Prisma.join(assessments.map((a) => a.id))})
      GROUP BY g.assessment_id, g.class_section_id, g.subject_id, cs.name, s.name
      ORDER BY g.assessment_id, g.class_section_id, g.subject_id
    `);
    if (gradeGroups.length === 0) return [];

    // Per-class enrolled headcount over the FULL enrolment set, same
    // status/deleted_at scope as before (no cap). The ||1 below is now purely a
    // divide-by-zero guard for a class with grades but no matching enrolment.
    const enrollmentGroups = await this.prisma.student_enrollments.groupBy({
      by: ['class_section_id'],
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        status: { in: ENROLLED_STATUSES },
      },
      _count: { student_id: true },
    });
    const enrolledByClass = new Map(
      enrollmentGroups.map((g): [string, number] => [
        g.class_section_id,
        g._count.student_id,
      ]),
    );

    const result: Array<{
      assessment_id: string;
      assessment_name: string;
      assessment_type: string;
      class_section_id: string;
      class_name: string;
      subject_id: string;
      subject_name: string;
      total_students: number;
      graded_students: number;
      completion_rate: number;
      is_complete: boolean;
    }> = [];
    for (const assessment of assessments) {
      for (const row of gradeGroups) {
        if (row.assessment_id !== assessment.id) continue;
        const totalStudents =
          enrolledByClass.get(row.class_section_id || '') || 1;
        const gradedStudents = Number(row.graded_students) || 0;
        result.push({
          assessment_id: assessment.id,
          assessment_name: assessment.name,
          assessment_type: assessment.type || 'unknown',
          class_section_id: row.class_section_id || '',
          class_name: row.class_name || 'Unknown',
          subject_id: row.subject_id || '',
          subject_name: row.subject_name || 'Unknown',
          total_students: totalStudents,
          graded_students: gradedStudents,
          // Clamp remains defence-in-depth, but the SQL now intersects retained
          // grades with the active roster. Otherwise a withdrawn graded student
          // could substitute for a newly enrolled ungraded student and falsely
          // report 100% complete.
          completion_rate: Math.min(
            100,
            Math.round((gradedStudents / totalStudents) * 100),
          ),
          is_complete: gradedStudents >= totalStudents,
        });
      }
    }
    return result;
  }

  async getMissingGrades(
    tenantId: string,
    assessmentId: string,
    subjectId: string,
    classSectionId: string,
  ) {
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
    const gradedStudentIds = new Set(graded.map((g) => g.student_id));

    // FULL enrolled roster via id-cursor pages — a class-section can exceed 100,
    // and the prior take:100 silently dropped the tail from the missing list.
    const missing: Array<{
      student_id: string;
      student_name: string;
      admission_number: string;
    }> = [];
    let cursor: string | null = null;
    for (;;) {
      const page = await fetchMissingRosterPage(
        this.prisma,
        tenantId,
        classSectionId,
        cursor,
      );
      if (!page.length) break;
      for (const e of page) {
        if (!gradedStudentIds.has(e.student_id)) {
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
