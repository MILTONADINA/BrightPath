import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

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

/** Database row shape for calendar_events table */
interface CalendarEventRow {
  id: string;
  tenant_id: string;
  title: string;
  description: string | null;
  start_date: string;
  end_date: string;
  event_type: string;
  location: string | null;
  recurrence_rule: string | null;
  is_recurring: boolean | null;
  created_by: string;
  meeting_url: string | null;
  created_at: string | null;
  updated_at: string | null;
}

/**
 * Calendar Service
 * Manages academic calendar, events, and schedules
 */
@Injectable()
export class CalendarService {
  private readonly logger = new Logger(CalendarService.name);

  constructor(private readonly supabase: SupabaseService) {}

  /**
   * Create a calendar event
   */
  async createEvent(event: Omit<CalendarEvent, 'id'>): Promise<CalendarEvent> {
    const recurrenceRule = event.recurrence
      ? JSON.stringify(event.recurrence)
      : null;

    const result = await this.supabase
      .getClient()
      .from('calendar_events')
      .insert({
        tenant_id: event.tenantId,
        title: event.title,
        description: event.description,
        event_type: event.type,
        start_date: event.startDate.toISOString(),
        end_date: event.endDate.toISOString(),
        recurrence_rule: recurrenceRule,
        is_recurring: !!event.recurrence,
        created_by:
          (event.metadata?.created_by as string) ||
          '00000000-0000-0000-0000-000000000000',
        meeting_url: event.metadata?.meeting_url as string | undefined,
        location: event.location,
      })
      .select()
      .single();
    const created = result.data as CalendarEventRow | null;
    const error = result.error;

    if (error) {
      this.logger.error(`Failed to create calendar event: ${error.message}`);
      throw new Error(`Failed to create calendar event: ${error.message}`);
    }

    const row = created as CalendarEventRow;
    const fullEvent: CalendarEvent = {
      ...event,
      id: row.id,
    };

    this.logger.log(`Calendar event created: ${row.id} - ${event.title}`);
    return fullEvent;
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
    let query = this.supabase
      .getClient()
      .from('calendar_events')
      .select('*')
      .eq('tenant_id', tenantId)
      .gte('start_date', startDate.toISOString())
      .lte('end_date', endDate.toISOString());

    if (filters?.type) {
      query = query.eq('event_type', filters.type);
    }

    const { data: events, error } = await query.order('start_date', {
      ascending: true,
    });

    if (error) {
      this.logger.error(`Failed to fetch calendar events: ${error.message}`);
      throw new Error(`Failed to fetch calendar events: ${error.message}`);
    }

    return ((events as CalendarEventRow[] | null) ?? []).map(
      (e: CalendarEventRow) => ({
        id: e.id,
        tenantId: e.tenant_id,
        title: e.title,
        description: e.description ?? undefined,
        startDate: new Date(e.start_date),
        endDate: new Date(e.end_date),
        type: e.event_type as CalendarEvent['type'],
        location: e.location ?? undefined,
        recurrence: e.recurrence_rule
          ? (JSON.parse(e.recurrence_rule) as CalendarEvent['recurrence'])
          : undefined,
        metadata: {
          created_by: e.created_by,
          meeting_url: e.meeting_url,
        },
      }),
    );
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
    updates: Partial<Omit<CalendarEvent, 'id' | 'tenantId'>>,
  ): Promise<CalendarEvent> {
    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (updates.title) updateData.title = updates.title;
    if (updates.description !== undefined)
      updateData.description = updates.description;
    if (updates.type) updateData.event_type = updates.type;
    if (updates.startDate)
      updateData.start_date = updates.startDate.toISOString();
    if (updates.endDate) updateData.end_date = updates.endDate.toISOString();
    if (updates.location !== undefined) updateData.location = updates.location;
    if (updates.recurrence) {
      updateData.recurrence_rule = JSON.stringify(updates.recurrence);
      updateData.is_recurring = true;
    }

    const updateResult = await this.supabase
      .getClient()
      .from('calendar_events')
      .update(updateData)
      .eq('id', eventId)
      .select()
      .single();
    const updated = updateResult.data as CalendarEventRow | null;
    const error = updateResult.error;

    if (error) {
      this.logger.error(`Failed to update calendar event: ${error.message}`);
      throw new Error(`Failed to update calendar event: ${error.message}`);
    }

    this.logger.log(`Calendar event updated: ${eventId}`);

    const row = updated as CalendarEventRow;
    return {
      id: row.id,
      tenantId: row.tenant_id,
      title: row.title,
      description: row.description ?? undefined,
      startDate: new Date(row.start_date),
      endDate: new Date(row.end_date),
      type: row.event_type as CalendarEvent['type'],
      location: row.location ?? undefined,
      recurrence: row.recurrence_rule
        ? (JSON.parse(row.recurrence_rule) as CalendarEvent['recurrence'])
        : undefined,
      metadata: {
        created_by: row.created_by,
        meeting_url: row.meeting_url,
      },
    };
  }

  /**
   * Delete calendar event
   */
  async deleteEvent(eventId: string): Promise<void> {
    const { error } = await this.supabase
      .getClient()
      .from('calendar_events')
      .delete()
      .eq('id', eventId);

    if (error) {
      this.logger.error(`Failed to delete calendar event: ${error.message}`);
      throw new Error(`Failed to delete calendar event: ${error.message}`);
    }

    this.logger.log(`Calendar event deleted: ${eventId}`);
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
