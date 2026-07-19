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
          const date = new Date(value);
          if (isNaN(date.getTime())) return false;
          const now = new Date();
          const maxFuture = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate() + 1,
          );
          const minPast = new Date(
            now.getFullYear() - 2,
            now.getMonth(),
            now.getDate(),
          );
          return date <= maxFuture && date >= minPast;
        },
        defaultMessage() {
          return 'Date must be within the last 2 years and not in the future';
        },
      },
    },
    validationOptions,
  );
}
