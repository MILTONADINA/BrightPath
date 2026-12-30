import { ForbiddenException } from '@nestjs/common';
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
    // public_users.tenant_id is nullable: the caller's own mirror row is
    // stamped when it is bound to this tenant or (legacy) to none. A row bound
    // to another tenant is never written, and the miss fails closed so the
    // whole transaction (the consumed code included) rolls back instead of
    // reporting a verification that left phone_verified_at unset.
    const stamped = await tx.public_users.updateMany({
      where: {
        id: userId,
        OR: [{ tenant_id: tenantId }, { tenant_id: null }],
      },
      data: { phone_verified_at: now, phone, updated_at: now },
    });
    if (stamped.count !== 1) {
      throw new ForbiddenException(
        'Phone verification is not available for this account',
      );
    }
    await tx.user_phone_verifications.create({
      data: { tenant_id: tenantId, user_id: userId, phone, verified_at: now },
    });
    return true;
  });
}
