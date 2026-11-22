import { ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { GuardianOtpDeliveryOutcome } from './misc-guardian-otp-effect.helper';

/**
 * Settle one delivery attempt against the persisted credential.
 *
 * 'delivered' returns; an INDETERMINATE attempt may have reached the guardian,
 * so its credential is kept as-is; only a definitively failed attempt clears
 * the still-current code (a newer resend survives a stale late failure).
 */
export async function settleGuardianOtpDelivery(
  prisma: PrismaService,
  tenantId: string,
  parentProfileId: string,
  studentId: string,
  code: string,
  outcome: GuardianOtpDeliveryOutcome,
): Promise<void> {
  if (outcome === 'delivered') return;
  if (outcome === 'not-delivered') {
    await prisma.parent_verifications.updateMany({
      where: {
        tenant_id: tenantId,
        parent_id: parentProfileId,
        student_id: studentId,
        status: 'pending',
        verification_code: code,
      },
      data: {
        verification_code: null,
        expires_at: null,
        updated_at: new Date(),
      },
    });
  }
  throw new ServiceUnavailableException({
    code: 'GUARDIAN_OTP_DELIVERY_FAILED',
    message: 'The verification code could not be delivered. Please retry.',
  });
}
