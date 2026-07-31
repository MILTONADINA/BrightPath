import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { randomInt } from 'crypto';

/**
 * OnboardingOtpService — OTP + state methods split from OnboardingService.
 *
 * These public endpoints accept optional authenticated callers, so abuse
 * defenses are enforced here with the Postgres-native RateLimitService
 * (consistent across serverless instances, unlike an in-memory limiter):
 *  - per-identifier + per-authenticated-user (or anonymous-IP) send caps
 *  - a resend cooldown (don't mint/email a new code within the cooldown window)
 *  - a per-verificationId attempt cap (OTP brute-force lockout)
 */
@Injectable()
export class OnboardingOtpService {
  private readonly logger = new Logger(OnboardingOtpService.name);

  private static readonly SEND_MAX_PER_IDENTIFIER = 3; // per window
  private static readonly SEND_MAX_PER_SECONDARY_KEY = 10; // per window
  private static readonly SEND_WINDOW_SEC = 3600; // 1 hour
  private static readonly RESEND_COOLDOWN_MS = 60 * 1000; // 60s between sends
  private static readonly VERIFY_MAX_ATTEMPTS = 5; // per verificationId
  private static readonly VERIFY_WINDOW_SEC = 15 * 60; // 15 minutes

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly rateLimit: RateLimitService,
  ) {}

  // envelope: intentional 200 — every success:false in sendOtp/verifyOtp is
  // a designed negative outcome (rate-limit refusal, wrong/expired code) the
  // portal branches on via the body (ActivationStep.tsx checks data.success
  // and surfaces data.error); switching to thrown 4xx would break that
  // contract and lose the specific error message (SG-29/BDB-12 reviewed).
  async sendOtp(
    identifier: string,
    ip?: string,
    actorUserId?: string,
  ): Promise<{ success: boolean; verificationId?: string; error?: string }> {
    if (!identifier.includes('@')) {
      return {
        success: false,
        error: 'Phone OTP delivery is not supported. Please use email.',
      };
    }
    // Per-identifier + actor/IP rate limit (cross-instance, Postgres-backed).
    const idLimit = await this.rateLimit.check(
      `otp-send:id:${identifier}`,
      OnboardingOtpService.SEND_MAX_PER_IDENTIFIER,
      OnboardingOtpService.SEND_WINDOW_SEC,
    );
    if (!idLimit.allowed) {
      return {
        success: false,
        error: 'Too many requests. Please try again later.',
      };
    }
    const secondaryKey = actorUserId
      ? `otp-send:user:${actorUserId}`
      : ip
        ? `otp-send:ip:${ip}`
        : undefined;
    if (secondaryKey) {
      const secondaryLimit = await this.rateLimit.check(
        secondaryKey,
        OnboardingOtpService.SEND_MAX_PER_SECONDARY_KEY,
        OnboardingOtpService.SEND_WINDOW_SEC,
      );
      if (!secondaryLimit.allowed) {
        return {
          success: false,
          error: 'Too many requests. Please try again later.',
        };
      }
    }

    // Resend cooldown: if a fresh unverified code already exists for this
    // identifier, reuse it instead of minting/emailing another (anti-bombing).
    const recent = await this.prisma.verification_codes.findFirst({
      where: { identifier, verified: false, expires_at: { gt: new Date() } },
      orderBy: { created_at: 'desc' },
    });
    if (
      recent?.created_at &&
      Date.now() - recent.created_at.getTime() <
        OnboardingOtpService.RESEND_COOLDOWN_MS
    ) {
      return { success: true, verificationId: recent.id };
    }

    const code = randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    try {
      const dbCode = await this.prisma.verification_codes.create({
        data: { identifier, code, expires_at: expiresAt },
      });

      if (identifier.includes('@')) {
        const delivery = await this.emailService.sendEmail({
          to: identifier,
          subject: 'Your Verification Code',
          html: `<p>Your verification code is: <strong>${code}</strong></p><p>This code expires in 15 minutes.</p>`,
        });
        if (!delivery.success) {
          // A resolved EmailResult is not proof of delivery. Remove the
          // unusable challenge so the cooldown cannot later acknowledge the
          // same code as "sent" when the provider rejected it.
          await this.prisma.verification_codes.delete({
            where: { id: dbCode.id },
          });
          return { success: false, error: 'Failed to send OTP' };
        }
      }

      return { success: true, verificationId: dbCode.id };
    } catch (e) {
      this.logger.error('Failed to send OTP', e);
      return { success: false, error: 'Failed to send OTP' };
    }
  }

  // envelope: intentional 200 — see sendOtp note (portal branches on body).
  async verifyOtp(
    verificationId: string,
    code: string,
    identifier: string,
    ip?: string,
  ): Promise<{ success: boolean; error?: string }> {
    // Brute-force lockout: cap verify attempts per verificationId (and softly
    // per IP) so a known verificationId cannot be guessed across 10^6 codes.
    const attemptLimit = await this.rateLimit.check(
      `otp-verify:${verificationId}`,
      OnboardingOtpService.VERIFY_MAX_ATTEMPTS,
      OnboardingOtpService.VERIFY_WINDOW_SEC,
    );
    if (!attemptLimit.allowed) {
      return {
        success: false,
        error: 'Too many attempts. Please request a new code.',
      };
    }
    if (ip) {
      await this.rateLimit.check(
        `otp-verify:ip:${ip}`,
        50,
        OnboardingOtpService.VERIFY_WINDOW_SEC,
      );
    }

    const record = await this.prisma.verification_codes.findUnique({
      where: { id: verificationId },
    });

    if (!record) return { success: false, error: 'Invalid verification ID' };
    if (record.identifier !== identifier)
      return { success: false, error: 'Identifier mismatch' };
    // Idempotent re-verify must STILL require the correct code — a blanket
    // success on any verified row let anyone holding the verificationId "verify"
    // with an arbitrary code (OTP replay). Mirror AuthVerificationService.verify.
    if (record.verified)
      return record.code === code
        ? { success: true }
        : { success: false, error: 'Invalid code' };
    if (record.expires_at < new Date())
      return { success: false, error: 'Code expired' };
    if (record.code !== code) return { success: false, error: 'Invalid code' };

    await this.prisma.verification_codes.update({
      where: { id: verificationId },
      data: { verified: true },
    });

    return { success: true };
  }

  async getIncompleteState(userId: string) {
    const state = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, completed_at: null },
      orderBy: { created_at: 'desc' },
    });
    return state || null;
  }

  async getOnboardingState(userId: string) {
    return this.prisma.onboarding_state.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }
}
