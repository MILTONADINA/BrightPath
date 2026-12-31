import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuditService } from '../audit/audit.service';
import {
  resolveTenantCalendarDateInput,
  resolveTenantLocalDate,
} from '../common/tenant-timezone.util';
import { runEnrollmentSerializableTransaction } from './enrollment-serializable-transaction';
import { lockAndAssertEnrollmentTargetsInTenant } from './enrollment-tenant-guard';
import { findActiveYearEnrollment } from './enrollment-active-year-guard';
import { refuseDerivedSection } from './enrollment-derived-section.guard';
import { enrolledInSections } from './enrollment-roster-count.helper';
import { lockLearnerYears } from '../enrolment-read/learner-year-lock.helper';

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
    select: { capacity: true, source_cohort_key: true },
  });
  if (!section) throw new NotFoundException('Target class section not found');
  refuseDerivedSection(section.source_cohort_key);
  if (section.capacity == null) return; // null capacity = unlimited
  const counts = await enrolledInSections(tx, tenantId, [classSectionId]);
  const active = counts.get(classSectionId) ?? 0;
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
    // FR-023: the learner-year lock comes before any row lock.
    await lockLearnerYears(tx, data.tenant_id, [
      { learnerId: data.student_id, academicYearId: data.academic_year_id },
    ]);
    await lockAndAssertEnrollmentTargetsInTenant(tx, data.tenant_id, {
      studentId: data.student_id,
      classSectionId: data.class_section_id,
      gradeLevelId: data.grade_level_id,
      academicYearId: data.academic_year_id,
    });
    // The target guard locks the student row. Recheck the student+year natural
    // key only after that shared lock is held: two different-section creates
    // otherwise both pass the service's optimistic pre-read and neither
    // collides with the section-scoped partial unique index (INV-CONC-001).
    const active = await findActiveYearEnrollment(
      tx,
      data.tenant_id,
      data.student_id,
      data.academic_year_id,
    );
    // Race loser: a row already exists, so this request created nothing and
    // writes no CREATE audit for it (INV-VERIFY-068).
    if (active) {
      if (active.class_section_id === data.class_section_id) return active;
      throw new ConflictException(
        'Student already has an active enrollment for this academic year',
      );
    }
    await assertSectionHasCapacity(tx, data.tenant_id, data.class_section_id);
    const created = await tx.student_enrollments.create({
      data: {
        student_id: data.student_id,
        class_section_id: data.class_section_id,
        grade_level_id: data.grade_level_id,
        academic_year_id: data.academic_year_id,
        tenant_id: data.tenant_id,
        enrollment_date: enrollmentDate,
        status: 'enrolled',
      },
    });
    // INV-CONC-002 / INV-SEC-010: the CREATE audit commits with the row. If it
    // cannot be written the whole create rolls back and is not acknowledged.
    await audit.logAwait(
      {
        tenantId: data.tenant_id,
        userId: actorId,
        action: 'CREATE',
        resourceType: 'Enrollment',
        resourceId: created.id,
        changes: {
          studentId: data.student_id,
          classSectionId: data.class_section_id,
        },
      },
      { tx },
    );
    return created;
  });
}
