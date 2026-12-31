import { ValidateBy, type ValidationOptions } from 'class-validator';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const numbersOnly = (value: unknown): boolean =>
  isRecord(value) && Object.values(value).every((v) => typeof v === 'number');

/**
 * Feature 93 PLC-3: a rule configuration holds numbers, or `tiers` as a list of
 * flat number records. The bounds per `rule_type` are checked by the service.
 */
export function IsRuleConfigShape(
  options?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isRuleConfigShape',
      validator: {
        validate: (value: unknown) =>
          isRecord(value) &&
          Object.entries(value).every(([key, v]) =>
            key === 'tiers'
              ? Array.isArray(v) && v.every(numbersOnly)
              : typeof v === 'number',
          ),
        defaultMessage: () => 'config is not a pricing rule shape',
      },
    },
    options,
  );
}
