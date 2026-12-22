import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';
import { assertStudentCourseEnrollmentScope } from './student-course-enrollment-scope.helper';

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
  // R120-24 / INV-CONC-001: widened from `PrismaService` so the guard can read
  // through the SAME transaction client that holds the row locked. It only ever
  // calls `.student_course_enrollments.findFirst`, which both clients expose.
  prisma: PrismaService | Prisma.TransactionClient,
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

/**
 * R120-24 — INV-CONC-001 ("only the database may serialize").
 *
 * The old controller ran `assertEnrollmentIsUngraded(this.prisma, ...)` and
 * `prisma.student_course_enrollments.delete(...)` as TWO unlocked autocommit
 * round trips. `PATCH /grades/enrollments/:enrollmentId`
 * (grades-enrollments.service.ts:137) is the only writer of `grade` on this
 * table, and it can commit in the window between them: the guard reads
 * `{ grade: null, credits_earned: null }` and returns, the PATCH commits
 * `grade = 'A'`, and the delete then erases the now-graded row. The table has
 * no `deleted_at` and no audit row, so the letter grade and the credits vanish
 * from the transcript and from cumulative GPA (grades-academic-standing.service
 * reads exactly these columns) while BOTH requests report success. An
 * application-level re-check would not close it — only the DB can arbitrate.
 *
 * Holding the row under `SELECT ... FOR UPDATE` for the whole guard+delete
 * forces the concurrent PATCH to either commit BEFORE the guard reads (the
 * guard then sees the grade and 409s) or block until AFTER the delete (the
 * UPDATE then fails P2025 -> 404). Either way the grade is never silently lost.
 *
 * The guard MUST be handed `tx`, never `prisma`: reading on the pooled client
 * would leave the read outside the locking transaction and restore the race.
 */
export async function deleteEnrollmentWithLock(
  prisma: PrismaService,
  enrollmentId: string,
  tenantId: string,
  userId: string,
  capabilityRoles: readonly string[],
): Promise<{ id: string }> {
  return deleteParentWithLockedGuard(
    prisma,
    'student_course_enrollments',
    enrollmentId,
    tenantId,
    () => new NotFoundException('Course enrollment not found'),
    async (tx) => {
      // The organization authorization is part of the same row-locked
      // transaction as the academic-history guard and delete. Keeping it here
      // prevents a caller's capability row or the enrollment's student-school
      // relationship changing between an unlocked authorization read and the
      // irreversible mutation.
      await assertStudentCourseEnrollmentScope(
        tx,
        tenantId,
        userId,
        enrollmentId,
        capabilityRoles,
      );
      await assertEnrollmentIsUngraded(tx, enrollmentId, tenantId);
      // The FOR UPDATE lookup above already filters on tenant_id and 404s
      // when it misses; the delete repeats the predicate so the irreversible
      // write is tenant-scoped on its own (INV-TENANCY-001).
      return tx.student_course_enrollments.delete({
        where: { id: enrollmentId, tenant_id: tenantId },
      });
    },
  );
}
