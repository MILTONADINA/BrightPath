import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * DELETE /academic/subjects/enrollments/:id hard-deletes the row.
 *
 * `student_course_enrollments` has NO deleted_at column — the baseline DDL
 * declares `grade TEXT` and `credits_earned DECIMAL(4,1)` on it and adds only
 * indexes, RLS policies and a unique index afterwards — so the delete is
 * unrecoverable. Those two columns are read by
 * grades-academic-standing.service.ts to compute cumulative GPA, total credits
 * and total grade points, which means erasing a graded enrolment silently
 * rewrites a student's academic standing and their transcript loses the course
 * altogether.
 *
 * The repository already treats this exact data as the thing worth protecting:
 * academic-delete-guard.ts refuses to delete a `courses` row because its
 * enrolments "carry real student academic state (grade, credits_earned, GPA,
 * registration_number)". The per-row route erased the same rows one at a time.
 *
 * The sibling that keeps history is the intended path for a student leaving a
 * course: SubjectsWithdrawController sets `status: 'withdrawn'` and retains the
 * record. Hard delete stays available for the data-entry mistake — an enrolment
 * with nothing recorded against it.
 */
export async function assertEnrollmentIsUngraded(
  prisma: PrismaService,
  enrollmentId: string,
  tenantId: string,
): Promise<void> {
  // Tenant-scoped: Prisma connects as service_role and bypasses RLS, so this
  // WHERE is the only thing stopping a caller deleting another tenant's row.
  const existing = await prisma.student_course_enrollments.findFirst({
    where: { id: enrollmentId, tenant_id: tenantId },
    select: { id: true, grade: true, credits_earned: true },
  });
  if (!existing) {
    throw new NotFoundException('Course enrollment not found');
  }

  // `!= null` on purpose: covers both a NULL column and a selected-but-absent
  // field, so a partially-shaped row can never be read as "graded".
  const hasGrade = existing.grade != null && existing.grade !== '';
  const hasCredits = existing.credits_earned != null;
  if (!hasGrade && !hasCredits) return;

  const recorded = [
    hasGrade ? `grade ${existing.grade}` : null,
    hasCredits ? `${String(existing.credits_earned)} credit(s)` : null,
  ]
    .filter(Boolean)
    .join(' and ');

  throw new ConflictException(
    `Cannot delete enrollment: it carries a recorded ${recorded}, which the ` +
      'student’s GPA and transcript are computed from. Use POST ' +
      '/academic/subjects/enrollments/:enrollmentId/withdraw to withdraw the ' +
      'student — the graded record must be retained.',
  );
}
