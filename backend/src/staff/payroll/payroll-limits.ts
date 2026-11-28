import * as Joi from 'joi';

/**
 * Per-principal payroll limits per hour (FR-032, LB-34). The values in the
 * spec are provisional defaults; the approved values are configuration. Each
 * key has a Joi default, so an absent key uses the spec value and an invalid
 * key refuses to load.
 */
export const PAYROLL_LIMIT_KEYS = {
  PAYROLL_APPROVAL_LIMIT_PER_HOUR: Joi.number().integer().min(1).default(10),
  PAYROLL_INITIATION_LIMIT_PER_HOUR: Joi.number().integer().min(1).default(5),
  PAYROLL_EXPORT_LIMIT_PER_HOUR: Joi.number().integer().min(1).default(10),
};

export interface PayrollPrincipalLimits {
  approve: number;
  initiate: number;
  /** Export generations and retrievals per principal per hour (FR-032). */
  export: number;
}

const limitsSchema =
  Joi.object<Record<keyof typeof PAYROLL_LIMIT_KEYS, number>>(
    PAYROLL_LIMIT_KEYS,
  ).unknown(true);

/** Validates the payroll limit keys read from configuration; defaults come from the schema. */
export function payrollLimitsFromConfig(
  read: (key: string) => unknown,
): PayrollPrincipalLimits {
  const raw = Object.fromEntries(
    Object.keys(PAYROLL_LIMIT_KEYS).map((key) => [key, read(key)]),
  );
  const result = limitsSchema.validate(raw, { abortEarly: false });
  if (result.error) {
    throw new Error(`Config validation error: ${result.error.message}`);
  }
  return {
    approve: result.value.PAYROLL_APPROVAL_LIMIT_PER_HOUR,
    initiate: result.value.PAYROLL_INITIATION_LIMIT_PER_HOUR,
    export: result.value.PAYROLL_EXPORT_LIMIT_PER_HOUR,
  };
}

/** The spec defaults, derived from the schema so no number is duplicated. */
export const PAYROLL_LIMIT_DEFAULTS: PayrollPrincipalLimits =
  payrollLimitsFromConfig(() => undefined);
