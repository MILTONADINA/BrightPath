/**
 * Feature 42 FR-001 / FR-006 / FR-014 / US-42.1: closed catalogue of the
 * NestJS-mediated browser ceremonies (ADR-005 Decision 1).
 *
 * Every value here comes from the feature spec (AUTH-CEREMONY-LIFETIMES,
 * OPS-KEYS-001 and "Decisions applied 2026-10-09"); nothing is configurable at
 * runtime except the activation switches in ceremony-config.helper.ts.
 *
 * Provider ceremonies (OAuth, passkey, magic link, OTP) are DISABLED by owner
 * decision OWNER-IDENTITY-001: there is no enable path in code. Their start and
 * callback answer the registered disabled-operation response and never reach
 * an identity provider.
 */

/** Ceremonies served by this directory. */
export const LINK_CEREMONIES = ['PASSWORD_RECOVERY', 'ACCOUNT_SETUP'] as const;
export type LinkCeremony = (typeof LINK_CEREMONIES)[number];

export const MFA_CEREMONIES = ['MFA_ENROLL', 'MFA_VERIFY', 'MFA_REPLACE'] as const;
export type MfaCeremony = (typeof MFA_CEREMONIES)[number];

/** Provider start/callback ceremonies. All disabled (OWNER-IDENTITY-001). */
export const PROVIDER_CEREMONIES = [
  'OAUTH',
  'PASSKEY',
  'MAGIC_LINK',
  'OTP',
] as const;
export type ProviderCeremony = (typeof PROVIDER_CEREMONIES)[number];

/** Ceremonies that may end in a new BFF session (FR-006 gate input). */
export const SESSION_ISSUING_CEREMONIES = [
  'PASSWORD_LOGIN',
  ...PROVIDER_CEREMONIES,
] as const;
export type SessionIssuingCeremony = (typeof SESSION_ISSUING_CEREMONIES)[number];

export type WebCeremony =
  | LinkCeremony
  | MfaCeremony
  | ProviderCeremony
  | 'PASSWORD_LOGIN'
  | 'ELEVATE';

/**
 * OWNER-IDENTITY-001 Option A (DECIDED 2026-11-17): the closed set of web
 * ceremonies release 1 serves, every one through the NestJS BFF:
 * password login; recovery and initial password (PASSWORD_RECOVERY);
 * invitation acceptance (ACCOUNT_SETUP: the setup link sets the initial
 * password); TOTP enrol, verify and replace (BP-IDENTITY-MFA-001, which
 * feature 05 FR-004 defines as enrol/challenge/replace/remove with two
 * factors); and purpose-bound step-up (ELEVATE, BP-SESSION-ELEVATE-001).
 * Sign-up, OAuth, passkeys, magic links, OTP links, identity linking,
 * account status, contact and age transitions are not in this set and keep
 * their registered disabled-operation refusal. Frozen; no runtime enable path.
 */
export const RELEASE_1_WEB_CEREMONIES: ReadonlySet<WebCeremony> = Object.freeze(
  new Set<WebCeremony>([
    'PASSWORD_LOGIN',
    'PASSWORD_RECOVERY',
    'ACCOUNT_SETUP',
    'MFA_ENROLL',
    'MFA_VERIFY',
    'MFA_REPLACE',
    'ELEVATE',
  ]),
) as ReadonlySet<WebCeremony>;

/**
 * The frozen enabled set for provider ceremonies. Empty by owner decision; a
 * test may inject another set into the provider flow, production code cannot.
 */
export const ENABLED_PROVIDER_CEREMONIES: ReadonlySet<ProviderCeremony> =
  Object.freeze(
    new Set<ProviderCeremony>(
      PROVIDER_CEREMONIES.filter((c) => RELEASE_1_WEB_CEREMONIES.has(c)),
    ),
  ) as ReadonlySet<ProviderCeremony>;

export function isProviderCeremony(value: unknown): value is ProviderCeremony {
  return (PROVIDER_CEREMONIES as readonly unknown[]).includes(value);
}

/** AUTH-CEREMONY-LIFETIMES and OPS-KEYS-001 values (milliseconds). */
export const CEREMONY_LIMITS = Object.freeze({
  /** Recovery link lifetime: 1800 s. */
  recoveryLinkMs: 1_800_000,
  /** Setup (invitation) link lifetime: three days, in milliseconds. */
  setupLinkMs: 259_200_000,
  /** Link issue limit: 3 per 3600 s per account and purpose. */
  issueLimit: 3,
  issueWindowMs: 3_600_000,
  /** Claim attempts per link. */
  claimAttempts: 3,
  /** Verification budget: 3 failures per 900 s per principal and purpose. */
  verifyLimit: 3,
  verifyWindowMs: 900_000,
  /** Provider ceremony attempt lifetime = login attempt (OPS-KEYS-001 300 s). */
  providerAttemptMs: 300_000,
  /** TOTP time step (RFC 6238 default; provider-side verification). */
  totpStepMs: 30_000,
  /** Pending MFA enrolment lifetime: bounded by the verification window. */
  enrolmentPendingMs: 900_000,
  /** Two TOTP factors on two devices or apps (Screen Requirements, MFA). */
  maxActiveFactors: 2,
});

export function linkLifetimeMs(ceremony: LinkCeremony): number {
  return ceremony === 'PASSWORD_RECOVERY'
    ? CEREMONY_LIMITS.recoveryLinkMs
    : CEREMONY_LIMITS.setupLinkMs;
}

/** Stored purpose tag of a link row (bff_ceremony_links.purpose). */
export function linkPurpose(ceremony: LinkCeremony): 'RECOVERY' | 'SETUP' {
  return ceremony === 'PASSWORD_RECOVERY' ? 'RECOVERY' : 'SETUP';
}

/** Verification budget purposes (bff_ceremony_failures.purpose). */
export const BUDGET_PURPOSES = [
  'MFA_ENROLL',
  'MFA_REPLACE',
  'ELEVATE_ROLE_GRANT',
  'ELEVATE_FACTOR_CHANGE',
  'ELEVATE_TENANT_LIFECYCLE',
] as const;
export type BudgetPurpose = (typeof BUDGET_PURPOSES)[number];

/** Spec copy (Screen Requirements, Recovery and setup). Uniform for every input. */
export const IDENTITY_OPAQUE_MESSAGE =
  'If this address can sign in, we sent a link.';
export const LINK_INVALID_MESSAGE =
  'This link is invalid or has expired. Ask your administrator for a new invitation.';
export const LINK_COMPLETED_MESSAGE =
  'Your password is set. Sign in with your new password.';
