import {
  BadRequestException,
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import type { AuditService } from '../audit/audit.service';
import {
  resolveTenantCalendarDateInput,
  resolveTenantLocalDate,
} from '../common/tenant-timezone.util';
import { runEnrollmentSerializableTransaction } from './enrollment-serializable-transaction';
import { lockAndAssertEnrollmentTargetsInTenant } from './enrollment-tenant-guard';
import { evaluateMembership } from './enrollment-membership-validator.helper';
import { createMembershipRow } from './enrollment-membership-writer.helper';
import type { MembershipRefusalReason } from './enrollment-membership-rules';
import {
  MEMBERSHIP_CREATE_REASON,
  MEMBERSHIP_RULE_SET_VERSION,
} from './enrollment-membership-rules';

type EnrollmentInput = {
  student_id: string;
  class_section_id: string;
  grade_level_id: string;
  academic_year_id: string;
  tenant_id: string;
  enrollment_date?: string;
};

/**
 * Enforce class_sections.capacity on the single-create enrollment path.
 *
 * The tenant + idempotency guards never bound the roster size, so a section
 * capped at `capacity` (Int? @default(40)) would otherwise accept unlimited
 * students. Mirrors boarding-allocations.allocateBed and activities
 * enrollStudent: recount the ACTIVE (non-deleted, currently-enrolled) rows and
 * block when count >= capacity. A null capacity means unlimited — skip.
 *
 * MUST run inside a Serializable $transaction so two concurrent last-slot
 * POSTs cannot both read count < capacity and over-fill (TOCTOU race).
 */
export async function assertSectionHasCapacity(
  tx: Prisma.TransactionClient,
  tenantId: string,
  classSectionId: string,
): Promise<void> {
  const section = await tx.class_sections.findFirst({
    where: { id: classSectionId, tenant_id: tenantId, is_active: true },
    select: { capacity: true },
  });
  if (!section) throw new NotFoundException('Target class section not found');
  if (section.capacity == null) return; // null capacity = unlimited
  const active = await tx.student_enrollments.count({
    where: {
      deleted_at: null,
      class_section_id: classSectionId,
      status: { in: ENROLLED_STATUSES },
      tenant_id: tenantId,
    },
  });
  if (active >= section.capacity) {
    throw new BadRequestException('Class section is at full capacity');
  }
}

/**
 * Capacity-gated insert used by EnrollmentsMutationsService.create — keeps that
 * service under its 200-line cap. The capacity recount and the insert share one
 * Serializable transaction so the check is authoritative against concurrent
 * creates.
 */
export async function insertEnrollmentWithCapacity(
  prisma: PrismaService,
  data: EnrollmentInput,
  audit: AuditService,
  actorId: string | null,
) {
  // enrollment_date is @db.Date. A raw now() truncates to the UTC day, so an
  // enrolment created after local midnight can be stored under yesterday.
  const enrollmentDate = data.enrollment_date
    ? await resolveTenantCalendarDateInput(
        prisma,
        data.tenant_id,
        data.enrollment_date,
      )
    : new Date(await resolveTenantLocalDate(prisma, data.tenant_id));
  return runEnrollmentSerializableTransaction(prisma, async (tx) => {
    await lockAndAssertEnrollmentTargetsInTenant(tx, data.tenant_id, {
      studentId: data.student_id,
      classSectionId: data.class_section_id,
      gradeLevelId: data.grade_level_id,
      academicYearId: data.academic_year_id,
    });
    // The school is the learner's own: the write-scope guard has already
    // confirmed the caller may act on it. The membership rules are the same as
    // the batch path (BP-ENROLMENT-CREATE-001), evaluated under the lock above.
    const learner = await tx.students.findFirst({
      where: {
        id: data.student_id,
        tenant_id: data.tenant_id,
        deleted_at: null,
      },
      select: { organization_id: true },
    });
    if (!learner) throw new NotFoundException('Student not found');
    const verdict = await evaluateMembership(tx, {
      tenantId: data.tenant_id,
      organizationId: learner.organization_id,
      studentId: data.student_id,
      classSectionId: data.class_section_id,
      academicYearId: data.academic_year_id,
      gradeLevelId: data.grade_level_id,
    });
    // Race loser / replay: the live row already exists, so this request writes
    // no CREATE audit for it (INV-VERIFY-068).
    if (verdict.kind === 'already_member') return verdict.enrollment;
    if (verdict.kind === 'refused') {
      throw membershipRefusalError(verdict.reason);
    }
    // INV-CONC-002 / INV-SEC-010: the CREATE audit commits with the row. If it
    // cannot be written the whole create rolls back and is not acknowledged.
    return createMembershipRow(
      tx,
      audit,
      {
        tenantId: data.tenant_id,
        studentId: data.student_id,
        classSectionId: data.class_section_id,
        gradeLevelId: verdict.gradeLevelId,
        academicYearId: data.academic_year_id,
        enrollmentDate,
      },
      actorId,
      {
        policyVersion: MEMBERSHIP_RULE_SET_VERSION,
        reason: MEMBERSHIP_CREATE_REASON,
      },
    );
  });
}

/** HTTP mapping of a refused membership for the single create path. */
export function membershipRefusalError(
  reason: MembershipRefusalReason,
): HttpException {
  switch (reason) {
    case 'learner_not_found':
      return new NotFoundException('Student not found');
    case 'learner_status_not_permitted':
      return new ConflictException(
        'Student status does not permit a new enrollment',
      );
    case 'period_not_found':
      return new NotFoundException('Academic year not found');
    case 'period_closed':
      return new ConflictException('Academic year is closed');
    case 'section_not_found':
      return new NotFoundException('Class section not found');
    case 'section_not_in_period':
      return new BadRequestException(
        'Class section does not belong to this academic year',
      );
    case 'section_full':
      return new BadRequestException('Class section is at full capacity');
    case 'active_in_other_section':
      return new ConflictException(
        'Student already has an active enrollment for this academic year',
      );
  }
}
