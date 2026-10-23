import { ValidationOptions, registerDecorator } from 'class-validator';

/** Wire shape of the legacy date fields (`IsDateString` accepts a date or a date-time). */
export const ISO_DATE_OR_DATE_TIME = /^\d{4}-\d{2}-\d{2}([Tt ]\S+)?$/;

const CALENDAR_DAY_SHAPE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True only for a real Gregorian day written YYYY-MM-DD (`2026-13-45` and `2026-02-30` are not). */
export function isRealCalendarDay(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const match = CALENDAR_DAY_SHAPE.exec(value);
  if (!match) return false;
  const [year, month, day] = [match[1], match[2], match[3]].map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Validates a calendar day: shape AND that the day exists. */
export function IsRealCalendarDay(
  options?: ValidationOptions,
): PropertyDecorator {
  return (target, propertyKey) =>
    registerDecorator({
      name: 'isRealCalendarDay',
      target: target.constructor,
      propertyName: String(propertyKey),
      options: {
        message: `${String(propertyKey)} must be a real calendar day (YYYY-MM-DD)`,
        ...options,
      },
      validator: { validate: isRealCalendarDay },
    });
}

/** Validates that the date part of an ISO 8601 date or date-time names a real day. */
export function IsRealIsoDatePart(
  options?: ValidationOptions,
): PropertyDecorator {
  return (target, propertyKey) =>
    registerDecorator({
      name: 'isRealIsoDatePart',
      target: target.constructor,
      propertyName: String(propertyKey),
      options: {
        message: `${String(propertyKey)} must name a real calendar day`,
        ...options,
      },
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && isRealCalendarDay(value.slice(0, 10)),
      },
    });
}
