import { ValidateBy, ValidationOptions } from 'class-validator';

export const BOUNDED_BASE64_CONSTRAINT = 'isBoundedBase64';

function isBase64Char(code: number): boolean {
  return (
    (code >= 65 && code <= 90) || // A-Z
    (code >= 97 && code <= 122) || // a-z
    (code >= 48 && code <= 57) || // 0-9
    code === 43 || // +
    code === 47 // /
  );
}

/**
 * Padded standard base64 (same acceptance as validator's isBase64 with its
 * defaults), decided by one linear scan. The length bound is checked FIRST, so
 * an oversize value never reaches the character scan. class-validator runs
 * every decorator of a property even after @MaxLength fails, and validator's
 * isBase64 regex overflows the call stack on multi-megabyte input
 * (RangeError: Maximum call stack size exceeded) — this check has no regex.
 */
export function isBoundedBase64(value: unknown, maxLength: number): boolean {
  if (typeof value !== 'string') return false;
  if (value.length > maxLength) return false;
  if (value === '') return true;
  if (value.length % 4 !== 0) return false;
  let end = value.length;
  if (value.charCodeAt(end - 1) === 61) end -= 1; // '='
  if (value.charCodeAt(end - 1) === 61) end -= 1;
  if (end === 0) return false;
  for (let i = 0; i < end; i += 1) {
    if (!isBase64Char(value.charCodeAt(i))) return false;
  }
  return true;
}

/**
 * Bounded base64 string. Keep an @MaxLength(maxLength) alongside it so the
 * DTO bounds scan and OpenAPI still publish the limit.
 */
export function IsBoundedBase64(
  maxLength: number,
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: BOUNDED_BASE64_CONSTRAINT,
      constraints: [maxLength],
      validator: {
        validate: (value: unknown) => isBoundedBase64(value, maxLength),
        defaultMessage: () =>
          `$property must be base64 of at most ${maxLength} characters`,
      },
    },
    validationOptions,
  );
}
