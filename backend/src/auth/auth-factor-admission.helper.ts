import type { ProviderAdapterIdentity } from '../communication/communication-provider-admission.helper';

/**
 * FR-015 / US-75.5 (auth): which identity factors have a PROVIDER EFFECT that
 * BrightPath's backend performs, and therefore must be admitted by an exact
 * provider_operation_decisions row before that effect happens.
 *
 * Source: BLUEPRINT.md 4.1 / 4.8 and SECURITY_SPEC 1.6. Password, invitation,
 * recovery, passkey, MFA and SMS are independent, separately approved
 * capabilities; "SMS OTP is not an assumed fallback" and SMS/email codes need
 * an explicit decision before activation. Neither document names a factor as
 * already admitted, so every factor listed here is DENIED unless an exact
 * decision for that factor exists (deny by default). Approving one factor
 * never admits a sibling: the factor id is compared exactly.
 *
 * Deliberately NOT listed, and never gated here:
 * - password sign-in and session refresh/rotation (core login path; the
 *   provider credential check is not a factor operation);
 * - provider-owned TOTP / authenticator ceremonies, which NestJS never
 *   performs (SEC-AUTH-AC-001) and so has no backend effect point to gate.
 */
export const PROVIDER_BACKED_FACTORS = {
  /** One-time code delivered by transactional email (provider send). */
  email_otp: { deliveryChannel: 'EMAIL' },
  /** One-time code delivered by SMS (provider send). */
  sms_otp: { deliveryChannel: 'SMS' },
  /**
   * OPEN QUESTION (BLUEPRINT 4.1: "Passkey and MFA authority remain the
   * explicit provider-or-BrightPath choice to be selected by a future accepted
   * security decision"). Until that decision names the authority, the passkey
   * ceremony is treated as a provider-backed factor and is admitted only by an
   * explicit decision for factor "passkey" (deny by default).
   */
  passkey: { deliveryChannel: null },
} as const;

export type ProviderBackedFactor = keyof typeof PROVIDER_BACKED_FACTORS;

export function isProviderBackedFactor(
  value: string,
): value is ProviderBackedFactor {
  return Object.prototype.hasOwnProperty.call(PROVIDER_BACKED_FACTORS, value);
}

/** What a factor ceremony asks just before its provider effect. */
export interface AuthFactorEffectRequest extends ProviderAdapterIdentity {
  factor: ProviderBackedFactor;
  /**
   * Tenant and leaf school the factor is used in. A pre-tenant ceremony (for
   * example signup email-ownership codes) has neither, so no decision can
   * match and it is denied. OPEN QUESTION: how a pre-tenant factor decision
   * is scoped is not answered by the spec or BLUEPRINT.md.
   */
  tenantId: string | null;
  organizationId: string | null;
  actorId: string | null;
}

/**
 * Transactional email adapter identity for code delivery. The account is the
 * configured sender address (not a secret). The environment is presented as
 * LIVE: OPEN QUESTION, neither the spec nor BLUEPRINT.md defines how a
 * sandbox email account is identified, so only a LIVE decision for this exact
 * sender can admit it (anything else denies).
 */
export function transactionalEmailIdentity(
  sender: string | undefined,
): ProviderAdapterIdentity {
  return {
    provider: 'resend',
    accountRef: (sender ?? '').trim().toLowerCase(),
    environment: 'LIVE',
  };
}

/** Registered failure answer of the verification code endpoints. */
export const FACTOR_NOT_ADMITTED = {
  success: false as const,
  error: 'factor_not_admitted',
  message: 'Verification codes are not available right now',
};
