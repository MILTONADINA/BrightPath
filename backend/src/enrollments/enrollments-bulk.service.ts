import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// Bulk enrollment + bulk withdraw operations extracted from
// EnrollmentsMutationsService for Q-10. bulkEnroll and bulkEnrollStudents
// hit the DB directly via createMany; batchWithdraw verifies ownership with a
// single tenant-scoped findMany then updateMany's the matched rows inside one
// transaction (bounded fan-out — the DTO caps enrollmentIds at 100).

@Injectable()
export class EnrollmentsBulkService {
  constructor(private prisma: PrismaService) {}

  /**
   * R7-25: the class_section_id / grade_level_id the caller supplies must belong
   * to the caller's tenant before we stamp the tenant's own tenant_id onto the
   * new enrollment rows — otherwise an admin can create in-tenant enrollments
   * that point at ANOTHER tenant's section/grade (orphan/desync). Mirrors
   * EnrollmentsPromotionsService.assertTargetInTenant. Each id set is validated
   * in one bounded findMany; a miss 404s the whole batch.
   */
  private async assertTargetsInTenant(
    tenantId: string,
    classSectionIds: string[],
    gradeLevelIds: string[],
  ) {
    const sectionIds = [...new Set(classSectionIds.filter(Boolean))];
    const gradeIds = [...new Set(gradeLevelIds.filter(Boolean))];
    if (sectionIds.length > 0) {
      const found = await this.prisma.class_sections.findMany({
        where: { id: { in: sectionIds }, tenant_id: tenantId },
        select: { id: true },
        take: sectionIds.length,
      });
      if (found.length !== sectionIds.length) {
        throw new NotFoundException('Target class section not found');
      }
    }
    if (gradeIds.length > 0) {
      const found = await this.prisma.grade_levels.findMany({
        where: { id: { in: gradeIds }, tenant_id: tenantId },
        select: { id: true },
        take: gradeIds.length,
      });
      if (found.length !== gradeIds.length) {
        throw new NotFoundException('Target grade level not found');
      }
    }
  }

  async bulkEnroll(
    enrollments: {
      student_id: string;
      class_section_id: string;
      grade_level_id: string;
      academic_year_id: string;
      tenant_id: string;
    }[],
  ) {
    if (enrollments.length === 0) return { count: 0 };
    // All rows carry the caller's tenant_id (stamped by the controller); verify
    // every referenced section/grade actually belongs to that tenant first.
    const tenantId = enrollments[0].tenant_id;
    await this.assertTargetsInTenant(
      tenantId,
      enrollments.map((e) => e.class_section_id),
      enrollments.map((e) => e.grade_level_id),
    );
    // R17-03: idempotent re-run. The unique key is
    // (student_id, academic_year_id, term_id), but this path never sets
    // term_id (BulkEnrollmentItemDto omits it), so term_id is NULL and Postgres
    // treats NULLs as distinct in the unique index — a naive createMany would
    // therefore INSERT a duplicate active enrollment on every re-submit (admin
    // retry / roster re-import) instead of colliding. skipDuplicates matches the
    // hardened sibling bulkEnrollStudents below and prevents duplicate rows for
    // any rows that DO collide on the unique key.
    return this.prisma.student_enrollments.createMany({
      data: enrollments.map((e) => ({
        ...e,
        status: 'enrolled',
        enrollment_date: new Date(),
      })),
      skipDuplicates: true,
    });
  }

  async bulkEnrollStudents(
    studentIds: string[],
    classSectionId: string,
    gradeLevelId: string,
    academicYearId: string,
    tenantId: string,
  ) {
    // R7-25: the destination section/grade must belong to the caller's tenant.
    await this.assertTargetsInTenant(
      tenantId,
      [classSectionId],
      [gradeLevelId],
    );
    return this.prisma.$transaction(async (tx) => {
      const enrollmentData = studentIds.map((studentId) => ({
        student_id: studentId,
        class_section_id: classSectionId,
        grade_level_id: gradeLevelId,
        academic_year_id: academicYearId,
        tenant_id: tenantId,
        enrollment_date: new Date(),
        status: 'enrolled',
      }));
      await tx.student_enrollments.createMany({
        data: enrollmentData,
        skipDuplicates: true,
      });
      const created = await tx.student_enrollments.findMany({
        where: {
          deleted_at: null,
          student_id: { in: studentIds },
          class_section_id: classSectionId,
          academic_year_id: academicYearId,
          tenant_id: tenantId,
          status: 'enrolled',
        },
        select: { id: true, student_id: true },
        take: studentIds.length,
      });
      const createdStudentIds = new Set(created.map((e) => e.student_id));
      return {
        enrolled: created.map((e) => ({ id: e.id })),
        failed: studentIds.filter((id) => !createdStudentIds.has(id)),
      };
    });
  }

  async batchWithdraw(
    tenantId: string,
    enrollmentIds: string[],
    reason: string,
  ) {
    // Bounded fan-out (DTO caps at 100): one tenant-scoped findMany verifies
    // ownership, then a single updateMany inside one transaction withdraws the
    // matched rows. Unmatched ids (wrong tenant / soft-deleted / missing) are
    // reported as failed — envelope stays a 200; partial failure is data.
    return this.prisma.$transaction(async (tx) => {
      const owned = await tx.student_enrollments.findMany({
        where: {
          deleted_at: null,
          id: { in: enrollmentIds },
          tenant_id: tenantId,
        },
        select: { id: true },
        // Bounded by the id `in` set (DTO caps at @ArrayMaxSize 100); explicit
        // take satisfies the unbounded-query gate.
        take: enrollmentIds.length,
      });
      const matchedIds = owned.map((e) => e.id);
      if (matchedIds.length > 0) {
        await tx.student_enrollments.updateMany({
          where: {
            id: { in: matchedIds },
            tenant_id: tenantId,
            deleted_at: null,
          },
          data: {
            status: 'withdrawn',
            transfer_details: {
              withdrawal_reason: reason,
              withdrawn_at: new Date().toISOString(),
            },
          },
        });
      }
      const matched = new Set(matchedIds);
      return enrollmentIds.map((id) =>
        matched.has(id)
          ? { enrollmentId: id, success: true }
          : { enrollmentId: id, success: false, error: 'Enrollment not found' },
      );
    });
  }
}
