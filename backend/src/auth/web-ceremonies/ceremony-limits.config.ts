import {
  IDENTITY_CEREMONY_ENV,
  IdentityCeremonyConfigError,
  parseIdentityCeremonyConfig,
} from '../../identity/identity-ceremony.config';
import type { LinkCeremony } from './ceremony-catalogue';

/**
 * Feature 05 FR-013 (BP-IDENTITY-RECOVERY-001, AUTH-CEREMONY-LIFETIMES,
 * OWNER-IDENTITY-001): the BFF web-ceremony link and verification-budget
 * values are configuration, calibrated only on staging measurements, never
 * code defaults. The variable names are the ones the owner decision
 * AUTH-CEREMONY-LIFETIMES records: BFF_RECOVERY_LINK_SECONDS plus the
 * BFF_SETUP_LINK_SECONDS, BFF_CEREMONY_ISSUE_*, BFF_CEREMONY_CLAIM_ATTEMPTS and
 * BFF_VERIFICATION_* values already validated by
 * identity/identity-ceremony.config.ts (which also refuses a setup link that
 * outlives the invitation expiry).
 *
 * A missing or malformed value yields null; the link and budget stores then
 * refuse every operation with the generic unavailable error (fail closed),
 * before any row is written. Nothing is defaulted here.
 */
export const BFF_RECOVERY_LINK_ENV = 'BFF_RECOVERY_LINK_SECONDS';

/**
 * Every variable this reader requires, by value key. It is the one list: the
 * self-host deploy tests (deploy/selfhost/tests/ceremony-settings.test.mjs)
 * read this map to check that the staging generator, the compose files and
 * the .env template carry each name, so the deployment cannot drift from it.
 */
export const WEB_CEREMONY_ENV = {
  recoveryLinkSeconds: BFF_RECOVERY_LINK_ENV,
  ...IDENTITY_CEREMONY_ENV,
} as const;

export interface WebCeremonyLimits {
  readonly recoveryLinkMs: number;
  readonly setupLinkMs: number;
  /** Link issues per account and purpose within issueWindowMs. */
  readonly issueLimit: number;
  readonly issueWindowMs: number;
  /** Claim attempts per link. */
  readonly claimAttempts: number;
  /** Failed verifications per principal and purpose within verifyWindowMs. */
  readonly verifyLimit: number;
  readonly verifyWindowMs: number;
}

type Env = Readonly<Record<string, string | undefined>>;

/** Same bounds as the identity ceremony configuration: 1..30 days. */
const MAX_SECONDS = 30 * 24 * 60 * 60;

function recoveryLinkSeconds(env: Env): number | null {
  const raw = env[BFF_RECOVERY_LINK_ENV]?.trim();
  if (raw === undefined || !/^[1-9][0-9]{0,9}$/.test(raw)) return null;
  const value = Number(raw);
  return value <= MAX_SECONDS ? value : null;
}

/** Parse every value from configuration; null when any is missing or invalid. */
export function loadWebCeremonyLimits(env: Env): WebCeremonyLimits | null {
  const recovery = recoveryLinkSeconds(env);
  if (recovery === null) return null;
  try {
    const shared = parseIdentityCeremonyConfig(env);
    return Object.freeze({
      recoveryLinkMs: recovery * 1000,
      setupLinkMs: shared.setupLinkSeconds * 1000,
      issueLimit: shared.ceremonyIssueLimit,
      issueWindowMs: shared.ceremonyIssueWindowSeconds * 1000,
      claimAttempts: shared.ceremonyClaimAttempts,
      verifyLimit: shared.verificationLimit,
      verifyWindowMs: shared.verificationWindowSeconds * 1000,
    });
  } catch (error) {
    if (error instanceof IdentityCeremonyConfigError) return null;
    throw error;
  }
}

/** Lifetime of a recovery or setup link under the configured limits. */
export function linkLifetimeMs(
  ceremony: LinkCeremony,
  limits: WebCeremonyLimits,
): number {
  return ceremony === 'PASSWORD_RECOVERY'
    ? limits.recoveryLinkMs
    : limits.setupLinkMs;
}
