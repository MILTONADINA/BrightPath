import { lockLearnerYears } from '../enrolment-read/learner-year-lock.helper';
import { canonicalId } from '../common/validation/canonical-uuid';
import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AuditService } from '../audit/audit.service';
import { EnrollmentsQueryService } from './enrollments-query.service';
import {
  assertEnrollmentTargetsInTenant,
  lockAndAssertEnrollmentTargetsInTenant,
} from './enrollment-tenant-guard';
import { applyActiveTransition } from './enrollment-status-guard';
import { auditEnrollmentChange } from './enrollment-status-audit.helper';
import { assertSectionHasCapacity } from './enrollment-capacity-guard';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { runEnrollmentSerializableTransaction } from './enrollment-serializable-transaction';

export async function transferEnrollment(
  prisma: PrismaService,
  querySvc: EnrollmentsQueryService,
  tenantId: string,
  id: string,
  newClassSectionId: string,
  newGradeLevelId: string | undefined,
  audit: AuditService,
  actorId: string | null,
) {
  const existing = await querySvc.verifyEnrollmentOwnership(id, tenantId);
  // R9-02: the transfer target section/grade are client-supplied — validate
  // they belong to the caller's tenant before creating the new enrollment
  // (student_id/academic_year_id are carried over from the verified `existing`
  // row, so they are already in-tenant).
  await assertEnrollmentTargetsInTenant(prisma, tenantId, {
    classSectionId: newClassSectionId,
    gradeLevelId: newGradeLevelId ?? existing.grade_level_id,
    academicYearId: existing.academic_year_id,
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
  if (existingTarget) {
    // Same-section transfer is already satisfied. For a different existing
    // target, do not return success before closing an ACTIVE source: that leaves
    // the student on both rosters. A terminal source is idempotent only when it
    // was transferred to this exact section; withdrawn/completed sources 409.
    if (existingTarget.id === id) return existingTarget;
    return runEnrollmentSerializableTransaction(prisma, async (tx) => {
      await lockLearnerYears(tx, tenantId, [
        {
          learnerId: existing.student_id,
          academicYearId: existing.academic_year_id,
        },
      ]);
      await lockAndAssertEnrollmentTargetsInTenant(tx, tenantId, {
        studentId: existing.student_id,
        classSectionId: newClassSectionId,
        gradeLevelId: newGradeLevelId ?? existing.grade_level_id,
        academicYearId: existing.academic_year_id,
      });
      // The target was found before this transaction. Revalidate it before
      // closing the source so a concurrent soft-delete cannot strand the
      // student with a transferred source and no live target enrollment.
      const liveTarget = await tx.student_enrollments.findFirst({
        where: {
          id: existingTarget.id,
          tenant_id: tenantId,
          student_id: existing.student_id,
          class_section_id: newClassSectionId,
          academic_year_id: existing.academic_year_id,
          deleted_at: null,
          status: { in: ENROLLED_STATUSES },
        },
      });
      if (!liveTarget) {
        throw new ConflictException('target enrollment is no longer active');
      }
      const liveSource = await tx.student_enrollments.findFirst({
        where: { id, tenant_id: tenantId, deleted_at: null },
      });
      if (!liveSource) {
        throw new ConflictException('enrollment is not active');
      }
      const details =
        liveSource.transfer_details &&
        typeof liveSource.transfer_details === 'object' &&
        !Array.isArray(liveSource.transfer_details)
          ? liveSource.transfer_details
          : {};
      if (
        liveSource.status === 'transferred' &&
        typeof details.transferred_to === 'string' &&
        canonicalId(details.transferred_to) === canonicalId(newClassSectionId)
      ) {
        return liveTarget;
      }
      if (!ENROLLED_STATUSES.includes(liveSource.status)) {
        throw new ConflictException('enrollment is not active');
      }
      await applyActiveTransition(tx, tenantId, id, {
        status: 'transferred',
        transfer_details: {
          transferred_to: newClassSectionId,
          transferred_at: new Date().toISOString(),
        },
      });
      await auditEnrollmentChange(audit, tx, {
        tenantId,
        actorId,
        enrollmentId: id,
        action: 'UPDATE',
        changes: { status: 'transferred', transferredTo: newClassSectionId },
      });
      return liveTarget;
    });
  }
  // enrollment_date is @db.Date: resolve tenant-local calendar day (UTC-midnight) before the tx.
  const enrollDate = new Date(await resolveTenantLocalDate(prisma, tenantId));
  return runEnrollmentSerializableTransaction(prisma, async (tx) => {
    await lockLearnerYears(tx, tenantId, [
      {
        learnerId: existing.student_id,
        academicYearId: existing.academic_year_id,
      },
    ]);
    await lockAndAssertEnrollmentTargetsInTenant(tx, tenantId, {
      studentId: existing.student_id,
      classSectionId: newClassSectionId,
      gradeLevelId: newGradeLevelId ?? existing.grade_level_id,
      academicYearId: existing.academic_year_id,
    });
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
    await auditEnrollmentChange(audit, tx, {
      tenantId,
      actorId,
      enrollmentId: id,
      action: 'UPDATE',
      changes: { status: 'transferred', transferredTo: newClassSectionId },
    });
    // Same capacity guard as create(): the target section's cap must hold.
    await assertSectionHasCapacity(tx, tenantId, newClassSectionId);
    const target = await tx.student_enrollments.create({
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
    await auditEnrollmentChange(audit, tx, {
      tenantId,
      actorId,
      enrollmentId: target.id,
      action: 'CREATE',
      changes: { status: 'enrolled', transferredFrom: id },
    });
    return target;
  });
}
