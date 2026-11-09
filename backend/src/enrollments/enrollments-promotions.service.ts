import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  partitionPromotable,
  markAllAlreadyPromoted,
  markUnclaimed,
} from './enrollment-promotion-partition';
import { writePromotedEnrollments } from './enrollment-promotion-writer';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import {
  assertPromotionChangesSection,
  excludeTargetSectionEnrollments,
} from './enrollment-promotion-target-guard';
import { assertPromotionTargetInTenant } from './enrollment-promotion-fk-guard';
import {
  alreadyActiveResults,
  partitionAlreadyActiveInYear,
} from './enrollment-active-year-guard';
import { runEnrollmentSerializableTransaction } from './enrollment-serializable-transaction';

// Promotion flows extracted from EnrollmentsMutationsService for Q-10.
// Single-class and batch promotion both move enrollments from one class
// section to another (or one grade level to another) inside a transaction
// while preserving the historical chain via the promoted_to link.

@Injectable()
export class EnrollmentsPromotionsService {
  constructor(private prisma: PrismaService) {}

  async promote(
    tenantId: string,
    fromClassSectionId: string,
    toClassSectionId: string,
    toGradeLevelId: string,
    academicYearId: string,
  ) {
    assertPromotionChangesSection(fromClassSectionId, toClassSectionId);
    await assertPromotionTargetInTenant(
      this.prisma,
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
    return runEnrollmentSerializableTransaction(this.prisma, async (tx) => {
      // INV-CONC-017: already-active students are not claimed (source stays enrolled).
      const { free } = await partitionAlreadyActiveInYear(
        tx,
        tenantId,
        { academicYearId, toClassSectionId },
        enrollments,
      );
      if (free.length === 0) return { promoted: 0, failed: enrollments.length };
      const oldIds = free.map((e) => e.id);
      // TOCTOU: re-claim the source roster atomically inside the tx — flip
      // enrolled→completed ONLY for rows still 'enrolled'. A concurrent
      // promotion that already completed them returns zero rows, so we gate the
      // createMany on the exact claimed set and bail instead of duplicating the
      // new roster. updateManyAndReturn is essential: a status='completed'
      // re-read cannot distinguish our claim from another workflow's completion.
      const claimed = await tx.student_enrollments.updateManyAndReturn({
        where: {
          id: { in: oldIds },
          tenant_id: tenantId,
          deleted_at: null,
          status: { in: ENROLLED_STATUSES },
        },
        data: { status: 'completed', completion_date: enrollmentDate },
        select: { id: true, student_id: true, tenant_id: true },
      });
      if (claimed.length === 0)
        return { promoted: 0, failed: enrollments.length };
      // Only the rows we actually claimed may be written — a concurrent
      // promotion can have taken part of the roster (claimed.length < oldIds
      // length). Hand the returned claimed subset to the SAME writer
      // batchPromote uses, so the partial-overlap dedupe (students already
      // holding an active target enrollment) applies to both paths. Without it
      // createMany inserts a duplicate active row and the partial unique index
      // student_enrollments_active_unique aborts the whole transaction.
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
    await assertPromotionTargetInTenant(
      this.prisma,
      tenantId,
      toClassSectionId,
      toGradeLevelId,
      academicYearId,
    );
    // Tenant-local @db.Date, resolved once before the tx (see promote()).
    const enrollmentDate = new Date(
      await resolveTenantLocalDate(this.prisma, tenantId),
    );
    return runEnrollmentSerializableTransaction(this.prisma, async (tx) => {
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
      const { eligible, results } = partitionPromotable(
        enrollmentIds,
        existingEnrollments,
      );
      const validEnrollments = excludeTargetSectionEnrollments(
        eligible,
        toClassSectionId,
        results,
      );
      if (validEnrollments.length === 0) return results;
      // INV-CONC-017: refuse already-active students BEFORE the claim, so their
      // source row is never completed without a promoted_to link.
      const { free, blocked } = await partitionAlreadyActiveInYear(
        tx,
        tenantId,
        { academicYearId, toClassSectionId },
        validEnrollments,
      );
      results.push(...alreadyActiveResults(blocked));
      if (free.length === 0) return results;
      const validIds = free.map((e) => e.id);
      // TOCTOU: claim the source rows atomically FIRST (enrolled→completed only
      // while still 'enrolled'). A concurrent / replayed batchPromote that
      // already completed them returns zero rows, so we bail before createMany
      // instead of inserting duplicate target enrollments. Mirrors promote().
      // Returning exact rows also prevents a partial claim from promoting an id
      // that a concurrent complete/transfer workflow transitioned first.
      const claimed = await tx.student_enrollments.updateManyAndReturn({
        where: {
          id: { in: validIds },
          tenant_id: tenantId,
          deleted_at: null,
          status: { in: ENROLLED_STATUSES },
        },
        data: { status: 'completed', completion_date: enrollmentDate },
        select: { id: true, student_id: true, tenant_id: true },
      });
      if (claimed.length === 0) {
        results.push(...markAllAlreadyPromoted(free));
        return results;
      }
      // Claim won (>=1 row): create the target rows for the claimed subset,
      // dedupe partial-overlap students, wire back-links, emit per-item results.
      const claimedIds = new Set(claimed.map((e) => e.id));
      results.push(...markUnclaimed(free, claimedIds));
      results.push(
        ...(await writePromotedEnrollments(
          tx,
          tenantId,
          claimed,
          { toClassSectionId, toGradeLevelId, academicYearId },
          enrollmentDate,
        )),
      );
      return results;
    });
  }
}
