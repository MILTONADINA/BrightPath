/**
 * BPA-SESSION-CUSTODY - versioned security profile and activation comparison
 * (FR-004, FR-005, US-34.2). Non-activating, pure.
 *
 * Every algorithm, lifetime, rotation window and abuse limit is read from
 * configuration (environment variables named below) and compared with ONE
 * approved security_profile_versions row. There are NO compiled defaults here:
 * the OPS-KEYS-001 values (idle 3600 s, absolute 43200 s, login 300 s,
 * refresh 30 s, provider timeout 10000 ms) are profile data inserted by an
 * operator, never constants in code.
 *
 * Activation fails on: an unbound constant (a parameter with no approved
 * profile entry, or one that was compiled in), a value outside the approved
 * set, a missing configured value, an unknown key in the profile, and any
 * required provider feature without project evidence.
 *
 * Spec: features/feature-34-session-custody.md (FR-004, FR-005).
 */

/** Closed catalogue: parameter key -> environment variable that configures it. */
export const SECURITY_PARAMETER_ENV = {
  'bff.session.idle_seconds': 'BFF_IDLE_TIMEOUT_SECONDS',
  'bff.session.absolute_seconds': 'BFF_ABSOLUTE_TIMEOUT_SECONDS',
  'bff.session.login_attempt_seconds': 'BFF_LOGIN_ATTEMPT_SECONDS',
  'bff.session.refresh_attempt_seconds': 'BFF_REFRESH_ATTEMPT_SECONDS',
  'bff.provider.timeout_ms': 'BFF_PROVIDER_TIMEOUT_MS',
  // AUTH-CEREMONY-LIFETIMES names, the ones the BFF ceremony reader
  // (auth/web-ceremonies/ceremony-limits.config.ts) reads: one vocabulary.
  'bff.ceremony.recovery_link_seconds': 'BFF_RECOVERY_LINK_SECONDS',
  'bff.ceremony.setup_link_seconds': 'BFF_SETUP_LINK_SECONDS',
  'bff.ceremony.issue_limit': 'BFF_CEREMONY_ISSUE_LIMIT',
  'bff.ceremony.claim_attempts': 'BFF_CEREMONY_CLAIM_ATTEMPTS',
  'auth.login.identifier_limit': 'AUTH_LOGIN_IDENTIFIER_LIMIT',
  'auth.login.identifier_window_seconds':
    'AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS',
  'auth.login.address_limit_per_minute': 'AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE',
  'auth.login.global_limit_per_minute': 'AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE',
  'auth.ceremony.identifier_limit': 'AUTH_CEREMONY_IDENTIFIER_LIMIT',
  'auth.ceremony.identifier_window_seconds':
    'AUTH_CEREMONY_IDENTIFIER_WINDOW_SECONDS',
  'auth.ceremony.address_limit_per_minute':
    'AUTH_CEREMONY_ADDRESS_LIMIT_PER_MINUTE',
} as const;

export type SecurityParameterKey = keyof typeof SECURITY_PARAMETER_ENV;
export const SECURITY_PARAMETER_KEYS = Object.keys(
  SECURITY_PARAMETER_ENV,
) as SecurityParameterKey[];

export type ParameterValue = string | number;

/** One approved entry: an explicit set, or an inclusive numeric range. */
export type ProfileEntryRule =
  | { readonly allowed: readonly ParameterValue[] }
  | { readonly min: number; readonly max: number };

export interface SecurityProfileParameters {
  readonly entries: Readonly<Record<string, ProfileEntryRule>>;
  readonly required_provider_features: readonly string[];
}

export interface SecurityProfileVersion {
  readonly profileId: string;
  readonly version: number;
  readonly parameters: SecurityProfileParameters;
  readonly evidenceMaxAgeSeconds: number;
}

export type ProfileParseResult =
  | { readonly ok: true; readonly parameters: SecurityProfileParameters }
  | { readonly ok: false; readonly errors: readonly string[] };

const KNOWN = new Set<string>(SECURITY_PARAMETER_KEYS);
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isValue = (v: unknown): v is ParameterValue =>
  typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v));

function parseRule(key: string, raw: unknown, errors: string[]) {
  if (!isObject(raw)) return void errors.push(`entry_not_object:${key}`);
  const fields = Object.keys(raw).sort().join(',');
  if (fields === 'allowed') {
    const allowed = raw.allowed;
    if (!Array.isArray(allowed) || allowed.length === 0) {
      return void errors.push(`entry_allowed_empty:${key}`);
    }
    if (!allowed.every(isValue)) {
      return void errors.push(`entry_allowed_invalid:${key}`);
    }
    return;
  }
  if (fields === 'max,min') {
    const { min, max } = raw;
    if (typeof min !== 'number' || typeof max !== 'number' || min > max) {
      errors.push(`entry_range_invalid:${key}`);
    }
    return;
  }
  errors.push(`entry_shape_unknown:${key}`);
}

/** Closed-schema parse (BP-JSON-EXTENSION-BOUNDARY-001): unknown key = rejected. */
export function parseSecurityProfileParameters(
  raw: unknown,
): ProfileParseResult {
  const errors: string[] = [];
  if (!isObject(raw)) return { ok: false, errors: ['parameters_not_object'] };
  for (const top of Object.keys(raw)) {
    if (top !== 'entries' && top !== 'required_provider_features') {
      errors.push(`unknown_top_level_key:${top}`);
    }
  }
  const entries = raw.entries;
  const features = raw.required_provider_features;
  if (!isObject(entries)) errors.push('entries_not_object');
  else {
    for (const [key, rule] of Object.entries(entries)) {
      if (!KNOWN.has(key)) errors.push(`unknown_parameter:${key}`);
      else parseRule(key, rule, errors);
    }
  }
  if (
    !Array.isArray(features) ||
    !features.every((f) => typeof f === 'string')
  ) {
    errors.push('required_provider_features_invalid');
  }
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    parameters: raw as unknown as SecurityProfileParameters,
  };
}

export interface EffectiveParameter {
  readonly value: ParameterValue | null;
  /** 'env' = configured; 'compiled' = a constant in code (always unbound). */
  readonly origin: 'env' | 'compiled' | 'unset';
}

export type EffectiveSecurityConfig = Readonly<
  Partial<Record<SecurityParameterKey, EffectiveParameter>>
>;

/** Reads the catalogue from the environment. Missing stays null: no default. */
export function readEffectiveSecurityParameters(
  env: Record<string, string | undefined>,
): EffectiveSecurityConfig {
  const out: Partial<Record<SecurityParameterKey, EffectiveParameter>> = {};
  for (const key of SECURITY_PARAMETER_KEYS) {
    const raw = env[SECURITY_PARAMETER_ENV[key]];
    if (raw === undefined || raw === '') {
      out[key] = { value: null, origin: 'unset' };
    } else {
      out[key] = {
        value: /^-?\d+$/.test(raw) ? Number(raw) : raw,
        origin: 'env',
      };
    }
  }
  return out;
}
