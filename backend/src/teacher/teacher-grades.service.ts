import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { logGradeSave } from '../grades/grade-audit.helper';
import { GradesOwnershipService } from '../grades/grades-ownership.service';
import { TeacherCaller } from './teacher-caller';
import { computeGradeStatus } from './teacher-grade-status.helper';
import { assertNoVerifiedGradeInBatch } from '../grades/grades-verified-lock.helper';
import { assertAssessmentsAcceptGradeWrites } from '../grades/grades-assessment-write-lock.helper';
import {
  loadAssessmentRosterPage,
  AssessmentRosterPageQuery,
} from './teacher-assessment-roster.helper';
// prettier-ignore
import { assertClassSubjectAccess, assertGradeStudentsInTenant, assertMarksWithinMax, buildGradeUpserts, CLASS_GRADES_INCLUDE, resolveEnrolledSections } from './teacher-grade-refs.guard';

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
    query?: AssessmentRosterPageQuery,
  ) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
      select: { class_section_id: true, subject_id: true, term_id: true },
    });
    // F1088: CreateTeacherAssessmentDto marks term_id OPTIONAL, so an assessment
    // can be persisted without one. Returning an empty page here made that
    // assessment look like a class with no enrolled students while saveGrades
    // rejected the very same row ('Assessment missing required fields') — the
    // teacher could neither see nor grade it, with no error to act on. An error
    // must never render as a legitimate empty result: surface the SAME distinct
    // failure saveGrades already raises so both halves of the workflow agree.
    if (!assessment) throw new NotFoundException('Assessment not found');
    if (!assessment.class_section_id || !assessment.term_id) {
      throw new NotFoundException('Assessment missing required fields');
    }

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

    return loadAssessmentRosterPage(
      this.prisma,
      {
        assessmentId,
        tenantId,
        classId: assessment.class_section_id,
        termId: assessment.term_id,
      },
      query,
    );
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
          tenantId,
        );
        const lockedMax = await assertAssessmentsAcceptGradeWrites(
          tx,
          tenantId,
          grades.map((grade) => ({
            assessmentId,
            marksObtained: grade.marks,
            expectedMaxMarks: assessment.max_marks,
          })),
        );
        await Promise.all(
          buildGradeUpserts(tx, grades, sectionByStudent, {
            assessmentId,
            subjectId,
            termId,
            tenantId,
            maxMarks: lockedMax.get(assessmentId) ?? assessment.max_marks,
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
