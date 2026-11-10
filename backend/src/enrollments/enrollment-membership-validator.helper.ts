import type { Prisma } from '@prisma/client';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { findActiveYearEnrollment } from './enrollment-active-year-guard';
import {
  isOpenPeriodStatus,
  isPermittedLearnerStatus,
  type MembershipRefusalReason,
} from './enrollment-membership-rules';

/**
 * One membership request: a learner, a class section and an academic period,
 * written under one school. The school is the caller's (batch) or the learner's
 * (single path, after the write-scope guard) and every read below is predicated
 * on tenant and school, because Prisma's service role bypasses RLS.
 */
export interface MembershipTarget {
  tenantId: string;
  organizationId: string;
  studentId: string;
  classSectionId: string;
  academicYearId: string;
  /** The grade the request names (single path). Batch items take the section's grade. */
  gradeLevelId?: string;
}

/** The live membership row found for this learner and period (the same row the single path returns). */
export type ActiveMembership = NonNullable<
  Awaited<ReturnType<typeof findActiveYearEnrollment>>
>;

export type MembershipVerdict =
  | { kind: 'permitted'; gradeLevelId: string }
  | { kind: 'already_member'; enrollment: ActiveMembership }
  | { kind: 'refused'; reason: MembershipRefusalReason };

type Tx = Prisma.TransactionClient;

const refused = (reason: MembershipRefusalReason): MembershipVerdict => ({
  kind: 'refused',
  reason,
});

/**
 * BP-ENROLMENT-CREATE-001 decision for one membership, without writing. The
 * single create path and the batch writer both call this, so their refusals
 * cannot drift. Must run inside the caller's Serializable transaction: the
 * capacity count and the active-membership read are authoritative only there.
 */
export async function evaluateMembership(
  tx: Tx,
  target: MembershipTarget,
): Promise<MembershipVerdict> {
  const {
    tenantId,
    organizationId,
    studentId,
    classSectionId,
    academicYearId,
  } = target;
  const student = await tx.students.findFirst({
    where: {
      id: studentId,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { current_status: true },
  });
  if (!student) return refused('learner_not_found');
  if (!isPermittedLearnerStatus(student.current_status)) {
    return refused('learner_status_not_permitted');
  }

  const period = await tx.academic_years.findFirst({
    where: { id: academicYearId, tenant_id: tenantId },
    select: { status: true },
  });
  if (!period) return refused('period_not_found');
  if (!isOpenPeriodStatus(period.status)) return refused('period_closed');

  const section = await tx.class_sections.findFirst({
    where: {
      id: classSectionId,
      tenant_id: tenantId,
      is_active: true,
      classes: { is: { organization_id: organizationId } },
    },
    select: { grade_level_id: true, academic_year_id: true, capacity: true },
  });
  // A null placement on the section is no constraint (as assertPlacementCoherence
  // reads it). The grade is written NOT NULL, so one must come from the request or
  // the section.
  const gradeLevelId = target.gradeLevelId ?? section?.grade_level_id;
  if (!section || !gradeLevelId) return refused('section_not_found');
  if (
    section.academic_year_id != null &&
    section.academic_year_id !== academicYearId
  ) {
    return refused('section_not_in_period');
  }

  // One live membership per learner per period, in any section. The same
  // section is the idempotent replay; another section is a conflict.
  const active = await findActiveYearEnrollment(
    tx,
    tenantId,
    studentId,
    academicYearId,
  );
  if (active) {
    return active.class_section_id === classSectionId
      ? { kind: 'already_member', enrollment: active }
      : refused('active_in_other_section');
  }

  if (section.capacity != null) {
    const seats = await tx.student_enrollments.count({
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        class_section_id: classSectionId,
        status: { in: ENROLLED_STATUSES },
      },
    });
    if (seats >= section.capacity) return refused('section_full');
  }
  return { kind: 'permitted', gradeLevelId };
}
