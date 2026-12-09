import * as Joi from 'joi';
import { supabaseVerificationConfig } from './auth/supabase-verification-config.helper';
import { bffEnvConfig, loadBffConfig } from './auth/bff-config.helper';
import { PAYROLL_LIMIT_KEYS } from './staff/payroll/payroll-limits';
import {
  ceremoniesFlag,
  webCeremoniesEnvConfig,
} from './auth/web-ceremonies/ceremony-config.helper';
import {
  assertJwksValidationPermitted,
  jwksValidationEnvConfig,
} from './auth/jwks-validation-flag.helper';
import { captureValidatedSecrets } from './config/validated-secrets';
import { assertPreGateCoversLoginAddressBudget } from './common/guards/login-address-ceiling.helper';
import { assertLoginBudgetOrdering } from './common/guards/login-budget-boot.helper';

const schema = Joi.object<Record<string, unknown>>({
  DATABASE_URL: Joi.string().required(),
  ...supabaseVerificationConfig,
  ...bffEnvConfig,
  ...webCeremoniesEnvConfig,
  ...jwksValidationEnvConfig,
  SUPABASE_SERVICE_ROLE_KEY: Joi.string().required(),
  ENCRYPTION_KEY: Joi.string().required(),
  // FR-005 / O-26-1: the cursor MAC key is dedicated and always required; the
  // provider JWT secret is never a fallback root (overrides the conditional
  // rule spread from supabaseVerificationConfig above).
  EVENT_FEED_CURSOR_SECRET: Joi.string().required(),
  // FR-005 overlap: end of the bounded window in which a legacy raw-root
  // digest is still accepted on verification. Unset means closed.
  PURPOSE_KEY_LEGACY_DIGEST_UNTIL: Joi.string().isoDate(),
  FRONTEND_URL: Joi.string().required(),
  // No default (INV-SEC-057): @nestjs/config writes validated values back into
  // process.env, so a 'development' default turned an unset NODE_ENV into dev mode.
  NODE_ENV: Joi.string().valid('development', 'production', 'test'),
  PORT: Joi.number().default(3000),
  ...PAYROLL_LIMIT_KEYS,
});

/**
 * ConfigModule `validate` hook (INV-SEC-035). Joi's ValidationError carries the
 * whole environment in `_original` and `details[].context.value`, so it is
 * never thrown: only plain Errors whose text names variables reach the caller.
 */
export function validateAppEnv(
  env: Record<string, unknown>,
): Record<string, unknown> {
  const result: Joi.ValidationResult<Record<string, unknown>> = schema.validate(
    env,
    { abortEarly: false, allowUnknown: true },
  );
  if (result.error) {
    throw new Error(`Config validation error: ${result.error.message}`);
  }
  const value = result.value;
  // Only strings can reach here from process.env; loadBffConfig reads BFF names.
  loadBffConfig(env as Record<string, string | undefined>);
  // Feature 42: a malformed BFF_CEREMONIES_ENABLED refuses boot.
  ceremoniesFlag(env as Record<string, string | undefined>);
  // INV-SEC-080: a release pre-gate per-address budget tighter than the
  // configured login address budget refuses boot (fail closed, names only).
  assertPreGateCoversLoginAddressBudget(
    env as Record<string, string | undefined>,
  );
  // INV-SEC-123: an address/source rate at or above its global rate would
  // refuse every sign-in; production refuses to boot, development warns.
  assertLoginBudgetOrdering(env as Record<string, string | undefined>);
  // F4 / AUTH-006: dual-validation is never permitted in a release-restricted runtime.
  assertJwksValidationPermitted(env as Record<string, string | undefined>);
  // FR-020: helpers read secrets only through this validated capture.
  captureValidatedSecrets(value);
  return value;
}
