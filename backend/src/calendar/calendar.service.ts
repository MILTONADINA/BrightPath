import { Injectable } from '@nestjs/common';
import { CalendarEventsService } from './calendar-events.service';
import { CalendarAcademicService } from './calendar-academic.service';
import type { CalendarEventUpdateCaller } from './calendar-event-update-authz.helper';
import type { CalendarEventScope } from './calendar-event-access.helper';

export interface CalendarEvent {
  id: string;
  tenantId: string;
  title: string;
  description?: string;
  startDate: Date;
  endDate: Date;
  // R40-01: event_type is a free-string column; the create dialog offers more
  // types (custom/term_start/term_end/sports/cultural/assembly) than the old
  // narrow union, and the DTO enum (CALENDAR_EVENT_TYPES) now accepts them all.
  type: string;
  allDay?: boolean;
  location?: string;
  meetingPlatform?: string;
  syncToCalendar?: boolean;
  reminderEnabled?: boolean;
  reminderHoursBefore?: number;
  attendees?: string[];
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

export interface CalendarEventReadFilters {
  type?: CalendarEvent['type'];
  userId?: string;
  capabilityRoles?: readonly string[];
}

@Injectable()
export class CalendarService {
  constructor(
    private readonly eventsService: CalendarEventsService,
    private readonly academicService: CalendarAcademicService,
  ) {}

  createEvent(event: Omit<CalendarEvent, 'id'>, actorUserId?: string) {
    return this.eventsService.createEvent(event, actorUserId);
  }

  getEvents(
    tenantId: string,
    startDate: Date,
    endDate: Date,
    filters?: CalendarEventReadFilters,
  ) {
    return this.eventsService.getEvents(tenantId, startDate, endDate, filters);
  }

  getUpcomingEvents(tenantId: string, userId?: string, limit?: number) {
    return this.eventsService.getUpcomingEvents(tenantId, userId, limit);
  }

  getEventById(
    eventId: string,
    tenantId: string,
    organizationScope: CalendarEventScope,
  ) {
    return this.eventsService.getEventById(
      eventId,
      tenantId,
      organizationScope,
    );
  }

  updateEvent(
    eventId: string,
    tenantId: string,
    updates: Partial<Omit<CalendarEvent, 'id' | 'tenantId'>>,
    caller: CalendarEventUpdateCaller,
  ) {
    return this.eventsService.updateEvent(eventId, tenantId, updates, caller);
  }

  deleteEvent(
    eventId: string,
    tenantId: string,
    organizationScope: CalendarEventScope,
  ) {
    return this.eventsService.deleteEvent(eventId, tenantId, organizationScope);
  }

  createAcademicYearCalendar(
    tenantId: string,
    academicYear: {
      name: string;
      startDate: Date;
      endDate: Date;
      terms: Array<{ name: string; startDate: Date; endDate: Date }>;
      holidays: Array<{ name: string; startDate: Date; endDate: Date }>;
    },
    actorUserId?: string,
  ) {
    return this.academicService.createAcademicYearCalendar(
      tenantId,
      academicYear,
      actorUserId,
    );
  }

  exportToICal(events: CalendarEvent[]) {
    return this.academicService.exportToICal(events);
  }

  checkConflicts(
    tenantId: string,
    startDate: Date,
    endDate: Date,
    attendees: string[],
    actorUserId?: string,
    capabilityRoles?: readonly string[],
  ) {
    return this.academicService.checkConflicts(
      tenantId,
      startDate,
      endDate,
      attendees,
      actorUserId,
      capabilityRoles,
    );
  }
}
