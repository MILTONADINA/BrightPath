import { lockLearnerYears } from '../enrolment-read/learner-year-lock.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertBulkEnrollmentTargetsInTenant,
  lockAndAssertBulkEnrollmentTargetsInTenant,
} from './enrollment-bulk-fk-guard';
import { learnersHeldByMembership } from '../enrolment-read/current-enrolments.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  createEnrollmentsWithCapacity,
  resolveBulkEnrollDate,
} from './enrollment-bulk-capacity-guard';
import { dedupeBulkEnrollmentRows } from './enrollment-bulk-dedupe';
import { runEnrollmentSerializableTransaction } from './enrollment-serializable-transaction';

// Bulk enrol of explicit rows, extracted from EnrollmentsBulkService to keep it
// under the 200-line service cap. Behaviour is unchanged.
export async function bulkEnrollRows(
  prisma: PrismaService,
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
  await assertBulkEnrollmentTargetsInTenant(prisma, tenantId, {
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
  const enrollmentDate = await resolveBulkEnrollDate(prisma, tenantId);
  return runEnrollmentSerializableTransaction(prisma, async (tx) => {
    await lockLearnerYears(
      tx,
      tenantId,
      uniqueEnrollments.map((e) => ({
        learnerId: e.student_id,
        academicYearId: e.academic_year_id,
      })),
    );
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
    // FR-020: held learner-years are skipped like already-enrolled ones.
    for (const year of new Set(
      uniqueEnrollments.map((e) => e.academic_year_id),
    )) {
      const held = await learnersHeldByMembership(
        tx,
        tenantId,
        year,
        uniqueEnrollments
          .filter((e) => e.academic_year_id === year)
          .map((e) => e.student_id),
      );
      for (const studentId of held) enrolledKeys.add(`${studentId}:${year}`);
    }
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
