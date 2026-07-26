import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EnrollmentsQueryService } from './enrollments-query.service';
import { assertEnrollmentTargetsInTenant } from './enrollment-tenant-guard';
import { applyActiveTransition } from './enrollment-status-guard';
import { assertSectionHasCapacity } from './enrollment-capacity-guard';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

export async function transferEnrollment(
  prisma: PrismaService,
  querySvc: EnrollmentsQueryService,
  tenantId: string,
  id: string,
  newClassSectionId: string,
  newGradeLevelId?: string,
) {
  const existing = await querySvc.verifyEnrollmentOwnership(id, tenantId);
  // R9-02: the transfer target section/grade are client-supplied — validate
  // they belong to the caller's tenant before creating the new enrollment
  // (student_id/academic_year_id are carried over from the verified `existing`
  // row, so they are already in-tenant).
  await assertEnrollmentTargetsInTenant(prisma, tenantId, {
    classSectionId: newClassSectionId,
    gradeLevelId: newGradeLevelId,
  });
  // R86 idempotency: a retry / double-click / offline-sync replay of the same
  // transfer must not create a second active enrolment in the target section.
  // If an active enrolment for this student+target-section+year already
  // exists, return it instead of inserting a duplicate (mirrors create()).
  const existingTarget = await querySvc.checkExisting(
    tenantId,
    existing.student_id,
    newClassSectionId,
    existing.academic_year_id,
  );
  if (existingTarget) return existingTarget;
  // enrollment_date is @db.Date: resolve tenant-local calendar day (UTC-midnight) before the tx.
  const enrollDate = new Date(await resolveTenantLocalDate(prisma, tenantId));
  return prisma.$transaction(
    async (tx) => {
      // R86 state-machine: guarded compare-and-set so an already-terminal
      // source enrolment cannot be re-transferred (which would mint another
      // active row). Throws Conflict when the source is no longer active.
      await applyActiveTransition(tx, tenantId, id, {
        status: 'transferred',
        transfer_details: {
          transferred_to: newClassSectionId,
          transferred_at: new Date().toISOString(),
        },
      });
      // Same capacity guard as create(): the target section's cap must hold.
      await assertSectionHasCapacity(tx, tenantId, newClassSectionId);
      return tx.student_enrollments.create({
        data: {
          student_id: existing.student_id,
          class_section_id: newClassSectionId,
          grade_level_id: newGradeLevelId ?? existing.grade_level_id,
          academic_year_id: existing.academic_year_id,
          tenant_id: existing.tenant_id,
          enrollment_date: enrollDate,
          status: 'enrolled',
        },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
