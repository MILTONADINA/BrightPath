import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CalendarEvent } from './calendar.service';
import {
  assertCanUpdateCalendarEvent,
  type CalendarEventUpdateCaller,
} from './calendar-event-update-authz.helper';
import { loadCompleteCalendarEventRows } from './calendar-events-complete-read.helper';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { updateCalendarEventAtomically } from './calendar-event-update-write.helper';

type CalendarEventRow = Awaited<
  ReturnType<PrismaService['calendar_events']['findFirstOrThrow']>
>;

@Injectable()
export class CalendarEventsService {
  private readonly logger = new Logger(CalendarEventsService.name);
  constructor(private readonly prisma: PrismaService) {}
  /** @db.Date spans permit equality (a single-day event), never inversion. */
  private assertDateOrder(startDate: Date, endDate: Date): void {
    if (endDate.getTime() < startDate.getTime()) {
      throw new BadRequestException('end_date must be on or after start_date');
    }
  }

  rowToEvent(row: CalendarEventRow): CalendarEvent {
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

  async createEvent(event: Omit<CalendarEvent, 'id'>): Promise<CalendarEvent> {
    this.assertDateOrder(event.startDate, event.endDate);
    const recurrencePattern = event.recurrence
      ? (event.recurrence as unknown as Prisma.InputJsonValue)
      : undefined;

    try {
      const created = await this.prisma.calendar_events.create({
        data: {
          tenant_id: event.tenantId,
          title: event.title,
          description: event.description,
          event_type: event.type,
          start_date: event.startDate,
          end_date: event.endDate,
          recurrence_pattern: recurrencePattern,
          is_recurring: !!event.recurrence,
          created_by:
            (event.metadata?.created_by as string | undefined) ?? undefined,
          meeting_url: event.metadata?.meeting_url as string | undefined,
          meeting_platform: event.meetingPlatform,
          sync_to_calendar: event.syncToCalendar,
          reminder_enabled: event.reminderEnabled,
          reminder_hours_before: event.reminderHoursBefore,
          all_day: event.allDay,
          location: event.location,
          target_audience: 'all',
        },
      });

      this.logger.log(`Calendar event created: ${created.id} - ${event.title}`);
      return this.rowToEvent(created);
    } catch (err: unknown) {
      // INV-SEC-005: log the driver message SERVER-SIDE only. It carries the
      // failing query and the tenant_id, and wrapping it in a BadRequest echoed
      // it verbatim into the response body — the HttpException branch of the
      // global filter copies `message` as-authored, so neither its Prisma
      // sanitiser nor its production redaction (500-only) ever saw this path.
      // Rethrow instead: mapPrismaError turns client faults (P2000 value too
      // long, P2002, P2003 FK, P2023 bad uuid) into a clean 4xx, while a real
      // server fault (P2024 pool timeout) stays a 500 that alerts Sentry —
      // exactly the policy updateEvent below already documents.
      this.logger.error(
        `Failed to create calendar event for tenant ${event.tenantId}`,
        err instanceof Error ? err.stack : String(err),
      );
      throw err;
    }
  }

  async getEvents(
    tenantId: string,
    startDate: Date,
    endDate: Date,
    filters?: { type?: CalendarEvent['type']; userId?: string },
  ): Promise<CalendarEvent[]> {
    const rows = await loadCompleteCalendarEventRows(
      this.prisma,
      {
        tenant_id: tenantId,
        start_date: { lte: endDate },
        end_date: { gte: startDate },
        ...(filters?.type ? { event_type: filters.type } : {}),
      },
      filters?.userId,
    );
    return rows.map((row) => this.rowToEvent(row));
  }

  async getEventById(
    eventId: string,
    tenantId: string,
  ): Promise<CalendarEvent | null> {
    const row = await this.prisma.calendar_events.findFirst({
      where: { id: eventId, tenant_id: tenantId },
    });
    return row ? this.rowToEvent(row) : null;
  }

  async getUpcomingEvents(
    tenantId: string,
    userId?: string,
    limit = 10,
  ): Promise<CalendarEvent[]> {
    const now = await startOfTenantLocalDay(this.prisma, tenantId);
    const futureDate = new Date(now);
    futureDate.setUTCMonth(futureDate.getUTCMonth() + 3);

    const events = await this.getEvents(tenantId, now, futureDate, { userId });
    return events.slice(0, limit);
  }

  async updateEvent(
    eventId: string,
    tenantId: string,
    updates: Partial<Omit<CalendarEvent, 'id' | 'tenantId'>>,
    caller: CalendarEventUpdateCaller,
  ): Promise<CalendarEvent> {
    await assertCanUpdateCalendarEvent(this.prisma, eventId, tenantId, caller);
    const updateData: Parameters<
      PrismaService['calendar_events']['update']
    >[0]['data'] = { updated_at: new Date() };

    if (updates.title !== undefined) updateData.title = updates.title;
    if (updates.description !== undefined)
      updateData.description = updates.description;
    if (updates.type !== undefined) updateData.event_type = updates.type;
    if (updates.startDate !== undefined)
      updateData.start_date = updates.startDate;
    if (updates.endDate !== undefined) updateData.end_date = updates.endDate;
    if (updates.location !== undefined) updateData.location = updates.location;
    if (updates.allDay !== undefined) updateData.all_day = updates.allDay;
    if (updates.meetingPlatform !== undefined)
      updateData.meeting_platform = updates.meetingPlatform;
    if (updates.syncToCalendar !== undefined)
      updateData.sync_to_calendar = updates.syncToCalendar;
    if (updates.reminderEnabled !== undefined)
      updateData.reminder_enabled = updates.reminderEnabled;
    if (updates.reminderHoursBefore !== undefined)
      updateData.reminder_hours_before = updates.reminderHoursBefore;
    if (updates.recurrence !== undefined) {
      updateData.recurrence_pattern = updates.recurrence;
      updateData.is_recurring = true;
    }

    const updated = await updateCalendarEventAtomically(
      this.prisma,
      eventId,
      tenantId,
      updateData,
      { startDate: updates.startDate, endDate: updates.endDate },
    );
    this.logger.log(`Calendar event updated: ${eventId}`);
    return this.rowToEvent(updated);
  }

  async deleteEvent(eventId: string, tenantId: string): Promise<void> {
    // P2025 -> 404 via the global filter; server faults stay 500 (see updateEvent).
    await this.prisma.calendar_events.delete({
      where: { id: eventId, tenant_id: tenantId },
    });
    this.logger.log(`Calendar event deleted: ${eventId}`);
  }
}
