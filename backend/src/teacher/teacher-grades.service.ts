import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
// prettier-ignore
import { assertGradeStudentsInTenant, CLASS_GRADES_INCLUDE, ROSTER_STUDENT_INCLUDE } from './teacher-grade-refs.guard';

/**
 * TeacherGradesService — grade/assessment entry operations split from TeacherAssessmentsService.
 */
@Injectable()
export class TeacherGradesService {
  constructor(private prisma: PrismaService) {}

  async getClassGrades(
    classId: string,
    subjectId: string,
    tenantId: string,
    termId?: string,
  ) {
    const where: Prisma.gradesWhereInput = {
      class_section_id: classId,
      subject_id: subjectId,
      tenant_id: tenantId,
      deleted_at: null,
    };
    if (termId) where.term_id = termId;
    return this.prisma.grades.findMany({
      where,
      include: CLASS_GRADES_INCLUDE,
      take: 100,
    });
  }

  async getAssessmentRoster(assessmentId: string, tenantId: string) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
      select: { class_section_id: true },
    });
    if (!assessment?.class_section_id) return { students: [] };

    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        deleted_at: null,
        class_section_id: assessment.class_section_id,
        tenant_id: tenantId,
        status: 'enrolled',
      },
      // SECURITY: clamp OUTER students to identity fields (bare include leaks
      // the full students row: national_id/date_of_birth/guardian_*/address).
      include: ROSTER_STUDENT_INCLUDE,
      take: 100,
    });

    const grades = await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        assessment_id: assessmentId,
        tenant_id: tenantId,
      },
      take: 100,
    });
    const gradeMap = new Map(grades.map((g) => [g.student_id, g]));

    return {
      students: enrollments.map((e) => ({
        id: e.id,
        student_id: e.student_id,
        name: e.students?.profiles?.full_name ?? '',
        admission_number: e.students?.admission_number,
        marks: gradeMap.get(e.student_id)?.marks_obtained?.toNumber(),
        grade: gradeMap.get(e.student_id)?.letter_grade,
      })),
    };
  }

  async saveGrades(
    assessmentId: string,
    grades: { student_id: string; marks: number; grade?: string }[],
    enteredBy: string,
    tenantId: string,
  ) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
    });
    if (!assessment) throw new NotFoundException('Assessment not found');
    const { subject_id: subjectId, term_id: termId } = assessment;
    const classSectionId = assessment.class_section_id;
    if (!termId || !subjectId || !classSectionId) {
      throw new NotFoundException('Assessment missing required fields');
    }
    // Cross-tenant FK guard on the client-supplied student_ids (Prisma bypasses RLS).
    await assertGradeStudentsInTenant(
      this.prisma,
      grades.map((g) => g.student_id),
      tenantId,
    );

    for (const g of grades) {
      if (g.marks > assessment.max_marks) {
        throw new DomainException(
          ErrorCode.GRADE_OUT_OF_RANGE,
          `Marks obtained (${g.marks}) cannot exceed assessment max marks (${assessment.max_marks})`,
          {
            studentId: g.student_id,
            marks: g.marks,
            maxMarks: assessment.max_marks,
          },
        );
      }
    }

    await this.prisma.$transaction(
      grades.map((g) =>
        this.prisma.grades.upsert({
          where: {
            student_id_subject_id_assessment_id_term_id: {
              student_id: g.student_id,
              subject_id: subjectId,
              assessment_id: assessmentId,
              term_id: termId,
            },
          },
          // deleted_at: null resurrects a soft-deleted row holding the
          // unique slot (BDB-3) — otherwise saved marks stay invisible.
          update: {
            marks_obtained: g.marks,
            letter_grade: g.grade,
            deleted_at: null,
          },
          create: {
            student_id: g.student_id,
            assessment_id: assessmentId,
            tenant_id: assessment.tenant_id,
            subject_id: subjectId,
            term_id: termId,
            class_section_id: classSectionId,
            marks_obtained: g.marks,
            max_marks: assessment.max_marks,
            letter_grade: g.grade,
            entered_by: enteredBy,
          },
        }),
      ),
    );
    return { success: true };
  }

  async getGradeStatus(classId: string, subjectId: string, tenantId: string) {
    const total = await this.prisma.student_enrollments.count({
      where: {
        deleted_at: null,
        class_section_id: classId,
        tenant_id: tenantId,
        status: 'enrolled',
      },
    });
    const graded = await this.prisma.grades.count({
      where: {
        deleted_at: null,
        class_section_id: classId,
        subject_id: subjectId,
        tenant_id: tenantId,
      },
    });
    return { graded, total };
  }

  async getCATs(classId: string, termId: string, tenantId: string) {
    return this.prisma.assessments.findMany({
      where: {
        class_section_id: classId,
        term_id: termId,
        tenant_id: tenantId,
        type: 'CAT',
      },
      take: 100,
    });
  }

  async getAssignmentStats(userId: string, tenantId: string) {
    const total = await this.prisma.lms_assignments.count({
      where: { created_by: userId, tenant_id: tenantId },
    });
    const graded = await this.prisma.assignment_submissions.count({
      where: {
        lms_assignments: { created_by: userId, tenant_id: tenantId },
        status: 'graded',
      },
    });
    const pending = await this.prisma.assignment_submissions.count({
      where: {
        lms_assignments: { created_by: userId, tenant_id: tenantId },
        status: 'pending',
      },
    });
    return { total, graded, pending };
  }
}
