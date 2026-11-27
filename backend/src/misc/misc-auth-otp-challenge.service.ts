import { Injectable, Logger } from '@nestjs/common';
import { randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SmsService } from '../communication/sms/sms.service';
import { createSmsDispatchContext } from '../communication/sms/sms-dispatch-governance.helper';
import { RateLimitService } from '../cache/rate-limit.service';
import {
  consumePhoneOtpChallenge,
  issuePhoneOtpChallenge,
} from './misc-auth-otp-challenge-write.helper';
import { isExplicitDevelopmentOrTest } from '../common/runtime-environment';
import { matchesOnboardingOtpCode } from '../onboarding/onboarding-otp-code.helper';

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
 * serverless instances): an ACTOR-keyed send cooldown + hourly cap (see
 * misc-auth-otp-send-guard.helper) and a 5-try verify lockout.
 */
@Injectable()
export class MiscAuthOtpChallengeService {
  private readonly logger = new Logger(MiscAuthOtpChallengeService.name);

  private static readonly EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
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

    const code = randomInt(100000, 1000000).toString();
    const expiresAt = new Date(
      Date.now() + MiscAuthOtpChallengeService.EXPIRY_MS,
    );

    // The database lock covers the cooldown decision and replacement together;
    // two instances cannot both pass the read and mint competing live codes.
    const row = await issuePhoneOtpChallenge(
      this.prisma,
      this.rateLimit,
      userId,
      tenantId,
      identifier,
      code,
      expiresAt,
    );
    if (!row) return { tooSoon: true };

    // Dispatch SMS. The sender is fail-closed: in production with no provider
    // configured it returns success:false / SMS_NOT_CONFIGURED. We must NOT
    // claim success in that case — drop the just-minted challenge and signal
    // 503 to the controller.
    const args: Parameters<SmsService['sendSms']> = [
      [{ phone }],
      `Your BrightPath verification code is ${code}`,
      undefined,
      tenantId,
    ];
    if (!isExplicitDevelopmentOrTest()) {
      args.push(
        createSmsDispatchContext({
          actorId: `otp:user:${userId}`,
          actorKind: 'otp',
          audience: 'send',
        }),
      );
    }
    const results = await this.sms.sendSms(...args);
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
    if (!record.identifier.startsWith(`phone-otp:${userId}:${tenantId}:`)) {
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

    if (!matchesOnboardingOtpCode(record.code, code))
      return { success: false, error: 'Invalid code' };

    // Compare-and-set consumption precedes both verification side effects.
    // A concurrent verifier that loses the CAS must not write a second audit.
    const phone = record.identifier.split(':').slice(3).join(':');
    const consumed = await consumePhoneOtpChallenge(
      this.prisma,
      record,
      code,
      userId,
      tenantId,
      phone,
    );
    return consumed
      ? { success: true }
      : { success: false, error: 'Already verified or expired' };
  }
}
