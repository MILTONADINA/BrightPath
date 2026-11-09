import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DELETABLE_ENROLLMENT_STATUSES } from './enrollment-status-guard';

/**
 * BDB-4 soft delete of an enrolment, limited to live or pending rows. Completed,
 * withdrawn and transferred rows are retained academic history (backend/AGENTS.md),
 * so the status predicate refuses them (INV-VERIFY-068). The DELETE audit is
 * awaited with failure surfaced, so an unaudited delete is never acknowledged.
 * Returns the same { count } shape callers rely on.
 */
export async function softDeleteEnrollment(
  prisma: PrismaService,
  audit: AuditService,
  tenantId: string,
  id: string,
  actorId: string | null,
) {
  const result = await prisma.student_enrollments.updateMany({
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
  await audit.logAwait(
    {
      tenantId,
      userId: actorId,
      action: 'DELETE',
      resourceType: 'Enrollment',
      resourceId: id,
    },
    { failClosed: true },
  );
  return result;
}
