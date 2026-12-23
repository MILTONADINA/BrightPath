import { ConflictException } from '@nestjs/common';
import { learnersHeldByMembership } from '../enrolment-read/current-enrolments.helper';
import type { MembershipReader } from '../enrolment-read/membership-store';

/**
 * Feature 96 FR-017/FR-018: the legacy routes neither write nor change a stored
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
  const held = await learnersHeldByMembership(db, tenantId, academicYearId, [
    studentId,
  ]);
  if (held.has(studentId)) throw new ConflictException(HELD_BY_MEMBERSHIP);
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
