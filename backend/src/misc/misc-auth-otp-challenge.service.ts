import { Injectable, Logger } from '@nestjs/common';
import { randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SmsService } from '../communication/sms/sms.service';
import { RateLimitService } from '../cache/rate-limit.service';

export interface SendOtpResult {
  /** verification_codes row id the client echoes back on verify. */
  id: string;
}

export interface VerifyOtpResult {
  success: boolean;
  error?: string;
}

/**
 * MiscAuthOtpChallengeService — issues + verifies SMS OTP challenges for the
 * caller's OWN phone (portal F-036 routed sends server-side).
 *
 * Storage: the in-flight challenge lives in `verification_codes`
 * (identifier/code/expires_at/verified) — the same store onboarding OTP uses.
 * `user_phone_verifications` only holds the post-success audit stamp, so the
 * challenge is scoped to the caller by encoding userId+tenantId+phone into the
 * identifier; verify re-derives that identifier from req.user.sub, so one
 * user's challenge can never be redeemed by another (cross-user rejection).
 *
 * Abuse defenses use the Postgres-native RateLimitService (consistent across
 * serverless instances): a 60s resend cooldown and a 5-try verify lockout.
 */
@Injectable()
export class MiscAuthOtpChallengeService {
  private readonly logger = new Logger(MiscAuthOtpChallengeService.name);

  private static readonly EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
  private static readonly RESEND_COOLDOWN_MS = 60 * 1000; // 60s between sends
  private static readonly VERIFY_MAX_ATTEMPTS = 5; // per challenge
  private static readonly VERIFY_WINDOW_SEC = 10 * 60; // 10 minutes

  constructor(
    private readonly prisma: PrismaService,
    private readonly sms: SmsService,
    private readonly rateLimit: RateLimitService,
  ) {}

  private identifier(userId: string, tenantId: string, phone: string): string {
    return `phone-otp:${userId}:${tenantId}:${phone}`;
  }

  /**
   * Issue a 6-digit SMS OTP for the caller's phone.
   * Throws structured errors the controller maps to HTTP status:
   *  - { tooSoon: true } -> 429
   *  - { smsNotConfigured: true } -> 503 SMS_NOT_CONFIGURED
   */
  async send(
    userId: string,
    tenantId: string,
    phone: string,
  ): Promise<SendOtpResult | { tooSoon: true } | { smsNotConfigured: true }> {
    const identifier = this.identifier(userId, tenantId, phone);

    // 60s resend cooldown: refuse a fresh send if an unexpired challenge was
    // minted < 60s ago (do NOT resend / re-mint). 429 at the controller.
    const recent = await this.prisma.verification_codes.findFirst({
      where: { identifier, verified: false, expires_at: { gt: new Date() } },
      orderBy: { created_at: 'desc' },
    });
    if (
      recent?.created_at &&
      Date.now() - recent.created_at.getTime() <
        MiscAuthOtpChallengeService.RESEND_COOLDOWN_MS
    ) {
      return { tooSoon: true };
    }

    const code = randomInt(100000, 1000000).toString();
    const expiresAt = new Date(
      Date.now() + MiscAuthOtpChallengeService.EXPIRY_MS,
    );

    // Replace any prior unexpired challenge for this user+phone so only the
    // latest code is valid (upsert/replace semantics).
    await this.prisma.verification_codes.deleteMany({
      where: { identifier, verified: false },
    });
    const row = await this.prisma.verification_codes.create({
      data: { identifier, code, expires_at: expiresAt },
    });

    // Dispatch SMS. The sender is fail-closed: in production with no provider
    // configured it returns success:false / SMS_NOT_CONFIGURED. We must NOT
    // claim success in that case — drop the just-minted challenge and signal
    // 503 to the controller.
    const results = await this.sms.sendSms(
      [{ phone }],
      `Your BrightPath verification code is ${code}`,
      undefined,
      tenantId,
    );
    const delivered = results.length > 0 && results[0].success;
    if (!delivered) {
      this.logger.error(
        `SMS OTP not dispatched for caller ${userId}: ${
          results[0]?.error ?? 'no result'
        }`,
      );
      await this.prisma.verification_codes.deleteMany({
        where: { id: row.id },
      });
      return { smsNotConfigured: true };
    }

    return { id: row.id };
  }

  /**
   * Verify a code against the caller's own challenge. Looks up by row id (and
   * confirms the row's identifier matches THIS caller+tenant), or falls back to
   * the caller's latest unexpired challenge. Honest success/failure only.
   */
  async verify(
    userId: string,
    tenantId: string,
    code: string,
    verificationId?: string,
  ): Promise<VerifyOtpResult> {
    const record = verificationId
      ? await this.prisma.verification_codes.findUnique({
          where: { id: verificationId },
        })
      : await this.prisma.verification_codes.findFirst({
          where: {
            identifier: { startsWith: `phone-otp:${userId}:${tenantId}:` },
            verified: false,
            expires_at: { gt: new Date() },
          },
          orderBy: { created_at: 'desc' },
        });

    if (!record) return { success: false, error: 'Invalid verification' };

    // Cross-user / cross-tenant rejection: the challenge MUST belong to the
    // authenticated caller. A row id pointing at another user's challenge is
    // rejected here even though it exists.
    if (
      !record.identifier.startsWith(`phone-otp:${userId}:${tenantId}:`)
    ) {
      return { success: false, error: 'Invalid verification' };
    }

    if (record.verified) return { success: false, error: 'Already verified' };
    if (record.expires_at < new Date())
      return { success: false, error: 'Code expired' };

    // Brute-force lockout: cap attempts per challenge (Postgres-backed, so it
    // holds across serverless instances). Counts every verify try.
    const attempt = await this.rateLimit.check(
      `phone-otp-verify:${record.id}`,
      MiscAuthOtpChallengeService.VERIFY_MAX_ATTEMPTS,
      MiscAuthOtpChallengeService.VERIFY_WINDOW_SEC,
    );
    if (!attempt.allowed) {
      return {
        success: false,
        error: 'Too many attempts. Please request a new code.',
      };
    }

    if (record.code !== code)
      return { success: false, error: 'Invalid code' };

    // Mark the challenge consumed and stamp the phone-verified audit trail.
    const phone = record.identifier.split(':').slice(3).join(':');
    await this.prisma.$transaction(async (tx) => {
      await tx.verification_codes.update({
        where: { id: record.id },
        data: { verified: true },
      });
      const now = new Date();
      await tx.public_users.updateMany({
        where: { id: userId },
        data: { phone_verified_at: now, phone, updated_at: now },
      });
      await tx.user_phone_verifications.create({
        data: { tenant_id: tenantId, user_id: userId, phone, verified_at: now },
      });
    });

    return { success: true };
  }
}
