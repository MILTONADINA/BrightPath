import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertBulkEnrollmentTargetsInTenant } from './enrollment-bulk-fk-guard';
import {
  partitionPromotable,
  markAllAlreadyPromoted,
} from './enrollment-promotion-partition';
import { writePromotedEnrollments } from './enrollment-promotion-writer';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

// Promotion flows extracted from EnrollmentsMutationsService for Q-10.
// Single-class and batch promotion both move enrollments from one class
// section to another (or one grade level to another) inside a transaction
// while preserving the historical chain via the promoted_to link.

@Injectable()
export class EnrollmentsPromotionsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Promotion targets (destination section + grade + academic year, R18-05) must
   * belong to the caller's tenant. No client student_id here — the source roster
   * is already tenant-scoped. 404s on a cross-tenant/invalid target.
   */
  private async assertTargetInTenant(
    tenantId: string,
    toClassSectionId: string,
    toGradeLevelId: string,
    academicYearId: string,
  ) {
    await assertBulkEnrollmentTargetsInTenant(this.prisma, tenantId, {
      classSectionIds: [toClassSectionId],
      gradeLevelIds: [toGradeLevelId],
      academicYearIds: [academicYearId],
    });
  }

  async promote(
    tenantId: string,
    fromClassSectionId: string,
    toClassSectionId: string,
    toGradeLevelId: string,
    academicYearId: string,
  ) {
    await this.assertTargetInTenant(
      tenantId,
      toClassSectionId,
      toGradeLevelId,
      academicYearId,
    );
    const enrollments = await this.prisma.student_enrollments.findMany({
      // prisma-scan-allow-unbounded: bounded by one class section's roster;
      // promotion must process EVERY enrolled student (capping would silently
      // drop students — see enrollments.service.spec "without a take cap").
      where: {
        class_section_id: fromClassSectionId,
        status: { in: ENROLLED_STATUSES },
        tenant_id: tenantId,
        deleted_at: null,
      },
    });
    if (enrollments.length === 0) return { promoted: 0, failed: 0 };
    // Resolve the tenant-local calendar date ONCE before the tx: enrollment_date
    // is @db.Date, so a raw `new Date()` (UTC instant) truncates to the UTC day —
    // off-by-one for east-of-UTC tenants near local midnight.
    const enrollmentDate = new Date(
      await resolveTenantLocalDate(this.prisma, tenantId),
    );
    return this.prisma.$transaction(async (tx) => {
      const oldIds = enrollments.map((e) => e.id);
      // TOCTOU: re-claim the source roster atomically inside the tx — flip
      // enrolled→completed ONLY for rows still 'enrolled'. A concurrent
      // promotion that already completed them makes count===0, so we gate the
      // createMany on the claim and bail instead of duplicating the new roster.
      const claim = await tx.student_enrollments.updateMany({
        where: {
          id: { in: oldIds },
          tenant_id: tenantId,
          status: { in: ENROLLED_STATUSES },
        },
        data: { status: 'completed' },
      });
      if (claim.count === 0) return { promoted: 0, failed: enrollments.length };
      // Only the rows we actually claimed may be written — a concurrent
      // promotion can have taken part of the roster (claim.count < oldIds
      // length). Re-read the claimed subset and hand it to the SAME writer
      // batchPromote uses, so the partial-overlap dedupe (students already
      // holding an active target enrollment) applies to both paths. Without it
      // createMany inserts a duplicate active row and the partial unique index
      // student_enrollments_active_unique aborts the whole transaction.
      const claimed = await tx.student_enrollments.findMany({
        // prisma-scan-allow-unbounded: subset of the (uncapped) source roster.
        where: { id: { in: oldIds }, tenant_id: tenantId, status: 'completed' },
        select: { id: true, student_id: true, tenant_id: true },
      });
      const results = await writePromotedEnrollments(
        tx,
        tenantId,
        claimed,
        { toClassSectionId, toGradeLevelId, academicYearId },
        enrollmentDate,
      );
      const promoted = results.filter((r) => r.success).length;
      return { promoted, failed: enrollments.length - promoted };
    });
  }

  async batchPromote(
    tenantId: string,
    enrollmentIds: string[],
    toClassSectionId: string,
    toGradeLevelId: string,
    academicYearId: string,
  ) {
    if (enrollmentIds.length === 0) return [];
    await this.assertTargetInTenant(
      tenantId,
      toClassSectionId,
      toGradeLevelId,
      academicYearId,
    );
    // Tenant-local @db.Date, resolved once before the tx (see promote()).
    const enrollmentDate = new Date(
      await resolveTenantLocalDate(this.prisma, tenantId),
    );
    return this.prisma.$transaction(async (tx) => {
      const existingEnrollments = await tx.student_enrollments.findMany({
        // prisma-scan-allow-unbounded: bounded by the caller-supplied id list;
        // batch promotion must process EVERY requested id (no silent cap — see
        // enrollments.service.spec "without a take cap").
        where: {
          deleted_at: null,
          id: { in: enrollmentIds },
          tenant_id: tenantId,
        },
      });
      // not-found + not-enrolled rows seed the envelope; only eligible written.
      const { eligible: validEnrollments, results } = partitionPromotable(
        enrollmentIds,
        existingEnrollments,
      );
      if (validEnrollments.length === 0) return results;
      const validIds = validEnrollments.map((e) => e.id);
      // TOCTOU: claim the source rows atomically FIRST (enrolled→completed only
      // while still 'enrolled'). A concurrent / replayed batchPromote that
      // already completed them makes count===0, so we bail before createMany
      // instead of inserting duplicate target enrollments. Mirrors promote().
      const claim = await tx.student_enrollments.updateMany({
        where: {
          id: { in: validIds },
          tenant_id: tenantId,
          status: { in: ENROLLED_STATUSES },
        },
        data: { status: 'completed' },
      });
      if (claim.count === 0) {
        results.push(...markAllAlreadyPromoted(validEnrollments));
        return results;
      }
      // Claim won (>=1 row): create the target rows for the claimed subset,
      // dedupe partial-overlap students, wire back-links, emit per-item results.
      results.push(
        ...(await writePromotedEnrollments(
          tx,
          tenantId,
          validEnrollments,
          { toClassSectionId, toGradeLevelId, academicYearId },
          enrollmentDate,
        )),
      );
      return results;
    });
  }
}
