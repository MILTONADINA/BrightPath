/**
 * BPA-LIBRARY D2 — calendar days, overdue classification and fine appeals.
 *
 * Pure decisions only: no I/O, no clock, no tenant, secret or provider value.
 * Re-exported unchanged by ./graph-library-policy-helper, which documents the
 * boundary as a whole.
 */
import { tenantWallClockToUtc } from './tenant-timezone.util';
import type { LateAppealRule } from './graph-library-policy-fines-helper';

// ---------------------------------------------------------------------------
// Time: a date never decides loss, fine or a record block (FR-018).
// ---------------------------------------------------------------------------

const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

function calendarDayNumber(value: string): number {
  const match = CALENDAR_DAY.exec(value);
  if (!match) throw new RangeError('expected a YYYY-MM-DD calendar day');
  const parsed = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  return Math.round(parsed / 86_400_000);
}

export function classifyOverdue(dueOn: string, today: string) {
  const daysOverdue = Math.max(
    0,
    calendarDayNumber(today) - calendarDayNumber(dueOn),
  );
  return {
    overdue: daysOverdue > 0,
    daysOverdue,
    impliesLoss: false as const,
    impliesFine: false as const,
    blocksEducationalRecords: false as const,
  };
}

// ---------------------------------------------------------------------------
// Appeals: school-local window, policy-defined late rule, reasoned decision.
// ---------------------------------------------------------------------------

function addCalendarDays(day: string, days: number): string {
  const match = CALENDAR_DAY.exec(day) as RegExpExecArray;
  const moved = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days),
  );
  return moved.toISOString().slice(0, 10);
}

function schoolLocalDay(instant: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone }).format(instant);
  } catch {
    return instant.toISOString().slice(0, 10);
  }
}

/**
 * The instant the appeal window CLOSES (exclusive): the start of the school-local
 * day after the last permitted calendar day. Counted in school-local days, not
 * UTC days (INV-TIME-001).
 */
export function computeAppealWindowEnd(
  assessedAt: Date,
  timeZone: string,
  windowDays: number,
): Date {
  if (!Number.isInteger(windowDays) || windowDays < 0) {
    throw new RangeError('windowDays must be a non-negative integer');
  }
  const lastDay = addCalendarDays(
    schoolLocalDay(assessedAt, timeZone),
    windowDays + 1,
  );
  return tenantWallClockToUtc(timeZone, `${lastDay}T00:00`);
}

export type AppealTimeliness =
  'TIMELY' | 'LATE_ACCEPTED_FOR_REVIEW' | 'LATE_REFUSED' | 'LATE_RULE_MISSING';

export function classifyAppealTimeliness(
  filedAt: Date,
  windowClosesAt: Date,
  lateRule: LateAppealRule | undefined,
): AppealTimeliness {
  if (filedAt.getTime() < windowClosesAt.getTime()) return 'TIMELY';
  if (lateRule === 'ACCEPT_FOR_REVIEW') return 'LATE_ACCEPTED_FOR_REVIEW';
  if (lateRule === 'REFUSE') return 'LATE_REFUSED';
  return 'LATE_RULE_MISSING';
}

export type AppealDecisionPlan =
  | { ok: true }
  | { ok: false; reason: 'ASSESSOR_CANNOT_DECIDE' | 'CAPABILITY_REQUIRED' };

/** Neither the assessor nor a holder of a bare role label may decide. */
export function planAppealDecision(input: {
  actorId: string;
  assessorId: string;
  holdsDecideCapability: boolean;
}): AppealDecisionPlan {
  if (input.actorId === input.assessorId) {
    return { ok: false, reason: 'ASSESSOR_CANNOT_DECIDE' };
  }
  if (!input.holdsDecideCapability) {
    return { ok: false, reason: 'CAPABILITY_REQUIRED' };
  }
  return { ok: true };
}

/** The disputed value is preserved verbatim; a reversal appends, never edits. */
export function planAppealOutcome(
  decision: 'UPHOLD' | 'REVERSE',
  obligation: { amountMinor: number; currency: string; ledgerRef: string }, // justified: exact integer minor currency units (FR-009), never a float
) {
  return {
    disputedValue: {
      amountMinor: obligation.amountMinor,
      currency: obligation.currency,
    },
    appends:
      decision === 'REVERSE'
        ? [
            {
              kind: 'REVERSAL' as const,
              amountMinor: obligation.amountMinor,
              currency: obligation.currency,
              reverses: obligation.ledgerRef,
            },
          ]
        : [],
    originalMutated: false as const,
  };
}
