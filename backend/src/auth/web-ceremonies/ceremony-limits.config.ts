import {
  IDENTITY_CEREMONY_ENV,
  IdentityCeremonyConfigError,
  parseIdentityCeremonyConfig,
} from '../../identity/identity-ceremony.config';
import { BffConfigError } from '../bff-config.helper';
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
 * An ABSENT value yields null; the link and budget stores then refuse every
 * operation with the generic unavailable error (fail closed), before any row
 * is written. A PRESENT value that is not a positive integer, exceeds 30 days,
 * or lies outside the AUTH-CEREMONY-LIFETIMES bounds below refuses at boot
 * with WebCeremonyConfigError naming only that variable. Nothing is defaulted.
 */
export const BFF_RECOVERY_LINK_ENV = 'BFF_RECOVERY_LINK_SECONDS';

/**
 * Every variable this reader requires, by value key. It is the one list: the
 * self-host deploy tests (deploy/selfhost/tests/ceremony-reader-env.mjs) read
 * this map to check that the staging generator, the compose files and the
 * .env template carry each name, so the deployment cannot drift from it.
 */
export const WEB_CEREMONY_ENV = {
  recoveryLinkSeconds: BFF_RECOVERY_LINK_ENV,
  ...IDENTITY_CEREMONY_ENV,
} as const;

export type WebCeremonyEnvKey = keyof typeof WEB_CEREMONY_ENV;

/**
 * AUTH-CEREMONY-LIFETIMES staging bounds (deny by default): "recovery up to
 * 3600", "claim attempts up to 5", "never verification above 5 per 15
 * minutes" (at most 5 failures, counted over a window of at least 15
 * minutes). "never setup above the invitation expiry" is the identity
 * reader's cross-check. The decision states no bound for the issuance limit,
 * the issuance window or the invitation expiry, so none is added here.
 */
export const WEB_CEREMONY_BOUNDS: Readonly<
  Partial<
    Record<WebCeremonyEnvKey, { readonly min?: number; readonly max?: number }>
  >
> = Object.freeze({
  recoveryLinkSeconds: Object.freeze({ max: 60 * 60 }),
  ceremonyClaimAttempts: Object.freeze({ max: 5 }),
  verificationLimit: Object.freeze({ max: 5 }),
  verificationWindowSeconds: Object.freeze({ min: 15 * 60 }),
});

/** A present ceremony value refused at boot; names the variable, never a value. */
export class WebCeremonyConfigError extends BffConfigError {
  constructor(readonly variable: string) {
    super([variable]);
    this.name = 'WebCeremonyConfigError';
  }
}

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

const rawValue = (env: Env, key: WebCeremonyEnvKey) =>
  env[WEB_CEREMONY_ENV[key]]?.trim() ?? '';

/** Refuse a present value that is malformed or outside its bound. */
function checkPresent(env: Env, key: WebCeremonyEnvKey): void {
  const raw = rawValue(env, key);
  const value = Number(raw);
  const bound = WEB_CEREMONY_BOUNDS[key];
  if (
    !/^[1-9][0-9]{0,9}$/.test(raw) ||
    value > MAX_SECONDS ||
    (bound?.max !== undefined && value > bound.max) ||
    (bound?.min !== undefined && value < bound.min)
  ) {
    throw new WebCeremonyConfigError(WEB_CEREMONY_ENV[key]);
  }
}

/**
 * Parse every value from configuration. Throws WebCeremonyConfigError for a
 * present invalid value; null when every present value is valid but one is
 * absent.
 */
export function loadWebCeremonyLimits(env: Env): WebCeremonyLimits | null {
  const keys = Object.keys(WEB_CEREMONY_ENV) as WebCeremonyEnvKey[];
  const present = keys.filter((key) => rawValue(env, key) !== '');
  for (const key of present) checkPresent(env, key);
  if (present.length !== keys.length) return null;
  try {
    const shared = parseIdentityCeremonyConfig(env);
    return Object.freeze({
      recoveryLinkMs: Number(rawValue(env, 'recoveryLinkSeconds')) * 1000,
      setupLinkMs: shared.setupLinkSeconds * 1000,
      issueLimit: shared.ceremonyIssueLimit,
      issueWindowMs: shared.ceremonyIssueWindowSeconds * 1000,
      claimAttempts: shared.ceremonyClaimAttempts,
      verifyLimit: shared.verificationLimit,
      verifyWindowMs: shared.verificationWindowSeconds * 1000,
    });
  } catch (error) {
    // Every value is present and individually valid here, so this is the
    // cross-check (setup link outliving the invitation).
    if (error instanceof IdentityCeremonyConfigError) {
      throw new WebCeremonyConfigError(IDENTITY_CEREMONY_ENV[error.key]);
    }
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
