import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CalendarEvent } from './calendar.service';

type CalendarEventRow = Awaited<
  ReturnType<PrismaService['calendar_events']['findFirstOrThrow']>
>;

@Injectable()
export class CalendarEventsService {
  private readonly logger = new Logger(CalendarEventsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * R91: reject an event whose end falls before its start. Columns are
   * @db.Date (date-only) with all_day defaulting true, so a single-day event
   * has start == end — equality is legal, only end < start is rejected.
   * Shared by createEvent and updateEvent (the update merges the patch over the
   * stored dates before checking).
   */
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
          location: event.location,
          target_audience: 'all',
        },
      });

      this.logger.log(`Calendar event created: ${created.id} - ${event.title}`);
      return this.rowToEvent(created);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to create calendar event: ${message}`);
      throw new BadRequestException(
        `Failed to create calendar event: ${message}`,
      );
    }
  }

  async getEvents(
    tenantId: string,
    startDate: Date,
    endDate: Date,
    filters?: { type?: CalendarEvent['type']; userId?: string },
  ): Promise<CalendarEvent[]> {
    const rows = await this.prisma.calendar_events.findMany({
      where: {
        tenant_id: tenantId,
        // Overlap not containment — else multi-day events vanished from views.
        start_date: { lte: endDate },
        end_date: { gte: startDate },
        ...(filters?.type ? { event_type: filters.type } : {}),
      },
      orderBy: { start_date: 'asc' },
      take: 200,
    });

    return rows.map((row) => this.rowToEvent(row));
  }

  /** Fetch a single event by id, tenant-scoped. Returns null when not found. */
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
    const now = new Date();
    const futureDate = new Date();
    futureDate.setMonth(futureDate.getMonth() + 3);

    const events = await this.getEvents(tenantId, now, futureDate, { userId });
    return events.slice(0, limit);
  }

  async updateEvent(
    eventId: string,
    tenantId: string,
    updates: Partial<Omit<CalendarEvent, 'id' | 'tenantId'>>,
  ): Promise<CalendarEvent> {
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
    // R91: re-validate ordering — a PATCH touching only one bound must not produce end < start.
    if (updates.startDate !== undefined || updates.endDate !== undefined) {
      const existing = await this.getEventById(eventId, tenantId);
      if (!existing) {
        throw new NotFoundException('Calendar event not found');
      }
      this.assertDateOrder(
        updates.startDate ?? existing.startDate,
        updates.endDate ?? existing.endDate,
      );
    }
    if (updates.location !== undefined) updateData.location = updates.location;
    if (updates.recurrence !== undefined) {
      updateData.recurrence_pattern = updates.recurrence;
      updateData.is_recurring = true;
    }

    try {
      const updated = await this.prisma.calendar_events.update({
        where: { id: eventId, tenant_id: tenantId },
        data: updateData,
      });

      this.logger.log(`Calendar event updated: ${eventId}`);
      return this.rowToEvent(updated);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to update calendar event: ${message}`);
      throw new NotFoundException(
        `Failed to update calendar event: ${message}`,
      );
    }
  }

  async deleteEvent(eventId: string, tenantId: string): Promise<void> {
    try {
      await this.prisma.calendar_events.delete({
        where: { id: eventId, tenant_id: tenantId },
      });
      this.logger.log(`Calendar event deleted: ${eventId}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to delete calendar event: ${message}`);
      throw new NotFoundException(
        `Failed to delete calendar event: ${message}`,
      );
    }
  }
}
