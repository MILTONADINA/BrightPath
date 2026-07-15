import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { GradesOwnershipService } from '../grades/grades-ownership.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

/**
 * Read shape for getClassGrades: clamps the students relation to
 * STUDENT_IDENTITY_SELECT so the grades list exposed to TEACHER never
 * serializes the full students row (national_id / date_of_birth / guardian_* /
 * address) — only identity fields the roster UI renders.
 */
export const CLASS_GRADES_INCLUDE = {
  students: { select: STUDENT_IDENTITY_SELECT },
} satisfies Prisma.gradesInclude;

/**
 * Reusable embed for student_enrollments reads (assessment roster) that clamps
 * the OUTER students row to identity fields — re-exported so the at-limit
 * grades service can use it without a second import line.
 */
export const ROSTER_STUDENT_INCLUDE = {
  students: { select: STUDENT_IDENTITY_SELECT },
} satisfies Prisma.student_enrollmentsInclude;

/**
 * Object-level auth for teacher grade read/write keyed off an assessment (R88
 * parity). assessments.class_section_id is a classes.id (FK -> classes), NOT a
 * class_sections.id — class_subjects/enrollments/grades all key off
 * class_sections.id. Resolve the section under this class where the caller
 * teaches the subject (if any), then let assertCanImport enforce it (privileged
 * roles / service callers bypass regardless of the resolved section id).
 */
export async function assertClassSubjectAccess(
  prisma: PrismaService,
  ownership: GradesOwnershipService,
  classId: string,
  subjectId: string,
  tenantId: string,
  userId?: string,
  roles?: string[],
): Promise<void> {
  const taught = userId
    ? await prisma.class_subjects.findFirst({
        where: {
          tenant_id: tenantId,
          subject_id: subjectId,
          teacher_id: userId,
          class_sections: { class_id: classId },
        },
        select: { class_section_id: true },
      })
    : null;
  await ownership.assertCanImport(
    taught?.class_section_id ?? '',
    subjectId,
    tenantId,
    userId,
    roles,
  );
}

/**
 * Map each student to the class_sections.id they are actively enrolled in under
 * the given classes.id. grades.class_section_id FKs class_sections.id, but an
 * assessment only carries its parent classes.id and one class has many sections,
 * so the correct section is resolved per student from their live enrollment.
 */
export async function resolveEnrolledSections(
  prisma: PrismaService,
  studentIds: string[],
  classId: string,
  tenantId: string,
): Promise<Map<string, string>> {
  const enrolled = await prisma.student_enrollments.findMany({
    // prisma-scan-allow-unbounded: bounded by the in:studentIds set (the grades
    // payload being validated); a take cap would silently pass unchecked rows.
    where: {
      deleted_at: null,
      tenant_id: tenantId,
      status: { in: ENROLLED_STATUSES },
      student_id: { in: studentIds },
      class_sections: { class_id: classId },
    },
    select: { student_id: true, class_section_id: true },
  });
  return new Map(enrolled.map((e) => [e.student_id, e.class_section_id]));
}

/**
 * Build the per-student grade upserts for saveGrades, stamping each row with the
 * class_sections.id the student is enrolled in (from sectionByStudent). Throws
 * STUDENT_NOT_ENROLLED for a student with no live section under the class before
 * the transaction runs — so no partial write persists.
 */
/**
 * Grade-immutability guard for the bulk teacher save path. A verified/published
 * grade is locked (mirrors grades-crud CAS + grades-upsert): if ANY target slot
 * already holds a LIVE verified grade, reject the whole batch so the upserts
 * below can't silently overwrite a published academic record. Must run BEFORE
 * the buildGradeUpserts transaction.
 */
export async function assertNoVerifiedGrades(
  prisma: PrismaService,
  studentIds: string[],
  ctx: {
    subjectId: string;
    assessmentId: string;
    termId: string;
    tenantId: string;
  },
): Promise<void> {
  const locked = await prisma.grades.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      subject_id: ctx.subjectId,
      assessment_id: ctx.assessmentId,
      term_id: ctx.termId,
      student_id: { in: studentIds },
      verified_at: { not: null },
      deleted_at: null,
    },
    select: { id: true, student_id: true },
  });
  if (locked) {
    throw new DomainException(
      ErrorCode.GRADE_LOCKED,
      'A grade in this batch is verified and cannot be modified — unverify it first',
      { gradeId: locked.id, studentId: locked.student_id },
    );
  }
}

export function buildGradeUpserts(
  prisma: PrismaService,
  grades: { student_id: string; marks: number; grade?: string }[],
  sectionByStudent: Map<string, string>,
  ctx: {
    assessmentId: string;
    subjectId: string;
    termId: string;
    tenantId: string;
    maxMarks: number;
    enteredBy: string;
  },
) {
  return grades.map((g) => {
    const classSectionId = sectionByStudent.get(g.student_id);
    if (!classSectionId) {
      throw new DomainException(
        ErrorCode.STUDENT_NOT_ENROLLED,
        'Student is not enrolled in this class',
        { studentId: g.student_id },
      );
    }
    return prisma.grades.upsert({
      where: {
        student_id_subject_id_assessment_id_term_id: {
          student_id: g.student_id,
          subject_id: ctx.subjectId,
          assessment_id: ctx.assessmentId,
          term_id: ctx.termId,
        },
      },
      // deleted_at: null resurrects a soft-deleted row holding the slot (BDB-3).
      update: {
        marks_obtained: g.marks,
        letter_grade: g.grade,
        deleted_at: null,
      },
      create: {
        student_id: g.student_id,
        assessment_id: ctx.assessmentId,
        tenant_id: ctx.tenantId,
        subject_id: ctx.subjectId,
        term_id: ctx.termId,
        class_section_id: classSectionId,
        marks_obtained: g.marks,
        max_marks: ctx.maxMarks,
        letter_grade: g.grade,
        entered_by: ctx.enteredBy,
      },
    });
  });
}

/**
 * Cross-tenant FK guard for teacher grade saves. The grade rows carry
 * client-supplied student_ids and the Prisma DB role bypasses RLS, so an
 * unguarded upsert would stamp the caller's tenant onto a grade row that
 * references another tenant's student — later leaking that student's PII through
 * the assessment-grades include join. Confirm every student belongs to the
 * caller's tenant before the write (AUTH_TENANT_MISMATCH on a foreign id).
 */
export async function assertGradeStudentsInTenant(
  prisma: PrismaService,
  studentIds: string[],
  tenantId: string,
): Promise<void> {
  const ids = [...new Set(studentIds.filter(Boolean))];
  if (!ids.length) return;
  const owned = await prisma.students.findMany({
    where: { id: { in: ids }, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
    take: ids.length,
  });
  const ownedIds = new Set(owned.map((s) => s.id));
  const foreign = ids.filter((id) => !ownedIds.has(id));
  if (foreign.length > 0) {
    throw new DomainException(
      ErrorCode.AUTH_TENANT_MISMATCH,
      'One or more students are not in your tenant',
      { studentIds: foreign },
    );
  }
}

/**
 * Assignment grading stats (total / graded / pending) for a teacher's own
 * lms_assignments. Extracted from the at-limit grades service.
 */
export async function loadTeacherAssignmentStats(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<{ total: number; graded: number; pending: number }> {
  const total = await prisma.lms_assignments.count({
    where: { created_by: userId, tenant_id: tenantId },
  });
  const graded = await prisma.assignment_submissions.count({
    where: {
      lms_assignments: { created_by: userId, tenant_id: tenantId },
      status: 'graded',
    },
  });
  const pending = await prisma.assignment_submissions.count({
    where: {
      lms_assignments: { created_by: userId, tenant_id: tenantId },
      // Submitted-but-not-yet-graded work awaiting grading. No submission is
      // ever stamped 'pending' (submit -> 'submitted'|'late', grade -> 'graded').
      status: { in: ['submitted', 'late'] },
    },
  });
  return { total, graded, pending };
}
