import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { GradesOwnershipService } from '../grades/grades-ownership.service';
import { assertCanMutateAssessment } from '../assessments/assessment-ownership';
import {
  GradeAssessmentContext,
  resolveAssessmentGradeSections,
} from '../grades/grades-assessment-context.helper';
import { requireGradeRowOrganizations } from '../grades/grades-row-organization.helper';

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
  _ownership: GradesOwnershipService,
  classId: string,
  subjectId: string,
  tenantId: string,
  userId?: string,
  roles?: string[],
): Promise<void> {
  if (!userId) return;
  await assertCanMutateAssessment(
    prisma,
    { class_section_id: classId, subject_id: subjectId },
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
 * Exact assessment-term enrollment wins; a null-term enrollment is only an
 * unambiguous fallback. This delegates to the same resolver as /grades + /sync.
 */
export async function resolveEnrolledSections(
  prisma: PrismaService,
  studentIds: string[],
  context: GradeAssessmentContext,
  tenantId: string,
): Promise<Map<string, string>> {
  const refs = studentIds.map((studentId) => ({
    student_id: studentId,
    assessment_id: context.id,
  }));
  const sections = await resolveAssessmentGradeSections(
    prisma,
    refs,
    new Map([[context.id, context]]),
    tenantId,
  );
  return new Map(refs.map((ref, index) => [ref.student_id, sections[index]]));
}

/**
 * Build the per-student grade upserts for saveGrades, stamping each row with the
 * class_sections.id the student is enrolled in (from sectionByStudent). Throws
 * STUDENT_NOT_ENROLLED for a student with no live section under the class before
 * the transaction runs — so no partial write persists.
 */

export async function buildGradeUpserts(
  prisma: PrismaService | Prisma.TransactionClient,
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
  const rows = grades.map((g) => {
    const classSectionId = sectionByStudent.get(g.student_id);
    if (!classSectionId) {
      throw new DomainException(
        ErrorCode.STUDENT_NOT_ENROLLED,
        'Student is not enrolled in this class',
        { studentId: g.student_id },
      );
    }
    return { g, classSectionId };
  });
  // BM-079: every section's school is known before the first row is written.
  const schools = await requireGradeRowOrganizations(
    prisma,
    ctx.tenantId,
    rows.map((row) => row.classSectionId),
  );
  const writes = rows.map(({ g, classSectionId }) =>
    prisma.grades.upsert({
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
        organization_id: schools.get(classSectionId),
        marks_obtained: g.marks,
        max_marks: ctx.maxMarks,
        letter_grade: g.grade,
        entered_by: ctx.enteredBy,
      },
    }),
  );
  return Promise.all(writes);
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

/**
 * Reject any grade whose marks exceed the assessment's max (GRADE_OUT_OF_RANGE)
 * BEFORE the write — a client-supplied over-max mark corrupts the DB-generated
 * percentage (>100% / Decimal overflow → 5xx). Extracted from saveGrades to keep
 * the service under the 200-line cap.
 */
export function assertMarksWithinMax(
  grades: { student_id: string; marks: number }[],
  maxMarks: number,
): void {
  for (const g of grades) {
    if (g.marks > maxMarks) {
      throw new DomainException(
        ErrorCode.GRADE_OUT_OF_RANGE,
        `Marks obtained (${g.marks}) cannot exceed assessment max marks (${maxMarks})`,
        { studentId: g.student_id, marks: g.marks, maxMarks },
      );
    }
  }
}
