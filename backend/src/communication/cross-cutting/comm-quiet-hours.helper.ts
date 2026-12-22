import type { PrismaService } from '../../prisma/prisma.service';

/**
 * features/feature-09 FR-026 (BP-GLOBAL-AC-006) and FR-013 / FR-023: quiet hours are
 * evaluated in the school's own time zone, from the school's signed quiet-hours policy
 * (LB-07 Option A: BrightPath invents no policy value). The policy row carries its
 * IANA time zone, signed with the window, so no tenant default zone is ever guessed.
 *
 * Outcomes at the provider effect:
 * - no signed policy covers now        -> suppress (QUIET_HOURS_POLICY_NOT_SIGNED)
 * - the policy names an invalid zone   -> suppress (QUIET_HOURS_POLICY_INVALID)
 * - window_kind 'none' (signed value)  -> dispatch
 * - now is inside the daily window     -> defer to the window end, then recheck again
 * No emergency or mandatory-notice override is admitted (OWNER decision pending), so a
 * quiet window always defers an ordinary dispatch.
 */

export const QUIET_HOURS_POLICY_NOT_SIGNED = 'QUIET_HOURS_POLICY_NOT_SIGNED';
export const QUIET_HOURS_POLICY_INVALID = 'QUIET_HOURS_POLICY_INVALID';
export const QUIET_HOURS_DEFERRED = 'QUIET_HOURS_DEFERRED';

export const MINUTES_PER_DAY = 1440;

export interface QuietHoursPolicy {
  version: number;
  window_kind: string;
  start_minute: number | null;
  end_minute: number | null;
  timezone: string;
}

export type QuietHoursDecision =
  | { kind: 'dispatch' }
  | { kind: 'defer'; resumeAt: Date }
  | { kind: 'suppress'; reason: string };

/** True when `zone` is an IANA zone the runtime can resolve. */
export function isValidTimeZone(zone: string): boolean {
  if (typeof zone !== 'string' || zone.length === 0 || zone.length > 100) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** Minute of the day (0..1439) of `now` as a wall clock in `zone` reads it. */
export function localMinuteOfDay(now: Date, zone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? NaN);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? NaN);
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) {
    throw new Error('local time not resolvable');
  }
  return (hour % 24) * 60 + minute;
}

function validMinute(value: number | null): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value < MINUTES_PER_DAY
  );
}

/** True when `minute` lies in [start, end), the window possibly crossing midnight. */
export function minuteInWindow(
  minute: number,
  start: number,
  end: number,
): boolean {
  if (start === end) return false;
  return start < end
    ? minute >= start && minute < end
    : minute >= start || minute < end;
}

/**
 * Pure decision for one policy at `now`. A deferral names the window end; after it the
 * worker claims the row again and every gate (this one included) is rechecked, so a
 * daylight-saving shift can only cause one more deferral, never an early send.
 */
export function evaluateQuietHours(
  policy: QuietHoursPolicy | null,
  now: Date,
): QuietHoursDecision {
  if (!policy)
    return { kind: 'suppress', reason: QUIET_HOURS_POLICY_NOT_SIGNED };
  if (!isValidTimeZone(policy.timezone)) {
    return { kind: 'suppress', reason: QUIET_HOURS_POLICY_INVALID };
  }
  if (policy.window_kind === 'none') return { kind: 'dispatch' };
  if (
    policy.window_kind !== 'daily' ||
    !validMinute(policy.start_minute) ||
    !validMinute(policy.end_minute) ||
    policy.start_minute === policy.end_minute
  ) {
    return { kind: 'suppress', reason: QUIET_HOURS_POLICY_INVALID };
  }
  const minute = localMinuteOfDay(now, policy.timezone);
  if (!minuteInWindow(minute, policy.start_minute, policy.end_minute)) {
    return { kind: 'dispatch' };
  }
  const remaining =
    (policy.end_minute - minute + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const startOfMinute = Math.floor(now.getTime() / 60_000) * 60_000;
  return {
    kind: 'defer',
    resumeAt: new Date(startOfMinute + remaining * 60_000),
  };
}

type QuietHoursClient = Pick<PrismaService, 'comm_quiet_hours_policies'>;

/**
 * The school's signed version in force for the channel: the highest version whose
 * start has passed. When that version has ended there is none; a version it
 * superseded does not come back.
 */
export async function findSignedQuietHoursPolicy(
  prisma: QuietHoursClient,
  tenantId: string,
  organizationId: string,
  channel: string,
  now: Date,
): Promise<QuietHoursPolicy | null> {
  const latest = await prisma.comm_quiet_hours_policies.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      channel,
      effective_from: { lte: now },
    },
    orderBy: { version: 'desc' },
    select: {
      version: true,
      window_kind: true,
      start_minute: true,
      end_minute: true,
      timezone: true,
      effective_to: true,
    },
  });
  if (!latest || (latest.effective_to && latest.effective_to <= now))
    return null;
  return latest;
}

/** Reads the school's policy and decides; a read error refuses (fail closed). */
export async function checkQuietHours(
  prisma: QuietHoursClient,
  row: { tenant_id: string; organization_id: string },
  channel: string,
  now: Date,
): Promise<QuietHoursDecision> {
  const policy = await findSignedQuietHoursPolicy(
    prisma,
    row.tenant_id,
    row.organization_id,
    channel,
    now,
  );
  return evaluateQuietHours(policy, now);
}
