import { PrismaService } from '../prisma/prisma.service';
import {
  startOfTenantLocalDay,
  tenantLocalMonthBounds,
} from '../common/tenant-timezone.util';

/**
 * R120-26 — INV-TIME-001. Resolve the date window `GET /calendar/events`
 * filters on, as `@db.Date`-compatible boundaries (a calendar day at UTC
 * midnight) derived from the TENANT's zone.
 *
 * `calendar_events.start_date` / `.end_date` are `@db.Date` (baseline DDL:
 * `"start_date" DATE NOT NULL`), i.e. a calendar day stored at 00:00:00+00.
 * The controller used to build the default window from the SERVER instant:
 *
 *   const start = new Date();            // 2026-09-21T09:15:00Z
 *   start.setDate(1);                    // 2026-09-01T09:15:00Z  <- time survives
 *
 * `setDate` overwrites only the day-of-month, so the current time-of-day rode
 * along and the service's `end_date: { gte: startDate }` then excluded every
 * event ending on the 1st (00:00:00+00 < 09:15:00+00). The portal calls
 * `fetchEvents({})` with no params, so this default branch runs on every load
 * of Event Management and the events silently vanished with no error.
 *
 * The same off-by-one lived in the PARTIAL-parameter path: when only one bound
 * was supplied the other defaulted to `new Date()` (the current instant), so
 * `?endDate=...` alone dropped everything ending today. Both are fixed here —
 * the class, not the reported instance.
 *
 * Client-supplied bounds are truncated to their calendar day for the same
 * reason: an inclusive `@db.Date` bound carrying a time-of-day is the same bug
 * wearing a client's clothes.
 */
export async function resolveCalendarEventWindow(
  prisma: PrismaService,
  tenantId: string,
  query: { startDate?: string; endDate?: string },
): Promise<{ start: Date; end: Date }> {
  if (!query.startDate && !query.endDate) {
    // Whole tenant-local calendar month. `monthEnd` is Date.UTC(y, m, 0) — the
    // month's last day at UTC midnight — which is inclusive on a @db.Date
    // column without dragging in the 1st of the following month.
    const { monthStart, monthEnd } = await tenantLocalMonthBounds(
      prisma,
      tenantId,
    );
    return { start: monthStart, end: monthEnd };
  }
  const today = await startOfTenantLocalDay(prisma, tenantId);
  return {
    start: query.startDate ? calendarDay(query.startDate) : today,
    end: query.endDate ? calendarDay(query.endDate) : today,
  };
}

/** `YYYY-MM-DD...` -> that calendar day at UTC midnight (the @db.Date form). */
function calendarDay(value: string): Date {
  return new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
}
