import { randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import {
  SIGNUP_VERIFICATION_CODE_IDENTIFIER_PREFIX,
  signupVerificationCodeIdentifier,
} from '../communication/email/system-email/resolvers/signup-verification-code.template';
import { isExplicitDevelopmentOrTest } from '../common/runtime-environment';
import { RateLimitService } from '../cache/rate-limit.service';
import { normalizeBudgetIdentifier } from '../common/session-custody/budget-identifier.helper';
import { hashOnboardingOtpCode } from '../onboarding/onboarding-otp-code.helper';
import type { AuthFactorAdmissionService } from './auth-factor-admission.service';
import { transactionalEmailIdentity } from './auth-factor-admission.helper';

/** challengeId is absent only when no challenge was minted (factor denied). */
export interface GenerateCodeResult {
  success: boolean;
  challengeId?: string;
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

export interface MintedVerificationChallenge {
  challengeId: string;
  code: string;
}

/** FR-013 (feature 05): "3 verifications per 900 s". Used for the per-challenge and per-identifier budgets. */
export const VERIFY_MAX_ATTEMPTS = 3;
export const VERIFY_WINDOW_SEC = 15 * 60;

export function emailVerificationIdentifier(email: string): string {
  return signupVerificationCodeIdentifier(email);
}

function verificationBudgetIdentifier(identifier: string): string {
  const prefix = SIGNUP_VERIFICATION_CODE_IDENTIFIER_PREFIX;
  // The namespace must not turn a mailbox's leading + into a subaddress tag.
  return identifier.startsWith(prefix)
    ? `${prefix}${normalizeBudgetIdentifier(identifier.slice(prefix.length))}`
    : normalizeBudgetIdentifier(identifier);
}

/**
 * Spend one verify attempt. The per-challenge budget is spent for EVERY guess,
 * before the caller looks the challenge up, so a wrong code answers the same
 * whether or not the email owns the challenge (SEC-ERR-AC-002). The per-address
 * budget is spent only when the pair matched (`matched`): spending it for an
 * arbitrary address would let anyone lock a victim's address out of verifying.
 * The address budget stays the bound across challenges (INV-SEC-014): minting
 * a fresh challenge must not reset the guesses left against one address.
 */
export async function spendVerificationAttempt(
  rateLimit: RateLimitService,
  identifier: string,
  challengeId: string,
  matched: boolean,
): Promise<{ allowed: boolean; remaining: number }> {
  const perChallenge = await rateLimit.check(
    `email-verify-attempt:${challengeId}`,
    VERIFY_MAX_ATTEMPTS,
    VERIFY_WINDOW_SEC,
  );
  if (!matched) return perChallenge;
  const perIdentifier = await rateLimit.check(
    `email-verify-attempt-identifier:${verificationBudgetIdentifier(identifier)}`,
    VERIFY_MAX_ATTEMPTS,
    VERIFY_WINDOW_SEC,
  );
  return {
    allowed: perIdentifier.allowed && perChallenge.allowed,
    remaining: Math.min(perIdentifier.remaining, perChallenge.remaining),
  };
}

/** Issuances per email identifier, generate and resend together: FR-013's "3 issuances per account and purpose per 3600 s". */
export const ISSUE_MAX_PER_WINDOW = 3;
export const ISSUE_WINDOW_SEC = 60 * 60;

export const VERIFICATION_ISSUE_BUDGET_EXHAUSTED: GenerateCodeResult =
  Object.freeze({
    success: false,
    error: 'rate_limited',
    message: 'Too many verification codes requested. Try again later.',
  });

/**
 * Spend one code issuance against the email identifier (durable, shared
 * across instances). Keyed on the identifier whether or not an account exists,
 * so the refusal reveals nothing about the address.
 */
export async function spendVerificationIssue(
  rateLimit: RateLimitService,
  identifier: string,
): Promise<boolean> {
  const result = await rateLimit.check(
    `email-verify-issue-identifier:${verificationBudgetIdentifier(identifier)}`,
    ISSUE_MAX_PER_WINDOW,
    ISSUE_WINDOW_SEC,
  );
  return result.allowed;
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

/**
 * FR-015 / US-75.5: the email code is a provider-backed factor ("email_otp",
 * BLUEPRINT 4.8: SMS/email codes need an explicit decision before
 * activation). Ask for admission at the provider effect point, BEFORE a
 * challenge is minted, and only when a real provider send would happen
 * (any runtime other than an explicit development/test one, where
 * EmailSenderService simulates delivery); simulated delivery has no provider
 * effect. This signup flow is pre-tenant, so no tenant-scoped decision can
 * match and a real send is denied until the pre-tenant scoping question is
 * answered (deny by default). Password sign-in never passes through here.
 */
export async function verificationDeliveryDenied(
  admission: AuthFactorAdmissionService,
  _emailService: EmailService,
): Promise<boolean> {
  if (isExplicitDevelopmentOrTest()) return false;
  const outcome = await admission.admitFactorEffect({
    factor: 'email_otp',
    tenantId: null,
    organizationId: null,
    actorId: null,
    ...transactionalEmailIdentity(
      process.env.MAIL_FROM || process.env.EMAIL_FROM,
    ),
  });
  return !outcome.admitted;
}
