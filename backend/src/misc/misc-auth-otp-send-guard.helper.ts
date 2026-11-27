import { PrismaService } from '../prisma/prisma.service';
import { RateLimitService } from '../cache/rate-limit.service';

/**
 * Send-side abuse guard for the self-service phone OTP challenge
 * (MiscAuthOtpChallengeService.send).
 *
 * SECURITY (audit HIGH admin-misc): the cooldown used to be keyed on the FULL
 * challenge identifier — which embeds the destination phone — so an
 * authenticated caller only had to increment `dto.phone` to mint a brand-new
 * identifier, miss the cooldown entirely and have a real SMS delivered to an
 * arbitrary third-party number at the tenant's expense. Both limits below are
 * therefore keyed on the ACTOR (userId+tenantId), never on the destination:
 *
 *  - 60s cooldown: read off the caller's latest unexpired, unverified challenge
 *    for ANY phone (prefix match), so switching numbers does not reset it.
 *  - hourly cap: an atomic Postgres counter, which also closes the race two
 *    concurrent sends can drive through the read-then-mint cooldown check.
 */
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60s between sends
export const OTP_SENDS_PER_HOUR = 5; // per caller, across ALL destinations
const OTP_SEND_WINDOW_SEC = 60 * 60; // 1 hour

/** Identifier prefix that scopes every challenge to one caller+tenant. */
export function otpIdentifierPrefix(userId: string, tenantId: string): string {
  return `phone-otp:${userId}:${tenantId}:`;
}

/**
 * True when this caller must wait before another code is minted/delivered.
 * Checked BEFORE any code is minted or SMS dispatched (429 at the controller).
 */
export async function isOtpSendTooSoon(
  prisma: Pick<PrismaService, 'verification_codes'>,
  rateLimit: RateLimitService,
  userId: string,
  tenantId: string,
): Promise<boolean> {
  // Atomic first so every attempt is counted even when the cooldown read races.
  const quota = await rateLimit.check(
    `phone-otp-send:${userId}:${tenantId}`,
    OTP_SENDS_PER_HOUR,
    OTP_SEND_WINDOW_SEC,
  );
  if (!quota.allowed) return true;

  const recent = await prisma.verification_codes.findFirst({
    where: {
      identifier: { startsWith: otpIdentifierPrefix(userId, tenantId) },
      verified: false,
      expires_at: { gt: new Date() },
    },
    orderBy: { created_at: 'desc' },
    select: { created_at: true },
  });
  return (
    !!recent?.created_at &&
    Date.now() - recent.created_at.getTime() < OTP_RESEND_COOLDOWN_MS
  );
}
