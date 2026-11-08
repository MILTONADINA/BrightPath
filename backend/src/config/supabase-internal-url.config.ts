import Joi from 'joi';

const internalUrlSchema = Joi.string().uri({ scheme: ['http', 'https'] });

/**
 * Optional server-side Supabase origin (SUPABASE_INTERNAL_URL). Used by
 * SupabaseService for the backend's own REST calls when set; SUPABASE_URL
 * stays the public origin for issuer checks and everything else. Unset or
 * empty means "use SUPABASE_URL", so existing deployments are unchanged.
 *
 * Pass it the origin only (for example http://api-gw:8000): supabase-js appends
 * /rest/v1 itself. The value is never echoed in the error (INV-SEC-035).
 */
export function resolveSupabaseInternalUrl(
  value: string | undefined,
): string | undefined {
  if (!value) {
    return undefined;
  }
  if (internalUrlSchema.validate(value).error) {
    throw new Error(
      'Config validation error: SUPABASE_INTERNAL_URL must be an http or https URL',
    );
  }
  return value;
}
