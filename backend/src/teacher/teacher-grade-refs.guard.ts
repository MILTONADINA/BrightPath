import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { GradesOwnershipService } from '../grades/grades-ownership.service';
import { TeacherCaller } from './teacher-caller';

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
 * Object-level auth for the assessment roster read (R88 parity with
 * getClassGrades/saveGrades): a plain teacher may only see the roster (student
 * names, admission numbers, marks) of a (class, subject) they are assigned to —
 * not any in-tenant assessment (cross-class / cross-subject IDOR). Privileged
 * roles bypass inside assertCanImport. Extracted from the at-limit grades service.
 */
export async function assertRosterAccess(
  ownership: GradesOwnershipService,
  assessment: { class_section_id: string | null; subject_id: string | null },
  tenantId: string,
  caller?: TeacherCaller,
): Promise<void> {
  await ownership.assertCanImport(
    assessment.class_section_id ?? '',
    assessment.subject_id ?? '',
    tenantId,
    caller?.userId,
    caller?.roles,
  );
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
      status: 'pending',
    },
  });
  return { total, graded, pending };
}
