import {
  ValidateBy,
  ValidationArguments,
  ValidationOptions,
} from 'class-validator';

/**
 * Feature 53 FR-005: general cross-field validators. Each carries a constraint
 * name from CROSS_FIELD_CONSTRAINTS so the validation pipe classifies the
 * failure as VALIDATION.COMBINATION.INVALID without reading any value.
 */
export const MUTUALLY_EXCLUSIVE_CONSTRAINT = 'bpMutuallyExclusive';
export const REQUIRES_COMPANION_CONSTRAINT = 'bpRequiresCompanion';
export const AMOUNT_WITH_CURRENCY_CONSTRAINT = 'bpAmountWithCurrency';

export const CROSS_FIELD_CONSTRAINTS: ReadonlySet<string> = new Set([
  'isDateOnOrAfter',
  MUTUALLY_EXCLUSIVE_CONSTRAINT,
  REQUIRES_COMPANION_CONSTRAINT,
  AMOUNT_WITH_CURRENCY_CONSTRAINT,
]);

function present(value: unknown): boolean {
  return value !== undefined && value !== null && value !== '';
}

function sibling(args: ValidationArguments, property: string): unknown {
  return (args.object as Record<string, unknown>)[property];
}

/**
 * The decorated option and every named option may not be supplied together
 * (for example an offset `page` with a continuation cursor).
 */
export function MutuallyExclusiveWith(
  others: readonly string[],
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: MUTUALLY_EXCLUSIVE_CONSTRAINT,
      constraints: [...others],
      validator: {
        validate(value: unknown, args: ValidationArguments): boolean {
          if (!present(value)) return true;
          return !others.some((other) => present(sibling(args, other)));
        },
        defaultMessage(args?: ValidationArguments): string {
          return `${args?.property ?? 'field'} cannot be combined with ${others.join(', ')}`;
        },
      },
    },
    validationOptions,
  );
}

/** When the decorated option is supplied, every companion must be supplied too. */
export function RequiresCompanion(
  companions: readonly string[],
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: REQUIRES_COMPANION_CONSTRAINT,
      constraints: [...companions],
      validator: {
        validate(value: unknown, args: ValidationArguments): boolean {
          if (!present(value)) return true;
          return companions.every((c) => present(sibling(args, c)));
        },
        defaultMessage(args?: ValidationArguments): string {
          return `${args?.property ?? 'field'} requires ${companions.join(', ')}`;
        },
      },
    },
    validationOptions,
  );
}

/**
 * Money never travels without its currency and a currency never travels
 * without an amount: decorate BOTH fields with the name of the other.
 */
export function AmountWithCurrency(
  counterpart: string,
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: AMOUNT_WITH_CURRENCY_CONSTRAINT,
      constraints: [counterpart],
      validator: {
        validate(value: unknown, args: ValidationArguments): boolean {
          return present(value) === present(sibling(args, counterpart));
        },
        defaultMessage(args?: ValidationArguments): string {
          return `${args?.property ?? 'field'} and ${counterpart} must be supplied together`;
        },
      },
    },
    validationOptions,
  );
}
