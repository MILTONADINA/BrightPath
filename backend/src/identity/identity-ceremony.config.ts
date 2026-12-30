import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { WEB_CEREMONY_BOUNDS } from '../auth/web-ceremonies/ceremony-bounds.config';

/**
 * FR-025 (AUTH-CEREMONY-LIFETIMES): ceremony lifetimes and budgets come from
 * reviewed configuration, never from code constants. This module is the only
 * reader. A missing or malformed value refuses the ceremony (fail closed) with
 * IDENTITY.CONFIG.UNAVAILABLE; nothing is defaulted here, so the reviewed
 * values recorded under AUTH-CEREMONY-LIFETIMES live only in the deployment
 * configuration.
 *
 * `identity-FR-025.spec.ts` fails if a backend source file holds a
 * literal that duplicates one of these lifetimes.
 */

export const IDENTITY_CEREMONY_ENV = {
  invitationExpirySeconds: 'BFF_INVITATION_EXPIRY_SECONDS',
  setupLinkSeconds: 'BFF_SETUP_LINK_SECONDS',
  ceremonyIssueLimit: 'BFF_CEREMONY_ISSUE_LIMIT',
  ceremonyIssueWindowSeconds: 'BFF_CEREMONY_ISSUE_WINDOW_SECONDS',
  ceremonyClaimAttempts: 'BFF_CEREMONY_CLAIM_ATTEMPTS',
  verificationLimit: 'BFF_VERIFICATION_LIMIT',
  verificationWindowSeconds: 'BFF_VERIFICATION_WINDOW_SECONDS',
} as const;

export type IdentityCeremonyKey = keyof typeof IDENTITY_CEREMONY_ENV;
export type IdentityCeremonyConfig = Readonly<
  Record<IdentityCeremonyKey, number>
>;

/** Upper sanity bound: no ceremony lifetime or budget may exceed 30 days. */
const MAX_VALUE = 30 * 24 * 60 * 60;

export class IdentityCeremonyConfigError extends Error {
  constructor(readonly key: IdentityCeremonyKey) {
    // The variable name only; the raw value is never echoed.
    super(`Ceremony configuration ${IDENTITY_CEREMONY_ENV[key]} is invalid`);
  }
}

function readPositiveInt(
  env: Readonly<Record<string, string | undefined>>,
  key: IdentityCeremonyKey,
): number {
  const raw = env[IDENTITY_CEREMONY_ENV[key]];
  if (raw === undefined || !/^[1-9][0-9]{0,9}$/.test(raw.trim())) {
    throw new IdentityCeremonyConfigError(key);
  }
  const value = Number(raw.trim());
  const bound = WEB_CEREMONY_BOUNDS[key];
  if (
    !Number.isSafeInteger(value) ||
    value > MAX_VALUE ||
    (bound?.max !== undefined && value > bound.max) ||
    (bound?.min !== undefined && value < bound.min)
  ) {
    throw new IdentityCeremonyConfigError(key);
  }
  return value;
}

/**
 * Parse and cross-validate every ceremony value. The setup link may never
 * outlive the invitation it completes (FR-025).
 */
export function parseIdentityCeremonyConfig(
  env: Readonly<Record<string, string | undefined>>,
): IdentityCeremonyConfig {
  const out = {} as Record<IdentityCeremonyKey, number>;
  for (const key of Object.keys(
    IDENTITY_CEREMONY_ENV,
  ) as IdentityCeremonyKey[]) {
    out[key] = readPositiveInt(env, key);
  }
  if (out.setupLinkSeconds > out.invitationExpirySeconds) {
    throw new IdentityCeremonyConfigError('setupLinkSeconds');
  }
  return Object.freeze(out);
}

/** Operation-time read: an invalid configuration refuses before any write. */
export function requireIdentityCeremonyConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
): IdentityCeremonyConfig {
  try {
    return parseIdentityCeremonyConfig(env);
  } catch (error) {
    if (error instanceof IdentityCeremonyConfigError) {
      throw new DomainException(
        ErrorCode.IDENTITY_CONFIG_UNAVAILABLE,
        'This operation is temporarily unavailable.',
      );
    }
    throw error;
  }
}

/** The invitation expiry instant computed from configuration at issue time. */
export function invitationExpiresAt(
  issuedAt: Date,
  config: IdentityCeremonyConfig,
): Date {
  return new Date(issuedAt.getTime() + config.invitationExpirySeconds * 1000);
}
