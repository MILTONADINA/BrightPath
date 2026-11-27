/**
 * Feature 80 FR-009 / O-80-2: flag `auth.jwks_validation`.
 *
 * Token validation follows the provider's signing keys (JWKS). The legacy
 * shared-secret HS256 path exists only for a migrating environment inside a
 * dual-validation window, and is retired as a signing input before staging
 * (2026-11-24) by recorded decision:
 *
 * - `AUTH_JWKS_VALIDATION=enforce` (target): JWKS only; a configured
 *   SUPABASE_JWT_SECRET is ignored for verification.
 * - `AUTH_JWKS_VALIDATION=dual` or unset (rollback path): the legacy HS256
 *   secret is admitted when configured, alongside JWKS.
 *
 * Any other value fails startup instead of silently choosing a mode.
 */
import Joi from 'joi';

export const AUTH_JWKS_VALIDATION_MODES = ['enforce', 'dual'] as const;
export type AuthJwksValidationMode =
  (typeof AUTH_JWKS_VALIDATION_MODES)[number];

export const jwksValidationEnvConfig = {
  AUTH_JWKS_VALIDATION: Joi.string().valid(...AUTH_JWKS_VALIDATION_MODES),
};

export function jwksValidationMode(
  raw: string | undefined = process.env.AUTH_JWKS_VALIDATION,
): AuthJwksValidationMode {
  if (raw === undefined || raw === '') return 'dual';
  if ((AUTH_JWKS_VALIDATION_MODES as readonly string[]).includes(raw))
    return raw as AuthJwksValidationMode;
  throw new Error('AUTH_JWKS_VALIDATION must be enforce or dual');
}

/**
 * The HS256 verification secret admitted under the current mode, or undefined
 * when only provider signing keys may verify a token.
 */
export function admittedLegacyHs256Secret(
  secret: string | undefined,
  mode: AuthJwksValidationMode = jwksValidationMode(),
): string | undefined {
  if (mode === 'enforce') return undefined;
  return secret || undefined;
}
