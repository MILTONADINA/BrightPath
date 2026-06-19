import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertBulkEnrollmentTargetsInTenant } from './enrollment-bulk-fk-guard';
import { partitionPromotable } from './enrollment-promotion-partition';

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
        status: 'enrolled',
        tenant_id: tenantId,
        deleted_at: null,
      },
    });
    if (enrollments.length === 0) return { promoted: 0, failed: 0 };
    return this.prisma.$transaction(async (tx) => {
      const oldIds = enrollments.map((e) => e.id);
      // TOCTOU: re-claim the source roster atomically inside the tx — flip
      // enrolled→completed ONLY for rows still 'enrolled'. A concurrent
      // promotion that already completed them makes count===0, so we gate the
      // createMany on the claim and bail instead of duplicating the new roster.
      const claim = await tx.student_enrollments.updateMany({
        where: { id: { in: oldIds }, tenant_id: tenantId, status: 'enrolled' },
        data: { status: 'completed' },
      });
      if (claim.count === 0) return { promoted: 0, failed: enrollments.length };
      await tx.student_enrollments.createMany({
        data: enrollments.map((e) => ({
          student_id: e.student_id,
          class_section_id: toClassSectionId,
          grade_level_id: toGradeLevelId,
          academic_year_id: academicYearId,
          tenant_id: e.tenant_id,
          enrollment_date: new Date(),
          status: 'enrolled',
        })),
      });
      const newEnrollments = await tx.student_enrollments.findMany({
        where: {
          deleted_at: null,
          class_section_id: toClassSectionId,
          academic_year_id: academicYearId,
          tenant_id: tenantId,
          status: 'enrolled',
          student_id: { in: enrollments.map((e) => e.student_id) },
        },
        // prisma-scan-allow-unbounded: one row per just-promoted student in this
        // section/year; matches the (uncapped) source query above.
        select: { id: true, student_id: true },
      });
      const newEnrollmentMap = new Map(
        newEnrollments.map((ne) => [ne.student_id, ne.id]),
      );
      await Promise.all(
        enrollments.map((e) => {
          const newId = newEnrollmentMap.get(e.student_id);
          if (!newId) return Promise.resolve();
          return tx.student_enrollments.update({
            where: { id: e.id },
            data: { promoted_to: newId },
          });
        }),
      );
      return {
        promoted: newEnrollments.length,
        failed: enrollments.length - newEnrollments.length,
      };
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
      // Partition into eligible (status==='enrolled') vs ineligible; not-found
      // + not-enrolled rows are seeded into the per-item result envelope and
      // only the eligible subset is written. See partitionPromotable.
      const { eligible: validEnrollments, results } = partitionPromotable(
        enrollmentIds,
        existingEnrollments,
      );
      if (validEnrollments.length === 0) return results;
      const validIds = validEnrollments.map((e) => e.id);
      await tx.student_enrollments.createMany({
        data: validEnrollments.map((e) => ({
          student_id: e.student_id,
          class_section_id: toClassSectionId,
          grade_level_id: toGradeLevelId,
          academic_year_id: academicYearId,
          tenant_id: e.tenant_id,
          enrollment_date: new Date(),
          status: 'enrolled',
        })),
      });
      const newEnrollments = await tx.student_enrollments.findMany({
        where: {
          deleted_at: null,
          class_section_id: toClassSectionId,
          academic_year_id: academicYearId,
          tenant_id: tenantId,
          status: 'enrolled',
          student_id: { in: validEnrollments.map((e) => e.student_id) },
        },
        // prisma-scan-allow-unbounded: one row per just-promoted student;
        // matches the (uncapped) batch source query above.
        select: { id: true, student_id: true },
      });
      const newEnrollmentByStudent = new Map(
        newEnrollments.map((ne) => [ne.student_id, ne.id]),
      );
      await tx.student_enrollments.updateMany({
        where: { id: { in: validIds } },
        data: { status: 'completed' },
      });
      await Promise.all(
        validEnrollments.map((e) => {
          const newId = newEnrollmentByStudent.get(e.student_id);
          if (!newId) return Promise.resolve();
          return tx.student_enrollments.update({
            where: { id: e.id },
            data: { promoted_to: newId },
          });
        }),
      );
      for (const e of validEnrollments) {
        const newId = newEnrollmentByStudent.get(e.student_id);
        results.push({
          enrollmentId: e.id,
          success: !!newId,
          newEnrollmentId: newId,
          error: newId ? undefined : 'Failed to create new enrollment',
        });
      }
      return results;
    });
  }
}
