import { ValidateBy, ValidationOptions } from 'class-validator';

/**
 * Accepts only a real calendar date (YYYY-MM-DD). Attendance dates are
 * @db.Date columns: a timestamp with an offset (e.g. 2026-03-20T23:00:00-05:00)
 * converts to a different UTC day and filters the wrong school day (C21).
 */
export function IsCalendarDate(validationOptions?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'isCalendarDate',
      validator: {
        validate(value: unknown) {
          if (typeof value !== 'string') return false;
          if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
          const [year, month, day] = value.split('-').map(Number);
          // Year 0000 is not a Postgres date; the first valid year is 0001.
          if (year < 1) return false;
          // setUTCFullYear, not Date.UTC: Date.UTC maps years 0-99 to 1900-1999.
          const date = new Date(0);
          date.setUTCFullYear(year, month - 1, day);
          return (
            date.getUTCFullYear() === year &&
            date.getUTCMonth() === month - 1 &&
            date.getUTCDate() === day
          );
        },
        defaultMessage() {
          return 'Date must be a calendar date in YYYY-MM-DD format';
        },
      },
    },
    validationOptions,
  );
}
