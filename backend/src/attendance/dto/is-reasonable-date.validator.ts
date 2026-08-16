import { ValidateBy, ValidationOptions } from 'class-validator';

/**
 * Rejects a date string that is in the future or older than 2 years. Attendance
 * (and its guardian absence notifications) must never be persisted for a day
 * that has not happened yet — @IsDateString alone would let a future date
 * through and fan out "absent" alerts for a non-existent session. Shared by the
 * single, bulk and session attendance-write DTOs so the bound is identical.
 */
export function IsReasonableDate(validationOptions?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'isReasonableDate',
      validator: {
        validate(value: unknown) {
          if (typeof value !== 'string') return false;
          if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
          const [year, month, day] = value.split('-').map(Number);
          const date = new Date(Date.UTC(year, month - 1, day));
          if (
            date.getUTCFullYear() !== year ||
            date.getUTCMonth() !== month - 1 ||
            date.getUTCDate() !== day
          ) {
            return false;
          }
          const now = new Date();
          const today = new Date(
            Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
          );
          const minPast = new Date(today);
          minPast.setUTCFullYear(minPast.getUTCFullYear() - 2);
          return date <= today && date >= minPast;
        },
        defaultMessage() {
          return 'Date must be within the last 2 years and not in the future';
        },
      },
    },
    validationOptions,
  );
}
