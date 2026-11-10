import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EnrollmentsQueryService } from './enrollments-query.service';
import { assertEnrollmentTargetsInTenant } from './enrollment-tenant-guard';
import { applyActiveTransition } from './enrollment-status-guard';
import { auditStatus } from './enrollment-status-audit.helper';
import { softDeleteEnrollment } from './enrollment-delete.helper';
import { insertEnrollmentWithCapacity } from './enrollment-capacity-guard';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { transferEnrollment } from './enrollments-mutations-transfer.helper';
import { EnrollmentUpdateInput } from './enrollment-update-input';
import { applyEnrollmentUpdate } from './enrollment-update-transition.helper';
import { withdrawalTransferDetails } from './enrollment-withdraw-effective-date.helper';

@Injectable()
export class EnrollmentsMutationsService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
    private querySvc: EnrollmentsQueryService,
  ) {}

  async create(
    data: {
      student_id: string;
      class_section_id: string;
      grade_level_id: string;
      academic_year_id: string;
      tenant_id: string;
      enrollment_date?: string;
    },
    actorId?: string | null,
  ) {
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
    // ...and the guard is keyed on (student_id, academic_year_id), the same
    // active natural key both bulk paths dedupe on. A section-scoped guard let
    // a student already active in section A of the year be created again into
    // section B: two active rows, two rosters. Same section -> idempotent
    // return; different section -> 409 (that move is the transfer workflow).
    const existing = await this.querySvc.checkExistingForCreate(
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
      const enrollment = await insertEnrollmentWithCapacity(
        this.prisma,
        data,
        this.auditService,
        actorId ?? null,
      );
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

  async update(
    tenantId: string,
    id: string,
    updates: EnrollmentUpdateInput,
    actorId?: string | null,
  ) {
    return applyEnrollmentUpdate(
      this.prisma,
      this.querySvc,
      tenantId,
      id,
      updates,
      this.auditService,
      actorId ?? null,
    );
  }

  async delete(tenantId: string, id: string, actorId?: string | null) {
    await this.querySvc.verifyEnrollmentOwnership(id, tenantId);
    return softDeleteEnrollment(
      this.prisma,
      this.auditService,
      tenantId,
      id,
      actorId ?? null,
    );
  }

  async withdraw(
    tenantId: string,
    id: string,
    input: { reason: string; effective_date?: string },
    actorId?: string | null,
  ) {
    await this.querySvc.verifyEnrollmentOwnership(id, tenantId);
    const transferDetails = await withdrawalTransferDetails(
      this.prisma,
      tenantId,
      input.reason,
      input.effective_date,
    );
    // R86 state-machine: status-guarded compare-and-set so a terminal
    // (withdrawn/completed/transferred) enrolment cannot be re-withdrawn.
    return this.prisma.$transaction(async (tx) => {
      const row = await applyActiveTransition(tx, tenantId, id, {
        status: 'withdrawn',
        transfer_details: transferDetails,
      });
      await this.auditStatusChange(tx, tenantId, id, 'withdrawn', actorId);
      return row;
    });
  }

  async transfer(
    tenantId: string,
    id: string,
    newClassSectionId: string,
    newGradeLevelId?: string,
    actorId?: string | null,
  ) {
    return transferEnrollment(
      this.prisma,
      this.querySvc,
      tenantId,
      id,
      newClassSectionId,
      newGradeLevelId,
      this.auditService,
      actorId ?? null,
    );
  }

  async complete(tenantId: string, id: string, actorId?: string | null) {
    await this.querySvc.verifyEnrollmentOwnership(id, tenantId);
    // R86 state-machine: only an active enrolment may be completed (no
    // re-stamping a terminal row with a fresh completion_date).
    // completion_date is @db.Date: write the tenant-local calendar day (UTC-midnight).
    const completionDate = new Date(
      await resolveTenantLocalDate(this.prisma, tenantId),
    );
    return this.prisma.$transaction(async (tx) => {
      const row = await applyActiveTransition(tx, tenantId, id, {
        status: 'completed',
        completion_date: completionDate,
      });
      await this.auditStatusChange(tx, tenantId, id, 'completed', actorId);
      return row;
    });
  }

  /** INV-VERIFY-068: a withdrawal/completion of an official record is audited. */
  private async auditStatusChange(
    tx: Prisma.TransactionClient,
    tenantId: string,
    id: string,
    status: 'withdrawn' | 'completed',
    actorId?: string | null,
  ): Promise<void> {
    await auditStatus(this.auditService, tx, tenantId, id, status, actorId);
  }
}
