import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface CalendarEvent {
  id: string;
  tenantId: string;
  title: string;
  description?: string;
  startDate: Date;
  endDate: Date;
  type: 'academic' | 'holiday' | 'exam' | 'event' | 'meeting';
  location?: string;
  attendees?: string[]; // User IDs
  recurrence?: {
    frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
    interval: number;
    endDate?: Date;
  };
  reminders?: Array<{
    type: 'email' | 'push' | 'sms';
    minutesBefore: number;
  }>;
  metadata?: Record<string, unknown>;
}

/** Shape returned from Prisma for calendar_events */
type CalendarEventRow = Awaited<
  ReturnType<PrismaService['calendar_events']['findFirstOrThrow']>
>;

/**
 * Calendar Service
 * Manages academic calendar, events, and schedules
 */
@Injectable()
export class CalendarService {
  private readonly logger = new Logger(CalendarService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  /** Map a Prisma row to the public CalendarEvent shape */
  private rowToEvent(row: CalendarEventRow): CalendarEvent {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      title: row.title,
      description: row.description ?? undefined,
      startDate: new Date(row.start_date),
      endDate: new Date(row.end_date),
      type: row.event_type as CalendarEvent['type'],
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

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  /**
   * Create a calendar event
   */
  async createEvent(event: Omit<CalendarEvent, 'id'>): Promise<CalendarEvent> {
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
      throw new BadRequestException(`Failed to create calendar event: ${message}`);
    }
  }

  /**
   * Get events for a date range
   */
  async getEvents(
    tenantId: string,
    startDate: Date,
    endDate: Date,
    filters?: {
      type?: CalendarEvent['type'];
      userId?: string;
    },
  ): Promise<CalendarEvent[]> {
    const rows = await this.prisma.calendar_events.findMany({
      where: {
        tenant_id: tenantId,
        start_date: { gte: startDate },
        end_date: { lte: endDate },
        ...(filters?.type ? { event_type: filters.type } : {}),
      },
      orderBy: { start_date: 'asc' },
      take: 200,
    });

    return rows.map((row) => this.rowToEvent(row));
  }

  /**
   * Get upcoming events
   */
  async getUpcomingEvents(
    tenantId: string,
    userId?: string,
    limit = 10,
  ): Promise<CalendarEvent[]> {
    const now = new Date();
    const futureDate = new Date();
    futureDate.setMonth(futureDate.getMonth() + 3); // Next 3 months

    const events = await this.getEvents(tenantId, now, futureDate, { userId });
    return events.slice(0, limit);
  }

  /**
   * Update calendar event
   */
  async updateEvent(
    eventId: string,
    tenantId: string,
    updates: Partial<Omit<CalendarEvent, 'id' | 'tenantId'>>,
  ): Promise<CalendarEvent> {
    const updateData: Parameters<
      PrismaService['calendar_events']['update']
    >[0]['data'] = {
      updated_at: new Date(),
    };

    if (updates.title !== undefined) updateData.title = updates.title;
    if (updates.description !== undefined) updateData.description = updates.description;
    if (updates.type !== undefined) updateData.event_type = updates.type;
    if (updates.startDate !== undefined) updateData.start_date = updates.startDate;
    if (updates.endDate !== undefined) updateData.end_date = updates.endDate;
    if (updates.location !== undefined) updateData.location = updates.location;
    if (updates.recurrence !== undefined) {
      updateData.recurrence_pattern =
        updates.recurrence as unknown as Prisma.InputJsonValue;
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
      throw new NotFoundException(`Failed to update calendar event: ${message}`);
    }
  }

  /**
   * Delete calendar event
   */
  async deleteEvent(eventId: string, tenantId: string): Promise<void> {
    try {
      await this.prisma.calendar_events.delete({
        where: { id: eventId, tenant_id: tenantId },
      });
      this.logger.log(`Calendar event deleted: ${eventId}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to delete calendar event: ${message}`);
      throw new NotFoundException(`Failed to delete calendar event: ${message}`);
    }
  }

  /**
   * Create academic year calendar
   */
  async createAcademicYearCalendar(
    tenantId: string,
    academicYear: {
      name: string;
      startDate: Date;
      endDate: Date;
      terms: Array<{
        name: string;
        startDate: Date;
        endDate: Date;
      }>;
      holidays: Array<{
        name: string;
        startDate: Date;
        endDate: Date;
      }>;
    },
  ): Promise<CalendarEvent[]> {
    const events: CalendarEvent[] = [];

    // Create term events
    for (const term of academicYear.terms) {
      events.push(
        await this.createEvent({
          tenantId,
          title: term.name,
          description: `Academic term: ${term.name}`,
          startDate: term.startDate,
          endDate: term.endDate,
          type: 'academic',
          metadata: { created_by: '00000000-0000-0000-0000-000000000000' },
        }),
      );
    }

    // Create holiday events
    for (const holiday of academicYear.holidays) {
      events.push(
        await this.createEvent({
          tenantId,
          title: holiday.name,
          description: `School holiday`,
          startDate: holiday.startDate,
          endDate: holiday.endDate,
          type: 'holiday',
          metadata: { created_by: '00000000-0000-0000-0000-000000000000' },
        }),
      );
    }

    this.logger.log(
      `Academic year calendar created with ${events.length} events`,
    );
    return events;
  }

  /**
   * Export calendar to iCal format
   */
  exportToICal(events: CalendarEvent[]): Promise<string> {
    const icalEvents = events.map((event) => {
      return [
        'BEGIN:VEVENT',
        `UID:${event.id}`,
        `DTSTART:${this.formatICalDate(event.startDate)}`,
        `DTEND:${this.formatICalDate(event.endDate)}`,
        `SUMMARY:${event.title}`,
        event.description ? `DESCRIPTION:${event.description}` : '',
        event.location ? `LOCATION:${event.location}` : '',
        'END:VEVENT',
      ]
        .filter(Boolean)
        .join('\r\n');
    });

    return Promise.resolve(
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//BrightPath//SchoolHub//EN',
        ...icalEvents,
        'END:VCALENDAR',
      ].join('\r\n'),
    );
  }

  /**
   * Format date for iCal
   */
  private formatICalDate(date: Date): string {
    return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  }

  /**
   * Check for event conflicts
   */
  async checkConflicts(
    tenantId: string,
    startDate: Date,
    endDate: Date,
    attendees: string[],
  ): Promise<CalendarEvent[]> {
    const events = await this.getEvents(tenantId, startDate, endDate);

    // Naive check since we don't track attendees in DB efficiently yet
    return events.filter((event) => {
      return event.attendees?.some((attendee) => attendees.includes(attendee));
    });
  }
}
