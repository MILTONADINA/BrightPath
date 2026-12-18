import { PrismaService } from '../prisma/prisma.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { isOtpSendTooSoon } from './misc-auth-otp-send-guard.helper';
import { hashOnboardingOtpCode } from '../onboarding/onboarding-otp-code.helper';

export async function issuePhoneOtpChallenge(
  prisma: PrismaService,
  rateLimit: RateLimitService,
  userId: string,
  tenantId: string,
  identifier: string,
  code: string,
  expiresAt: Date,
) {
  return withNaturalKeyLock(
    prisma,
    'phone-otp-active-challenge',
    [tenantId, userId],
    async (tx) => {
      if (await isOtpSendTooSoon(tx, rateLimit, userId, tenantId)) return null;
      await tx.verification_codes.deleteMany({
        where: {
          identifier: { startsWith: `phone-otp:${userId}:${tenantId}:` },
          verified: false,
        },
      });
      return tx.verification_codes.create({
        data: {
          identifier,
          code: hashOnboardingOtpCode(code),
          expires_at: expiresAt,
        },
      });
    },
  );
}

interface OtpChallengeIdentity {
  id: string;
  identifier: string;
}

/** Consume once with a compare-and-set before either verification side effect. */
export function consumePhoneOtpChallenge(
  prisma: PrismaService,
  record: OtpChallengeIdentity,
  code: string,
  userId: string,
  tenantId: string,
  phone: string,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const consumed = await tx.verification_codes.updateMany({
      where: {
        id: record.id,
        identifier: record.identifier,
        code: hashOnboardingOtpCode(code),
        verified: false,
        expires_at: { gt: now },
      },
      data: { verified: true, updated_at: now },
    });
    if (consumed.count !== 1) return false;
    await tx.public_users.updateMany({
      where: { id: userId, tenant_id: tenantId },
      data: { phone_verified_at: now, phone, updated_at: now },
    });
    await tx.user_phone_verifications.create({
      data: { tenant_id: tenantId, user_id: userId, phone, verified_at: now },
    });
    return true;
  });
}
