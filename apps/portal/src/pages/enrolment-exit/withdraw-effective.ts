/**
 * Effective-time rules for the withdraw-learner flow (FR-010 with FR-005).
 *
 * The operator picks a school civil date. The request carries the first
 * instant of that day in the school's IANA zone, written with its explicit
 * offset, so the device timezone never moves the day. The backend refuses a
 * future effective time, so the picker's latest day is today on the school
 * calendar.
 */
import {
  civilDateLabel,
  compareCivilDate,
  formatSchoolInstant,
  isCivilDate,
  isValidTimeZone,
  schoolCivilDay,
  schoolCivilDayOfInstant,
  startOfSchoolCivilDay,
} from '@/lib/domain-persistence/civil-date';

/** Today on the school calendar, or null when the school zone is unknown. */
export function schoolToday(schoolTimeZone: string | null | undefined, now: Date = new Date()): string | null {
  if (!isValidTimeZone(schoolTimeZone)) return null;
  return schoolCivilDay(now, schoolTimeZone);
}

/** True when the civil date is a real day not after today in the school zone. */
export function isAllowedEffectiveDate(
  civilDate: string,
  schoolTimeZone: string,
  now: Date = new Date()
): boolean {
  const today = schoolToday(schoolTimeZone, now);
  if (today === null || !isCivilDate(civilDate)) return false;
  return compareCivilDate(civilDate, today) <= 0;
}

/**
 * The effective instant for a school civil date, for example
 * `2026-11-10T00:00:00+03:00`, or null when the date or zone is not usable.
 */
export function effectiveInstantFor(
  civilDate: string,
  schoolTimeZone: string,
  now: Date = new Date()
): string | null {
  if (!isAllowedEffectiveDate(civilDate, schoolTimeZone, now)) return null;
  try {
    return formatSchoolInstant(startOfSchoolCivilDay(civilDate, schoolTimeZone), schoolTimeZone);
  } catch {
    return null;
  }
}

/** School civil-day label of a server instant, falling back to the raw text. */
export function schoolDayLabel(instant: string, schoolTimeZone: string | null | undefined): string {
  if (!schoolTimeZone) return instant;
  const day = schoolCivilDayOfInstant(instant, schoolTimeZone);
  return day === null ? instant : civilDateLabel(day);
}
