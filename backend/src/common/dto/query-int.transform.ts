/**
 * Query-string integer coercion for `@Transform`. A repeated key
 * (`?limit=1&limit=2`) reaches the pipe as an array, and `String([1, 2])` is
 * `"1,2"`, which `parseInt` reads as 1 - the request would pass `@IsInt`. Only
 * a scalar is parsed; anything else becomes NaN so `@IsInt` rejects it.
 */
export function queryInt(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return Number.NaN;
  return parseInt(value, 10);
}
