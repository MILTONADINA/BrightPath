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
 * What the CREATE audit fact binds besides the row: the policy version the
 * decision was made under, the reason, and (batch only) the item intent id.
 */
export interface MembershipAuditContext {
  policyVersion: string;
  reason: string;
  /** Batch path: the item's intent id. The single path has none. */
  intentId?: string;
  /** Batch path only, so both paths keep the same audit shape. */
  source?: string;
}

/**
 * The single insert behind every membership write (single create and batch).
 * The CREATE audit row commits with the membership (INV-VERIFY-068).
 */
export async function createMembershipRow(
  tx: Prisma.TransactionClient,
  audit: AuditService,
  input: MembershipRowInput,
  actorId: string | null,
  context: MembershipAuditContext,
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
        policy_version: context.policyVersion,
        reason: context.reason,
        ...(context.intentId ? { intent_id: context.intentId } : {}),
        ...(context.source ? { source: context.source } : {}),
      },
    },
    { tx },
  );
  return created;
}
