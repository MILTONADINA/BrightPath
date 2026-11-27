import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DELETABLE_ENROLLMENT_STATUSES } from './enrollment-status-guard';

/**
 * BDB-4 soft delete of an enrolment, limited to live or pending rows. Completed,
 * withdrawn and transferred rows are retained academic history (backend/AGENTS.md),
 * so the status predicate refuses them (INV-VERIFY-068). The DELETE audit is
 * written in the same transaction, so an unaudited delete is never committed.
 * Returns the same { count } shape callers rely on.
 */
export async function softDeleteEnrollment(
  prisma: PrismaService,
  audit: AuditService,
  tenantId: string,
  id: string,
  actorId: string | null,
) {
  return prisma.$transaction(async (tx) => {
    const result = await tx.student_enrollments.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        status: { in: DELETABLE_ENROLLMENT_STATUSES },
      },
      data: { deleted_at: new Date() },
    });
    if (result.count === 0) {
      throw new ConflictException('enrollment is not in a deletable state');
    }
    // The DELETE audit commits with the soft delete; a failed insert rolls it back.
    await audit.logAwait(
      {
        tenantId,
        userId: actorId,
        action: 'DELETE',
        resourceType: 'Enrollment',
        resourceId: id,
      },
      { tx },
    );
    return result;
  });
}
