import { ValidateBy, ValidationOptions } from 'class-validator';

/**
 * Rejects a date string that is far in the future or older than 2 years.
 * Attendance (and its guardian absence notifications) must never be persisted
 * for a day that has not happened yet — @IsDateString alone would let an
 * arbitrary future date through and fan out "absent" alerts for a non-existent
 * session. Shared by the single, bulk and session attendance-write DTOs so the
 * shape bound is identical.
 *
 * R113-37: the upper bound was UTC-today, which REJECTED the tenant-local today
 * the Flutter client deliberately sends. tenant_clock.dart formats the school
 * day in the tenant's IANA zone (a `@db.Date` school day must never come from
 * the phone's zone), so between tenant-local midnight and UTC midnight — 1h in
 * Nigeria, 3h in Kenya, 4h in Mauritius — the client's correct "today" was one
 * day ahead of the server's and 400'd. A 400 is not a connectivity error, so
 * attendance_save_service.dart never reached its offline enqueue and the marks
 * were DROPPED, not queued.
 *
 * A DTO validator cannot know the tenant's timezone (no DB access), so its job
 * here is the SHAPE and the sanity window only: it admits up to one whole day
 * past UTC-today, which covers every real UTC offset. The true "not in the
 * future" guarantee is enforced against the tenant's own calendar in
 * attendance-tenant-day.helper.ts, on ALL FOUR write paths where the tenant IS
 * known (bulk, single-create, session, and the PATCH update).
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
          // +1 UTC day: the widest a legitimate tenant-local "today" can be
          // ahead of UTC-today. Never widen this further — everything past the
          // tenant's own calendar day is rejected on the write path.
          const maxFuture = new Date(today);
          maxFuture.setUTCDate(maxFuture.getUTCDate() + 1);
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
