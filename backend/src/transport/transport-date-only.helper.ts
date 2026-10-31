/**
 * Coerce a date-only input (@db.Date column) to a Date. Strings and Dates are
 * converted; anything else (absent, null, a Prisma update operation) is left
 * undefined so the column is untouched rather than given a guessed value.
 */
export function toDateOnly(value: unknown): Date | undefined {
  if (value instanceof Date) return value;
  if (typeof value === 'string' && value !== '') return new Date(value);
  return undefined;
}
