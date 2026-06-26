import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { GradesOwnershipService } from '../grades/grades-ownership.service';
import { TeacherCaller } from './teacher-caller';
// prettier-ignore
import { assertGradeStudentsInTenant, assertRosterAccess, CLASS_GRADES_INCLUDE, ROSTER_STUDENT_INCLUDE } from './teacher-grade-refs.guard';

// TeacherGradesService — grade/assessment entry, split from TeacherAssessmentsService.
@Injectable()
export class TeacherGradesService {
  constructor(
    private prisma: PrismaService,
    private ownership: GradesOwnershipService,
  ) {}

  async getClassGrades(
    classId: string,
    subjectId: string,
    tenantId: string,
    caller?: TeacherCaller,
    termId?: string,
  ) {
    // Object-level auth: a plain teacher may only read grades for a (class,
    // subject) they are assigned to — not any in-tenant pair (cross-class /
    // cross-subject IDOR). Privileged roles bypass inside assertCanImport.
    await this.ownership.assertCanImport(
      classId,
      subjectId,
      tenantId,
      caller?.userId,
      caller?.roles,
    );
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

  async getAssessmentRoster(
    assessmentId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
      select: { class_section_id: true, subject_id: true },
    });
    if (!assessment?.class_section_id) return { students: [] };

    // Object-level auth (R88 parity with getClassGrades/saveGrades): gate a
    // plain teacher to a (class, subject) they teach — cross-class roster IDOR.
    await assertRosterAccess(this.ownership, assessment, tenantId, caller);

    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        deleted_at: null,
        class_section_id: assessment.class_section_id,
        tenant_id: tenantId,
        status: 'enrolled',
      },
      // SECURITY: clamp OUTER students to identity fields (bare include leaks national_id/dob/guardian_*/address).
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
    roles?: string[],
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
    // Object-level auth (R88 parity): a plain teacher may only save grades for a (class_section, subject) they teach.
    await this.ownership.assertCanImport(
      classSectionId,
      subjectId,
      tenantId,
      enteredBy,
      roles,
    );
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
          // deleted_at: null resurrects a soft-deleted row holding the unique slot (BDB-3).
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
}
