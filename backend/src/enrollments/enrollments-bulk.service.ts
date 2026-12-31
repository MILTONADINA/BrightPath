import { Inject, Injectable, forwardRef } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  assertBulkEnrollmentTargetsInTenant,
  lockAndAssertBulkEnrollmentTargetsInTenant,
} from './enrollment-bulk-fk-guard';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  createEnrollmentsWithCapacity,
  resolveBulkEnrollDate,
} from './enrollment-bulk-capacity-guard';
import { bulkEnrollRows } from './enrollment-bulk-enroll.helper';
import { batchWithdrawActiveEnrollments } from './enrollment-batch-withdraw.helper';
import { runEnrollmentSerializableTransaction } from './enrollment-serializable-transaction';
import { lockLearnerYears } from '../enrolment-read/learner-year-lock.helper';
import { learnersHeldByMembership } from '../enrolment-read/current-enrolments.helper';

// Bulk enrollment + withdraw ops extracted from EnrollmentsMutationsService
// for Q-10 (bounded fan-out — DTOs cap at 100).
// Capacity is recount-then-insert: Serializable stops two concurrent batches
// from both reading under-capacity (same TOCTOU contract as the single-create
// path's insertEnrollmentWithCapacity).
@Injectable()
export class EnrollmentsBulkService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
  ) {}

  async bulkEnroll(
    enrollments: {
      student_id: string;
      class_section_id: string;
      grade_level_id: string;
      academic_year_id: string;
      tenant_id: string;
    }[],
  ) {
    return bulkEnrollRows(this.prisma, enrollments);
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
      await lockLearnerYears(
        tx,
        tenantId,
        uniqueStudentIds.map((learnerId) => ({ learnerId, academicYearId })),
      );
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
      // FR-020: held learner-years are skipped like already-enrolled ones.
      const held = await learnersHeldByMembership(
        tx,
        tenantId,
        academicYearId,
        uniqueStudentIds,
      );
      const toEnroll = uniqueStudentIds.filter(
        (id) => !alreadyEnrolled.has(id) && !held.has(id),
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
    actorId?: string | null,
  ) {
    return this.prisma.$transaction((tx) =>
      batchWithdrawActiveEnrollments(
        tx,
        tenantId,
        enrollmentIds,
        reason,
        this.auditService,
        actorId ?? null,
      ),
    );
  }
}
