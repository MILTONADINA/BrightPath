import type { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';

/** One membership row to insert: the verdict was `permitted` in this transaction. */
export interface MembershipRowInput {
  tenantId: string;
  studentId: string;
  classSectionId: string;
  gradeLevelId: string;
  academicYearId: string;
  enrollmentDate: Date;
}

/**
 * The single insert behind every membership write (single create and batch).
 * The CREATE audit row commits with the membership (INV-VERIFY-068); `source`
 * is set only by the batch path so both paths keep the same audit shape.
 */
export async function createMembershipRow(
  tx: Prisma.TransactionClient,
  audit: AuditService,
  input: MembershipRowInput,
  actorId: string | null,
  source?: string,
): Promise<{ id: string }> {
  const created = await tx.student_enrollments.create({
    data: {
      student_id: input.studentId,
      class_section_id: input.classSectionId,
      grade_level_id: input.gradeLevelId,
      academic_year_id: input.academicYearId,
      tenant_id: input.tenantId,
      enrollment_date: input.enrollmentDate,
      status: 'enrolled',
    },
  });
  await audit.logAwait(
    {
      tenantId: input.tenantId,
      userId: actorId,
      action: 'CREATE',
      resourceType: 'Enrollment',
      resourceId: created.id,
      changes: {
        studentId: input.studentId,
        classSectionId: input.classSectionId,
        ...(source ? { source } : {}),
      },
    },
    { tx },
  );
  return created;
}
