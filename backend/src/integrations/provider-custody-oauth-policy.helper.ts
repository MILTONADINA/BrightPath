/**
 * BPB-PROVIDER-CUSTODY - pure delegated-OAuth ceremony policy (INV-SEC-023).
 *
 * Generates and verifies the single-use, time-bounded start record binding
 * principal, tenant, school, provider, purpose, exact redirect and return
 * browser; derives `state`, nonce and a PKCE S256 pair. No Prisma, no Nest,
 * no network; callers pass `now` and persist only HASHES of state/browser/
 * redirect plus an encrypted verifier reference.
 *
 * Spec: features/feature-73-provider-custody.md FR-001..FR-004.
 */
import { createHash, randomBytes, timingSafeEqual } from 'crypto';

/** Start records live 10 minutes (spec: "short TTL"). */
export const OAUTH_START_TTL_MS = 10 * 60 * 1000;
/** Start records are purged 24 hours after expiry (NFR Retention). */
export const OAUTH_START_PURGE_AFTER_MS = 24 * 60 * 60 * 1000;

/** Identity-opaque refusal code (API Requirements: OAUTH_STATE_INVALID). */
export const OAUTH_STATE_INVALID_CODE = 'INTEGRATION.OAUTH.STATE_INVALID';

export type OAuthRefusalReason =
  | 'missing'
  | 'consumed'
  | 'expired'
  | 'principal'
  | 'tenant'
  | 'browser'
  | 'redirect';

export interface OAuthCeremonySecrets {
  state: string;
  nonce: string;
  pkce_verifier: string;
  pkce_challenge: string;
  pkce_method: 'S256';
}

export interface OAuthStartBinding {
  tenant_id: string;
  organization_id: string | null;
  principal_id: string;
  provider: string;
  purpose: string;
  redirect_uri: string;
  browser_binding: string;
}

/** Persisted shape (hashes only; verifier is stored encrypted elsewhere). */
export interface OAuthStartRecordFacts {
  tenant_id: string;
  organization_id: string | null;
  principal_id: string;
  provider: string;
  purpose: string;
  redirect_hash: string;
  state_hash: string;
  browser_binding_hash: string;
  expires_at: Date;
  consumed_at: Date | null;
}

export interface OAuthCallbackFacts {
  tenant_id: string;
  principal_id: string;
  redirect_uri: string;
  browser_binding: string;
}

function b64url(buf: Buffer): string {
  return buf.toString('base64url');
}

/** SHA-256 hex digest used for every persisted ceremony value. */
export function ceremonyHash(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/** FR-001: fresh 256-bit state, nonce and RFC 7636 S256 PKCE pair. */
export function generateCeremonySecrets(
  rand: (n: number) => Buffer = randomBytes,
): OAuthCeremonySecrets {
  const pkce_verifier = b64url(rand(32));
  return {
    state: b64url(rand(32)),
    nonce: b64url(rand(32)),
    pkce_verifier,
    pkce_challenge: b64url(
      createHash('sha256').update(pkce_verifier, 'ascii').digest(),
    ),
    pkce_method: 'S256',
  };
}

/** FR-001: the record to persist for a binding + generated secrets. */
export function buildStartRecord(
  binding: OAuthStartBinding,
  secrets: OAuthCeremonySecrets,
  now: Date,
): OAuthStartRecordFacts {
  return {
    tenant_id: binding.tenant_id,
    organization_id: binding.organization_id,
    principal_id: binding.principal_id,
    provider: binding.provider,
    purpose: binding.purpose,
    redirect_hash: ceremonyHash(binding.redirect_uri),
    state_hash: ceremonyHash(secrets.state),
    browser_binding_hash: ceremonyHash(binding.browser_binding),
    expires_at: new Date(now.getTime() + OAUTH_START_TTL_MS),
    consumed_at: null,
  };
}

function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * FR-002: verify a callback against its start record BEFORE any provider
 * call. Authority is re-derived from the current principal (never from the
 * `state` payload). Returns null when admitted, else the refusal reason.
 */
export function verifyCallback(
  record: OAuthStartRecordFacts | null,
  callback: OAuthCallbackFacts,
  now: Date,
): OAuthRefusalReason | null {
  if (!record) return 'missing';
  if (record.consumed_at) return 'consumed';
  if (record.expires_at.getTime() <= now.getTime()) return 'expired';
  if (record.tenant_id !== callback.tenant_id) return 'tenant';
  if (record.principal_id !== callback.principal_id) return 'principal';
  if (
    !sameHash(
      record.browser_binding_hash,
      ceremonyHash(callback.browser_binding),
    )
  ) {
    return 'browser';
  }
  if (!sameHash(record.redirect_hash, ceremonyHash(callback.redirect_uri))) {
    return 'redirect';
  }
  return null;
}

// --------------------------------------------------- token non-disclosure

/** Field names that must never appear in an API body, URL or log (FR-003). */
export const PROVIDER_SECRET_FIELD_PATTERN =
  /^(access_token|refresh_token|id_token|accesstoken|refreshtoken|code|authorization_code|code_verifier|pkce_verifier|client_secret|state|nonce|config_encrypted|oauth_token_encrypted|pkce_ref)$/i;

/**
 * FR-003: true when a response/log payload carries any secret-bearing key at
 * any depth. Used by controllers' projection assertions and the canary test.
 */
export function containsProviderSecret(value: unknown, depth = 0): boolean {
  if (depth > 8 || value === null || typeof value !== 'object') return false;
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (PROVIDER_SECRET_FIELD_PATTERN.test(k)) return true;
    if (containsProviderSecret(v, depth + 1)) return true;
  }
  return false;
}

// ------------------------------------------------ browser-SDK exceptions

/**
 * FR-004: a provider that needs a browser SDK or public capability is NOT
 * accommodated by widening FR-003. It needs a separately accepted contract
 * (O-73-2: an accepted ADR for that provider) naming every boundary below.
 */
export interface BrowserSdkExceptionContract {
  provider: string;
  accepted_adr_ref: string | null;
  minimum_authority: string[];
  allowed_origin: string;
  max_lifetime_seconds: number;
  effect: string;
  recovery: string;
  /** Must be false: the exception never returns a delegated token. */
  exposes_delegated_token: boolean;
}

/**
 * No browser-SDK exception is accepted today (O-73-2). The registry is empty
 * and adding one requires an accepted ADR in the same reviewed change.
 */
export const ACCEPTED_BROWSER_SDK_EXCEPTIONS: readonly BrowserSdkExceptionContract[] =
  [];

/** FR-004: admit a browser-side provider capability only via a full contract. */
export function browserSdkExceptionAdmits(
  provider: string,
  registry: readonly BrowserSdkExceptionContract[] = ACCEPTED_BROWSER_SDK_EXCEPTIONS,
): boolean {
  const c = registry.find((r) => r.provider === provider);
  if (!c) return false;
  return (
    !!c.accepted_adr_ref &&
    c.minimum_authority.length > 0 &&
    /^https:\/\//.test(c.allowed_origin) &&
    c.max_lifetime_seconds > 0 &&
    c.max_lifetime_seconds <= 3600 &&
    !!c.effect &&
    !!c.recovery &&
    c.exposes_delegated_token === false
  );
}
