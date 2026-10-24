/**
 * Query-string integer coercion for `@Transform`. A repeated key
 * (`?limit=1&limit=2`) reaches the pipe as an array, and `String([1, 2])` is
 * `"1,2"`, which `parseInt` reads as 1 - the request would pass `@IsInt`. Only
 * a scalar made only of digits is parsed; anything else (`"1abc"`, `"1.9"`,
 * `""`, an array) becomes NaN so `@IsInt` rejects it instead of `parseInt`
 * silently truncating it.
 */
const DIGITS = /^\d+$/;

export function queryInt(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return Number.NaN;
  return DIGITS.test(value) ? Number.parseInt(value, 10) : Number.NaN;
}
