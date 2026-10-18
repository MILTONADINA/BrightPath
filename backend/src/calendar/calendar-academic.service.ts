import { Injectable, Logger } from '@nestjs/common';
import { CalendarEvent } from './calendar.service';
import { CalendarEventsService } from './calendar-events.service';

@Injectable()
export class CalendarAcademicService {
  private readonly logger = new Logger(CalendarAcademicService.name);

  constructor(private readonly eventsService: CalendarEventsService) {}

  async createAcademicYearCalendar(
    tenantId: string,
    academicYear: {
      name: string;
      startDate: Date;
      endDate: Date;
      terms: Array<{ name: string; startDate: Date; endDate: Date }>;
      holidays: Array<{ name: string; startDate: Date; endDate: Date }>;
    },
    actorUserId?: string,
  ): Promise<CalendarEvent[]> {
    const events: CalendarEvent[] = [];
    const create = (event: Omit<CalendarEvent, 'id'>) =>
      actorUserId
        ? this.eventsService.createEvent(event, actorUserId)
        : this.eventsService.createEvent(event);

    for (const term of academicYear.terms) {
      events.push(
        await create({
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

    for (const holiday of academicYear.holidays) {
      events.push(
        await create({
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

  // RFC 5545 §3.3.11: backslash, semicolon, comma and newline must be escaped
  // in TEXT values. Escape backslash FIRST to avoid double-escaping. Prevents
  // CRLF/calendar injection where a crafted title/description/location could
  // inject forged VEVENT blocks into the exported .ics file.
  private escapeICalText(value: string): string {
    return value
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r\n|\r|\n/g, '\\n');
  }

  exportToICal(events: CalendarEvent[]): Promise<string> {
    const icalEvents = events.map((event) => {
      // UID is a server-generated UUID, but strip any CR/LF for defense-in-depth.
      const safeUid = String(event.id).replace(/\r\n|\r|\n/g, '');
      const dateLines = event.allDay
        ? [
            `DTSTART;VALUE=DATE:${this.formatICalDay(event.startDate)}`,
            `DTEND;VALUE=DATE:${this.formatICalDay(
              new Date(event.endDate.getTime() + 86_400_000),
            )}`,
          ]
        : [
            `DTSTART:${this.formatICalDate(event.startDate)}`,
            `DTEND:${this.formatICalDate(event.endDate)}`,
          ];
      return [
        'BEGIN:VEVENT',
        `UID:${safeUid}`,
        ...dateLines,
        `SUMMARY:${this.escapeICalText(event.title)}`,
        event.description
          ? `DESCRIPTION:${this.escapeICalText(event.description)}`
          : '',
        event.location ? `LOCATION:${this.escapeICalText(event.location)}` : '',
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

  private formatICalDate(date: Date): string {
    return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  }

  private formatICalDay(date: Date): string {
    return date.toISOString().slice(0, 10).replace(/-/g, '');
  }

  async checkConflicts(
    tenantId: string,
    startDate: Date,
    endDate: Date,
    attendees: string[],
    actorUserId?: string,
    capabilityRoles?: readonly string[],
  ): Promise<CalendarEvent[]> {
    // getEvents applies the overlap predicate (start <= endDate && end >= startDate),
    // so every returned event already overlaps [startDate, endDate] — i.e. is a
    // scheduling conflict for that window.
    const events = await this.eventsService.getEvents(
      tenantId,
      startDate,
      endDate,
      { userId: actorUserId, capabilityRoles },
    );
    return events.filter((event) => {
      // calendar_events has no per-event attendee roster, so rowToEvent leaves
      // event.attendees undefined for real rows. A blind attendee-intersection
      // filter therefore nullified ALL results. Treat every time-overlap as a
      // conflict; only narrow to the intersection when an event actually exposes
      // a roster AND attendee IDs were supplied to filter against.
      if (!event.attendees?.length || attendees.length === 0) return true;
      return event.attendees.some((attendee) => attendees.includes(attendee));
    });
  }
}
