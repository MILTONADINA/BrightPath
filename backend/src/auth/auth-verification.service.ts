import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { EmailService } from '../communication/email/email.service';
import {
  emailVerificationIdentifier,
  mintVerificationChallenge,
  sendVerificationCode,
} from './auth-verification-challenge.helper';
import { isExplicitDevelopmentOrTest } from '../common/runtime-environment';

export interface GenerateCodeResult {
  success: boolean;
  challengeId: string;
  code?: string;
  error?: string;
  message?: string;
}

export interface ResendCodeResult {
  success: boolean;
  challengeId?: string;
  code?: string;
  error?: string;
  message?: string;
  retry_after_seconds?: number;
}

export interface VerifyCodeResult {
  success: boolean;
  error?: string;
  message?: string;
  attempts_remaining?: number;
}

/**
 * AuthVerificationService — issues + verifies 6-digit EMAIL verification codes
 * for the pre-tenant signup flow (portal EmailVerificationStep). There is NO
 * tenant here: this runs before a profile/tenant exists, and the backing
 * `verification_codes` table has no tenant_id/user_id column — each challenge
 * is addressed by its server-generated UUID plus the email identifier. The
 * server sends the code out-of-band and returns only the opaque handle in
 * production. Abuse defenses use the Postgres-native RateLimitService so limits
 * hold across serverless instances: a 60s resend cooldown and a 5-try verify
 * lockout.
 */
@Injectable()
export class AuthVerificationService {
  private static readonly EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
  private static readonly RESEND_COOLDOWN_MS = 60 * 1000; // 60s between sends
  private static readonly VERIFY_MAX_ATTEMPTS = 5; // per challenge window
  private static readonly VERIFY_WINDOW_SEC = 10 * 60; // 10 minutes

  // SECURITY: the code is a shared secret that gates email ownership — it must
  // travel out-of-band (the email), NEVER in the API response, or any caller
  // could "verify" an address they don't control. We send server-side and only
  // echo the code back in non-production (so local dev, where SMTP is simulated,
  // can still read it from the response/console).
  private static readonly ECHO_CODE = isExplicitDevelopmentOrTest();

  constructor(
    private readonly prisma: PrismaService,
    private readonly rateLimit: RateLimitService,
    private readonly email: EmailService,
  ) {}

  /** Issue the initial code (throttled at the controller). */
  async generate(email: string): Promise<GenerateCodeResult> {
    const { code, challengeId } = await mintVerificationChallenge(
      this.prisma,
      emailVerificationIdentifier(email),
      AuthVerificationService.EXPIRY_MS,
    );
    await sendVerificationCode(this.email, email, code);
    return {
      success: true,
      challengeId,
      message: 'Verification code sent',
      ...(AuthVerificationService.ECHO_CODE ? { code } : {}),
    };
  }

  /**
   * Re-issue a code, enforcing a 60s cooldown from the last unexpired code so
   * the endpoint cannot be used to email-bomb the address.
   */
  async resend(email: string, challengeId: string): Promise<ResendCodeResult> {
    const identifier = emailVerificationIdentifier(email);
    const recent = await this.prisma.verification_codes.findFirst({
      where: {
        id: challengeId,
        identifier,
        verified: false,
        expires_at: { gt: new Date() },
      },
    });
    if (!recent) {
      return {
        success: false,
        error: 'invalid_challenge',
        message: 'Invalid or expired verification challenge',
      };
    }
    if (recent?.created_at) {
      const elapsed = Date.now() - recent.created_at.getTime();
      if (elapsed < AuthVerificationService.RESEND_COOLDOWN_MS) {
        return {
          success: false,
          error: 'rate_limited',
          message: 'Please wait before requesting another code',
          retry_after_seconds: Math.ceil(
            (AuthVerificationService.RESEND_COOLDOWN_MS - elapsed) / 1000,
          ),
        };
      }
    }
    const minted = await mintVerificationChallenge(
      this.prisma,
      identifier,
      AuthVerificationService.EXPIRY_MS,
    );
    const { code } = minted;
    await sendVerificationCode(this.email, email, code);
    return {
      success: true,
      challengeId: minted.challengeId,
      message: 'Verification code resent',
      ...(AuthVerificationService.ECHO_CODE ? { code } : {}),
    };
  }

  /** Validate a submitted code against one exact opaque email challenge. */
  async verify(
    email: string,
    code: string,
    challengeId: string,
  ): Promise<VerifyCodeResult> {
    const identifier = emailVerificationIdentifier(email);
    const record = await this.prisma.verification_codes.findFirst({
      where: { id: challengeId, identifier },
    });
    if (!record) {
      return {
        success: false,
        error: 'invalid_code',
        message: 'Invalid verification code',
      };
    }
    // Idempotent re-verify must STILL require the correct code — a blanket
    // success on any verified record let a caller pass with an arbitrary code.
    if (record.verified) {
      return record.code === code
        ? { success: true, message: 'Email verified' }
        : {
            success: false,
            error: 'invalid_code',
            message: 'Invalid verification code',
          };
    }
    if (record.expires_at < new Date()) {
      return {
        success: false,
        error: 'code_expired',
        message: 'This code has expired. Please request a new one.',
      };
    }
    // Brute-force lockout is per opaque challenge. An unauthenticated caller
    // cannot spend the attempt budget of another signup flow sharing the email.
    const attempt = await this.rateLimit.check(
      `email-verify-attempt:${record.id}`,
      AuthVerificationService.VERIFY_MAX_ATTEMPTS,
      AuthVerificationService.VERIFY_WINDOW_SEC,
    );
    if (!attempt.allowed) {
      return {
        success: false,
        error: 'max_attempts_exceeded',
        message: 'Too many attempts. Please request a new code.',
        attempts_remaining: 0,
      };
    }
    if (record.code !== code) {
      return {
        success: false,
        error: 'invalid_code',
        message: 'Invalid verification code',
        attempts_remaining: attempt.remaining,
      };
    }

    await this.prisma.verification_codes.update({
      where: { id: record.id },
      data: { verified: true },
    });
    return { success: true, message: 'Email verified' };
  }
}
