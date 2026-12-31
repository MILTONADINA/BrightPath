/**
 * Feature 33 FR-031: a draft's parameters live in typed, bounded columns, not
 * in a JSON document. The same bounds are a CHECK on the drafts table.
 */
import {
  SECURITY_PARAMETER_KEYS,
  parseSecurityProfileParameters,
  type ProfileEntryRule,
  type SecurityProfileParameters,
} from './security-profile.helper';

export const SECURITY_PROFILE_LIMITS = {
  features: 32,
  featureLength: 64,
  valuesPerSetting: 32,
  /** The int4 ceiling of the columns. */
  number: 2147483647,
} as const;

const FEATURE_NAME = /^[A-Za-z0-9_.-]{1,64}$/;
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 0 &&
  value <= SECURITY_PROFILE_LIMITS.number;

export interface ProfileParameterColumns {
  range_settings: string[];
  range_minimums: number[];
  range_maximums: number[];
  allowed_settings: string[];
  allowed_values: number[];
  required_provider_features: string[];
}

export type ProfileColumnsResult =
  | {
      readonly ok: true;
      readonly parameters: SecurityProfileParameters;
      readonly columns: ProfileParameterColumns;
    }
  | { readonly ok: false; readonly errors: readonly string[] };

/** Feature 34's closed schema, then the storage bounds. */
export function parseBoundedProfileParameters(
  raw: unknown,
): ProfileColumnsResult {
  const parsed = parseSecurityProfileParameters(raw);
  if (!parsed.ok) return parsed;
  const { entries, required_provider_features: features } = parsed.parameters;
  const errors: string[] = [];
  const columns: ProfileParameterColumns = {
    range_settings: [],
    range_minimums: [],
    range_maximums: [],
    allowed_settings: [],
    allowed_values: [],
    required_provider_features: [...features],
  };
  for (const [setting, rule] of Object.entries(entries)) {
    if ('allowed' in rule) {
      const values = rule.allowed.filter(isNumber);
      if (values.length !== rule.allowed.length)
        errors.push(`entry_value_out_of_bounds:${setting}`);
      if (rule.allowed.length > SECURITY_PROFILE_LIMITS.valuesPerSetting)
        errors.push(`entry_allowed_too_long:${setting}`);
      for (const value of values) {
        columns.allowed_settings.push(setting);
        columns.allowed_values.push(value);
      }
    } else if (isNumber(rule.min) && isNumber(rule.max)) {
      columns.range_settings.push(setting);
      columns.range_minimums.push(rule.min);
      columns.range_maximums.push(rule.max);
    } else {
      errors.push(`entry_value_out_of_bounds:${setting}`);
    }
  }
  if (features.length > SECURITY_PROFILE_LIMITS.features)
    errors.push('required_provider_features_too_long');
  if (!features.every((name) => FEATURE_NAME.test(name)))
    errors.push('required_provider_feature_name_invalid');
  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, parameters: parsed.parameters, columns };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const atMost = (value: unknown, count: number) =>
  !Array.isArray(value) || value.length <= count;

/**
 * The sizes alone, refused at the request before anything reads them. Shape
 * and values are the service's refusal.
 */
export function withinProfileSizeLimits(raw: unknown): boolean {
  if (!isRecord(raw)) return true;
  const { entries, required_provider_features: features } = raw;
  if (!atMost(features, SECURITY_PROFILE_LIMITS.features)) return false;
  if (
    Array.isArray(features) &&
    features.some(
      (name) =>
        typeof name === 'string' &&
        name.length > SECURITY_PROFILE_LIMITS.featureLength,
    )
  )
    return false;
  if (!isRecord(entries)) return true;
  const rules = Object.values(entries);
  return (
    rules.length <= SECURITY_PARAMETER_KEYS.length &&
    rules.every(
      (rule) =>
        !isRecord(rule) ||
        atMost(rule.allowed, SECURITY_PROFILE_LIMITS.valuesPerSetting),
    )
  );
}

/** The parameters object a stored draft stands for. */
export function profileParametersOf(columns: ProfileParameterColumns) {
  const allowed = new Map<string, number[]>();
  columns.allowed_settings.forEach((setting, i) => {
    allowed.set(setting, [
      ...(allowed.get(setting) ?? []),
      columns.allowed_values[i],
    ]);
  });
  const entries: Record<string, ProfileEntryRule> = {};
  columns.range_settings.forEach((setting, i) => {
    entries[setting] = {
      min: columns.range_minimums[i],
      max: columns.range_maximums[i],
    };
  });
  for (const [setting, values] of allowed)
    entries[setting] = { allowed: values };
  return {
    entries,
    required_provider_features: [...columns.required_provider_features],
  };
}

/** A stored draft as the API shows it: columns folded back into parameters. */
export function withProfileParameters<T extends ProfileParameterColumns>(
  row: T,
) {
  return { ...row, parameters: profileParametersOf(row) };
}
