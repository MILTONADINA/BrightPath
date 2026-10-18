import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { CalendarEvent } from './calendar.service';

type CalendarEventRow = Awaited<
  ReturnType<PrismaService['calendar_events']['findFirstOrThrow']>
>;

/** @db.Date spans permit equality (a single-day event), never inversion. */
export function assertCalendarEventDateOrder(
  startDate: Date,
  endDate: Date,
): void {
  if (endDate.getTime() < startDate.getTime()) {
    throw new BadRequestException('end_date must be on or after start_date');
  }
}

export function mapCalendarEventRow(row: CalendarEventRow): CalendarEvent {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    title: row.title,
    description: row.description ?? undefined,
    startDate: new Date(row.start_date),
    endDate: new Date(row.end_date),
    type: row.event_type,
    allDay: row.all_day,
    location: row.location ?? undefined,
    recurrence: row.recurrence_pattern
      ? (row.recurrence_pattern as unknown as CalendarEvent['recurrence'])
      : undefined,
    metadata: {
      created_by: row.created_by,
      meeting_url: row.meeting_url,
    },
    meetingPlatform: row.meeting_platform ?? undefined,
    syncToCalendar: row.sync_to_calendar ?? false,
    reminderEnabled: row.reminder_enabled ?? false,
    reminderHoursBefore: row.reminder_hours_before ?? undefined,
  };
}
