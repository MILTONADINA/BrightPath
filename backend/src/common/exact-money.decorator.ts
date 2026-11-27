import { Prisma } from '@prisma/client';
import { ValidateBy, ValidationOptions } from 'class-validator';

interface ExactMoneyBounds {
  min?: string;
  max?: string;
}

export const DECIMAL_MONEY = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;

/**
 * Validate an exact, non-exponent decimal transport value.
 *
 * Money crosses JSON boundaries as a string so parsing cannot round it through
 * IEEE-754 first. Range comparisons remain Decimal comparisons as well.
 */
export function IsExactMoney(
  bounds: ExactMoneyBounds = {},
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  const min = new Prisma.Decimal(bounds.min ?? '0');
  const max = new Prisma.Decimal(bounds.max ?? '10000000');
  return ValidateBy(
    {
      name: 'isExactMoney',
      constraints: [bounds.min ?? '0', bounds.max ?? '10000000'],
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string' || !DECIMAL_MONEY.test(value)) {
            return false;
          }
          const decimal = new Prisma.Decimal(value);
          return (
            decimal.greaterThanOrEqualTo(min) && decimal.lessThanOrEqualTo(max)
          );
        },
        defaultMessage(args) {
          return `${args?.property ?? 'value'} must be an exact decimal string between ${min.toString()} and ${max.toString()} with at most 2 decimal places`;
        },
      },
    },
    validationOptions,
  );
}
