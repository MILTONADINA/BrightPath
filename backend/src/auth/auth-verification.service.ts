import { Injectable } from '@nestjs/common';
import { randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { EmailService } from '../communication/email/email.service';

export interface GenerateCodeResult {
  success: boolean;
  code?: string;
  error?: string;
  message?: string;
}

export interface ResendCodeResult {
  success: boolean;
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
 * `verification_codes` table has no tenant_id/user_id column — the challenge is
 * keyed by the email `identifier` alone (same store the onboarding/phone OTP
 * flows use). The signup client emails the returned `code` via its own edge
 * function, matching the existing portal contract (GenerateCodeResult.code is
 * consumed). Abuse defenses use the Postgres-native RateLimitService so limits
 * hold across serverless instances: a 60s resend cooldown and a 5-try verify
 * lockout.
 */
@Injectable()
export class AuthVerificationService {
  private static readonly EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
  private static readonly RESEND_COOLDOWN_MS = 60 * 1000; // 60s between sends
  private static readonly VERIFY_MAX_ATTEMPTS = 5; // per email window
  private static readonly VERIFY_WINDOW_SEC = 10 * 60; // 10 minutes

  // SECURITY: the code is a shared secret that gates email ownership — it must
  // travel out-of-band (the email), NEVER in the API response, or any caller
  // could "verify" an address they don't control. We send server-side and only
  // echo the code back in non-production (so local dev, where SMTP is simulated,
  // can still read it from the response/console).
  private static readonly ECHO_CODE = process.env.NODE_ENV !== 'production';

  constructor(
    private readonly prisma: PrismaService,
    private readonly rateLimit: RateLimitService,
    private readonly email: EmailService,
  ) {}

  private identifier(email: string): string {
    return `email-verify:${email.toLowerCase()}`;
  }

  private async sendCode(email: string, code: string): Promise<void> {
    await this.email.sendEmail({
      to: email,
      subject: 'Your BrightPath verification code',
      html: `<p>Your BrightPath email verification code is:</p>
        <p style="font-size:24px;font-weight:700;letter-spacing:3px">${code}</p>
        <p>It expires in 10 minutes. If you didn't request it, ignore this email.</p>`,
    });
  }

  private async mint(identifier: string): Promise<string> {
    const code = randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + AuthVerificationService.EXPIRY_MS);
    // Replace any prior unconsumed challenge so only the latest code is valid.
    await this.prisma.verification_codes.deleteMany({
      where: { identifier, verified: false },
    });
    await this.prisma.verification_codes.create({
      data: { identifier, code, expires_at: expiresAt },
    });
    return code;
  }

  /** Issue the initial code (throttled at the controller). */
  async generate(email: string): Promise<GenerateCodeResult> {
    const code = await this.mint(this.identifier(email));
    await this.sendCode(email, code);
    return {
      success: true,
      message: 'Verification code sent',
      ...(AuthVerificationService.ECHO_CODE ? { code } : {}),
    };
  }

  /**
   * Re-issue a code, enforcing a 60s cooldown from the last unexpired code so
   * the endpoint cannot be used to email-bomb the address.
   */
  async resend(email: string): Promise<ResendCodeResult> {
    const identifier = this.identifier(email);
    const recent = await this.prisma.verification_codes.findFirst({
      where: { identifier, verified: false, expires_at: { gt: new Date() } },
      orderBy: { created_at: 'desc' },
    });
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
    const code = await this.mint(identifier);
    await this.sendCode(email, code);
    return {
      success: true,
      message: 'Verification code resent',
      ...(AuthVerificationService.ECHO_CODE ? { code } : {}),
    };
  }

  /** Validate a submitted code against the latest challenge for the email. */
  async verify(email: string, code: string): Promise<VerifyCodeResult> {
    const identifier = this.identifier(email);
    const record = await this.prisma.verification_codes.findFirst({
      where: { identifier },
      orderBy: { created_at: 'desc' },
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

    // Brute-force lockout: cap verify tries per email window (Postgres-backed).
    const attempt = await this.rateLimit.check(
      `email-verify-attempt:${identifier}`,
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
