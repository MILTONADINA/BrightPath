import { randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { hashOnboardingOtpCode } from '../onboarding/onboarding-otp-code.helper';

export interface MintedVerificationChallenge {
  challengeId: string;
  code: string;
}

export const VERIFY_MAX_ATTEMPTS = 5;
export const VERIFY_WINDOW_SEC = 10 * 60;

export function emailVerificationIdentifier(email: string): string {
  return `email-verify:${email.toLowerCase()}`;
}

/**
 * Spend one guess against the email's budget and the opaque challenge's own
 * budget. The identifier budget is the bound across challenges (INV-SEC-014):
 * minting a fresh challenge must not reopen guesses for the same address.
 */
export async function spendVerificationAttempt(
  rateLimit: RateLimitService,
  identifier: string,
  challengeId: string,
): Promise<{ allowed: boolean; remaining: number }> {
  const perIdentifier = await rateLimit.check(
    `email-verify-attempt-identifier:${identifier}`,
    VERIFY_MAX_ATTEMPTS,
    VERIFY_WINDOW_SEC,
  );
  const perChallenge = await rateLimit.check(
    `email-verify-attempt:${challengeId}`,
    VERIFY_MAX_ATTEMPTS,
    VERIFY_WINDOW_SEC,
  );
  return {
    allowed: perIdentifier.allowed && perChallenge.allowed,
    remaining: Math.min(perIdentifier.remaining, perChallenge.remaining),
  };
}

/** Most recently minted challenge for an address, whatever its handle. */
export async function latestVerificationChallenge(
  prisma: PrismaService,
  identifier: string,
): Promise<{ created_at: Date | null } | null> {
  return prisma.verification_codes.findFirst({
    where: { identifier },
    orderBy: { created_at: 'desc' },
    select: { created_at: true },
  });
}

export async function sendVerificationCode(
  emailService: EmailService,
  email: string,
  code: string,
): Promise<void> {
  await emailService.sendEmail({
    to: email,
    subject: 'Your BrightPath verification code',
    html: `<p>Your BrightPath email verification code is:</p>
      <p style="font-size:24px;font-weight:700;letter-spacing:3px">${code}</p>
      <p>It expires in 10 minutes. If you didn't request it, ignore this email.</p>`,
  });
}

/** Create an independent opaque challenge without invalidating another client. */
export async function mintVerificationChallenge(
  prisma: PrismaService,
  identifier: string,
  expiryMs: number,
): Promise<MintedVerificationChallenge> {
  const code = randomInt(100000, 1000000).toString();
  const expiresAt = new Date(Date.now() + expiryMs);
  const created = await prisma.verification_codes.create({
    data: {
      identifier,
      code: hashOnboardingOtpCode(code),
      expires_at: expiresAt,
    },
    select: { id: true },
  });
  return { challengeId: created.id, code };
}
