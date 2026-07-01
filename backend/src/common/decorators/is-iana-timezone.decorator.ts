import { registerDecorator, ValidationOptions } from 'class-validator';

/**
 * Returns true iff `value` is a string naming a valid IANA time zone that
 * `Intl.DateTimeFormat` accepts. Used both by the DTO validator below and by
 * the read-path guard in tenant-timezone.util so an already-persisted bad
 * value can't 500 downstream Intl consumers.
 */
export function isValidIanaTimezone(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/**
 * class-validator constraint rejecting any string that is not a real IANA
 * time zone (e.g. 'Foo/Bar'). Prevents an arbitrary tenants.timezone value
 * being persisted and later throwing `RangeError: Invalid time zone specified`
 * in Intl.DateTimeFormat across analytics/attendance code paths.
 */
export function IsIanaTimezone(options?: ValidationOptions) {
  return (object: object, propertyName: string): void => {
    registerDecorator({
      name: 'isIanaTimezone',
      target: object.constructor,
      propertyName,
      options,
      validator: {
        validate: (value: unknown) => isValidIanaTimezone(value),
        defaultMessage: () => 'timezone must be a valid IANA time zone',
      },
    });
  };
}
