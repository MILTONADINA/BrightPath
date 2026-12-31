import { ValidateBy, type ValidationOptions } from 'class-validator';

/** True when `value` is a plain object whose every key and value pass. */
function isMapOf(
  value: unknown,
  entry: (key: string, item: unknown) => boolean,
): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.entries(value).every(([key, item]) => entry(key, item))
  );
}

/** Mirrors platform_pricing_valid_payload for a region map. */
export function IsCountryRegionMap(options?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'isCountryRegionMap',
      validator: {
        validate: (value: unknown) =>
          isMapOf(
            value,
            (key, item) =>
              /^[A-Z]{2}$/.test(key) &&
              ['KENYA', 'AFRICA', 'WORLD'].includes(item as string),
          ),
        defaultMessage: () =>
          '$property must map two-letter country codes to KENYA, AFRICA or WORLD',
      },
    },
    options,
  );
}

/**
 * PROVISIONAL (FR-034): no approved entitlement vocabulary exists, so only the
 * shape is bounded: a flat object of switches, limits or names.
 */
export function IsFlatEntitlements(options?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'isFlatEntitlements',
      validator: {
        validate: (value: unknown) =>
          isMapOf(value, (_key, item) =>
            ['boolean', 'number', 'string'].includes(typeof item),
          ),
        defaultMessage: () =>
          '$property must be an object of boolean, number or string values',
      },
    },
    options,
  );
}
