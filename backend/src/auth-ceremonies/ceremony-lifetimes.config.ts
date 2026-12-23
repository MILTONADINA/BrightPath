/**
 * FR-013 (AUTH-CEREMONY-LIFETIMES, OWNER-IDENTITY-001): ceremony lifetimes and
 * budgets are configuration only, calibrated on staging measurements. There are
 * NO code defaults: a missing or malformed value leaves the ceremonies
 * unavailable (fail closed) rather than falling back to an invented number.
 *
 * Release-1 approved profile values are set in the environment, not here.
 * The setup-link ttl equals the invitation expiry. Issuance, claim and
 * verification budgets are small positive integers over a one-hour issuance
 * window and a fifteen-minute verification window.
 * The per-source and global ceilings (O-05-3, J-C22) and the keyed-hash key are
 * also configuration. Key material is referenced by variable NAME only; this
 * module never logs or echoes a value, and errors name variables only.
 */
import { WEB_CEREMONY_BOUNDS } from '../auth/web-ceremonies/ceremony-bounds.config';

export interface CeremonyConfig {
  recoveryLinkTtlSeconds: number;
  setupLinkTtlSeconds: number;
  issuanceLimit: number;
  issuanceWindowSeconds: number;
  claimAttempts: number;
  verificationLimit: number;
  verificationWindowSeconds: number;
  sourceLimit: number;
  globalLimit: number;
  /** Raw key bytes for keyed hashes of tokens and identifiers. Never serialize. */
  hashKey: Buffer;
}

export type CeremonyConfigResult =
  | { ok: true; config: CeremonyConfig }
  | { ok: false; invalid: readonly string[] };

type Env = Readonly<Record<string, string | undefined>>;

const POSITIVE_INT = /^[1-9][0-9]{0,8}$/;
const BASE64URL = /^[A-Za-z0-9_-]+$/;
const MIN_KEY_BYTES = 32;

export const CEREMONY_CONFIG_VARIABLES = [
  'AUTH_RECOVERY_LINK_TTL_SECONDS',
  'AUTH_SETUP_LINK_TTL_SECONDS',
  'AUTH_CEREMONY_ISSUANCE_LIMIT',
  'AUTH_CEREMONY_ISSUANCE_WINDOW_SECONDS',
  'AUTH_CEREMONY_CLAIM_ATTEMPTS',
  'AUTH_CEREMONY_VERIFICATION_LIMIT',
  'AUTH_CEREMONY_VERIFICATION_WINDOW_SECONDS',
  'AUTH_CEREMONY_SOURCE_LIMIT',
  'AUTH_CEREMONY_GLOBAL_LIMIT',
] as const;

export const CEREMONY_HASH_KEY_VARIABLE = 'AUTH_CEREMONY_HASH_KEY';

/**
 * SEC-105: outer ceilings for the per-source and platform-wide counts of one
 * window. Provisional until an owner approves calibrated values; they refuse,
 * never clamp. Local to the native reader: the BFF has no such setting.
 */
const MAX_SOURCE_LIMIT = 10_000;
const MAX_GLOBAL_LIMIT = 100_000;

function int(env: Env, name: string, bad: string[], max?: number): number {
  const raw = env[name];
  if (
    raw === undefined ||
    !POSITIVE_INT.test(raw) ||
    (max !== undefined && Number(raw) > max)
  ) {
    bad.push(name);
    return 0;
  }
  return Number(raw);
}

function key(env: Env, bad: string[]): Buffer {
  const raw = env[CEREMONY_HASH_KEY_VARIABLE];
  if (raw === undefined || !BASE64URL.test(raw)) {
    bad.push(CEREMONY_HASH_KEY_VARIABLE);
    return Buffer.alloc(0);
  }
  const bytes = Buffer.from(raw, 'base64url');
  if (bytes.length < MIN_KEY_BYTES) bad.push(CEREMONY_HASH_KEY_VARIABLE);
  return bytes;
}

export function loadCeremonyConfig(env: Env): CeremonyConfigResult {
  const bad: string[] = [];
  const config: CeremonyConfig = {
    recoveryLinkTtlSeconds: int(env, 'AUTH_RECOVERY_LINK_TTL_SECONDS', bad),
    setupLinkTtlSeconds: int(env, 'AUTH_SETUP_LINK_TTL_SECONDS', bad),
    issuanceLimit: int(
      env,
      'AUTH_CEREMONY_ISSUANCE_LIMIT',
      bad,
      WEB_CEREMONY_BOUNDS.ceremonyIssueLimit?.max,
    ),
    issuanceWindowSeconds: int(
      env,
      'AUTH_CEREMONY_ISSUANCE_WINDOW_SECONDS',
      bad,
    ),
    claimAttempts: int(
      env,
      'AUTH_CEREMONY_CLAIM_ATTEMPTS',
      bad,
      WEB_CEREMONY_BOUNDS.ceremonyClaimAttempts?.max,
    ),
    verificationLimit: int(
      env,
      'AUTH_CEREMONY_VERIFICATION_LIMIT',
      bad,
      WEB_CEREMONY_BOUNDS.verificationLimit?.max,
    ),
    verificationWindowSeconds: int(
      env,
      'AUTH_CEREMONY_VERIFICATION_WINDOW_SECONDS',
      bad,
    ),
    sourceLimit: int(env, 'AUTH_CEREMONY_SOURCE_LIMIT', bad, MAX_SOURCE_LIMIT),
    globalLimit: int(env, 'AUTH_CEREMONY_GLOBAL_LIMIT', bad, MAX_GLOBAL_LIMIT),
    hashKey: key(env, bad),
  };
  if (bad.length > 0) return { ok: false, invalid: bad };
  return { ok: true, config: Object.freeze(config) };
}

export type CeremonyPurpose = 'recovery' | 'setup';

export function ceremonyTtlSeconds(
  config: CeremonyConfig,
  purpose: CeremonyPurpose,
): number {
  return purpose === 'recovery'
    ? config.recoveryLinkTtlSeconds
    : config.setupLinkTtlSeconds;
}
