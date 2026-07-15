import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { GradesOwnershipService } from '../grades/grades-ownership.service';
import { TeacherCaller } from './teacher-caller';
import { computeGradeStatus } from './teacher-grade-status.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
// prettier-ignore
import { assertClassSubjectAccess, assertGradeStudentsInTenant, assertNoVerifiedGrades, buildGradeUpserts, CLASS_GRADES_INCLUDE, resolveEnrolledSections, ROSTER_STUDENT_INCLUDE } from './teacher-grade-refs.guard';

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

    // Object-level auth (R88 parity): gate a plain teacher to a (class, subject)
    // they teach — cross-class roster IDOR. assessment.class_section_id is a
    // classes.id, so authz resolves via class_subjects under that class.
    await assertClassSubjectAccess(
      this.prisma,
      this.ownership,
      assessment.class_section_id,
      assessment.subject_id ?? '',
      tenantId,
      caller?.userId,
      caller?.roles,
    );

    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        deleted_at: null,
        // enrollments key off class_sections.id; the assessment carries the
        // parent classes.id — match every section under that class.
        class_sections: { class_id: assessment.class_section_id },
        tenant_id: tenantId,
        status: { in: ENROLLED_STATUSES },
      },
      // SECURITY: clamp OUTER students to identity fields (bare include leaks PII).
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
    const classId = assessment.class_section_id; // a classes.id, not a section id
    if (!termId || !subjectId || !classId) {
      throw new NotFoundException('Assessment missing required fields');
    }
    // Object-level auth (R88 parity): a plain teacher may only save grades for a
    // (class, subject) they teach.
    await assertClassSubjectAccess(
      this.prisma,
      this.ownership,
      classId,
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

    // grades.class_section_id FKs class_sections.id — resolve each student's
    // section under the parent class from their live enrollment.
    const sectionByStudent = await resolveEnrolledSections(
      this.prisma,
      grades.map((g) => g.student_id),
      classId,
      tenantId,
    );
    // Grade-immutability: reject the batch if any target grade is verified —
    // the bulk upsert below would otherwise silently overwrite a locked record.
    await assertNoVerifiedGrades(
      this.prisma,
      grades.map((g) => g.student_id),
      { subjectId, assessmentId, termId, tenantId },
    );
    await this.prisma.$transaction(
      buildGradeUpserts(this.prisma, grades, sectionByStudent, {
        assessmentId,
        subjectId,
        termId,
        tenantId,
        maxMarks: assessment.max_marks,
        enteredBy,
      }),
    );
    return { success: true };
  }

  // Ownership (assertCanImport) is enforced by the controller before this runs,
  // so a plain teacher can't read grade-status for a class/subject they don't
  // teach. Kept param-light to avoid threading a caller through the facades.
  async getGradeStatus(classId: string, subjectId: string, tenantId: string) {
    return computeGradeStatus(this.prisma, classId, subjectId, tenantId);
  }
}
