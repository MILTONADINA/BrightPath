import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';
import { sendOnboardingVerificationCode } from './onboarding-otp-delivery.helper';
import { RateLimitService } from '../cache/rate-limit.service';
import { randomInt } from 'crypto';
import {
  type OnboardingOtpActor,
  resolveOnboardingOtpOwnership,
} from './onboarding-otp-ownership.helper';
import {
  hashOnboardingOtpCode,
  matchesOnboardingOtpCode,
} from './onboarding-otp-code.helper';
import { consumeOnboardingOtpChallenge } from './onboarding-otp-consume.helper';
import type { OnboardingListQueryDto } from './dto/list-query.dto';
import { findOnboardingStatePage } from './onboarding-state-page.helper';

/**
 * OnboardingOtpService — OTP + state methods split from OnboardingService.
 *
 * These endpoints require authentication and bind each challenge to the JWT
 * subject + email. Postgres-native abuse budgets are therefore per account:
 *  - per-authenticated-user send caps
 *  - a resend cooldown (don't mint/email a new code within the cooldown window)
 *  - per-user and owned-challenge verification caps
 */
@Injectable()
export class OnboardingOtpService {
  private readonly logger = new Logger(OnboardingOtpService.name);

  private static readonly SEND_MAX_PER_USER = 3; // new deliveries per window
  private static readonly SEND_WINDOW_SEC = 3600; // 1 hour
  private static readonly RESEND_COOLDOWN_MS = 60 * 1000; // 60s between sends
  private static readonly VERIFY_MAX_ATTEMPTS = 5; // per verificationId
  private static readonly VERIFY_MAX_PER_USER = 50; // invalid-handle abuse cap
  private static readonly VERIFY_WINDOW_SEC = 15 * 60; // 15 minutes

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly rateLimit: RateLimitService,
    private readonly custody: SystemEmailCodeCustody,
  ) {}

  // envelope: intentional 200 — every success:false in sendOtp/verifyOtp is
  // a designed negative outcome (rate-limit refusal, wrong/expired code) the
  // portal branches on via the body (ActivationStep.tsx checks data.success
  // and surfaces data.error); switching to thrown 4xx would break that
  // contract and lose the specific error message (SG-29/BDB-12 reviewed).
  async sendOtp(
    identifier: string,
    actor?: OnboardingOtpActor,
  ): Promise<{ success: boolean; verificationId?: string; error?: string }> {
    const ownership = resolveOnboardingOtpOwnership(identifier, actor);
    if (!ownership.owned) return { success: false, error: ownership.error };

    // A response retry returns only this account's existing handle and does not
    // consume delivery quota or send another email.
    const recent = await this.prisma.verification_codes.findFirst({
      where: {
        identifier: ownership.storageIdentifier,
        verified: false,
        expires_at: { gt: new Date() },
      },
      orderBy: { created_at: 'desc' },
    });
    if (
      recent?.created_at &&
      Date.now() - recent.created_at.getTime() <
        OnboardingOtpService.RESEND_COOLDOWN_MS
    ) {
      return { success: true, verificationId: recent.id };
    }

    const sendLimit = await this.rateLimit.check(
      `otp-send:user:${ownership.userId}`,
      OnboardingOtpService.SEND_MAX_PER_USER,
      OnboardingOtpService.SEND_WINDOW_SEC,
    );
    if (!sendLimit.allowed) {
      return {
        success: false,
        error: 'Too many requests. Please try again later.',
      };
    }

    const code = randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    try {
      const dbCode = await this.prisma.verification_codes.create({
        data: {
          identifier: ownership.storageIdentifier,
          code: hashOnboardingOtpCode(code),
          expires_at: expiresAt,
        },
      });

      const delivery = await sendOnboardingVerificationCode(
        this.emailService,
        this.custody,
        ownership.deliveryEmail,
        dbCode.id,
        code,
      );
      if (!delivery.success) {
        // Only a definite non-initiation may drop the challenge: an
        // INDETERMINATE effect may already have been delivered, so the row the
        // recipient holds a code for must survive.
        if (delivery.effectState !== 'INDETERMINATE') {
          await this.prisma.verification_codes.delete({
            where: { id: dbCode.id },
          });
        }
        return { success: false, error: 'Failed to send OTP' };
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
    actor?: OnboardingOtpActor,
  ): Promise<{ success: boolean; error?: string }> {
    const ownership = resolveOnboardingOtpOwnership(identifier, actor);
    if (!ownership.owned) return { success: false, error: ownership.error };

    const actorLimit = await this.rateLimit.check(
      `otp-verify:user:${ownership.userId}`,
      OnboardingOtpService.VERIFY_MAX_PER_USER,
      OnboardingOtpService.VERIFY_WINDOW_SEC,
    );
    if (!actorLimit.allowed) {
      return {
        success: false,
        error: 'Too many attempts. Please request a new code.',
      };
    }

    const record = await this.prisma.verification_codes.findFirst({
      where: {
        id: verificationId,
        identifier: ownership.storageIdentifier,
      },
    });

    if (!record) return { success: false, error: 'Invalid verification ID' };
    // Idempotent re-verify must STILL require the correct code — a blanket
    // success on any verified row let anyone holding the verificationId "verify"
    // with an arbitrary code (OTP replay). Mirror AuthVerificationService.verify.
    if (record.verified)
      return matchesOnboardingOtpCode(record.code, code)
        ? { success: true }
        : { success: false, error: 'Invalid code' };
    if (record.expires_at < new Date())
      return { success: false, error: 'Code expired' };

    const attemptLimit = await this.rateLimit.check(
      `otp-verify:user:${ownership.userId}:challenge:${record.id}`,
      OnboardingOtpService.VERIFY_MAX_ATTEMPTS,
      OnboardingOtpService.VERIFY_WINDOW_SEC,
    );
    if (!attemptLimit.allowed) {
      return {
        success: false,
        error: 'Too many attempts. Please request a new code.',
      };
    }
    if (!matchesOnboardingOtpCode(record.code, code))
      return { success: false, error: 'Invalid code' };

    // INV-CONC-023: the consume predicate rechecks unused and unexpired state.
    return consumeOnboardingOtpChallenge(this.prisma, verificationId);
  }

  async getIncompleteState(userId: string) {
    const state = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, completed_at: null },
      orderBy: { created_at: 'desc' },
    });
    return state || null;
  }

  async getOnboardingState(userId: string, query: OnboardingListQueryDto = {}) {
    return findOnboardingStatePage(this.prisma, userId, query);
  }
}
