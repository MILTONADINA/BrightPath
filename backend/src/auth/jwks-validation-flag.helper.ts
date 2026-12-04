/**
 * Feature 80 FR-009 / O-80-2: flag `auth.jwks_validation`.
 *
 * Token validation follows the provider's signing keys (JWKS). The legacy
 * shared-secret HS256 path exists only for a migrating environment inside a
 * dual-validation window, and is retired as a signing input before staging
 * (2026-11-24) by recorded decision:
 *
 * - `AUTH_JWKS_VALIDATION=enforce` or unset (default, F4 / AUTH-006): JWKS
 *   only; a configured SUPABASE_JWT_SECRET is ignored for verification.
 * - `AUTH_JWKS_VALIDATION=dual` (explicit, named opt-in for a non-release
 *   runtime): the legacy HS256 secret is admitted when configured, alongside
 *   JWKS. A release-restricted runtime (isReleaseRestrictedRuntime) refuses to
 *   boot with dual and, defence in depth, admits no HS256 secret at all.
 *
 * Any other value fails startup instead of silently choosing a mode.
 */
import Joi from 'joi';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';

export const AUTH_JWKS_VALIDATION_MODES = ['enforce', 'dual'] as const;
export type AuthJwksValidationMode =
  (typeof AUTH_JWKS_VALIDATION_MODES)[number];

export const jwksValidationEnvConfig = {
  AUTH_JWKS_VALIDATION: Joi.string().valid(...AUTH_JWKS_VALIDATION_MODES),
};

export function jwksValidationMode(
  raw: string | undefined = process.env.AUTH_JWKS_VALIDATION,
): AuthJwksValidationMode {
  if (raw === undefined || raw === '') return 'enforce';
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
  env: Readonly<Record<string, string | undefined>> = process.env,
): string | undefined {
  if (mode === 'enforce' || isReleaseRestrictedRuntime(env)) return undefined;
  return secret || undefined;
}

/** Boot assertion (fail closed): a release-restricted runtime must enforce. */
export function assertJwksValidationPermitted(
  env: Readonly<Record<string, string | undefined>>,
): void {
  if (
    jwksValidationMode(env.AUTH_JWKS_VALIDATION) !== 'enforce' &&
    isReleaseRestrictedRuntime(env)
  )
    throw new Error(
      'AUTH_JWKS_VALIDATION must be enforce (or unset) in a release-restricted runtime; refusing to boot',
    );
}
