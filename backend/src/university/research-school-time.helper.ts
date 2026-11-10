/**
 * BPB-RESEARCH-SUPERVISION FR-023 - school-local calendar intervals (INV-TIME-001).
 *
 * Pure verdict functions: no Prisma, no Nest, no clock (callers pass instants).
 * An interval is stored as two absolute instants plus the school IANA timezone
 * and the timezone-rule version that was in force when it was recorded. Deadline
 * and day comparisons are made on the school-local calendar day, never on UTC
 * midnight. A rule-version mismatch flags the interval for registrar review
 * instead of silently moving it (failure mode: timezone rule change).
 *
 * Spec: features/feature-77-research-supervision.md FR-023, US-77.7, Edge Cases
 * (defence rescheduled across a DST or timezone-rule change).
 */

export type ResearchSchoolTimeRefusal =
  | 'TIMEZONE_INVALID'
  | 'INSTANT_INVALID'
  | 'INTERVAL_INVALID'
  | 'TIMEZONE_RULE_VERSION_REQUIRED';

export interface ResearchSchoolInterval {
  readonly startsAt: string;
  readonly endsAt: string;
  readonly timezone: string;
  readonly timezoneRuleVersion: string;
}

export type ResearchSchoolIntervalVerdict =
  | {
      readonly ok: true;
      readonly startDay: string;
      readonly endDay: string;
      readonly durationMs: number;
    }
  | { readonly ok: false; readonly reason: ResearchSchoolTimeRefusal };

export type ResearchDeadlineState =
  'before_deadline' | 'on_deadline_day' | 'after_deadline';

/** True only for an IANA zone the runtime's Intl database recognises. */
export function isValidSchoolTimeZone(timezone: string): boolean {
  if (typeof timezone !== 'string' || timezone.trim() === '') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

/** Parses an ISO-8601 instant that must carry an explicit offset or Z. */
function parseInstant(value: string): number | null {
  if (typeof value !== 'string' || !/(Z|[+-]\d{2}:\d{2})$/.test(value))
    return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/** The school-local calendar day (YYYY-MM-DD) of an instant, or null if invalid. */
export function schoolLocalDay(
  instantMs: number,
  timezone: string,
): string | null {
  if (!Number.isFinite(instantMs) || !isValidSchoolTimeZone(timezone))
    return null;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(instantMs));
  const pick = (type: string): string | undefined =>
    parts.find((part) => part.type === type)?.value;
  const year = pick('year');
  const month = pick('month');
  const day = pick('day');
  if (!year || !month || !day) return null;
  return `${year}-${month}-${day}`;
}

/**
 * Validates a recorded school-local interval. Refuses an invalid zone, an
 * instant without an explicit offset, an end that is not after the start, and a
 * missing timezone-rule version (no default rule is ever assumed).
 */
export function evaluateSchoolInterval(
  interval: ResearchSchoolInterval,
): ResearchSchoolIntervalVerdict {
  if (!isValidSchoolTimeZone(interval.timezone)) {
    return { ok: false, reason: 'TIMEZONE_INVALID' };
  }
  if (
    typeof interval.timezoneRuleVersion !== 'string' ||
    interval.timezoneRuleVersion.trim() === ''
  ) {
    return { ok: false, reason: 'TIMEZONE_RULE_VERSION_REQUIRED' };
  }
  const start = parseInstant(interval.startsAt);
  const end = parseInstant(interval.endsAt);
  if (start === null || end === null)
    return { ok: false, reason: 'INSTANT_INVALID' };
  if (end <= start) return { ok: false, reason: 'INTERVAL_INVALID' };
  const startDay = schoolLocalDay(start, interval.timezone);
  const endDay = schoolLocalDay(end, interval.timezone);
  if (startDay === null || endDay === null)
    return { ok: false, reason: 'INSTANT_INVALID' };
  return { ok: true, startDay, endDay, durationMs: end - start };
}

/**
 * Compares `now` with a school-local deadline day (YYYY-MM-DD) in the school
 * timezone. A deadline is missed only after the school-local day has ended.
 */
export function compareToSchoolDeadline(
  nowMs: number,
  deadlineDay: string,
  timezone: string,
): ResearchDeadlineState | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadlineDay)) return null;
  const today = schoolLocalDay(nowMs, timezone);
  if (today === null) return null;
  if (today < deadlineDay) return 'before_deadline';
  if (today === deadlineDay) return 'on_deadline_day';
  return 'after_deadline';
}

/**
 * True when the timezone-rule version recorded with an interval differs from the
 * rule version now in force for the school: the interval is flagged, not moved.
 */
export function intervalNeedsRuleReview(
  recordedRuleVersion: string,
  currentRuleVersion: string,
): boolean {
  return recordedRuleVersion !== currentRuleVersion;
}
