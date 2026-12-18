import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** UTC offset in minutes of `timeZone` at the given instant. */
function offsetMinutes(timeZone: string, at: Date): number {
  const part = new Intl.DateTimeFormat('en-US', {
    timeZone,
    timeZoneName: 'longOffset',
  })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')?.value;
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(part ?? '');
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === '-' ? -minutes : minutes;
}

/**
 * School-local dates (YYYY-MM-DD) on which the zone's UTC offset changes, between two
 * dates inclusive. Computed from the zone rules per concrete date, never a fixed offset.
 */
export function dstTransitionDates(
  timeZone: string,
  from: Date,
  to: Date,
): string[] {
  const out: string[] = [];
  const day = 86_400_000;
  let previous = offsetMinutes(timeZone, new Date(from.getTime() - day / 2));
  for (let t = from.getTime(); t <= to.getTime(); t += day) {
    const current = offsetMinutes(timeZone, new Date(t + day / 2));
    if (current !== previous) out.push(new Date(t).toISOString().slice(0, 10));
    previous = current;
  }
  return out;
}

export const SLOT_VIEW_SELECT = {
  slot_no: true,
  class_section_id: true,
  subject_id: true,
  local_day: true,
  local_start: true,
  local_end: true,
  local_date_from: true,
  local_date_to: true,
  room_id: true,
  staff_ids: true,
} as const;

type SlotRow = Prisma.timetable_version_slotsGetPayload<{
  select: typeof SLOT_VIEW_SELECT;
}>;

const hhmm = (d: Date) => d.toISOString().slice(11, 16);
const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** A slot as school-local wall-clock values, flagged when a clock change falls in its range. */
export function toSlotView(
  row: SlotRow,
  dstDates: readonly string[],
  onlyStaffId?: string,
) {
  const from = ymd(row.local_date_from);
  const to = ymd(row.local_date_to);
  return {
    slot_no: row.slot_no,
    class_section_id: row.class_section_id,
    subject_id: row.subject_id,
    local_day: row.local_day,
    local_start: hhmm(row.local_start),
    local_end: hhmm(row.local_end),
    local_date_from: from,
    local_date_to: to,
    room_id: row.room_id,
    staff_ids: onlyStaffId ? [onlyStaffId] : row.staff_ids,
    dst_affected: dstDates.some((d) => d >= from && d <= to),
  };
}

export interface TimetableFreshness {
  state: 'live' | 'withdrawal_scheduled';
  observed_at: string;
  published_at: string | null;
  custody_minutes: number | null;
  custody_expires_at: string | null;
  cache_expired: boolean;
  withdrawal: { effective_at: string; notice_message: string | null } | null;
}

/**
 * The freshness label of a view. `observed_at` is the server's observation of the
 * authorization; custody expiry is computed from the policy snapshot published with
 * the version. A caller-reported cache older than the boundary is labelled expired
 * (TIMETABLE.CACHE_EXPIRED on the client); the response never claims to know about
 * revocation a device has not yet observed.
 */
export function timetableFreshness(input: {
  now: Date;
  publishedAt: Date | null;
  custodyMinutes: number | null;
  cacheObservedAt?: string;
  withdrawal: { effective_at: Date; notice_message: string | null } | null;
}): TimetableFreshness {
  const { now, custodyMinutes } = input;
  const cacheAt = input.cacheObservedAt
    ? new Date(input.cacheObservedAt)
    : null;
  return {
    state: input.withdrawal ? 'withdrawal_scheduled' : 'live',
    observed_at: now.toISOString(),
    published_at: input.publishedAt?.toISOString() ?? null,
    custody_minutes: custodyMinutes,
    custody_expires_at:
      custodyMinutes === null
        ? null
        : new Date(now.getTime() + custodyMinutes * 60_000).toISOString(),
    cache_expired:
      cacheAt !== null &&
      custodyMinutes !== null &&
      now.getTime() - cacheAt.getTime() > custodyMinutes * 60_000,
    withdrawal: input.withdrawal
      ? {
          effective_at: input.withdrawal.effective_at.toISOString(),
          notice_message: input.withdrawal.notice_message,
        }
      : null,
  };
}

/**
 * A pull cursor is the publication pointer version. Anything but the current version
 * or the immediately previous one cannot be reconciled incrementally: the client must
 * do a scoped full resync, never a partial merge.
 */
export function timetableResync(
  since: number | undefined,
  current: number,
): { required: boolean; reason: 'cursor_gap' | null; pointer_version: number } {
  const gap = since !== undefined && since !== current && since + 1 !== current;
  return {
    required: gap,
    reason: gap ? 'cursor_gap' : null,
    pointer_version: current,
  };
}

/** Pull `custody_minutes` out of the policy snapshot stored with a published version. */
export function custodyMinutesOf(snapshot: unknown): number | null {
  const value = (snapshot as { custody_minutes?: unknown } | null)
    ?.custody_minutes;
  return typeof value === 'number' ? value : null;
}

/** The tenant's current academic period (terms.is_current), or null. */
export async function currentTimetablePeriod(
  prisma: PrismaService,
  tenantId: string,
): Promise<string | null> {
  const term = await prisma.terms.findFirst({
    where: { tenant_id: tenantId, is_current: true },
    orderBy: { start_date: 'desc' },
    select: { id: true },
  });
  return term?.id ?? null;
}

/** Daylight-saving transition dates inside the version's period, in the school timezone. */
export async function periodDstDates(
  prisma: PrismaService,
  tenantId: string,
  periodId: string,
  timeZone: string,
): Promise<string[]> {
  const term = await prisma.terms.findFirst({
    where: { id: periodId, tenant_id: tenantId },
    select: { start_date: true, end_date: true },
  });
  return term
    ? dstTransitionDates(timeZone, term.start_date, term.end_date)
    : [];
}

/** LIVE_KEYSET page fields of the current-timetable read, keyed by slot_no. */
export function timetableCurrentPage(
  page: readonly { slot_no: number }[],
  more: boolean,
  limit: number,
) {
  return {
    pagination: 'LIVE_KEYSET' as const,
    meta: {
      limit,
      hasMore: more,
      nextCursor: more ? page[page.length - 1].slot_no : null,
    },
  };
}
