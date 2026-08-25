import { HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Resend cooldown for guardian verification OTPs — mirrors the sibling send
 * paths (OnboardingOtpService RESEND window, MiscAuthOtpChallengeService
 * RESEND_COOLDOWN_MS). Each guardian OTP send delivers a REAL SMS/email
 * out-of-band, so without a floor between sends one authenticated staff caller
 * could SMS/email-bomb a guardian (~120 messages/min at the global tier) and
 * rack up delivery cost. The last-sent time is read off the row's `updated_at`,
 * which sendOtp stamps whenever it mints + delivers a code; a pending row that
 * still carries a `verification_code` is one that was actually sent (a fresh
 * createVerification reset clears the code, so it does not gate the first send).
 */
export const GUARDIAN_OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60s between sends

/**
 * Reject (429 TOO_MANY_REQUESTS) when this parent/guardian was sent a code less
 * than the cooldown ago. Throws BEFORE any new code is minted or delivered.
 */
export async function enforceGuardianOtpCooldown(
  prisma: PrismaService,
  tenantId: string,
  parentId: string,
  studentId: string,
): Promise<void> {
  const lastSent = await prisma.parent_verifications.findFirst({
    where: {
      tenant_id: tenantId,
      parent_id: parentId,
      student_id: studentId,
      status: 'pending',
      verification_code: { not: null },
    },
    orderBy: { updated_at: 'desc' },
    select: { updated_at: true },
  });
  if (
    lastSent?.updated_at &&
    Date.now() - lastSent.updated_at.getTime() < GUARDIAN_OTP_RESEND_COOLDOWN_MS
  ) {
    throw new HttpException(
      'Please wait before requesting another verification code.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
