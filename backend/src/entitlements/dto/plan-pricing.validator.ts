import { ValidateBy, type ValidationOptions } from 'class-validator';

const MINOR = ['base_monthly_minor', 'base_annual_minor'];
const LEGACY = ['base_monthly', 'base_annual', 'base_yearly'];
const CANONICAL = /^(0|[1-9][0-9]{0,14})$/;
const ZERO = /^0+(\.0+)?$/;

/**
 * J111: money in a plan's pricing is a text of integer minor units. A decimal
 * amount under the old keys is refused unless it is zero.
 */
export const IsMinorUnitPricing = (options?: ValidationOptions) =>
  ValidateBy(
    {
      name: 'isMinorUnitPricing',
      validator: {
        validate: (value: unknown) => {
          const pricing = (value ?? {}) as Record<string, unknown>;
          return (
            MINOR.every((key) => {
              const amount = pricing[key];
              return (
                amount === undefined ||
                (typeof amount === 'string' && CANONICAL.test(amount))
              );
            }) &&
            LEGACY.every((key) => {
              const old = pricing[key] ?? 0;
              return typeof old === 'number'
                ? old === 0
                : typeof old === 'string' && ZERO.test(old);
            })
          );
        },
        defaultMessage: () =>
          'pricing amounts must be texts of integer minor units (base_monthly_minor, base_annual_minor)',
      },
    },
    options,
  );
