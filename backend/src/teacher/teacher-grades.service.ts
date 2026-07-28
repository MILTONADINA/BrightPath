import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { logGradeSave } from '../grades/grade-audit.helper';
import { GradesOwnershipService } from '../grades/grades-ownership.service';
import { TeacherCaller } from './teacher-caller';
import { computeGradeStatus } from './teacher-grade-status.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { assertNoVerifiedGradeInBatch } from '../grades/grades-verified-lock.helper';
// prettier-ignore
import { assertClassSubjectAccess, assertGradeStudentsInTenant, assertMarksWithinMax, buildGradeUpserts, CLASS_GRADES_INCLUDE, resolveEnrolledSections, ROSTER_STUDENT_INCLUDE } from './teacher-grade-refs.guard';

// TeacherGradesService — grade/assessment entry, split from TeacherAssessmentsService.
@Injectable()
export class TeacherGradesService {
  constructor(
    private prisma: PrismaService,
    private ownership: GradesOwnershipService,
    private audit: AuditService,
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
    // Object-level auth (R88 parity): teacher may only save for a taught (class, subject).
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

    assertMarksWithinMax(grades, assessment.max_marks);

    // Resolve each student's class_sections.id (grades.class_section_id FK) from enrollment.
    const sectionByStudent = await resolveEnrolledSections(
      this.prisma,
      grades.map((g) => g.student_id),
      {
        id: assessmentId,
        subject_id: subjectId,
        term_id: termId,
        class_id: classId,
      },
      tenantId,
    );
    // Grade-immutability: verified-lock check INSIDE a Serializable tx so a
    // concurrent publish aborts+retries, never silently overwrites (atomic).
    await this.prisma.$transaction(
      async (tx) => {
        await assertNoVerifiedGradeInBatch(
          tx,
          grades.map((g) => ({
            student_id: g.student_id,
            subject_id: subjectId,
            assessment_id: assessmentId,
            term_id: termId,
          })),
        );
        await Promise.all(
          buildGradeUpserts(tx, grades, sectionByStudent, {
            assessmentId,
            subjectId,
            termId,
            tenantId,
            maxMarks: assessment.max_marks,
            enteredBy,
          }),
        );
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    // Audit the highest-frequency grade-write surface (parity with every other
    // grade write path — grades-crud/upsert/publish/hod/sync all log).
    logGradeSave(this.audit, tenantId, enteredBy, assessmentId, grades.length);
    return { success: true };
  }

  // Ownership (assertCanImport) enforced by the controller before this runs.
  async getGradeStatus(classId: string, subjectId: string, tenantId: string) {
    return computeGradeStatus(this.prisma, classId, subjectId, tenantId);
  }
}
