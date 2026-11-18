import { Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RateLimitService } from '../cache/rate-limit.service';
import { EmailService } from '../communication/email/email.service';
import {
  emailVerificationIdentifier,
  latestVerificationChallenge,
  mintVerificationChallenge,
  sendVerificationCode,
  spendVerificationAttempt,
  verificationDeliveryDenied,
  type GenerateCodeResult,
  type ResendCodeResult,
  type VerifyCodeResult,
} from './auth-verification-challenge.helper';
import { AuthFactorAdmissionService } from './auth-factor-admission.service';
import { FACTOR_NOT_ADMITTED } from './auth-factor-admission.helper';
import { isExplicitDevelopmentOrTest } from '../common/runtime-environment';
import { matchesOnboardingOtpCode } from '../onboarding/onboarding-otp-code.helper';

export type {
  GenerateCodeResult,
  ResendCodeResult,
  VerifyCodeResult,
} from './auth-verification-challenge.helper';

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

  // SECURITY: the code is a shared secret that gates email ownership — it must
  // travel out-of-band (the email), NEVER in the API response, or any caller
  // could "verify" an address they don't control. We send server-side and only
  // echo the code back in non-production (so local dev, where SMTP is simulated,
  // can still read it from the response/console).
  private static readonly ECHO_CODE = isExplicitDevelopmentOrTest();

  private readonly factorAdmission: AuthFactorAdmissionService;

  constructor(
    private readonly prisma: PrismaService,
    private readonly rateLimit: RateLimitService,
    private readonly email: EmailService,
    @Optional() factorAdmission?: AuthFactorAdmissionService,
  ) {
    // FR-015: fail-closed even where a module has not registered the service.
    this.factorAdmission =
      factorAdmission ?? new AuthFactorAdmissionService(prisma);
  }

  /** Issue the initial code (throttled at the controller). */
  async generate(email: string): Promise<GenerateCodeResult> {
    if (await verificationDeliveryDenied(this.factorAdmission, this.email))
      return { ...FACTOR_NOT_ADMITTED };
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
    // The cooldown is per address, not per handle: a stale challenge id must not
    // reset it (INV-SEC-014). Read the newest challenge minted for this email.
    const latest = await latestVerificationChallenge(this.prisma, identifier);
    if (latest?.created_at) {
      const elapsed = Date.now() - latest.created_at.getTime();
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
    if (await verificationDeliveryDenied(this.factorAdmission, this.email))
      return { ...FACTOR_NOT_ADMITTED };
    const minted = await mintVerificationChallenge(
      this.prisma,
      identifier,
      AuthVerificationService.EXPIRY_MS,
    );
    await sendVerificationCode(this.email, email, minted.code);
    return {
      success: true,
      challengeId: minted.challengeId,
      message: 'Verification code resent',
      ...(AuthVerificationService.ECHO_CODE ? { code: minted.code } : {}),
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
    // Every guess spends the address budget first, including a guess against an
    // already verified challenge: a verified handle must not re-verify for free.
    const attempt = await spendVerificationAttempt(
      this.rateLimit,
      identifier,
      record.id,
    );
    if (!attempt.allowed) {
      return {
        success: false,
        error: 'max_attempts_exceeded',
        message: 'Too many attempts. Please request a new code.',
        attempts_remaining: 0,
      };
    }
    // Idempotent re-verify must STILL require the correct code — a blanket
    // success on any verified record let a caller pass with an arbitrary code.
    if (record.verified) {
      return matchesOnboardingOtpCode(record.code, code)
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
    if (!matchesOnboardingOtpCode(record.code, code)) {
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
