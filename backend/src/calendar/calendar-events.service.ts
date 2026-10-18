import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CalendarEvent, CalendarEventReadFilters } from './calendar.service';
import {
  assertCanUpdateCalendarEvent,
  type CalendarEventUpdateCaller,
} from './calendar-event-update-authz.helper';
import { loadCompleteCalendarEventRows } from './calendar-events-complete-read.helper';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { updateCalendarEventAtomically } from './calendar-event-update-write.helper';
import { calendarEventOrganizationId } from './calendar-event-create-scope.helper';
import {
  assertCalendarEventReadScope,
  assertScopedCalendarEventMutation,
  type CalendarEventScope,
} from './calendar-event-access.helper';
import {
  assertCalendarEventDateOrder,
  mapCalendarEventRow,
} from './calendar-event-mapping.helper';

@Injectable()
export class CalendarEventsService {
  private readonly logger = new Logger(CalendarEventsService.name);
  constructor(private readonly prisma: PrismaService) {}

  async createEvent(
    event: Omit<CalendarEvent, 'id'>,
    actorUserId?: string,
  ): Promise<CalendarEvent> {
    assertCalendarEventDateOrder(event.startDate, event.endDate);
    const organizationId = await calendarEventOrganizationId(
      this.prisma,
      event.tenantId,
      actorUserId,
    );
    const recurrencePattern = event.recurrence
      ? (event.recurrence as unknown as Prisma.InputJsonValue)
      : undefined;

    try {
      const created = await this.prisma.calendar_events.create({
        data: {
          tenant_id: event.tenantId,
          organization_id: organizationId,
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
      return mapCalendarEventRow(created);
    } catch (err: unknown) {
      // INV-SEC-005: keep driver detail server-side. The global error mapper
      // sanitizes client faults and preserves genuine server faults as 500s.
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
    filters?: CalendarEventReadFilters,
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
      filters?.capabilityRoles,
    );
    return rows.map(mapCalendarEventRow);
  }

  async getEventById(
    eventId: string,
    tenantId: string,
    organizationScope: CalendarEventScope,
  ): Promise<CalendarEvent | null> {
    const row = await this.prisma.calendar_events.findFirst({
      where: { id: eventId, tenant_id: tenantId },
    });
    if (!row) return null;
    assertCalendarEventReadScope(organizationScope, row.organization_id);
    return mapCalendarEventRow(row);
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
    return mapCalendarEventRow(updated);
  }

  async deleteEvent(
    eventId: string,
    tenantId: string,
    organizationScope: CalendarEventScope,
  ): Promise<void> {
    await assertScopedCalendarEventMutation(
      this.prisma,
      eventId,
      tenantId,
      organizationScope,
    );
    // P2025 -> 404 via the global filter; server faults stay 500 (see updateEvent).
    await this.prisma.calendar_events.delete({
      where: { id: eventId, tenant_id: tenantId },
    });
    this.logger.log(`Calendar event deleted: ${eventId}`);
  }
}
