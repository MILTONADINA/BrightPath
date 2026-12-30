import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** audit_logs.school_id / audit search use schools.id, not organizations.id.
 * Resolve the server-authorized leaf inside the business transaction; absence
 * refuses the mutation rather than producing an unsearchable or widened fact.
 * Persistence remains owned by the canonical persistAuditWrite writer.
 */
export async function attendanceAuditSchoolId(
  tx: Pick<Prisma.TransactionClient, 'schools'>,
  tenantId: string,
  organizationId: string,
): Promise<string> {
  const school = await tx.schools.findFirst({
    where: { tenant_id: tenantId, organization_id: organizationId },
    select: { id: true },
  });
  if (!school) {
    throw new DomainException(
      ErrorCode.AUDIT_FACT_UNAVAILABLE,
      'The attendance audit school could not be resolved',
    );
  }
  return school.id;
}
