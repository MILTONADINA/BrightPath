import { Prisma } from '@prisma/client';
import { CreateStudentDto } from './dto/create-student.dto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

type Tx = Prisma.TransactionClient;

/**
 * INV-TENANCY-025: decides which existing guardian a new child links to.
 *
 * - An explicit `guardian_id` is reused only when that guardian belongs to the
 *   tenant AND is already linked to a student of the caller's school. Anything
 *   else answers like a missing guardian (404).
 * - Without an explicit id, a phone or email match against an existing guardian
 *   is refused with 409 and a hint. A match is never linked silently, because a
 *   guardian bound to a parent login (`guardians.user_id`) is one family's identity.
 *
 * Returns the guardian id to link, or null when a new guardian must be created.
 */
export async function resolveChildGuardian(
  tx: Tx,
  tenantId: string,
  organizationId: string,
  data: CreateStudentDto,
): Promise<string | null> {
  if (data.guardian_id) {
    const guardian = await tx.guardians.findFirst({
      where: {
        id: data.guardian_id,
        tenant_id: tenantId,
        student_guardians: {
          some: {
            tenant_id: tenantId,
            students: { organization_id: organizationId },
          },
        },
      },
      select: { id: true },
    });
    if (!guardian) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Guardian not found',
      );
    }
    return guardian.id;
  }

  const contacts: Prisma.guardiansWhereInput[] = [
    ...(data.guardian_phone ? [{ phone_primary: data.guardian_phone }] : []),
    ...(data.guardian_email ? [{ email: data.guardian_email }] : []),
  ];
  if (contacts.length > 0) {
    const collision = await tx.guardians.findFirst({
      where: { tenant_id: tenantId, OR: contacts },
      select: { id: true },
    });
    if (collision) {
      throw new DomainException(
        ErrorCode.RESOURCE_ALREADY_EXISTS,
        'A guardian with this phone or email already exists. Select that guardian by guardian_id to link this child, or use different contact details.',
      );
    }
  }
  return null;
}
