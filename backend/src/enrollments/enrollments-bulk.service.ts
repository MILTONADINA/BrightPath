import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertBulkEnrollmentTargetsInTenant } from './enrollment-bulk-fk-guard';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

// Bulk enrollment + bulk withdraw operations extracted from
// EnrollmentsMutationsService for Q-10. bulkEnroll and bulkEnrollStudents
// hit the DB directly via createMany; batchWithdraw verifies ownership with a
// single tenant-scoped findMany then updateMany's the matched rows inside one
// transaction (bounded fan-out — the DTO caps enrollmentIds at 100).

@Injectable()
export class EnrollmentsBulkService {
  constructor(private prisma: PrismaService) {}

  // enrollment_date is @db.Date: the tenant-local calendar date, NOT the UTC
  // instant (new Date() truncates to the UTC day = off-by-one east of UTC near
  // local midnight). Resolve once before each createMany.
  private async enrollDate(tenantId: string): Promise<Date> {
    return new Date(await resolveTenantLocalDate(this.prisma, tenantId));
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
    // every referenced student/section/grade/year belongs to that tenant first
    // (R18-04 student PII leak, R18-05 year desync).
    const tenantId = enrollments[0].tenant_id;
    await assertBulkEnrollmentTargetsInTenant(this.prisma, tenantId, {
      studentIds: enrollments.map((e) => e.student_id),
      classSectionIds: enrollments.map((e) => e.class_section_id),
      gradeLevelIds: enrollments.map((e) => e.grade_level_id),
      academicYearIds: enrollments.map((e) => e.academic_year_id),
    });
    // R17-03 (idempotency): term_id is NULL on this path (BulkEnrollmentItemDto
    // omits it) so the unique index never collides and skipDuplicates can't
    // dedupe a re-submit. Verify-then-write inside one $transaction: read the
    // already-enrolled (student_id, academic_year_id) pairs and skip them.
    const enrollmentDate = await this.enrollDate(tenantId);
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.student_enrollments.findMany({
        where: {
          deleted_at: null,
          tenant_id: tenantId,
          status: { in: ENROLLED_STATUSES },
          student_id: { in: enrollments.map((e) => e.student_id) },
          academic_year_id: { in: enrollments.map((e) => e.academic_year_id) },
        },
        select: { student_id: true, academic_year_id: true },
        distinct: ['student_id', 'academic_year_id'],
        take: enrollments.length,
      });
      const enrolledKeys = new Set(
        existing.map((e) => `${e.student_id}:${e.academic_year_id}`),
      );
      const toInsert = enrollments.filter(
        (e) => !enrolledKeys.has(`${e.student_id}:${e.academic_year_id}`),
      );
      const skipped = enrollments.length - toInsert.length;
      if (toInsert.length === 0) return { count: 0, skipped };
      const result = await tx.student_enrollments.createMany({
        data: toInsert.map((e) => ({
          ...e,
          status: 'enrolled',
          enrollment_date: enrollmentDate,
        })),
        skipDuplicates: true,
      });
      return { count: result.count, skipped };
    });
  }

  async bulkEnrollStudents(
    studentIds: string[],
    classSectionId: string,
    gradeLevelId: string,
    academicYearId: string,
    tenantId: string,
  ) {
    // R7-25 / R18-04 / R18-05: students + destination section/grade/year must all
    // belong to the caller's tenant before the rows are stamped tenant_id.
    await assertBulkEnrollmentTargetsInTenant(this.prisma, tenantId, {
      studentIds,
      classSectionIds: [classSectionId],
      gradeLevelIds: [gradeLevelId],
      academicYearIds: [academicYearId],
    });
    const enrollmentDate = await this.enrollDate(tenantId);
    return this.prisma.$transaction(async (tx) => {
      // R17-03 (idempotency): term_id is NULL here too, so read the students
      // already enrolled this academic year (tenant-scoped, not soft-deleted)
      // and only insert the rest, closing the check-then-insert race.
      const alreadyEnrolled = new Set(
        (
          await tx.student_enrollments.findMany({
            where: {
              deleted_at: null,
              tenant_id: tenantId,
              academic_year_id: academicYearId,
              status: { in: ENROLLED_STATUSES },
              student_id: { in: studentIds },
            },
            select: { student_id: true },
            distinct: ['student_id'],
            take: studentIds.length,
          })
        ).map((e) => e.student_id),
      );
      const toEnroll = studentIds.filter((id) => !alreadyEnrolled.has(id));
      const enrollmentData = toEnroll.map((studentId) => ({
        student_id: studentId,
        class_section_id: classSectionId,
        grade_level_id: gradeLevelId,
        academic_year_id: academicYearId,
        tenant_id: tenantId,
        enrollment_date: enrollmentDate,
        status: 'enrolled',
      }));
      if (enrollmentData.length > 0) {
        await tx.student_enrollments.createMany({
          data: enrollmentData,
          skipDuplicates: true,
        });
      }
      const created = await tx.student_enrollments.findMany({
        where: {
          deleted_at: null,
          student_id: { in: studentIds },
          class_section_id: classSectionId,
          academic_year_id: academicYearId,
          tenant_id: tenantId,
          status: { in: ENROLLED_STATUSES },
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
