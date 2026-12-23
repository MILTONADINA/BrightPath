import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { learnersHeldByMembership } from '../enrolment-read/current-enrolments.helper';
import { lockLearnerYears } from '../enrolment-read/learner-year-lock.helper';
import {
  hasMembershipStore,
  type MembershipReader,
} from '../enrolment-read/membership-store';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

/**
 * Feature 96 FR-020/FR-021: the legacy routes neither write nor change a stored
 * enrolment of a learner-year the membership store holds.
 */
export const HELD_BY_MEMBERSHIP =
  'This learner is held by class placement for this academic year; change it through class placement.';

export async function assertYearNotHeld(
  db: MembershipReader,
  tenantId: string,
  studentId: string,
  academicYearId: string,
): Promise<void> {
  // FR-023: take the learner-year lock, then decide.
  await lockLearnerYears(db, tenantId, [
    { learnerId: studentId, academicYearId },
  ]);
  const held = await learnersHeldByMembership(db, tenantId, academicYearId, [
    studentId,
  ]);
  if (held.has(studentId)) throw new ConflictException(HELD_BY_MEMBERSHIP);
}

/** The learner's enrolled rows, in any year, that belong to a held year. */
export async function heldRowsOfLearner(
  db: MembershipReader &
    Pick<Prisma.TransactionClient, 'student_enrollments'>,
  tenantId: string,
  studentId: string,
): Promise<Set<string>> {
  if (!hasMembershipStore(db)) return new Set();
  const rows = await db.student_enrollments.findMany({
    // prisma-scan-allow-unbounded -- one learner's live rows: a cut list
    // would let a held row be changed.
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
    },
    select: { id: true, student_id: true, academic_year_id: true },
  });
  return heldRowIds(db, tenantId, rows);
}

/** Which of these stored rows belong to a held learner-year. */
export async function heldRowIds(
  db: MembershipReader,
  tenantId: string,
  rows: readonly {
    id: string;
    student_id: string;
    academic_year_id: string;
  }[],
): Promise<Set<string>> {
  const held = new Set<string>();
  for (const year of new Set(rows.map((row) => row.academic_year_id))) {
    const ofYear = rows.filter((row) => row.academic_year_id === year);
    const learners = await learnersHeldByMembership(
      db,
      tenantId,
      year,
      ofYear.map((row) => row.student_id),
    );
    for (const row of ofYear) {
      if (learners.has(row.student_id)) held.add(row.id);
    }
  }
  return held;
}

/**
 * FR-021: a class assignment closes the learner's other enrolled rows, except
 * those of a held year, which no legacy route changes.
 */
export async function closeUnheldEnrollments(
  db: MembershipReader &
    Pick<Prisma.TransactionClient, 'student_enrollments'>,
  tenantId: string,
  studentId: string,
): Promise<void> {
  const held = await heldRowsOfLearner(db, tenantId, studentId);
  await db.student_enrollments.updateMany({
    where: {
      student_id: studentId,
      tenant_id: tenantId,
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
      ...(held.size > 0 ? { id: { notIn: [...held] } } : {}),
    },
    data: { status: 'transferred', updated_at: new Date() },
  });
}
