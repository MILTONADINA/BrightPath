import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Persist one guardian OTP generation, then return the durable row id that
 * anchors its email effect intent. The caller passes the exact `issuedAt`
 * stamp written here, so a later read cannot substitute a different
 * generation for the one the code was persisted under.
 */
export async function persistGuardianOtpIssuance(
  prisma: PrismaService,
  tenantId: string,
  parentProfileId: string,
  studentId: string,
  code: string,
  issuedAt: Date,
  expiresAt: Date,
): Promise<string> {
  const updated = await prisma.parent_verifications.updateMany({
    where: {
      tenant_id: tenantId,
      parent_id: parentProfileId,
      student_id: studentId,
      status: 'pending',
    },
    data: {
      verification_code: code,
      expires_at: expiresAt,
      updated_at: issuedAt,
    },
  });
  if (updated.count === 0) {
    throw new NotFoundException('No pending verification for this parent');
  }
  // Re-read the exact generation that now holds this code; a concurrent reset
  // or consume leaves no row and must not authorise an effect.
  const issuance = await prisma.parent_verifications.findFirst({
    where: {
      tenant_id: tenantId,
      parent_id: parentProfileId,
      student_id: studentId,
      status: 'pending',
      verification_code: code,
    },
    select: { id: true },
  });
  if (!issuance) {
    throw new NotFoundException('No pending verification for this parent');
  }
  return issuance.id;
}
