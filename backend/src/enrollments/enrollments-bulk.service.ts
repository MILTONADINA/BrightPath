import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertBulkEnrollmentTargetsInTenant,
  lockAndAssertBulkEnrollmentTargetsInTenant,
} from './enrollment-bulk-fk-guard';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  createEnrollmentsWithCapacity,
  resolveBulkEnrollDate,
} from './enrollment-bulk-capacity-guard';
import { dedupeBulkEnrollmentRows } from './enrollment-bulk-dedupe';
import { batchWithdrawActiveEnrollments } from './enrollment-batch-withdraw.helper';
import { runEnrollmentSerializableTransaction } from './enrollment-serializable-transaction';

// Bulk enrollment + withdraw ops extracted from EnrollmentsMutationsService
// for Q-10 (bounded fan-out — DTOs cap at 100).
// Capacity is recount-then-insert: Serializable stops two concurrent batches
// from both reading under-capacity (same TOCTOU contract as the single-create
// path's insertEnrollmentWithCapacity).

@Injectable()
export class EnrollmentsBulkService {
  constructor(private prisma: PrismaService) {}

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
      placements: enrollments.map((e) => ({
        classSectionId: e.class_section_id,
        gradeLevelId: e.grade_level_id,
        academicYearId: e.academic_year_id,
      })),
    });
    const uniqueEnrollments = dedupeBulkEnrollmentRows(enrollments);
    // R17-03 (idempotency): term_id is NULL on this path (BulkEnrollmentItemDto
    // omits it) so the unique index never collides and skipDuplicates can't
    // dedupe a re-submit. Verify-then-write inside one $transaction: read the
    // already-enrolled (student_id, academic_year_id) pairs and skip them.
    const enrollmentDate = await resolveBulkEnrollDate(this.prisma, tenantId);
    return runEnrollmentSerializableTransaction(this.prisma, async (tx) => {
      await lockAndAssertBulkEnrollmentTargetsInTenant(tx, tenantId, {
        studentIds: uniqueEnrollments.map((e) => e.student_id),
        classSectionIds: uniqueEnrollments.map((e) => e.class_section_id),
        gradeLevelIds: uniqueEnrollments.map((e) => e.grade_level_id),
        academicYearIds: uniqueEnrollments.map((e) => e.academic_year_id),
        placements: uniqueEnrollments.map((e) => ({
          classSectionId: e.class_section_id,
          gradeLevelId: e.grade_level_id,
          academicYearId: e.academic_year_id,
        })),
      });
      const existing = await tx.student_enrollments.findMany({
        where: {
          deleted_at: null,
          tenant_id: tenantId,
          status: { in: ENROLLED_STATUSES },
          student_id: { in: uniqueEnrollments.map((e) => e.student_id) },
          academic_year_id: {
            in: uniqueEnrollments.map((e) => e.academic_year_id),
          },
        },
        select: { student_id: true, academic_year_id: true },
        // prisma-scan-allow-unbounded -- INV-TRUTH-004: Prisma `distinct` is
        // post-query; `take` let duplicate candidates consume the <=100 cap.
        distinct: ['student_id', 'academic_year_id'],
      });
      const enrolledKeys = new Set(
        existing.map((e) => `${e.student_id}:${e.academic_year_id}`),
      );
      const toInsert = uniqueEnrollments.filter(
        (e) => !enrolledKeys.has(`${e.student_id}:${e.academic_year_id}`),
      );
      const skipped = enrollments.length - toInsert.length;
      if (toInsert.length === 0) return { count: 0, skipped };
      // Capacity parity with the single-create path (class_sections.capacity).
      const result = await createEnrollmentsWithCapacity(
        tx,
        tenantId,
        toInsert.map((e) => ({
          ...e,
          status: 'enrolled',
          enrollment_date: enrollmentDate,
        })),
      );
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
      placements: [{ classSectionId, gradeLevelId, academicYearId }],
    });
    const uniqueStudentIds = [...new Set(studentIds)];
    const enrollmentDate = await resolveBulkEnrollDate(this.prisma, tenantId);
    return runEnrollmentSerializableTransaction(this.prisma, async (tx) => {
      await lockAndAssertBulkEnrollmentTargetsInTenant(tx, tenantId, {
        studentIds: uniqueStudentIds,
        classSectionIds: [classSectionId],
        gradeLevelIds: [gradeLevelId],
        academicYearIds: [academicYearId],
        placements: [{ classSectionId, gradeLevelId, academicYearId }],
      });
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
              student_id: { in: uniqueStudentIds },
            },
            select: { student_id: true },
            // prisma-scan-allow-unbounded -- INV-TRUTH-004: Prisma `distinct`
            // follows limiting; `take` hid IDs behind duplicate candidates.
            distinct: ['student_id'],
          })
        ).map((e) => e.student_id),
      );
      const toEnroll = uniqueStudentIds.filter(
        (id) => !alreadyEnrolled.has(id),
      );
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
        // Capacity parity with the single-create path (see bulkEnroll).
        await createEnrollmentsWithCapacity(tx, tenantId, enrollmentData);
      }
      const created = await tx.student_enrollments.findMany({
        // INV-TRUTH-004: the applied active unique index proves at most one row
        // per student for this exact tenant/section/year scope.
        where: {
          deleted_at: null,
          student_id: { in: uniqueStudentIds },
          class_section_id: classSectionId,
          academic_year_id: academicYearId,
          tenant_id: tenantId,
          status: { in: ENROLLED_STATUSES },
        },
        select: { id: true, student_id: true },
        take: uniqueStudentIds.length,
      });
      const createdStudentIds = new Set(created.map((e) => e.student_id));
      return {
        enrolled: created.map((e) => ({ id: e.id })),
        failed: uniqueStudentIds.filter((id) => !createdStudentIds.has(id)),
      };
    });
  }

  async batchWithdraw(
    tenantId: string,
    enrollmentIds: string[],
    reason: string,
  ) {
    return this.prisma.$transaction((tx) =>
      batchWithdrawActiveEnrollments(tx, tenantId, enrollmentIds, reason),
    );
  }
}
