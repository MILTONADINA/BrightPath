import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EnrollmentsQueryService } from './enrollments-query.service';
import { assertEnrollmentTargetsInTenant } from './enrollment-tenant-guard';
import { applyActiveTransition } from './enrollment-status-guard';
import { insertEnrollmentWithCapacity, assertSectionHasCapacity } from './enrollment-capacity-guard';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

@Injectable()
export class EnrollmentsMutationsService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
    private querySvc: EnrollmentsQueryService,
  ) {}

  async create(data: {
    student_id: string;
    class_section_id: string;
    grade_level_id: string;
    academic_year_id: string;
    tenant_id: string;
    enrollment_date?: string;
  }) {
    await assertEnrollmentTargetsInTenant(this.prisma, data.tenant_id, {
      studentId: data.student_id,
      classSectionId: data.class_section_id,
      gradeLevelId: data.grade_level_id,
      academicYearId: data.academic_year_id,
    });
    // R70-01: idempotency. The @@unique([student_id, academic_year_id, term_id])
    // constraint never fires on this path because it leaves term_id NULL and
    // Postgres treats NULLs as distinct — the exact hazard the bulk path
    // documents (enrollments-bulk R17-03). A retry / double-click / offline-sync
    // replay would otherwise INSERT a second active enrolment for the same
    // student+class+year, double-counting rosters and fee generation. Return the
    // existing active row idempotently (no duplicate, no spurious audit CREATE).
    const existing = await this.querySvc.checkExisting(
      data.tenant_id,
      data.student_id,
      data.class_section_id,
      data.academic_year_id,
    );
    if (existing) return existing;
    // The checkExisting → create above is NON-atomic: two concurrent POSTs
    // (double-click, or an offline-sync replay racing a manual create) both read
    // null before either commits, so both would INSERT. The partial unique index
    // `student_enrollments_active_unique` on (student, class_section, year) WHERE
    // active (migration 20260717000000) enforces the natural key at the DB — the
    // @@unique(student,year,term) can't, term_id is NULL (NULLS DISTINCT). On its
    // violation the loser returns the winner's row idempotently, not a 5xx/dup.
    try {
      // Capacity: a section capped at class_sections.capacity must not accept
      // an over-limit enrolment. The recount-then-block runs INSIDE a
      // Serializable tx (insertEnrollmentWithCapacity) so two concurrent
      // last-slot POSTs cannot both read count<capacity and over-fill — mirrors
      // boarding-allocations.allocateBed / activities enrollStudent. null
      // capacity = unlimited.
      const enrollment = await insertEnrollmentWithCapacity(this.prisma, data);
      this.auditService.log({
        tenantId: data.tenant_id,
        userId: 'system',
        action: 'CREATE',
        resourceType: 'Enrollment',
        resourceId: enrollment.id,
        changes: {
          studentId: data.student_id,
          classSectionId: data.class_section_id,
        },
      });
      return enrollment;
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        const winner = await this.querySvc.checkExisting(
          data.tenant_id,
          data.student_id,
          data.class_section_id,
          data.academic_year_id,
        );
        if (winner) return winner;
      }
      throw e;
    }
  }

  async update(tenantId: string, id: string, updates: { status?: string }) {
    await this.querySvc.verifyEnrollmentOwnership(id, tenantId);
    // R86 state-machine: the generic PATCH could otherwise re-stamp a terminal
    // (withdrawn/completed/transferred) enrolment back to an active status,
    // bypassing the compare-and-set that withdraw/transfer/complete enforce.
    // Route any status change through the same status-scoped claim so a
    // terminal→active revive matches 0 rows → 409. Non-status field updates
    // (none today, but future-proof) stay a plain in-tenant update.
    if (updates.status !== undefined) {
      return applyActiveTransition(this.prisma, tenantId, id, {
        status: updates.status,
      });
    }
    return this.prisma.student_enrollments.update({
      where: { id },
      data: { status: updates.status },
    });
  }

  async delete(tenantId: string, id: string) {
    await this.querySvc.verifyEnrollmentOwnership(id, tenantId);
    // BDB-4: soft delete — same { count } shape callers rely on.
    return this.prisma.student_enrollments.updateMany({
      where: { id, tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: new Date() },
    });
  }

  async withdraw(tenantId: string, id: string, reason: string) {
    await this.querySvc.verifyEnrollmentOwnership(id, tenantId);
    // R86 state-machine: status-guarded compare-and-set so a terminal
    // (withdrawn/completed/transferred) enrolment cannot be re-withdrawn.
    return applyActiveTransition(this.prisma, tenantId, id, {
      status: 'withdrawn',
      transfer_details: {
        withdrawal_reason: reason,
        withdrawn_at: new Date().toISOString(),
      },
    });
  }

  async transfer(
    tenantId: string,
    id: string,
    newClassSectionId: string,
    newGradeLevelId?: string,
  ) {
    const existing = await this.querySvc.verifyEnrollmentOwnership(
      id,
      tenantId,
    );
    // R9-02: the transfer target section/grade are client-supplied — validate
    // they belong to the caller's tenant before creating the new enrollment
    // (student_id/academic_year_id are carried over from the verified `existing`
    // row, so they are already in-tenant).
    await assertEnrollmentTargetsInTenant(this.prisma, tenantId, {
      classSectionId: newClassSectionId,
      gradeLevelId: newGradeLevelId,
    });
    // R86 idempotency: a retry / double-click / offline-sync replay of the same
    // transfer must not create a second active enrolment in the target section.
    // If an active enrolment for this student+target-section+year already
    // exists, return it instead of inserting a duplicate (mirrors create()).
    const existingTarget = await this.querySvc.checkExisting(
      tenantId,
      existing.student_id,
      newClassSectionId,
      existing.academic_year_id,
    );
    if (existingTarget) return existingTarget;
    // enrollment_date is @db.Date: resolve tenant-local calendar day (UTC-midnight) before the tx.
    const enrollDate = new Date(await resolveTenantLocalDate(this.prisma, tenantId));
    return this.prisma.$transaction(async (tx) => {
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
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async complete(tenantId: string, id: string) {
    await this.querySvc.verifyEnrollmentOwnership(id, tenantId);
    // R86 state-machine: only an active enrolment may be completed (no
    // re-stamping a terminal row with a fresh completion_date).
    // completion_date is @db.Date: write the tenant-local calendar day (UTC-midnight).
    return applyActiveTransition(this.prisma, tenantId, id, {
      status: 'completed',
      completion_date: new Date(await resolveTenantLocalDate(this.prisma, tenantId)),
    });
  }
}
