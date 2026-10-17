import { Transform, type TransformFnParams } from 'class-transformer';
import { ValidateBy, type ValidationOptions } from 'class-validator';

/** Normalize harmless presentation differences before canonical CSV validation. */
export function NormalizeCanonicalCsv() {
  return Transform(({ value }: TransformFnParams): unknown =>
    typeof value === 'string'
      ? value
          .split(',')
          .map((token) => token.trim().toLowerCase())
          .join(',')
      : value,
  );
}

/** Reject unknown, empty, or duplicate tokens instead of silently no-matching. */
export function IsCanonicalCsv(
  allowedValues: readonly string[],
  validationOptions?: ValidationOptions,
) {
  const allowed = new Set(allowedValues);
  return ValidateBy(
    {
      name: 'isCanonicalCsv',
      constraints: [allowedValues],
      validator: {
        validate(value: unknown) {
          if (typeof value !== 'string' || value.length === 0) return false;
          const tokens = value.split(',');
          return (
            tokens.length <= allowedValues.length &&
            new Set(tokens).size === tokens.length &&
            tokens.every((token) => token.length > 0 && allowed.has(token))
          );
        },
        defaultMessage(args) {
          return `${args?.property ?? 'value'} must contain unique canonical values`;
        },
      },
    },
    validationOptions,
  );
}
